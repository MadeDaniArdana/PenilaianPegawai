// Aturan periode: tanggal, hapus, siapa yang dinilai, dan periode tertutup tidak ikut berubah.
import { beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db } from "@/lib/db";
import { simpanKinerja } from "@/modules/kinerja/service";
import { susunLaporan } from "@/modules/laporan/service";
import { daftarKinerja, itemPeriode, nilaiPeriode } from "@/modules/penilaian/queries";
import { tutupPeriode } from "@/modules/penilaian/service";
import { periodeSchema } from "@/modules/periode/schema";
import { aktifkanPeriode, buatPeriode, hapusPeriode } from "@/modules/periode/service";

let admin: string;
let unit: string;
const isi = (tahunAkademik: string, semester: string, mulai: string, selesai: string) =>
  periodeSchema.parse({ tahunAkademik, semester, mulai, selesai });
const orang = async (nama: string, mulai: string) =>
  (await db.pegawai.create({ data: { nik: nama, nama, jabatan: "Staf", unitKerjaId: unit, mulaiKerja: new Date(mulai) } })).id;

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  await db.skorReferensi.create({ data: { kelompok: "ORGANISASI", kunci: "KETUA", skor: 100 } });
  unit = (await db.unitKerja.create({ data: { nama: "FTIK", jenis: "FAKULTAS" } })).id;
});

it("tanggal harus di tahun akademik dan tidak tumpang tindih; periode kosong bisa dihapus", async () => {
  expect(() => isi("2030/2031", "GANJIL", "01/01/2001", "02/01/2001")).toThrow("2030 atau 2031");
  const a = await buatPeriode(isi("2026/2027", "GANJIL", "01/09/2026", "28/02/2027"), admin);
  await expect(buatPeriode(isi("2026/2027", "GENAP", "01/02/2027", "31/08/2027"), admin)).rejects.toThrow("tumpang tindih dengan periode 2026/2027 Ganjil");
  await hapusPeriode(a.id, admin);
  expect(await db.periode.count()).toBe(0);
  expect(await db.auditLog.count({ where: { aksi: "PERIODE_HAPUS" } })).toBe(1);
});

it("yang mulai kerja setelah periode tidak diwajibkan; periode tertutup tetap seperti saat ditutup", async () => {
  const p = await buatPeriode(isi("2025/2026", "GANJIL", "01/09/2025", "28/02/2026"), admin);
  await aktifkanPeriode(p.id, admin);
  const lama = await orang("Lama", "2020-01-01");
  await orang("Baru", "2026-06-01");
  const ketua = await db.organisasi.create({ data: { pegawaiId: lama, nama: "x", peran: "KETUA", tahun: 2025, status: "DITERIMA" } });
  await simpanKinerja(p.id, lama, { ketercapaianProgja: 80, kuesioner: 80 }, admin);
  expect((await daftarKinerja(p)).map((r) => r.nama)).toEqual(["Lama"]);
  await expect(hapusPeriode(p.id, admin)).rejects.toThrow("nilai kinerja 1 pegawai");

  await expect(tutupPeriode(p.id, admin)).resolves.toMatchObject({ jumlah: 1 });
  const tutup = await db.periode.findUniqueOrThrow({ where: { id: p.id } });
  await expect(hapusPeriode(p.id, admin)).rejects.toThrow("sudah ditutup");

  // Data berubah setelah ditutup: resign, pegawai lama baru ditambahkan, rekam jejak dihapus.
  await db.pegawai.update({ where: { id: lama }, data: { status: "RESIGN", jabatan: "Mantan" } });
  await orang("Susulan", "2019-01-01");
  const pindah = (await db.unitKerja.create({ data: { nama: "FEB", jenis: "FAKULTAS" } })).id;
  await db.pegawai.update({ where: { id: lama }, data: { unitKerjaId: pindah } });
  await db.organisasi.delete({ where: { id: ketua.id } });

  expect((await daftarKinerja(tutup)).map((r) => [r.nama, r.jabatan, r.kuesioner])).toEqual([["Lama", "Staf FTIK", "80"]]);
  expect((await nilaiPeriode(tutup)).map((r) => r.nama)).toEqual(["Lama"]);
  // Filter unit mengikuti unit saat ditutup, bukan unit sekarang.
  const baris = async (u: string) => (await susunLaporan("penilaian", { periode: p.id, unit: u })).baris.map((b) => b[1]);
  expect(await baris(unit)).toEqual(["", "Lama"]);
  expect(await baris(pindah)).toEqual([]);
  const rinci = await itemPeriode(tutup, [lama]);
  expect(rinci.salinanLengkap).toBe(true);
  expect(rinci.items.get(lama)!.organisasi).toEqual([{ peran: "KETUA" }]);
  const ekspor = await susunLaporan("kompetensi", { periode: p.id });
  expect(ekspor.matriks!.kelompok.find((k) => k.nama.startsWith("Organisasi"))!.jumlah[0]).toEqual({ jumlah: 1, nilai: 100 });
});
