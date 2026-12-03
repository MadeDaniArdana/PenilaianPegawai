// Dashboard Satpam: data, pendidikan (ijazah + transkrip wajib), nilai per periode, dan aturan penilaiannya.
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const folder = mkdtempSync(path.join(os.tmpdir(), "satpam-"));
process.env.UPLOAD_DIR = folder;

import { cariAkun } from "@/lib/cari-akun";
import { db } from "@/lib/db";
import { periodeSchema } from "@/modules/periode/schema";
import { buatPeriode, hapusPeriode } from "@/modules/periode/service";
import { simpanKedisiplinanSatpam, simpanKinerjaSatpam } from "@/modules/satpam/nilai-tambahan";
import { antreanValidasiSatpam, barisRekamJejakSatpam, berkasMilikSatpam, daftarSatpam, jumlahMenungguSatpam, kompetensiSatpam, nilaiSatpamPeriode, pendidikanSatpam } from "@/modules/satpam/queries";
import { kompetensiSatpamSchema, pendidikanSatpamSchema, satpamSchema } from "@/modules/satpam/schema";
import { hapusKompetensi, hapusPendidikan, hapusSatpam, putuskanSatpam, resetAkunSatpam, simpanKompetensi, simpanNilai, simpanPendidikan, tambahSatpam, ubahSatpam, ubahStatusSatpam } from "@/modules/satpam/service";

let admin: string;
let periodeId: string;
const pdf = (nama: string) => new File(["%PDF-1.4 contoh"], nama, { type: "application/pdf" });
const data = (nik: string, ubah: Record<string, string> = {}) =>
  satpamSchema.parse({ nik, nama: `Satpam ${nik}`, jabatan: "ANGGOTA", tim: "TIM_A", mulaiKerja: "01/02/2020", email: `${nik}@uti.test`, telepon: "", status: "AKTIF", ...ubah });
const berkasDiDisk = () => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  admin = (await db.user.create({ data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  periodeId = (await buatPeriode(periodeSchema.parse({ tahunAkademik: "2026/2027", semester: "GANJIL", mulai: "01/09/2026", selesai: "28/02/2027" }), admin)).id;
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

it("data satpam: NIK unik dan tidak bisa diubah; email wajib; satpam tidak punya NITK atau keterangan", async () => {
  expect(() => data("A1", { email: "" })).toThrow();
  expect(() => satpamSchema.parse({ ...data("A1"), tim: "TIM_Z" })).toThrow();
  const s = await tambahSatpam(data("A1", { jabatan: "PJ_WILAYAH", tim: "TIM_B" }), admin);
  await expect(tambahSatpam(data("A1"), admin)).rejects.toThrow("sudah dipakai");
  await expect(ubahSatpam(s.id, data("A2"), admin)).rejects.toThrow("NIK tidak dapat diubah");
  await ubahSatpam(s.id, data("A1", { nama: "Nama Baru", tim: "TIM_C" }), admin);
  expect(await daftarSatpam({ tim: "TIM_C" })).toMatchObject([{ nik: "A1", nama: "Nama Baru", jabatan: "ANGGOTA" }]);
  expect(await daftarSatpam({ q: "tidak ada" })).toEqual([]);
  expect(Object.keys((await daftarSatpam())[0])).not.toContain("nitk");
  expect(await db.auditLog.count({ where: { aksi: { startsWith: "SATPAM_" } } })).toBe(2);
});

it("pendidikan: ijazah dan transkrip sama-sama wajib; ganti berkas membuang yang lama", async () => {
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "A1" } });
  const d = pendidikanSatpamSchema.parse({ jenjang: "S1", jurusan: "Informatika", institusi: "UTI", tahunLulus: "2018" });
  await expect(simpanPendidikan(s.id, null, d, { ijazah: null, transkrip: pdf("t.pdf") }, admin)).rejects.toThrow("Ijazah wajib");
  await expect(simpanPendidikan(s.id, null, d, { ijazah: pdf("i.pdf"), transkrip: null }, admin)).rejects.toThrow("Transkrip wajib");
  expect(berkasDiDisk()).toBe(0);

  const p = await simpanPendidikan(s.id, null, d, { ijazah: pdf("i.pdf"), transkrip: pdf("t.pdf") }, admin);
  expect(berkasDiDisk()).toBe(2);
  expect((await pendidikanSatpam()).map((x) => [x.nik, x.jenjang, !!x.ijazah, !!x.transkrip])).toEqual([["A1", "S1", true, true]]);

  // Ubah data tanpa berkas baru: berkas lama tetap. Ganti ijazah: yang lama dibuang.
  await simpanPendidikan(s.id, p.id, { ...d, jurusan: "Sistem Informasi" }, { ijazah: null, transkrip: null }, admin);
  expect(berkasDiDisk()).toBe(2);
  await simpanPendidikan(s.id, p.id, d, { ijazah: pdf("baru.pdf"), transkrip: null }, admin);
  expect(berkasDiDisk()).toBe(2);
  await hapusPendidikan(p.id, admin);
  expect(berkasDiDisk()).toBe(0);
  expect(await db.berkas.count()).toBe(0);
});

it("rekam jejak kompetensi: bukti opsional; satu jenis boleh banyak data; tampil di tabel seperti rekam jejak pegawai", async () => {
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "A1" } });
  const k = (jenis: string, keterangan: string) => kompetensiSatpamSchema.parse({ jenis, keterangan });
  expect(() => k("", "x")).toThrow();
  expect(() => k("DRIVER", "  ")).toThrow();

  // Tanpa bukti: boleh. Dengan bukti (SIM C): berkas tersimpan.
  const tanpa = await simpanKompetensi(s.id, null, k("AZAN", "Muazin masjid kampus"), null, admin);
  const sim = await simpanKompetensi(s.id, null, k("DRIVER", "SIM C, bisa mengemudi mobil"), pdf("sim.pdf"), admin);
  await simpanKompetensi(s.id, null, k("DRIVER", "SIM A"), null, admin);
  expect(berkasDiDisk()).toBe(1);

  // Urutan: nama, lalu jenis menurut urutan enum (Driver sebelum Azan), lalu waktu input.
  expect((await kompetensiSatpam()).map((x) => [x.jenis, !!x.bukti])).toEqual([["DRIVER", true], ["DRIVER", false], ["AZAN", false]]);

  const [baris] = await barisRekamJejakSatpam({});
  // Isi: jurusan, asal sekolah, lalu Tes Fisik, Bela Diri, Driver, Azan, Kelistrikan.
  expect(baris.isi.slice(2)).toEqual(["-", "-", "1. SIM C, bisa mengemudi mobil (ada bukti)\n2. SIM A", "1. Muazin masjid kampus", "-"]);

  // Ubah tanpa berkas baru: bukti lama tetap. Ganti bukti: yang lama dibuang. Hapus: berkas ikut hilang.
  await simpanKompetensi(s.id, sim.id, k("DRIVER", "SIM C dan SIM A"), null, admin);
  expect(berkasDiDisk()).toBe(1);
  await simpanKompetensi(s.id, sim.id, k("DRIVER", "SIM C dan SIM A"), pdf("baru.pdf"), admin);
  expect(berkasDiDisk()).toBe(1);
  await hapusKompetensi(sim.id, admin);
  await hapusKompetensi(tanpa.id, admin);
  expect(berkasDiDisk()).toBe(0);
  expect(await db.berkas.count()).toBe(0);
  expect(await barisRekamJejakSatpam({ q: "tidak ada" })).toEqual([]);
});

it("nilai: tes fisik, bela diri, dan lainnya disimpan per bagian; total = rata-rata lima komponen", async () => {
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "A1" } });
  expect((await nilaiSatpamPeriode(periodeId))[0]).toMatchObject({ ada: false, total: 0 });

  await simpanNilai(s.id, periodeId, "fisik", { lari20m: "2,8", wallSit: "130", illinois: "15", pushUp: "45", sitUp: "35", bleep: "41" }, admin);
  await simpanNilai(s.id, periodeId, "beladiri", { sabuk: "HITAM", sertifikatKarate: "YA" }, admin);
  await simpanNilai(s.id, periodeId, "lainnya", { driver: "YA", adzan: "YA", kelistrikan: "TIDAK" }, admin);
  const [r] = await nilaiSatpamPeriode(periodeId);
  // semua tes poin 5 = 30 poin -> skor 100; bela diri 100, driver 100, adzan 100, kelistrikan 0 -> total 80
  expect(r).toMatchObject({ ada: true, beladiri: 100, driver: 100, adzan: 100, kelistrikan: 0, kompetensi: 96, kompetensiBobot: 24, sertifikatKarate: true });
  expect(r.fisik).toMatchObject({ skor: 100, totalPoin: 30, kategori: "Sangat Baik", terisi: 6 });

  // Kinerja dan Kedisiplinan satpam: bobot yang sama dengan tendik (kinerja 40%, kedisiplinan 20%).
  await simpanKinerjaSatpam(periodeId, s.id, { ketercapaianProgja: 80, kuesioner: 80 }, admin);
  await simpanKedisiplinanSatpam(periodeId, s.id, { hariKerja: 20, hadirTepatWaktu: 18, terlambat: 1, tidakHadir: 1 }, admin);
  const [t] = await nilaiSatpamPeriode(periodeId);
  expect(t).toMatchObject({ adaKinerja: true, kinerja: 80, kinerjaBobot: 32, kedisiplinan: 90, kedisiplinanBobot: 18 });
  expect(t.total).toBeCloseTo(t.pendidikanBobot + 24 + 32 + 18, 2);

  // Mengisi satu bagian tidak menghapus bagian lain.
  await simpanNilai(s.id, periodeId, "fisik", { lari20m: "5", wallSit: "", illinois: "", pushUp: "", sitUp: "", bleep: "" }, admin);
  const [lagi] = await nilaiSatpamPeriode(periodeId);
  // Hanya sprint yang terisi (5 detik = poin 1): 1 poin -> skor 3,33; tes lain dihitung 0.
  expect(lagi.fisik).toMatchObject({ totalPoin: 1, skor: 3.33, terisi: 1, kategori: "Kurang Sekali" });
  expect(lagi).toMatchObject({ beladiri: 100, driver: 100 });

  await expect(simpanNilai(s.id, periodeId, "fisik", { lari20m: "abc", wallSit: "", illinois: "", pushUp: "", sitUp: "", bleep: "" }, admin)).rejects.toThrow();
  await expect(simpanNilai(s.id, periodeId, "fisik", { lari20m: "", wallSit: "", illinois: "", pushUp: "1,5", sitUp: "", bleep: "" }, admin)).rejects.toThrow();
});

it("periode yang sudah berisi nilai satpam tidak bisa dihapus; periode Ganjil/Genap tidak menerima nilai", async () => {
  await expect(hapusPeriode(periodeId, admin)).rejects.toThrow("nilai 1 satpam");
  const genap = await buatPeriode(periodeSchema.parse({ tahunAkademik: "2026/2027", semester: "GENAP", mulai: "01/03/2027", selesai: "31/08/2027" }), admin);
  const tahunan = await db.periode.findFirstOrThrow({ where: { semester: "GANJIL_GENAP" } });
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "A1" } });
  await expect(simpanNilai(s.id, tahunan.id, "lainnya", { driver: "YA", adzan: "YA", kelistrikan: "YA" }, admin)).rejects.toThrow("per semester");
  await hapusPeriode(genap.id, admin);
});

it("satpam nonaktif dan yang dihapus tidak ikut dinilai", async () => {
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "A1" } });
  await ubahStatusSatpam(s.id, "NONAKTIF", admin);
  expect(await nilaiSatpamPeriode(periodeId)).toEqual([]);
  await ubahStatusSatpam(s.id, "AKTIF", admin);
  expect(await nilaiSatpamPeriode(periodeId)).toHaveLength(1);
  await hapusSatpam(s.id, admin);
  expect(await daftarSatpam()).toEqual([]);
  expect(await nilaiSatpamPeriode(periodeId)).toEqual([]);
});

it("akun satpam: dibuat otomatis, login dengan NIK, NIK tidak boleh kembar dengan pegawai", async () => {
  const s = await tambahSatpam(data("B1"), admin);
  expect(s.sandi.length).toBeGreaterThan(7);
  const akun = await db.user.findUniqueOrThrow({ where: { satpamId: s.id } });
  expect(akun).toMatchObject({ peran: "SATPAM", wajibGantiSandi: true, aktif: true });
  expect((await cariAkun("B1"))?.id).toBe(akun.id);
  await ubahStatusSatpam(s.id, "NONAKTIF", admin);
  expect((await db.user.findUniqueOrThrow({ where: { id: akun.id } })).aktif).toBe(false);
  await ubahStatusSatpam(s.id, "AKTIF", admin);
  const lama = akun.passwordHash;
  const reset = await resetAkunSatpam(s.id, admin);
  expect(reset.nik).toBe("B1");
  expect((await db.user.findUniqueOrThrow({ where: { id: akun.id } })).passwordHash).not.toBe(lama);
  const unit = await db.unitKerja.create({ data: { nama: "Unit Uji", jenis: "LEMBAGA" } });
  await db.pegawai.create({ data: { nik: "P9", nama: "Pegawai", jabatan: "Staff", unitKerjaId: unit.id, mulaiKerja: new Date("2020-01-01") } });
  await expect(tambahSatpam(data("P9", { email: "p9b@uti.test" }), admin)).rejects.toThrow(/sudah dipakai/);
});

it("validasi: data dari satpam MENUNGGU lalu diputuskan Kepegawaian; Kepegawaian langsung DITERIMA; Tes Fisik terlarang untuk satpam", async () => {
  const s = await db.satpam.findUniqueOrThrow({ where: { nik: "B1" } });
  const akun = await db.user.findUniqueOrThrow({ where: { satpamId: s.id } });
  const k = (jenis: string, keterangan: string) => kompetensiSatpamSchema.parse({ jenis, keterangan });

  await expect(simpanKompetensi(s.id, null, k("TES_FISIK", "x"), null, akun.id, "SATPAM")).rejects.toThrow();
  const sendiri = await simpanKompetensi(s.id, null, k("DRIVER", "SIM C"), null, akun.id, "SATPAM");
  const dariAdmin = await simpanKompetensi(s.id, null, k("AZAN", "Muazin"), null, admin);
  expect(await db.kompetensiSatpam.findUniqueOrThrow({ where: { id: sendiri.id } })).toMatchObject({ status: "MENUNGGU" });
  expect(await db.kompetensiSatpam.findUniqueOrThrow({ where: { id: dariAdmin.id } })).toMatchObject({ status: "DITERIMA" });
  expect(await jumlahMenungguSatpam()).toBe(1);
  expect((await antreanValidasiSatpam()).map((a) => a.id)).toEqual([sendiri.id]);
  expect(await db.notifikasi.count({ where: { tautan: { contains: sendiri.id } } })).toBeGreaterThan(0);

  // Belum diterima: tidak masuk rekam jejak.
  const [baris] = await barisRekamJejakSatpam({ q: "B1" });
  expect(baris.isi.join("|")).not.toContain("SIM C");

  await expect(putuskanSatpam("kompetensi", sendiri.id, "tolak", " ", admin)).rejects.toThrow("Catatan");
  await putuskanSatpam("kompetensi", sendiri.id, "tolak", "Bukti kurang jelas", admin);
  expect(await db.kompetensiSatpam.findUniqueOrThrow({ where: { id: sendiri.id } })).toMatchObject({ status: "DITOLAK", catatanValidasi: "Bukti kurang jelas" });
  // Ditolak boleh diperbaiki lalu kembali MENUNGGU; diterima terkunci bagi satpam.
  await simpanKompetensi(s.id, sendiri.id, k("DRIVER", "SIM C dan SIM A"), null, akun.id, "SATPAM");
  await putuskanSatpam("kompetensi", sendiri.id, "terima", "", admin);
  await expect(simpanKompetensi(s.id, sendiri.id, k("DRIVER", "ubah"), null, akun.id, "SATPAM")).rejects.toThrow();
  await expect(hapusKompetensi(sendiri.id, akun.id, "SATPAM", s.id)).rejects.toThrow();
  await expect(putuskanSatpam("kompetensi", sendiri.id, "terima", "", admin)).rejects.toThrow("tidak sedang menunggu");
  expect((await barisRekamJejakSatpam({ q: "B1" }))[0].isi.join("|")).toContain("SIM C dan SIM A");

  // Kepemilikan: satpam lain tidak bisa mengubah/menghapus data ini.
  const lain = await tambahSatpam(data("B2"), admin);
  const ditolak = await simpanKompetensi(s.id, null, k("AZAN", "lagi"), null, akun.id, "SATPAM");
  await expect(hapusKompetensi(ditolak.id, "u", "SATPAM", lain.id)).rejects.toThrow();
  expect(await berkasMilikSatpam("00000000-0000-4000-8000-000000000000", s.id)).toBe(false);
});

it("ekspor satpam: semua menu bisa dibuat PDF dan Excel; rekap berformat sama dengan tendik", async () => {
  const { susunLaporan } = await import("@/modules/laporan/service");
  const { buatExcel } = await import("@/lib/export/excel");
  const { buatPdf } = await import("@/lib/export/pdf/kop");
  for (const j of ["satpam", "satpam-pendidikan", "satpam-rekam-jejak", "satpam-kinerja", "satpam-kedisiplinan", "satpam-kompetensi", "satpam-rekap", "satpam-penilaian"] as const) {
    const l = await susunLaporan(j, {});
    expect((await buatExcel(l)).length, j).toBeGreaterThan(0);
    expect((await buatPdf(l)).subarray(0, 4).toString(), j).toBe("%PDF");
  }
  const rekap = await susunLaporan("satpam-rekap", {});
  expect(rekap.seksi![0].kolom.map((c) => c.label).slice(0, 4)).toEqual(["No", "Nama Satpam", "Jabatan", "Unit Kerja"]);
  expect(rekap.seksi![0].kolom.map((c) => c.grup).filter(Boolean)).toContain("Kedisiplinan");
}, 120_000);

it("konfigurasi satpam terpisah: bobot kompetensi dan skor karate bisa diubah, total harus 100", async () => {
  const { konfigSatpamSchema, skorSatpamSchema } = await import("@/modules/satpam/konfigurasi-schema");
  const { simpanKonfigSatpam, simpanSkorSatpam } = await import("@/modules/satpam/konfigurasi-service");
  const dasar = { bobotPendidikan: "15", bobotKinerja: "40", bobotKedisiplinan: "20", bobotTesFisik: "10", bobotBelaDiri: "10", bobotDriver: "2", bobotAzan: "2", bobotKelistrikan: "1" };
  expect(() => konfigSatpamSchema.parse({ ...dasar, bobotKinerja: "50" })).toThrow("harus 100");
  const s = await db.satpam.create({ data: { nik: "K1", nama: "Konfig", jabatan: "ANGGOTA", tim: "TIM_A", mulaiKerja: new Date("2020-01-01"), email: "k@x.test" } });
  await simpanNilai(s.id, periodeId, "fisik", { lari20m: "2,8", wallSit: "130", illinois: "15", pushUp: "45", sitUp: "35", bleep: "41" }, admin);
  await simpanNilai(s.id, periodeId, "beladiri", { sabuk: "HITAM", sertifikatKarate: "YA" }, admin);
  await simpanNilai(s.id, periodeId, "lainnya", { driver: "YA", adzan: "YA", kelistrikan: "TIDAK" }, admin);
  const ambil = async () => (await nilaiSatpamPeriode(periodeId)).find((x) => x.satpamId === s.id)!;
  expect((await ambil()).kompetensi).toBe(96); // bobot bawaan 10/10/2/2/1

  await simpanKonfigSatpam(konfigSatpamSchema.parse({ ...dasar, bobotTesFisik: "5", bobotBelaDiri: "5", bobotDriver: "5", bobotAzan: "5", bobotKelistrikan: "5" }), admin);
  await simpanSkorSatpam(skorSatpamSchema.parse([{ kelompok: "BELA_DIRI", kunci: "HITAM", skor: "90" }]), admin);
  expect(await ambil()).toMatchObject({ beladiri: 90, kompetensi: 78, bobot: { kompetensi: 25, tesFisik: 5 } }); // (100 + 90 + 100 + 100 + 0) / 5
});
