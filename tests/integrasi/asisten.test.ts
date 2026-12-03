// Asisten AI: konteks dibangun server dari pertanyaan; klien AI membaca konfigurasi dari lingkungan.
import { afterEach, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { tanyaAI } from "@/lib/ai";
import { db } from "@/lib/db";
import { ALAT, eksekusiAlat } from "@/modules/asisten/alat";
import { periodeSchema } from "@/modules/periode/schema";
import { buatPeriode } from "@/modules/periode/service";
import { satpamSchema } from "@/modules/satpam/schema";
import { tambahSatpam } from "@/modules/satpam/service";

beforeAll(async () => {
  // Tidak memanggil server sungguhan: fetch di-mock, konfigurasi diisi nilai palsu.
  Object.assign(process.env, { OPENAI_BASE_URL: "http://ai.test/v1", OPENAI_API_KEY: "kunci-uji", OPENAI_MODEL: "uji" });
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  const admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  await buatPeriode(periodeSchema.parse({ tahunAkademik: "2026/2027", semester: "GANJIL", mulai: "01/09/2026", selesai: "28/02/2027" }), admin);
  await tambahSatpam(satpamSchema.parse({ nik: "S1", nama: "Budi Santoso", jabatan: "ANGGOTA", tim: "TIM_B", mulaiKerja: "01/02/2020", email: "s1@uti.test", telepon: "", status: "AKTIF" }), admin);
});
afterEach(() => vi.unstubAllGlobals());

it("alat: hasil memuat data yang cocok tanpa NIK, email, atau telepon", async () => {
  const cocok = await eksekusiAlat("cari_satpam", JSON.stringify({ nama: "budi" }));
  expect(cocok).toContain("Budi Santoso");
  expect(cocok).not.toMatch(/S1|@uti\.test/);
  expect(await eksekusiAlat("cari_satpam", JSON.stringify({ nama: "andi" }))).toContain("0 data");
  expect(await eksekusiAlat("rekam_jejak_pegawai", JSON.stringify({ entitas: "pendidikan", jenjang: "S3" }))).toContain("0 data");
  expect(await eksekusiAlat("ringkasan", "{}")).toContain("Satpam aktif per tim");
});

it("alat: parameter kosong/0 diabaikan dan enum longgar (\"tim b\" = TIM_B)", async () => {
  const hasil = await eksekusiAlat("cari_satpam", JSON.stringify({ nama: "", tim: "tim b", jabatan: "", status: "", batas: 0 }));
  expect(hasil).toContain("Budi Santoso");
  expect(await eksekusiAlat("cari_satpam", JSON.stringify({ tim: "Tim A" }))).toContain("0 data");
});

it("alat: argumen salah atau alat tak dikenal menjadi teks galat, bukan exception", async () => {
  expect(await eksekusiAlat("cari_satpam", JSON.stringify({ tim: "TIM_Z" }))).toMatch(/^Galat/);
  expect(await eksekusiAlat("rekam_jejak_pegawai", "{}")).toMatch(/^Galat/);
  expect(await eksekusiAlat("hapus_semua", "{}")).toContain("tidak ada");
  expect(ALAT.map((a) => a.function.name)).toHaveLength(7);
});

it("klien AI: kunci dikirim sebagai Bearer; galat jaringan dan status non-200 jadi pesan bisnis", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: " Halo " } }] })));
  vi.stubGlobal("fetch", fetchMock);
  expect(await tanyaAI([{ role: "user", content: "hai" }])).toBe("Halo");
  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toMatch(/\/chat\/completions$/);
  expect((init as RequestInit).headers).toMatchObject({ Authorization: `Bearer ${process.env.OPENAI_API_KEY}` });

  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));
  await expect(tanyaAI([{ role: "user", content: "hai" }])).rejects.toThrow("menolak");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
  await expect(tanyaAI([{ role: "user", content: "hai" }])).rejects.toThrow("tidak merespons");
});
