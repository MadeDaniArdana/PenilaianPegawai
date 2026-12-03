// Kedisiplinan: isian manual, sinkron dari sistem presensi (fetch dipalsukan), dan masuk ke total nilai.
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db } from "@/lib/db";
import { daftarKedisiplinan } from "@/modules/kedisiplinan/queries";
import { kedisiplinanSchema } from "@/modules/kedisiplinan/schema";
import { simpanKedisiplinan, sinkronPresensi } from "@/modules/kedisiplinan/service";
import { nilaiPeriode } from "@/modules/penilaian/queries";

let admin: string;
let periode: Awaited<ReturnType<typeof db.periode.create>>;
let siti: string;

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  const unit = (await db.unitKerja.create({ data: { nama: "Kepegawaian", jenis: "BIRO_BAGIAN" } })).id;
  siti = (await db.pegawai.create({ data: { nik: "N1", nama: "Siti", jabatan: "Staf", unitKerjaId: unit, mulaiKerja: new Date("2020-01-01") } })).id;
  periode = await db.periode.create({
    data: { tahunAkademik: "2026/2027", semester: "GANJIL", mulai: new Date("2026-09-01"), selesai: new Date("2027-02-28"), aktif: true },
  });
});

afterAll(() => vi.unstubAllGlobals());

it("isian manual: hadir tepat waktu tidak boleh melebihi hari kerja; nilai = persentase", async () => {
  expect(() => kedisiplinanSchema.parse({ hariKerja: "20", hadirTepatWaktu: "21", terlambat: "0", tidakHadir: "0" })).toThrow("melebihi");
  await simpanKedisiplinan(periode.id, siti, kedisiplinanSchema.parse({ hariKerja: "20", hadirTepatWaktu: "15", terlambat: "3", tidakHadir: "2" }), admin);
  expect((await daftarKedisiplinan(periode))[0]).toMatchObject({ nama: "Siti", nilai: 75, sumber: "MANUAL" });
  expect((await nilaiPeriode(periode, siti))[0].nilaiKedisiplinan).toBe(75);
});

it("sinkron dari presensi: dicocokkan lewat NIK, menimpa isian, NIK asing dihitung terpisah", async () => {
  process.env.PRESENSI_API_URL = "https://presensi.test/api/rekap";
  const fetchPalsu = vi.fn(async (_url: URL) =>
    Response.json({ data: [{ nik: "N1", hari_kerja: 20, hadir_tepat_waktu: 19, terlambat: 1 }, { nik: "ASING", hari_kerja: 20, hadir_tepat_waktu: 20 }] }),
  );
  vi.stubGlobal("fetch", fetchPalsu);
  await expect(sinkronPresensi(periode.id, admin)).resolves.toEqual({ diperbarui: 1, tanpaPegawai: 1 });
  expect(String(fetchPalsu.mock.calls[0][0])).toContain("mulai=2026-09-01&selesai=2027-02-28");
  expect((await daftarKedisiplinan(periode))[0]).toMatchObject({ nilai: 95, sumber: "PRESENSI" });

  vi.stubGlobal("fetch", async () => Response.json({ salah: true }));
  await expect(sinkronPresensi(periode.id, admin)).rejects.toThrow("Format respons");
  delete process.env.PRESENSI_API_URL;
  await expect(sinkronPresensi(periode.id, admin)).rejects.toThrow("belum diatur");
});
