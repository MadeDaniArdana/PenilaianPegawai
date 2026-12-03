import { db } from "@/lib/db";
import type { HasilPenilaian } from "@/generated/prisma/client";
import { jabatanLengkap } from "@/lib/jabatan";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { tingkat, type ItemDiterima, type Konfigurasi } from "@/lib/scoring/engine";
import { TINGKAT_KINERJA, TINGKAT_POTENSI } from "./label";
import { hitungPeriode, itemSampai, muatKonfigurasi, wajibDinilai } from "./hitung";
import { matriksKompetensi } from "./matriks-kompetensi";
import { rincianKompetensi } from "./rincian";

export async function pilihPeriode(id?: string, termasukTahunan = false) {
  // Periode Ganjil/Genap hanya rata-rata dua semester, jadi tidak dipakai untuk input maupun penilaian per orang.
  const semua = await db.periode.findMany({ where: termasukTahunan ? undefined : { semester: { not: "GANJIL_GENAP" } }, orderBy: { mulai: "desc" } });
  const semester = semua.filter((p) => p.semester !== "GANJIL_GENAP");
  const dipilih = semua.find((p) => p.id === id) ?? semester.find((p) => p.aktif) ?? semester[0] ?? null;
  const label = (p: (typeof semua)[number]) =>
    `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}${p.ditutup ? " (ditutup)" : p.aktif ? " (aktif)" : ""}`;
  return { periode: dipilih, nama: dipilih ? label(dipilih) : "", pilihan: semua.map((p) => ({ id: p.id, label: label(p) })) };
}

/** Bentuk baris yang sama untuk periode terbuka (dihitung saat dibaca) dan tertutup (snapshot). */
export type BarisNilai = {
  pegawaiId: string;
  nama: string;
  jabatan: string;
  unitKerja: string;
  unitKerjaId: string;
  adaKinerja: boolean;
  nilaiPendidikan: number;
  nilaiPelatihan: number;
  nilaiSertifikasi: number;
  nilaiPrestasi: number;
  nilaiOrganisasi: number;
  nilaiKompetensi: number;
  nilaiKinerja: number;
  nilaiKedisiplinan: number;
  total: number;
  potensi: number;
  predikat: HasilPenilaian["predikat"];
  tingkatPotensi: HasilPenilaian["tingkatPotensi"];
  tingkatKinerja: HasilPenilaian["tingkatKinerja"];
};

const KOLOM_ANGKA = [
  "nilaiPendidikan", "nilaiPelatihan", "nilaiSertifikasi", "nilaiPrestasi", "nilaiOrganisasi",
  "nilaiKompetensi", "nilaiKinerja", "nilaiKedisiplinan", "total", "potensi",
] as const;

const PREDIKAT = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"] as const;

/**
 * Periode Ganjil/Genap: rata-rata nilai Ganjil dan Genap tiap pegawai. Semester tanpa nilai kinerja tidak ikut
 * dirata-ratakan (kecuali tidak ada satu pun); predikat dan kategori dihitung ulang dari nilai rata-rata.
 */
async function nilaiTahunan(tahunAkademik: string, pegawaiId?: string): Promise<BarisNilai[]> {
  const semester = await db.periode.findMany({
    where: { tahunAkademik, semester: { in: ["GANJIL", "GENAP"] } },
    orderBy: { mulai: "asc" },
  });
  const { ambang } = await muatKonfigurasi(db);
  const rows = (await Promise.all(semester.map((p) => nilaiPeriode(p, pegawaiId)))).flat();
  return [...Map.groupBy(rows, (r) => r.pegawaiId)]
    .map(([, milik]) => {
      const dinilai = milik.filter((r) => r.adaKinerja);
      const pakai = dinilai.length ? dinilai : milik;
      const purata = (k: (typeof KOLOM_ANGKA)[number]) => pakai.reduce((a, r) => a + r[k], 0) / pakai.length;
      return {
        ...pakai[pakai.length - 1],
        ...(Object.fromEntries(KOLOM_ANGKA.map((k) => [k, purata(k)])) as Record<(typeof KOLOM_ANGKA)[number], number>),
        adaKinerja: dinilai.length > 0,
        predikat: PREDIKAT[tingkat(purata("total"), ambang)],
        tingkatPotensi: TINGKAT_POTENSI[tingkat(purata("potensi"), ambang)],
        tingkatKinerja: TINGKAT_KINERJA[tingkat(purata("nilaiKinerja"), ambang)],
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export async function nilaiPeriode(
  periode: { id: string; selesai: Date; ditutup: boolean; tahunAkademik?: string; semester?: string },
  pegawaiId?: string,
): Promise<BarisNilai[]> {
  if (periode.semester === "GANJIL_GENAP" && periode.tahunAkademik) return nilaiTahunan(periode.tahunAkademik, pegawaiId);
  if (!periode.ditutup) {
    const rows = await hitungPeriode(db, periode, await muatKonfigurasi(db), pegawaiId);
    return rows.map((r) => ({ ...r, jabatan: jabatanLengkap(r.jabatan, r.unitKerja), adaKinerja: !!r.kinerja }));
  }
  const hasil = await db.hasilPenilaian.findMany({
    where: { periodeId: periode.id, pegawaiId },
    include: { pegawai: { select: { nama: true, unitKerjaId: true } } },
    orderBy: { pegawai: { nama: "asc" } },
  });
  return hasil.map((h) => ({
    ...(Object.fromEntries(KOLOM_ANGKA.map((k) => [k, h[k].toNumber()])) as Record<(typeof KOLOM_ANGKA)[number], number>),
    pegawaiId: h.pegawaiId,
    nama: h.pegawai.nama,
    jabatan: jabatanLengkap(h.jabatan, h.unitKerja),
    unitKerja: h.unitKerja,
    unitKerjaId: h.unitKerjaId ?? h.pegawai.unitKerjaId,
    adaKinerja: true,
    predikat: h.predikat,
    tingkatPotensi: h.tingkatPotensi,
    tingkatKinerja: h.tingkatKinerja,
  }));
}

type PeriodeRingkas = { id: string; selesai: Date; ditutup: boolean };

/** Periode tertutup: daftar pegawai, jabatan, dan unit seperti saat ditutup, bukan pegawai sekarang. */
export async function daftarKinerja(periode: PeriodeRingkas) {
  const kinerja = { where: { periodeId: periode.id } };
  const rows = periode.ditutup
    ? (
        await db.hasilPenilaian.findMany({
          where: { periodeId: periode.id },
          include: { pegawai: { select: { nama: true, kinerja } } },
          orderBy: { pegawai: { nama: "asc" } },
        })
      ).map((h) => ({ id: h.pegawaiId, nama: h.pegawai.nama, jabatan: h.jabatan, unit: h.unitKerja, k: h.pegawai.kinerja[0] }))
    : (
        await db.pegawai.findMany({
          where: wajibDinilai(periode),
          include: { unitKerja: true, kinerja },
          orderBy: { nama: "asc" },
        })
      ).map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan, unit: p.unitKerja.nama, k: p.kinerja[0] }));
  const teks = (n?: { toNumber(): number }) => (n ? String(n.toNumber()).replace(".", ",") : "");
  return rows.map((p) => ({
    pegawaiId: p.id,
    nama: p.nama,
    jabatan: jabatanLengkap(p.jabatan, p.unit),
    unitKerja: p.unit,
    ketercapaianProgja: teks(p.k?.ketercapaianProgja),
    kuesioner: teks(p.k?.kuesioner),
  }));
}

/**
 * Item dan konfigurasi untuk rincian kompetensi. Periode tertutup memakai salinan saat ditutup.
 * `salinanLengkap` false = periode ditutup sebelum item ikut disalin, jadi itemnya dari data sekarang.
 */
export async function itemPeriode(periode: PeriodeRingkas, pegawaiIds: string[]) {
  const hasil = periode.ditutup
    ? await db.hasilPenilaian.findMany({
        where: { periodeId: periode.id, pegawaiId: { in: pegawaiIds } },
        select: { pegawaiId: true, itemSnapshot: true, konfigurasiSnapshot: true },
      })
    : [];
  const items = new Map<string, ItemDiterima>(
    hasil.flatMap((h) => (h.itemSnapshot ? [[h.pegawaiId, h.itemSnapshot as unknown as ItemDiterima]] : [])),
  );
  const kurang = pegawaiIds.filter((id) => !items.has(id));
  if (kurang.length) {
    const sekarang = await db.pegawai.findMany({ where: { id: { in: kurang } }, include: itemSampai(periode) });
    for (const p of sekarang) items.set(p.id, p);
  }
  const cfg = (hasil[0]?.konfigurasiSnapshot as unknown as Konfigurasi | undefined) ?? (await muatKonfigurasi(db));
  return { items, cfg, salinanLengkap: !periode.ditutup || !kurang.length };
}

export async function matriksKompetensiPeriode(periode: PeriodeRingkas, rows: BarisNilai[]) {
  const { items, cfg } = await itemPeriode(periode, rows.map((r) => r.pegawaiId));
  const matriks = matriksKompetensi(
    rows.map((r) => ({ nama: r.nama, jabatan: r.jabatan, unit: r.unitKerja })),
    rows.map((r) => rincianKompetensi(items.get(r.pegawaiId)!, cfg)),
  );
  return { matriks, cfg };
}
