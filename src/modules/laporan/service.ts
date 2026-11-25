// Menyusun isi laporan (tanpa format). Format PDF/Excel ada di src/lib/export.
import { z } from "zod";
import { db } from "@/lib/db";
import { formatTanggal, hariIni } from "@/lib/tanggal";
import { wherePegawai } from "@/modules/pegawai/queries";
import { angka, LABEL_KINERJA, LABEL_POTENSI, LABEL_PREDIKAT } from "@/modules/penilaian/label";
import { bacaUrut, peringkat, URUTAN } from "@/modules/penilaian/peringkat";
import { daftarKinerja, nilaiPeriode, pilihPeriode, type BarisNilai } from "@/modules/penilaian/queries";
import { filterSchema, LABEL_STATUS } from "@/modules/pegawai/schema";
import { KATEGORI, pelatihan } from "@/modules/pelatihan/schema";
import { LABEL_SEMESTER } from "@/modules/periode/schema";
import { LABEL_JENIS } from "@/modules/unit-kerja/schema";
import { defJenis } from "@/modules/validasi/jenis";
import { rekamEkspor, whereRekam } from "@/modules/validasi/queries";
import { LABEL_LEVEL } from "@/modules/validasi/tipe";

export type Laporan = {
  judul: string;
  filter: string;
  tanggalCetak: string;
  /** lebar relatif (dipakai PDF dan Excel) */
  kolom: { label: string; lebar: number }[];
  baris: string[][];
};

export const JENIS_LAPORAN = [
  "pegawai", "pelatihan", "pendidikan", "prestasi", "organisasi",
  "kinerja", "penilaian", "kompetensi", "peringkat",
] as const;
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
      formatTanggal(p.mulaiKerja), p.email ?? "-", LABEL_STATUS[p.status],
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

type Isi = Omit<Laporan, "tanggalCetak">;

/** Pendidikan, prestasi, organisasi: seperti pelatihan, hanya Diterima dan mengikuti filter halaman. */
async function laporanRekam(slug: "pendidikan" | "prestasi" | "organisasi", params: Record<string, string>): Promise<Isi> {
  const def = defJenis(slug);
  const f = filterPelatihan.parse(params);
  const rows = await rekamEkspor(def, { ...f, status: "DITERIMA" });
  const label = (nama: string, v: string) => def.isian.find((i) => i.name === nama)?.opsi?.[v] ?? (v || "-");
  return {
    judul: `Data ${def.label}`,
    filter: sebut([
      ["Pencarian", f.q],
      ["Level", slug === "prestasi" ? f.level && LABEL_LEVEL[f.level] : undefined],
      ["Jenis unit", f.jenisUnit && LABEL_JENIS[f.jenisUnit]],
      ["Unit kerja", await namaUnit(f.unit)],
    ]),
    kolom: kolom(["No", 4], ["Nama", 24], ["Unit Kerja", 16], ...def.isian.map((i): [string, number] => [i.label, 18])),
    baris: rows.map((r, i) => [String(i + 1), r.pegawai, r.unit, ...def.isian.map((x) => label(x.name, r.nilai[x.name]))]),
  };
}

type JenisNilai = "kinerja" | "penilaian" | "kompetensi" | "peringkat";

const total = (r: BarisNilai) => (r.adaKinerja ? angka(r.total) : "-");
const predikat = (r: BarisNilai) => (r.adaKinerja ? LABEL_PREDIKAT[r.predikat] : "-");

/** Menu kelompok Penilaian: periode, unit, dan urutan sama dengan yang dipilih di halaman. */
async function laporanNilai(jenis: JenisNilai, params: Record<string, string>): Promise<Isi> {
  const f = z.object({ periode: opsional(z.uuid()), unit: opsional(z.uuid()) }).parse(params);
  const { periode } = await pilihPeriode(f.periode);
  const unit = await namaUnit(f.unit);
  const urut = bacaUrut(params.urut);
  const keterangan = sebut([
    ["Periode", periode && `${periode.tahunAkademik} ${LABEL_SEMESTER[periode.semester]}`],
    ["Unit kerja", unit],
    ["Urutan", jenis === "peringkat" ? URUTAN[urut] : undefined],
    ["Status", periode && jenis !== "kinerja" ? (periode.ditutup ? "Final (periode ditutup)" : "Sementara") : undefined],
  ]);

  if (jenis === "kinerja") {
    const rows = periode ? await daftarKinerja(periode.id) : [];
    return {
      judul: "Nilai Kinerja",
      filter: keterangan,
      kolom: kolom(["No", 4], ["Nama", 28], ["Unit Kerja", 18], ["Ketercapaian Progja", 14], ["Kuesioner", 12]),
      baris: rows.map((r, i) => [String(i + 1), r.nama, r.unit, r.ketercapaianProgja || "-", r.kuesioner || "-"]),
    };
  }

  const semua = (periode ? await nilaiPeriode(periode) : []).filter((r) => !f.unit || r.unitKerjaId === f.unit);
  const dasar = (r: BarisNilai, i: number) => [String(i + 1), r.nama, r.unitKerja];
  const awal: [string, number][] = [["No", 4], ["Nama", 24], ["Unit Kerja", 16]];

  if (jenis === "penilaian") {
    return {
      judul: "Penilaian Kinerja",
      filter: keterangan,
      kolom: kolom(...awal, ["Pendidikan", 10], ["Kompetensi", 11], ["Kinerja", 9], ["Total", 8], ["Predikat", 12], ["Talent Pool", 30]),
      baris: semua.map((r, i) => [
        ...dasar(r, i),
        angka(r.nilaiPendidikan),
        angka(r.nilaiKompetensi),
        r.adaKinerja ? angka(r.nilaiKinerja) : "-",
        total(r),
        predikat(r),
        r.adaKinerja ? `Potensi ${LABEL_POTENSI[r.tingkatPotensi]} / Kinerja ${LABEL_KINERJA[r.tingkatKinerja]}` : "-",
      ]),
    };
  }

  if (jenis === "kompetensi") {
    return {
      judul: "Nilai Kompetensi",
      filter: keterangan,
      kolom: kolom(...awal, ["Kompetensi", 11], ["Pelatihan", 10], ["Sertifikasi", 11], ["Prestasi", 9], ["Organisasi", 11], ["Pendidikan", 11]),
      baris: peringkat(semua, "kompetensi").map((r, i) => [
        ...dasar(r, i),
        ...[r.nilaiKompetensi, r.nilaiPelatihan, r.nilaiSertifikasi, r.nilaiPrestasi, r.nilaiOrganisasi, r.nilaiPendidikan].map((n) => angka(n)),
      ]),
    };
  }

  return {
    judul: "Peringkat Pegawai",
    filter: keterangan,
    kolom: kolom(["Peringkat", 8], ["Nama", 24], ["Unit Kerja", 16], ["Jabatan", 20], [URUTAN[urut], 13], ["Predikat", 12]),
    baris: peringkat(semua, urut).map((r, i) => [
      ...dasar(r, i),
      r.jabatan,
      angka(urut === "total" ? r.total : r.nilaiKompetensi),
      predikat(r),
    ]),
  };
}

export async function susunLaporan(jenis: JenisLaporan, params: Record<string, string>, pegawaiId?: string): Promise<Laporan> {
  const isi =
    jenis === "pegawai"
      ? await laporanPegawai(params)
      : jenis === "pelatihan"
        ? await laporanPelatihan(params, pegawaiId)
        : jenis === "pendidikan" || jenis === "prestasi" || jenis === "organisasi"
          ? await laporanRekam(jenis, params)
          : await laporanNilai(jenis, params);
  return { ...isi, tanggalCetak: formatTanggal(hariIni()) };
}
