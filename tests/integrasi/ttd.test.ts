// Penanda tangan mengikuti jabatan; gambar hanya untuk unduhan Kepegawaian; rekap digabung per tahun.
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buatExcel } from "@/lib/export/excel";
import { buatPdf } from "@/lib/export/pdf/kop";
import { db } from "@/lib/db";
import { susunLaporan } from "@/modules/laporan/service";
import { penandaLaporan, simpanTtd, ubahJudul } from "@/modules/ttd/service";
import { hapusUnit } from "@/modules/unit-kerja/service";

// PNG 1x1 yang sah.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
let admin: string;
let kepala: string;
let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "ttd-"));
  process.env.UPLOAD_DIR = folder;
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  const unit = (await db.unitKerja.create({ data: { nama: "Kepegawaian", jenis: "BIRO_BAGIAN" } })).id;
  const orang = async (nik: string, nama: string, jabatan: string) =>
    (await db.pegawai.create({ data: { nik, nama, jabatan, unitKerjaId: unit, mulaiKerja: new Date("2020-01-01") } })).id;
  kepala = await orang("K1", "Ibu Kepala", "Kepala Kepegawaian");
  const staf = await orang("S1", "Pak Staf", "Staf");
  for (const [semester, mulai] of [["GANJIL", "2020-09-01"], ["GENAP", "2021-03-01"]] as const) {
    const p = await db.periode.create({
      data: { tahunAkademik: "2020/2021", semester, mulai: new Date(mulai), selesai: new Date("2021-08-31") },
    });
    for (const pegawaiId of [kepala, staf]) {
      await db.kinerja.create({ data: { pegawaiId, periodeId: p.id, ketercapaianProgja: 80, kuesioner: 80, diinputOlehId: admin } });
    }
  }
});
afterAll(() => rm(folder, { recursive: true, force: true }));

it("nama mengikuti jabatan; gambar hanya milik pejabat saat ini", async () => {
  await expect(simpanTtd(kepala, Buffer.from("<svg/>"), admin)).rejects.toThrow("PNG atau JPG");
  await simpanTtd(kepala, png, admin);
  expect((await penandaLaporan()).map((p) => [p.nama, !!p.gambar])).toEqual([["Ibu Kepala", true], [null, false]]);
  expect(await db.auditLog.count({ where: { aksi: "TTD_SIMPAN" } })).toBe(1);

  await db.pegawai.update({ where: { id: kepala }, data: { jabatan: "Staf" } });
  await db.pegawai.updateMany({ where: { nik: "S1" }, data: { jabatan: "Kepala Kepegawaian" } });
  expect((await penandaLaporan())[0]).toMatchObject({ nama: "Pak Staf", gambar: undefined });
  await expect(simpanTtd(kepala, png, admin)).rejects.toThrow("bukan penanda tangan");
});

it("judul jabatan diubah: nama mengikuti judul baru, tercatat di audit", async () => {
  await expect(ubahJudul("kepegawaian", "  ", admin)).rejects.toThrow("3 sampai 100");
  await expect(ubahJudul("lain", "Rektor", admin)).rejects.toThrow("tidak dikenal");
  await ubahJudul("baak", "Staf Kepegawaian", admin);
  expect((await penandaLaporan())[1]).toMatchObject({ jabatan: "Staf Kepegawaian", nama: "Ibu Kepala" });
  expect(await db.auditLog.count({ where: { aksi: "TTD_UBAH_JABATAN" } })).toBe(1);
  await ubahJudul("baak", "Ka. BAAK FTIK", admin);
});

it("rekap: tahun dan semester digabung, tiap semester ada rata-rata, lalu tanda tangan", async () => {
  const laporan = await susunLaporan("rekap", {});
  expect(laporan.bagian).toEqual([0]); // satu unit: tanpa rata-rata seluruh unit
  expect(laporan.ringkasan).toEqual([3, 6]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buatExcel(laporan)).buffer as ArrayBuffer);
  const ws = wb.worksheets[0];
  const gabungan = ws.model.merges as string[];
  expect(gabungan).toContain("A7:A12"); // satu tahun akademik untuk dua semester beserta rata-ratanya
  expect(gabungan).toContain("B7:B8");
  expect(gabungan).toContain("B9:J9"); // label rata-rata
  expect(ws.getCell("E4").value).toBe("Kualifikasi Pendidikan");
  expect(ws.getCell("A15").value).toBe("Mengetahui,");
  expect((await buatPdf(laporan)).subarray(0, 4).toString()).toBe("%PDF");
});

it("unit kerja bisa dihapus hanya bila tidak dipakai pegawai", async () => {
  const dipakai = await db.unitKerja.findUniqueOrThrow({ where: { nama: "Kepegawaian" } });
  await expect(hapusUnit(dipakai.id, admin)).rejects.toThrow("masih dipakai 2 pegawai");
  const kosong = await db.unitKerja.create({ data: { nama: "Kosong", jenis: "LEMBAGA" } });
  await hapusUnit(kosong.id, admin);
  expect(await db.unitKerja.count({ where: { id: kosong.id } })).toBe(0);
  expect(await db.auditLog.count({ where: { aksi: "UNIT_HAPUS" } })).toBe(1);
});
