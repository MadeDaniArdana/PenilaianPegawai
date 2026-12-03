// Mengambil data dari database lalu menyerahkannya ke mesin murni (src/lib/scoring).
import type { Tx } from "@/lib/db";
import { GalatBisnis } from "@/lib/hasil";
import { hitungPenilaian, nilaiKedisiplinan, type Konfigurasi } from "@/lib/scoring/engine";
import type { Predikat } from "@/generated/prisma/enums";
import { TINGKAT_KINERJA, TINGKAT_POTENSI } from "./label";

export async function muatKonfigurasi(tx: Tx): Promise<Konfigurasi> {
  // Berurutan: satu transaksi = satu koneksi.
  const k = await tx.konfigurasiPenilaian.findFirst({ where: { aktif: true } });
  const skor = await tx.skorReferensi.findMany();
  if (!k) throw new GalatBisnis("Konfigurasi penilaian belum ada.");
  const kelompok = (nama: string) =>
    Object.fromEntries(skor.filter((s) => s.kelompok === nama).map((s) => [s.kunci, s.skor.toNumber()]));
  return {
    bobot: {
      pendidikan: k.bobotPendidikan.toNumber(),
      kompetensi: k.bobotKompetensi.toNumber(),
      kinerja: k.bobotKinerja.toNumber(),
      kedisiplinan: k.bobotKedisiplinan.toNumber(),
      pelatihan: k.bobotPelatihan.toNumber(),
      sertifikasi: k.bobotSertifikasi.toNumber(),
      prestasi: k.bobotPrestasi.toNumber(),
      organisasi: k.bobotOrganisasi.toNumber(),
    },
    skor: {
      pendidikan: kelompok("PENDIDIKAN"),
      levelPelatihan: kelompok("LEVEL_PELATIHAN"),
      levelSertifikasi: kelompok("LEVEL_SERTIFIKASI"),
      prestasi: kelompok("PRESTASI"),
      organisasi: kelompok("ORGANISASI"),
    },
    ambang: { cukup: k.ambangCukup, baik: k.ambangBaik, sangatBaik: k.ambangSangatBaik },
  };
}

const dua = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Item rekam jejak yang dihitung pada sebuah periode. */
export function itemSampai(periode: { selesai: Date }) {
  const tahunAkhir = periode.selesai.getUTCFullYear();
  const diterima = { status: "DITERIMA" as const };
  return {
    pendidikan: { where: { ...diterima, tahunLulus: { lte: tahunAkhir } } },
    pelatihan: {
      where: {
        ...diterima,
        OR: [
          { tanggalSelesai: { lte: periode.selesai } },
          { tanggalSelesai: null, tanggalMulai: { lte: periode.selesai } },
        ],
      },
    },
    prestasi: { where: { ...diterima, tahun: { lte: tahunAkhir } } },
    organisasi: { where: { ...diterima, tahun: { lte: tahunAkhir } } },
  };
}

/**
 * Pegawai yang dinilai pada periode terbuka: aktif dan sudah mulai bekerja sebelum periode berakhir.
 * Yang nilai kinerjanya sudah diisi tetap ikut, agar angka yang pernah diinput tidak pernah tersembunyi.
 */
export const wajibDinilai = (periode: { id: string; selesai: Date }) => ({
  status: "AKTIF" as const,
  dihapusPada: null,
  OR: [{ mulaiKerja: { lte: periode.selesai } }, { kinerja: { some: { periodeId: periode.id } } }],
});

/**
 * Nilai satu atau banyak pegawai untuk satu periode. Hanya item DITERIMA s.d. akhir periode:
 * pelatihan menurut tanggal selesai (atau mulai); item bertahun saja menurut tahun akhir periode.
 */
export async function hitungPeriode(
  tx: Tx,
  periode: { id: string; selesai: Date },
  cfg: Konfigurasi,
  pegawaiId?: string,
) {
  const pegawai = await tx.pegawai.findMany({
    where: { id: pegawaiId, ...wajibDinilai(periode) },
    orderBy: { nama: "asc" },
    include: {
      unitKerja: true,
      kinerja: { where: { periodeId: periode.id } },
      kedisiplinan: { where: { periodeId: periode.id } },
      ...itemSampai(periode),
    },
  });

  return pegawai.map((p) => {
    const k = p.kinerja[0];
    const kinerja = k ? { progja: k.ketercapaianProgja.toNumber(), kuesioner: k.kuesioner.toNumber() } : null;
    const d = p.kedisiplinan[0];
    const disiplin = d ? nilaiKedisiplinan(d.hadirTepatWaktu, d.hariKerja) : 0;
    const h = hitungPenilaian(p, kinerja ?? { progja: 0, kuesioner: 0 }, cfg, disiplin);
    return {
      pegawaiId: p.id,
      unitKerjaId: p.unitKerjaId,
      nama: p.nama,
      jabatan: p.jabatan,
      unitKerja: p.unitKerja.nama,
      kinerja,
      // Disimpan saat periode ditutup, agar rinciannya tetap sama walau rekam jejak berubah.
      itemSnapshot: {
        pendidikan: p.pendidikan.map(({ jenjang }) => ({ jenjang })),
        pelatihan: p.pelatihan.map(({ kategori, level }) => ({ kategori, level })),
        prestasi: p.prestasi.map(({ level, hasil }) => ({ level, hasil })),
        organisasi: p.organisasi.map(({ peran }) => ({ peran })),
      },
      nilaiPendidikan: dua(h.nPendidikan),
      nilaiPelatihan: dua(h.nPelatihan),
      nilaiSertifikasi: dua(h.nSertifikasi),
      nilaiPrestasi: dua(h.nPrestasi),
      nilaiOrganisasi: dua(h.nOrganisasi),
      nilaiKompetensi: dua(h.nKompetensi),
      nilaiKinerja: dua(h.nKinerja),
      nilaiKedisiplinan: dua(h.nKedisiplinan),
      total: dua(h.total),
      potensi: dua(h.potensi),
      predikat: h.predikat as Predikat,
      tingkatPotensi: TINGKAT_POTENSI[h.idxPotensi],
      tingkatKinerja: TINGKAT_KINERJA[h.idxKinerja],
      kategoriTalenta: h.kategoriTalenta as "SANGAT_RENDAH" | "RENDAH" | "SEDANG" | "TINGGI" | "SANGAT_TINGGI",
    };
  });
}

export type Nilai = Awaited<ReturnType<typeof hitungPeriode>>[number];
