// Aturan periode: tanggal, hapus, siapa yang dinilai, dan periode tertutup tidak ikut berubah.
import { beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { db } from "@/lib/db";
import { simpanKinerja } from "@/modules/kinerja/service";
import { susunLaporan } from "@/modules/laporan/service";
import { daftarKinerja, itemPeriode, nilaiPeriode } from "@/modules/penilaian/queries";
import { buatExcel } from "@/lib/export/excel";
import { buatPdf } from "@/lib/export/pdf/kop";
import { angka } from "@/modules/penilaian/label";
import { rekapNilai } from "@/modules/penilaian/rekap";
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

it("Ganjil dan Genap lengkap membuat periode Ganjil/Genap otomatis; ikut hilang bila salah satunya dihapus", async () => {
  const g = await buatPeriode(isi("2040/2041", "GANJIL", "01/09/2040", "31/12/2040"), admin);
  expect(await db.periode.count({ where: { semester: "GANJIL_GENAP" } })).toBe(0);
  const n = await buatPeriode(isi("2040/2041", "GENAP", "01/01/2041", "31/08/2041"), admin);
  const t = await db.periode.findFirstOrThrow({ where: { tahunAkademik: "2040/2041", semester: "GANJIL_GENAP" } });
  expect([t.mulai.toISOString().slice(0, 10), t.selesai.toISOString().slice(0, 10)]).toEqual(["2040-09-01", "2041-08-31"]);
  await hapusPeriode(n.id, admin);
  await hapusPeriode(g.id, admin);
  expect(await db.periode.count({ where: { tahunAkademik: "2040/2041" } })).toBe(0);
});

it("periode Ganjil/Genap = rata-rata Ganjil dan Genap per pegawai, tidak bisa diaktifkan atau diedit", async () => {
  const g = await buatPeriode(isi("2050/2051", "GANJIL", "01/09/2050", "31/12/2050"), admin);
  const n = await buatPeriode(isi("2050/2051", "GENAP", "01/01/2051", "31/08/2051"), admin);
  const t = await db.periode.findFirstOrThrow({ where: { tahunAkademik: "2050/2051", semester: "GANJIL_GENAP" } });
  await expect(aktifkanPeriode(t.id, admin)).rejects.toThrow("tidak diaktifkan");
  await expect(hapusPeriode(t.id, admin)).rejects.toThrow("ikut terhapus");

  const a = await orang("Rata", "2000-01-01");
  await simpanKinerja(g.id, a, { ketercapaianProgja: 60, kuesioner: 60 }, admin);
  await simpanKinerja(n.id, a, { ketercapaianProgja: 80, kuesioner: 80 }, admin);
  // Periode tahunan: tabel utama tetap per semester; ringkasan per tendik di tabel kedua.
  const tahunan = await rekapNilai({ periodeId: t.id });
  expect(tahunan.tahunan).toBe("2050/2051");
  expect(tahunan.baris.map((r) => r.semester)).toEqual(["Ganjil", "Genap"]);
  const [satu, dua] = tahunan.baris;
  // Rumus Rekap Nilai dan mesin penilaian (Beranda, Talent Pool, penutupan) sama.
  expect(satu.total).toBeCloseTo((await nilaiPeriode(g))[0].total, 2);
  expect(tahunan.ringkasan).toHaveLength(1);
  expect(tahunan.ringkasan[0]).toMatchObject({ nama: "Rata", ganjil: satu.total, genap: dua.total });
  expect(tahunan.ringkasan[0].jumlah).toBeCloseTo(satu.total + dua.total, 2);
  expect(tahunan.ringkasan[0].rata).toBeCloseTo((satu.total + dua.total) / 2, 2);
  expect((await rekapNilai({ periodeId: g.id })).tahunan).toBeNull();
  // Periode tahunan di Beranda: nilai rata-rata dua semester per pegawai.
  const nilaiTahun = await nilaiPeriode(t);
  expect(nilaiTahun).toHaveLength(1);
  const [totalG, totalN] = [(await nilaiPeriode(g))[0].total, (await nilaiPeriode(n))[0].total];
  expect(nilaiTahun[0].total).toBeCloseTo((totalG + totalN) / 2, 2);
  expect(nilaiTahun[0].adaKinerja).toBe(true);
  // Semua periode: tiap baris hanya sekali (kunci unik), tanpa tabel tahunan.
  const semua = await rekapNilai({});
  expect(new Set(semua.baris.map((r) => r.kunci)).size).toBe(semua.baris.length);
  expect(semua.tahunan).toBeNull();
  // Rekap: satu bagian per semester + satu bagian gabungan (rata-rata setahun).
  const laporan = await susunLaporan("rekap", { periode: t.id });
  expect(laporan.seksi).toHaveLength(3);
  expect(laporan.seksi![0].subjudul).toBe("Semester Ganjil TA.2050/2051");
  expect(laporan.seksi![0].kolom).toHaveLength(14);
  const gab = laporan.seksi![2];
  expect(gab.subjudul).toBe("Semester Ganjil dan Genap TA.2050/2051 (Rata-rata)");
  expect(gab.baris[0].slice(0, 5)).toEqual(["1", "Rata", gab.baris[0][2], gab.baris[0][3], angka(satu.total)]);
  expect(gab.baris[0][5]).toBe(angka(dua.total));
  expect((await buatPdf(laporan)).subarray(0, 4).toString()).toBe("%PDF");
  expect((await buatExcel(laporan)).length).toBeGreaterThan(0);
  expect((await susunLaporan("rekap", { periode: g.id })).seksi).toHaveLength(1);

  // Evaluasi = Rekap Nilai + kolom Kategori.
  const lapEv = await susunLaporan("penilaian", { periode: t.id });
  expect(lapEv.seksi![0].kolom.map((k) => k.label).slice(0, -1)).toEqual(laporan.seksi![0].kolom.map((k) => k.label));
  expect(lapEv.seksi![0].kolom.at(-1)?.label).toBe("Kategori");
  expect(lapEv.seksi![2].baris[0].at(-1)).toMatch(/^Potensi .+ \/ Kinerja .+$/);
  expect((await buatPdf(lapEv)).subarray(0, 4).toString()).toBe("%PDF");
  expect((await buatExcel(lapEv)).length).toBeGreaterThan(0);

  // Bersihkan agar tes berikutnya tidak melihat pegawai dan periode ini.
  await db.kinerja.deleteMany({});
  await db.pegawai.delete({ where: { id: a } });
  await hapusPeriode(n.id, admin);
  await hapusPeriode(g.id, admin);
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
  const baris = async (u: string) => (await susunLaporan("penilaian", { periode: p.id, unit: u })).seksi!.flatMap((sk) => sk.baris.map((b) => b[1]));
  expect(await baris(unit)).toEqual(["Lama"]);
  expect(await baris(pindah)).toEqual([]);
  const rinci = await itemPeriode(tutup, [lama]);
  expect(rinci.salinanLengkap).toBe(true);
  expect(rinci.items.get(lama)!.organisasi).toEqual([{ peran: "KETUA" }]);
  const ekspor = await susunLaporan("kompetensi", { periode: p.id });
  expect(ekspor.matriks!.kelompok.find((k) => k.nama.startsWith("Organisasi"))!.jumlah[0]).toEqual({ jumlah: 1, nilai: 100 });
});
