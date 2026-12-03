// Penanda tangan mengikuti nama tersimpan / jabatan / bawaan; rekap digabung per tahun.
import ExcelJS from "exceljs";
import { beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buatExcel } from "@/lib/export/excel";
import { buatPdf } from "@/lib/export/pdf/kop";
import { db } from "@/lib/db";
import { susunLaporan } from "@/modules/laporan/service";
import { penandaLaporan } from "@/modules/ttd/service";
import { hapusUnit } from "@/modules/unit-kerja/service";

let admin: string;
let kepala: string;

beforeAll(async () => {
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

it("nama mengikuti jabatan; tanpa pegawai yang cocok dipakai nama bawaan", async () => {
  // Slot ke-4 = Ka. Kepegawaian; lima slot lain tanpa pegawai yang cocok.
  expect((await penandaLaporan()).map((p) => p.nama)).toEqual([
    "Dr. Sampurna Dadi Riskiono, S.Kom., M.Eng.",
    "Dr. H. Mahathir Muhammad, S.E., M.M.",
    "Dewi Sukmasari, S.E., M.S.A., CA., Ak.",
    "Ibu Kepala",
    "Dr. H. M. Nasrullah Yusuf, S.E., M.B.A.",
    "Hj. Hernaini, SS., M.Pd",
  ]);
  // Pejabat berganti: nama ikut jabatan saat ini.
  await db.pegawai.update({ where: { id: kepala }, data: { jabatan: "Staf" } });
  await db.pegawai.updateMany({ where: { nik: "S1" }, data: { jabatan: "Kepala Kepegawaian" } });
  expect((await penandaLaporan())[3]).toMatchObject({ nama: "Pak Staf" });
});

it("jabatan dan nama yang tersimpan didahulukan", async () => {
  await db.penandaTangan.create({ data: { kunci: "rektor", jabatan: "Staf Kepegawaian" } });
  expect((await penandaLaporan())[4]).toMatchObject({ jabatan: "Staf Kepegawaian", nama: "Ibu Kepala" });
  await db.penandaTangan.update({ where: { kunci: "rektor" }, data: { jabatan: "Rektor", nama: "Dr. Contoh" } });
  expect((await penandaLaporan())[4]).toMatchObject({ jabatan: "Rektor", nama: "Dr. Contoh" });
  await db.penandaTangan.delete({ where: { kunci: "rektor" } });
  expect((await penandaLaporan())[4].nama).toBe("Dr. H. M. Nasrullah Yusuf, S.E., M.B.A.");
});

it("rekap: satu lembar per bagian, tanda tangan hanya di lembar terakhir", async () => {
  const laporan = await susunLaporan("rekap", {});
  expect(laporan.seksi?.length).toBeGreaterThan(0);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await buatExcel(laporan)).buffer as ArrayBuffer);
  expect(wb.worksheets).toHaveLength(laporan.seksi!.length);
  const punyaTtd = (ws: ExcelJS.Worksheet) => {
    let ada = false;
    ws.eachRow((r) => r.eachCell((c) => { if (c.value === "Mengetahui,") ada = true; }));
    return ada;
  };
  wb.worksheets.forEach((ws, i) => expect(punyaTtd(ws), ws.name).toBe(i === wb.worksheets.length - 1));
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
