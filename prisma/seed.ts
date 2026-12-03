// Idempoten: dijalankan tiap `docker compose up`, tidak pernah menimpa data yang sudah diubah.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { JenisUnitKerja, KelompokSkor } from "../src/generated/prisma/enums";
import { hashSandi } from "../src/lib/password";
import { MIN_SANDI } from "../src/modules/akun/schema";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
const SKOR: Record<KelompokSkor, Record<string, number>> = {
  PENDIDIKAN: { S3: 100, S2: 90, S1: 80, D3: 70, SMA: 60 },
  LEVEL_PELATIHAN: level,
  LEVEL_SERTIFIKASI: level,
  PRESTASI: {
    "INTERNASIONAL:JUARA": 100, "INTERNASIONAL:PESERTA": 90,
    "NASIONAL:JUARA": 80, "NASIONAL:PESERTA": 70,
    "REGIONAL:JUARA": 60, "REGIONAL:PESERTA": 50,
    "LOKAL:JUARA": 40, "LOKAL:PESERTA": 30,
  },
  ORGANISASI: { KETUA: 100, WAKIL: 90, SEKRETARIS: 80, BENDAHARA: 70, KOORDINATOR: 60, ANGGOTA: 50 },
};

// Usulan klasifikasi, dapat diubah di Konfigurasi > Unit Kerja.
const UNIT: Record<JenisUnitKerja, string[]> = {
  FAKULTAS: ["FTIK", "FEB", "FSIP"],
  BIRO_BAGIAN: [
    "BAAK", "Kepegawaian", "Keuangan", "Humas dan Marketing", "Administrasi dan Kesekretariatan",
    "Kerumahtanggaan", "Kemahasiswaan", "Magister dan Kelas Karyawan", "Pelatihan Combased dan PKL",
  ],
  LEMBAGA: ["LPM", "LPPM"],
  UPT_PUSAT: ["PusTik", "Perpustakaan"],
  PIMPINAN: ["Wakil Rektor", "Wakil Rektor I", "Wakil Rektor IV"],
};

async function main() {
  await db.skorReferensi.createMany({
    data: Object.entries(SKOR).flatMap(([kelompok, isi]) =>
      Object.entries(isi).map(([kunci, skor]) => ({ kelompok: kelompok as KelompokSkor, kunci, skor })),
    ),
    skipDuplicates: true,
  });

  // Bobot 15/25/40/20 (pendidikan/kompetensi/kinerja/kedisiplinan), plafon 300 (contoh) dan ambang 45/65/85 berasal dari default di schema.
  if ((await db.konfigurasiPenilaian.count()) === 0) await db.konfigurasiPenilaian.create({ data: {} });
  // Satpam: bobot kompetensi 10/10/2/2/1 dan skor karate dari bawaan schema/migrasi; skor ditambah bila kosong.
  if ((await db.konfigurasiSatpam.count()) === 0) await db.konfigurasiSatpam.create({ data: {} });
  if ((await db.skorSatpam.count()) === 0) {
    await db.skorSatpam.createMany({
      data: [
        ...Object.entries(SKOR.PENDIDIKAN).map(([kunci, skor]) => ({ kelompok: "PENDIDIKAN", kunci, skor })),
        ...Object.entries({ HITAM: 100, COKLAT: 90, BIRU: 80, HIJAU: 70, KUNING: 60, PUTIH: 50 }).map(([kunci, skor]) => ({ kelompok: "BELA_DIRI", kunci, skor })),
      ],
    });
  }

  if ((await db.unitKerja.count()) === 0) {
    await db.unitKerja.createMany({
      data: Object.entries(UNIT).flatMap(([jenis, daftar]) =>
        daftar.map((nama) => ({ nama, jenis: jenis as JenisUnitKerja })),
      ),
    });
  }

  if ((await db.periode.count()) === 0) {
    await db.periode.create({
      data: {
        tahunAkademik: "2026/2027",
        semester: "GANJIL",
        mulai: new Date("2026-09-01"),
        selesai: new Date("2027-02-28"),
        aktif: true,
      },
    });
  }

  if ((await db.user.count({ where: { peran: "KEPEGAWAIAN" } })) === 0) {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const sandi = process.env.SEED_ADMIN_PASSWORD;
    if (!email || !sandi || sandi.length < MIN_SANDI) {
      throw new Error(`Isi SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD (minimal ${MIN_SANDI} karakter) di .env`);
    }
    await db.user.create({ data: { email, passwordHash: await hashSandi(sandi), peran: "KEPEGAWAIAN" } });
    console.log("Akun Kepegawaian awal dibuat.");
  }
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
