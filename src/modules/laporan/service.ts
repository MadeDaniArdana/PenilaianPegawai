// Menyusun isi laporan (tanpa format). Format PDF/Excel ada di src/lib/export.
import { z } from "zod";
import { db } from "@/lib/db";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { wherePegawai } from "@/modules/pegawai/queries";
import { filterSchema, LABEL_STATUS } from "@/modules/pegawai/schema";
import { KATEGORI, pelatihan } from "@/modules/pelatihan/schema";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { whereRekam } from "@/modules/validasi/queries";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

export type Laporan = {
  judul: string;
  filter: string;
  tanggalCetak: string;
  /** lebar relatif (dipakai PDF dan Excel) */
  kolom: { label: string; lebar: number }[];
  baris: string[][];
};

export const JENIS_LAPORAN = ["pegawai", "pelatihan"] as const;
export type JenisLaporan = (typeof JENIS_LAPORAN)[number];

const opsional = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);
const dari = <T extends Record<string, string>>(o: T) =>
  opsional(z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]));

const filterPelatihan = z.object({
  q: opsional(z.string().trim().max(100)),
  unit: opsional(z.uuid()),
  jenisUnit: dari(LABEL_JENIS),
  kategori: dari(KATEGORI),
  level: dari(LABEL_LEVEL),
  jenisPelatihan: opsional(z.string().trim().max(150)),
  periode: opsional(z.uuid()),
});

const kolom = (...isi: [string, number][]) => isi.map(([label, lebar]) => ({ label, lebar }));
const sebut = (isi: [string, string | undefined | null][]) =>
  isi.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("; ") || "Tanpa filter";

const namaUnit = async (id?: string) => (id ? (await db.unitKerja.findUnique({ where: { id } }))?.nama : undefined);

async function laporanPegawai(params: Record<string, string>): Promise<Omit<Laporan, "tanggalCetak">> {
  const f = filterSchema.parse(params);
  const rows = await db.pegawai.findMany({
    where: wherePegawai(f),
    include: { unitKerja: true },
    orderBy: [f.sort === "unit" ? { unitKerja: { nama: f.arah } } : { [f.sort]: f.arah }, { id: "asc" }],
  });
  return {
    judul: "Data Pegawai",
    filter: sebut([
      ["Pencarian", f.q],
      ["Jenis unit", f.jenis && LABEL_JENIS[f.jenis]],
      ["Unit kerja", await namaUnit(f.unit)],
      ["Jabatan", f.jabatan],
      ["Status", f.status && LABEL_STATUS[f.status]],
    ]),
    kolom: kolom(["No", 4], ["NIK", 12], ["NITK", 11], ["Nama", 24], ["Jabatan", 20], ["Unit Kerja", 14], ["Mulai Kerja", 10], ["Email", 24], ["Status", 8]),
    baris: rows.map((p, i) => [
      String(i + 1), p.nik, p.nitk ?? "-", p.nama, p.jabatan, p.unitKerja.nama,
      formatTanggal(p.mulaiKerja), p.email, LABEL_STATUS[p.status],
    ]),
  };
}

/** Hanya status DITERIMA, satu baris per orang per pelatihan. */
async function laporanPelatihan(params: Record<string, string>, pegawaiId?: string): Promise<Omit<Laporan, "tanggalCetak">> {
  const f = filterPelatihan.parse(params);
  const periode = f.periode ? await db.periode.findUnique({ where: { id: f.periode } }) : null;
  const where = whereRekam(pelatihan, { ...f, status: "DITERIMA", rentang: periode ?? undefined });
  const rows = await db.pelatihan.findMany({
    // pegawaiId (dari sesi) selalu menang atas filter apa pun.
    where: { ...(where as object), ...(pegawaiId ? { pegawaiId } : {}) },
    include: { pegawai: { select: { nama: true } } },
    orderBy: [{ nama: "asc" }, { pegawai: { nama: "asc" } }, { id: "asc" }],
  });
  return {
    judul: "Data Pelatihan dan Sertifikasi",
    filter: sebut([
      ["Pencarian", f.q],
      ["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`],
      ["Kategori", f.kategori && KATEGORI[f.kategori]],
      ["Jenis pelatihan", f.jenisPelatihan],
      ["Level", f.level && LABEL_LEVEL[f.level]],
      ["Jenis unit", f.jenisUnit && LABEL_JENIS[f.jenisUnit]],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: kolom(["No", 4], ["Nama atau Skema", 28], ["Peserta", 22], ["Jenis", 14], ["Lembaga", 22], ["Level", 10], ["Kategori", 17], ["Tanggal", 11]),
    baris: rows.map((r, i) => [
      String(i + 1), r.nama, r.pegawai.nama, r.jenis, r.lembaga, LABEL_LEVEL[r.level],
      KATEGORI[r.kategori], formatTanggal(r.tanggalMulai),
    ]),
  };
}

export async function susunLaporan(jenis: JenisLaporan, params: Record<string, string>, pegawaiId?: string): Promise<Laporan> {
  const isi = jenis === "pegawai" ? await laporanPegawai(params) : await laporanPelatihan(params, pegawaiId);
  return { ...isi, tanggalCetak: formatTanggal(hariIni()) };
}
