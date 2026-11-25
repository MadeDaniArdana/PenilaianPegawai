// Idempoten: dijalankan tiap `docker compose up`, tidak pernah menimpa data yang sudah diubah.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { JenisUnitKerja, KelompokSkor } from "../src/generated/prisma/enums";
import { hashSandi } from "../src/lib/password";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const level = { INTERNASIONAL: 100, NASIONAL: 90, REGIONAL: 80, LOKAL: 70 };
const SKOR: Record<KelompokSkor, Record<string, number>> = {
  PENDIDIKAN: { S3: 100, S2: 90, S1: 80, D3: 70, SMA: 60 }, // D1, D2, D4 menunggu Kepegawaian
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

  // Bobot 15/45/40, plafon 300 (contoh) dan ambang 45/65/85 berasal dari default di schema.
  if ((await db.konfigurasiPenilaian.count()) === 0) await db.konfigurasiPenilaian.create({ data: {} });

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
    if (!email || !sandi || sandi.length < 10) {
      throw new Error("Isi SEED_ADMIN_EMAIL dan SEED_ADMIN_PASSWORD (minimal 10 karakter) di .env");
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
