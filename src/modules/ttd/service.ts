// Penanda tangan laporan: nama yang diisi di tabel penanda_tangan, lalu pegawai aktif yang jabatannya cocok,
// lalu nama bawaan dari contoh layout. Ekspor selalu polos (tanpa gambar tanda tangan).
import { db } from "@/lib/db";
import { cariPejabat } from "./pejabat";

export type Penanda = { salam: string; jabatan: string; nama: string | null };

export async function slotPejabat() {
  const pegawai = await db.pegawai.findMany({
    where: { status: "AKTIF", dihapusPada: null },
    select: { id: true, nama: true, jabatan: true, unitKerja: { select: { nama: true } } },
    orderBy: { nama: "asc" },
  });
  const tersimpan = await db.penandaTangan.findMany();
  return cariPejabat(
    pegawai.map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan, unit: p.unitKerja.nama })),
    Object.fromEntries(tersimpan.map((j) => [j.kunci, j.jabatan])),
    Object.fromEntries(tersimpan.map((j) => [j.kunci, j.nama])),
  );
}

/** Nama dan jabatan tercetak, ruang tanda tangan dikosongkan (tanda tangan basah). */
export async function penandaLaporan(): Promise<Penanda[]> {
  return (await slotPejabat()).map((s) => ({
    salam: s.salam,
    jabatan: s.jabatan,
    nama: s.namaManual ?? s.pejabat?.nama ?? s.bawaan,
  }));
}
