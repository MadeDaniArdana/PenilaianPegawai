// Hitung, tutup periode, dan konfigurasi terhadap PostgreSQL sungguhan.
import { beforeAll, describe, expect, it, vi } from "vitest";

const sesi = vi.hoisted(() => ({ nilai: null as null | { uid: string; sidik: string } }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/auth", () => ({ auth: async () => sesi.nilai, sidikSandi: (h: string) => h.slice(-16) }));

import { db } from "@/lib/db";
import { simpanKinerjaAction } from "@/modules/kinerja/actions";
import { simpanKinerja } from "@/modules/kinerja/service";
import { pegawaiSchema } from "@/modules/pegawai/schema";
import { tambahPegawai, ubahStatus } from "@/modules/pegawai/service";
import { aktifkanPeriode } from "@/modules/periode/service";
import { simpanKonfigurasiAction, simpanSkorAction, tutupPeriodeAction } from "@/modules/penilaian/actions";
import { nilaiPeriode } from "@/modules/penilaian/queries";
import { konfigurasiSchema, skorSchema } from "@/modules/penilaian/schema";
import { simpanKonfigurasi, simpanSkor, tutupPeriode } from "@/modules/penilaian/service";

let admin: string;
let periodeId: string;
const peg = { siti: "", budi: "", keluar: "" };
const periode = () => db.periode.findUniqueOrThrow({ where: { id: periodeId } });

const konfigurasi = {
  bobotPendidikan: "15", bobotKompetensi: "25", bobotKinerja: "40", bobotKedisiplinan: "20",
  bobotPelatihan: "5", bobotSertifikasi: "10", bobotPrestasi: "5", bobotOrganisasi: "5",
};

async function masuk(userId: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  sesi.nilai = { uid: u.id, sidik: u.passwordHash.slice(-16) };
}

beforeAll(async () => {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_tes")) throw new Error("Hanya untuk database _tes");
  const tabel = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tabel.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);

  admin = (
    await db.user.create({
      data: { email: "kp@uti.test", passwordHash: "x".repeat(40), peran: "KEPEGAWAIAN", wajibGantiSandi: false },
    })
  ).id;
  const unit = (await db.unitKerja.create({ data: { nama: "FTIK", jenis: "FAKULTAS" } })).id;
  await db.konfigurasiPenilaian.create({ data: {} });
  const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
  await db.skorReferensi.createMany({
    data: [
      { kelompok: "PENDIDIKAN" as const, kunci: "S1", skor: 80 },
      { kelompok: "PENDIDIKAN" as const, kunci: "S2", skor: 90 },
      ...Object.entries(level).flatMap(([kunci, skor]) => [
        { kelompok: "LEVEL_PELATIHAN" as const, kunci, skor },
        { kelompok: "LEVEL_SERTIFIKASI" as const, kunci, skor },
      ]),
      { kelompok: "ORGANISASI" as const, kunci: "ANGGOTA", skor: 50 },
    ],
  });
  periodeId = (
    await db.periode.create({
      data: { tahunAkademik: "2026/2027", semester: "GANJIL", mulai: new Date("2026-09-01"), selesai: new Date("2027-02-28"), aktif: true },
    })
  ).id;

  for (const [i, k] of (["siti", "budi", "keluar"] as const).entries()) {
    const d = pegawaiSchema.parse({
      nik: `N${i}`, nitk: "", nama: k, jabatan: "Staf", unitKerjaId: unit,
      mulaiKerja: "01/01/2020", email: `${k}@uti.test`, telepon: "", keterangan: "TETAP", status: "AKTIF",
    });
    peg[k] = (await tambahPegawai(d, admin)).id;
  }
  await ubahStatus(peg.keluar, "RESIGN", admin);
  await db.user.updateMany({ data: { wajibGantiSandi: false } });

  // Kasus uji acuan untuk Siti, ditambah item yang TIDAK boleh dihitung.
  const p = { pegawaiId: peg.siti, status: "DITERIMA" as const };
  await db.pendidikan.create({ data: { ...p, jenjang: "S1", jurusan: "x", institusi: "x", tahunLulus: 2018 } });
  await db.pendidikan.create({ data: { ...p, status: "MENUNGGU", jenjang: "S2", jurusan: "x", institusi: "x", tahunLulus: 2025 } });
  const latih = { ...p, nama: "x", jenis: "x", lembaga: "x", tanggalMulai: new Date("2026-03-01") };
  await db.pelatihan.createMany({
    data: [
      { ...latih, kategori: "INTERNAL", level: "LOKAL" },
      { ...latih, kategori: "EKSTERNAL", level: "LOKAL" },
      { ...latih, kategori: "EKSTERNAL", level: "NASIONAL" },
      { ...latih, kategori: "SERTIFIKASI_KOMPETENSI", level: "NASIONAL" },
      { ...latih, kategori: "EKSTERNAL", level: "INTERNASIONAL", status: "DITOLAK" },
      { ...latih, kategori: "EKSTERNAL", level: "INTERNASIONAL", status: "DRAF" },
      { ...latih, kategori: "EKSTERNAL", level: "INTERNASIONAL", tanggalMulai: new Date("2027-03-01") },
    ],
  });
  await db.organisasi.createMany({ data: Array.from({ length: 3 }, () => ({ ...p, nama: "x", peran: "ANGGOTA" as const, tahun: 2025 })) });
  await simpanKinerja(periodeId, peg.siti, { ketercapaianProgja: 100, kuesioner: 75 }, admin);
  await db.kedisiplinan.create({ data: { pegawaiId: peg.siti, periodeId, hariKerja: 20, hadirTepatWaktu: 18 } });
});

describe("perhitungan periode terbuka", () => {
  it("hanya item Diterima s.d. akhir periode: cocok dengan kasus acuan", async () => {
    const [siti] = await nilaiPeriode(await periode(), peg.siti);
    expect(siti).toMatchObject({
      nilaiPendidikan: 80, nilaiPelatihan: 230, nilaiSertifikasi: 90, nilaiOrganisasi: 150,
      // Kompetensi = (11,5 + 9 + 0 + 7,5) x 25%; total = 12 + 1,75 + 35 + 18 (rumus yang sama dengan Rekap Nilai)
      nilaiKompetensi: 7, nilaiKinerja: 87.5, nilaiKedisiplinan: 90, total: 66.75, potensi: 43.5,
      predikat: "BAIK", tingkatPotensi: "KURANG", tingkatKinerja: "SANGAT_TINGGI",
    });
  });

  it("pegawai tidak aktif tidak dinilai", async () => {
    expect((await nilaiPeriode(await periode())).map((r) => r.nama)).toEqual(["budi", "siti"]);
  });

  it("bobot yang tidak berjumlah benar ditolak", () => {
    expect(() => konfigurasiSchema.parse({ ...konfigurasi, bobotKinerja: "50" })).toThrow("harus 100");
    expect(() => konfigurasiSchema.parse({ ...konfigurasi, bobotPrestasi: "20" })).toThrow("Bobot Kompetensi");
  });

  it("bobot yang diubah Kepegawaian langsung berlaku", async () => {
    await simpanKonfigurasi(konfigurasiSchema.parse({ ...konfigurasi, bobotPelatihan: "10", bobotSertifikasi: "5" }), admin);
    expect((await nilaiPeriode(await periode(), peg.siti))[0]).toMatchObject({ nilaiPelatihan: 230, total: 67.19 }); // subtotal (23 + 4,5 + 0 + 7,5) = 35 x 25% x 25% + 12 + 35 + 18
    expect(await db.konfigurasiPenilaian.count({ where: { aktif: true } })).toBe(1);
    await simpanKonfigurasi(konfigurasiSchema.parse(konfigurasi), admin);
  });
});

describe("tutup periode", () => {
  it("ditolak dengan daftar nama bila ada pegawai aktif tanpa kinerja, tanpa menyimpan apa pun", async () => {
    await expect(tutupPeriode(periodeId, admin)).rejects.toThrow("belum diinput untuk 1 pegawai: budi.");
    expect(await db.hasilPenilaian.count()).toBe(0);
    expect((await periode()).ditutup).toBe(false);
  });

  it("pegawai tidak bisa menutup, mengisi kinerja, atau mengubah konfigurasi", async () => {
    await masuk((await db.user.findUniqueOrThrow({ where: { pegawaiId: peg.siti } })).id);
    await expect(tutupPeriodeAction(periodeId)).rejects.toThrow("NOT_FOUND");
    await expect(simpanKinerjaAction(periodeId, peg.siti, { ketercapaianProgja: "100", kuesioner: "100" })).rejects.toThrow("NOT_FOUND");
    await expect(simpanKonfigurasiAction(konfigurasi)).rejects.toThrow("NOT_FOUND");
    await expect(simpanSkorAction([])).rejects.toThrow("NOT_FOUND");
  });

  it("menyimpan hasil, snapshot konfigurasi, dan mengunci periode", async () => {
    await simpanKinerja(periodeId, peg.budi, { ketercapaianProgja: 80, kuesioner: 80 }, admin);
    // Poin di atas 999,99 harus tetap tersimpan.
    await db.pelatihan.createMany({
      data: Array.from({ length: 12 }, () => ({
        pegawaiId: peg.budi, status: "DITERIMA" as const, kategori: "EKSTERNAL" as const, level: "INTERNASIONAL" as const,
        nama: "x", jenis: "x", lembaga: "x", tanggalMulai: new Date("2026-03-01"),
      })),
    });
    await expect(tutupPeriode(periodeId, admin)).resolves.toMatchObject({ jumlah: 2 });
    expect(await periode()).toMatchObject({ ditutup: true, aktif: false });
    const h = await db.hasilPenilaian.findFirstOrThrow({ where: { pegawaiId: peg.siti } });
    expect(h.total.toNumber()).toBe(66.75);
    expect((await db.hasilPenilaian.findFirstOrThrow({ where: { pegawaiId: peg.budi } })).nilaiPelatihan.toNumber()).toBe(1200);
    expect(h.kategoriTalenta).toBe("SEDANG");
    expect(h.nilaiKedisiplinan.toNumber()).toBe(90);
    expect(h.konfigurasiSnapshot).toMatchObject({ bobot: { pelatihan: 5, kedisiplinan: 20 }, skor: { pendidikan: { S1: 80 } } });
    expect(await db.auditLog.count({ where: { aksi: "PERIODE_TUTUP" } })).toBe(1);
  });

  it("periode tertutup tidak berubah walau skor, data, atau status pegawai berubah", async () => {
    await simpanSkor(skorSchema.parse([{ kelompok: "PENDIDIKAN", kunci: "S1", skor: "10" }]), admin);
    await db.organisasi.deleteMany({});
    await ubahStatus(peg.budi, "NONAKTIF", admin);
    const rows = await nilaiPeriode(await periode());
    expect(rows.map((r) => [r.nama, r.total])).toEqual([["budi", expect.any(Number)], ["siti", 66.75]]);
    await expect(simpanKinerja(periodeId, peg.siti, { ketercapaianProgja: 0, kuesioner: 0 }, admin)).rejects.toThrow("sudah ditutup");
    await expect(tutupPeriode(periodeId, admin)).rejects.toThrow("sudah ditutup");
    await expect(aktifkanPeriode(periodeId, admin)).rejects.toThrow("sudah ditutup");
  });

  it("skor dikosongkan berarti dihapus dan tercatat", async () => {
    await simpanSkor(skorSchema.parse([{ kelompok: "PENDIDIKAN", kunci: "S2", skor: "" }]), admin);
    expect(await db.skorReferensi.count({ where: { kelompok: "PENDIDIKAN", kunci: "S2" } })).toBe(0);
    expect(await db.auditLog.count({ where: { aksi: "SKOR_UBAH" } })).toBe(2);
  });
});
