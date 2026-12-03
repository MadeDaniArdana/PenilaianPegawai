import { db } from "@/lib/db";
import { jabatanLengkap } from "@/lib/jabatan";
import { nilaiKedisiplinan } from "@/lib/scoring/engine";
import { wajibDinilai } from "@/modules/penilaian/hitung";

/** Periode tertutup: pegawai seperti saat ditutup. Periode terbuka: pegawai yang dinilai sekarang. */
export async function daftarKedisiplinan(periode: { id: string; selesai: Date; ditutup: boolean }) {
  const disiplin = { where: { periodeId: periode.id } };
  const rows = periode.ditutup
    ? (
        await db.hasilPenilaian.findMany({
          where: { periodeId: periode.id },
          include: { pegawai: { select: { nama: true, kedisiplinan: disiplin } } },
          orderBy: { pegawai: { nama: "asc" } },
        })
      ).map((h) => ({ id: h.pegawaiId, nama: h.pegawai.nama, jabatan: h.jabatan, unit: h.unitKerja, d: h.pegawai.kedisiplinan[0] }))
    : (
        await db.pegawai.findMany({
          where: wajibDinilai(periode),
          include: { unitKerja: true, kedisiplinan: disiplin },
          orderBy: { nama: "asc" },
        })
      ).map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan, unit: p.unitKerja.nama, d: p.kedisiplinan[0] }));
  return rows.map((r) => ({
    pegawaiId: r.id,
    nama: r.nama,
    jabatan: jabatanLengkap(r.jabatan, r.unit),
    unitKerja: r.unit,
    ada: !!r.d,
    hariKerja: r.d ? String(r.d.hariKerja) : "",
    hadirTepatWaktu: r.d ? String(r.d.hadirTepatWaktu) : "",
    terlambat: r.d ? String(r.d.terlambat) : "",
    tidakHadir: r.d ? String(r.d.tidakHadir) : "",
    nilai: r.d ? nilaiKedisiplinan(r.d.hadirTepatWaktu, r.d.hariKerja) : 0,
    sumber: r.d?.sumber ?? "",
  }));
}
