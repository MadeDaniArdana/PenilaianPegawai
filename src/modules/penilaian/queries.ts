import { db } from "@/lib/db";
import type { HasilPenilaian } from "@/generated/prisma/client";
import { jabatanLengkap } from "@/lib/jabatan";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { hitungPeriode, muatKonfigurasi } from "./hitung";

export async function pilihPeriode(id?: string) {
  const semua = await db.periode.findMany({ orderBy: { mulai: "desc" } });
  const dipilih = semua.find((p) => p.id === id) ?? semua.find((p) => p.aktif) ?? semua[0] ?? null;
  const label = (p: (typeof semua)[number]) =>
    `${p.tahunAkademik} ${LABEL_SEMESTER[p.semester]}${p.ditutup ? " (ditutup)" : p.aktif ? " (aktif)" : ""}`;
  return { periode: dipilih, nama: dipilih ? label(dipilih) : "", pilihan: semua.map((p) => ({ id: p.id, label: label(p) })) };
}

/** Periode terbaru yang sudah punya angka, agar dasbor tidak kosong di awal semester. */
export async function periodeBerdata() {
  const p = await db.periode.findFirst({
    where: { OR: [{ ditutup: true }, { kinerja: { some: {} } }] },
    orderBy: { mulai: "desc" },
    select: { id: true },
  });
  return p?.id;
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
  total: number;
  potensi: number;
  predikat: HasilPenilaian["predikat"];
  tingkatPotensi: HasilPenilaian["tingkatPotensi"];
  tingkatKinerja: HasilPenilaian["tingkatKinerja"];
};

const KOLOM_ANGKA = [
  "nilaiPendidikan", "nilaiPelatihan", "nilaiSertifikasi", "nilaiPrestasi", "nilaiOrganisasi",
  "nilaiKompetensi", "nilaiKinerja", "total", "potensi",
] as const;

export async function nilaiPeriode(
  periode: { id: string; selesai: Date; ditutup: boolean },
  pegawaiId?: string,
): Promise<BarisNilai[]> {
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
    unitKerjaId: h.pegawai.unitKerjaId,
    adaKinerja: true,
    predikat: h.predikat,
    tingkatPotensi: h.tingkatPotensi,
    tingkatKinerja: h.tingkatKinerja,
  }));
}

export async function daftarKinerja(periodeId: string) {
  const rows = await db.pegawai.findMany({
    where: { status: "AKTIF", dihapusPada: null },
    include: { unitKerja: true, kinerja: { where: { periodeId } } },
    orderBy: { nama: "asc" },
  });
  const teks = (n?: { toNumber(): number }) => (n ? String(n.toNumber()).replace(".", ",") : "");
  return rows.map((p) => ({
    pegawaiId: p.id,
    nama: p.nama,
    jabatan: jabatanLengkap(p.jabatan, p.unitKerja.nama),
    unitKerja: p.unitKerja.nama,
    ketercapaianProgja: teks(p.kinerja[0]?.ketercapaianProgja),
    kuesioner: teks(p.kinerja[0]?.kuesioner),
  }));
}
