-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('KEPEGAWAIAN', 'PEGAWAI');

-- CreateEnum
CREATE TYPE "StatusPegawai" AS ENUM ('AKTIF', 'NONAKTIF', 'RESIGN');

-- CreateEnum
CREATE TYPE "JenisUnitKerja" AS ENUM ('FAKULTAS', 'BIRO_BAGIAN', 'LEMBAGA', 'UPT_PUSAT', 'PIMPINAN');

-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('GANJIL', 'GENAP');

-- CreateEnum
CREATE TYPE "JenjangPendidikan" AS ENUM ('SMA', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3');

-- CreateEnum
CREATE TYPE "KategoriPelatihan" AS ENUM ('INTERNAL', 'EKSTERNAL', 'SERTIFIKASI_KOMPETENSI');

-- CreateEnum
CREATE TYPE "LevelKegiatan" AS ENUM ('LOKAL', 'REGIONAL', 'NASIONAL', 'INTERNASIONAL');

-- CreateEnum
CREATE TYPE "HasilPrestasi" AS ENUM ('JUARA', 'PESERTA');

-- CreateEnum
CREATE TYPE "PeranOrganisasi" AS ENUM ('KETUA', 'WAKIL', 'SEKRETARIS', 'BENDAHARA', 'KOORDINATOR', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "StatusValidasi" AS ENUM ('DRAF', 'MENUNGGU', 'DITERIMA', 'DITOLAK');

-- CreateEnum
CREATE TYPE "JenisItem" AS ENUM ('PENDIDIKAN', 'PELATIHAN', 'PRESTASI', 'ORGANISASI');

-- CreateEnum
CREATE TYPE "KelompokSkor" AS ENUM ('PENDIDIKAN', 'LEVEL_PELATIHAN', 'LEVEL_SERTIFIKASI', 'PRESTASI', 'ORGANISASI');

-- CreateEnum
CREATE TYPE "Predikat" AS ENUM ('KURANG_BAIK', 'CUKUP_BAIK', 'BAIK', 'SANGAT_BAIK');

-- CreateEnum
CREATE TYPE "TingkatPotensi" AS ENUM ('KURANG', 'CUKUP', 'BAIK', 'SANGAT_BAIK');

-- CreateEnum
CREATE TYPE "TingkatKinerja" AS ENUM ('RENDAH', 'SEDANG', 'TINGGI', 'SANGAT_TINGGI');

-- CreateEnum
CREATE TYPE "KategoriTalenta" AS ENUM ('SANGAT_RENDAH', 'RENDAH', 'SEDANG', 'TINGGI', 'SANGAT_TINGGI');

-- CreateEnum
CREATE TYPE "JenisRencana" AS ENUM ('PENDIDIKAN', 'PELATIHAN', 'SERTIFIKASI');

-- CreateTable
CREATE TABLE "unit_kerja" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" "JenisUnitKerja" NOT NULL,

    CONSTRAINT "unit_kerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pegawai" (
    "id" TEXT NOT NULL,
    "nik" TEXT NOT NULL,
    "nitk" TEXT,
    "nama" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,
    "unitKerjaId" TEXT NOT NULL,
    "mulaiKerja" DATE NOT NULL,
    "email" TEXT NOT NULL,
    "status" "StatusPegawai" NOT NULL DEFAULT 'AKTIF',
    "tanggalResign" DATE,
    "dihapusPada" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pegawai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_unit_kerja" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "unitKerjaId" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE,

    CONSTRAINT "riwayat_unit_kerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengguna" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "peran" "Peran" NOT NULL,
    "wajibGantiSandi" BOOLEAN NOT NULL DEFAULT true,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "terakhirLogin" TIMESTAMP(3),
    "pegawaiId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "berkas" (
    "id" TEXT NOT NULL,
    "namaAsli" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "sha256" TEXT,
    "diunggahOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "berkas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pendidikan" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "jenjang" "JenjangPendidikan" NOT NULL,
    "jurusan" TEXT NOT NULL,
    "institusi" TEXT NOT NULL,
    "tahunLulus" INTEGER NOT NULL,
    "berkasId" TEXT,
    "status" "StatusValidasi" NOT NULL DEFAULT 'DRAF',
    "diajukanPada" TIMESTAMP(3),
    "divalidasiOlehId" TEXT,
    "divalidasiPada" TIMESTAMP(3),
    "catatanValidasi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pendidikan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pelatihan" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "kategori" "KategoriPelatihan" NOT NULL,
    "nama" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "lembaga" TEXT NOT NULL,
    "level" "LevelKegiatan" NOT NULL,
    "tanggalMulai" DATE NOT NULL,
    "tanggalSelesai" DATE,
    "berkasId" TEXT,
    "status" "StatusValidasi" NOT NULL DEFAULT 'DRAF',
    "diajukanPada" TIMESTAMP(3),
    "divalidasiOlehId" TEXT,
    "divalidasiPada" TIMESTAMP(3),
    "catatanValidasi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pelatihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prestasi" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "level" "LevelKegiatan" NOT NULL,
    "hasil" "HasilPrestasi" NOT NULL,
    "tahun" INTEGER NOT NULL,
    "berkasId" TEXT,
    "status" "StatusValidasi" NOT NULL DEFAULT 'DRAF',
    "diajukanPada" TIMESTAMP(3),
    "divalidasiOlehId" TEXT,
    "divalidasiPada" TIMESTAMP(3),
    "catatanValidasi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prestasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisasi" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "peran" "PeranOrganisasi" NOT NULL,
    "tahun" INTEGER NOT NULL,
    "berkasId" TEXT,
    "status" "StatusValidasi" NOT NULL DEFAULT 'DRAF',
    "diajukanPada" TIMESTAMP(3),
    "divalidasiOlehId" TEXT,
    "divalidasiPada" TIMESTAMP(3),
    "catatanValidasi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organisasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_validasi" (
    "id" TEXT NOT NULL,
    "jenisItem" "JenisItem" NOT NULL,
    "itemId" TEXT NOT NULL,
    "status" "StatusValidasi" NOT NULL,
    "catatan" TEXT,
    "validatorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riwayat_validasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periode" (
    "id" TEXT NOT NULL,
    "tahunAkademik" TEXT NOT NULL,
    "semester" "Semester" NOT NULL,
    "mulai" DATE NOT NULL,
    "selesai" DATE NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT false,
    "ditutup" BOOLEAN NOT NULL DEFAULT false,
    "ditutupPada" TIMESTAMP(3),

    CONSTRAINT "periode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kinerja" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "ketercapaianProgja" DECIMAL(5,2) NOT NULL,
    "kuesioner" DECIMAL(5,2) NOT NULL,
    "catatan" TEXT,
    "diinputOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kinerja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skor_referensi" (
    "id" TEXT NOT NULL,
    "kelompok" "KelompokSkor" NOT NULL,
    "kunci" TEXT NOT NULL,
    "skor" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "skor_referensi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "konfigurasi_penilaian" (
    "id" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "bobotPendidikan" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "bobotKompetensi" DECIMAL(5,2) NOT NULL DEFAULT 45,
    "bobotKinerja" DECIMAL(5,2) NOT NULL DEFAULT 40,
    "bobotPelatihan" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "bobotSertifikasi" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "bobotPrestasi" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "bobotOrganisasi" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "plafonPelatihan" DECIMAL(7,2) NOT NULL DEFAULT 300,
    "plafonSertifikasi" DECIMAL(7,2) NOT NULL DEFAULT 300,
    "plafonPrestasi" DECIMAL(7,2) NOT NULL DEFAULT 300,
    "plafonOrganisasi" DECIMAL(7,2) NOT NULL DEFAULT 300,
    "ambangCukup" INTEGER NOT NULL DEFAULT 45,
    "ambangBaik" INTEGER NOT NULL DEFAULT 65,
    "ambangSangatBaik" INTEGER NOT NULL DEFAULT 85,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "konfigurasi_penilaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hasil_penilaian" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "jabatan" TEXT NOT NULL,
    "unitKerja" TEXT NOT NULL,
    "nilaiPendidikan" DECIMAL(5,2) NOT NULL,
    "nilaiPelatihan" DECIMAL(5,2) NOT NULL,
    "nilaiSertifikasi" DECIMAL(5,2) NOT NULL,
    "nilaiPrestasi" DECIMAL(5,2) NOT NULL,
    "nilaiOrganisasi" DECIMAL(5,2) NOT NULL,
    "nilaiKompetensi" DECIMAL(5,2) NOT NULL,
    "nilaiKinerja" DECIMAL(5,2) NOT NULL,
    "total" DECIMAL(5,2) NOT NULL,
    "predikat" "Predikat" NOT NULL,
    "potensi" DECIMAL(5,2) NOT NULL,
    "tingkatPotensi" "TingkatPotensi" NOT NULL,
    "tingkatKinerja" "TingkatKinerja" NOT NULL,
    "kategoriTalenta" "KategoriTalenta" NOT NULL,
    "konfigurasiSnapshot" JSONB NOT NULL,
    "dihitungPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hasil_penilaian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kesenjangan" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "pendidikan" TEXT,
    "kompetensi" TEXT,
    "kinerja" TEXT,
    "langkah" TEXT,

    CONSTRAINT "kesenjangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rencana_pengembangan" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "jenis" "JenisRencana" NOT NULL,
    "langkah" TEXT NOT NULL,
    "rencanaWaktu" TEXT,
    "tercapai" BOOLEAN NOT NULL DEFAULT false,
    "catatan" TEXT,

    CONSTRAINT "rencana_pengembangan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" TEXT NOT NULL,
    "penerimaId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT,
    "tautan" TEXT,
    "dibaca" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "aktorId" TEXT,
    "aksi" TEXT NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitasId" TEXT NOT NULL,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_nama_key" ON "unit_kerja"("nama");

-- CreateIndex
CREATE INDEX "unit_kerja_jenis_idx" ON "unit_kerja"("jenis");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nik_key" ON "pegawai"("nik");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_nitk_key" ON "pegawai"("nitk");

-- CreateIndex
CREATE UNIQUE INDEX "pegawai_email_key" ON "pegawai"("email");

-- CreateIndex
CREATE INDEX "pegawai_unitKerjaId_status_idx" ON "pegawai"("unitKerjaId", "status");

-- CreateIndex
CREATE INDEX "pegawai_status_idx" ON "pegawai"("status");

-- CreateIndex
CREATE INDEX "pegawai_nama_idx" ON "pegawai"("nama");

-- CreateIndex
CREATE INDEX "riwayat_unit_kerja_pegawaiId_mulai_idx" ON "riwayat_unit_kerja"("pegawaiId", "mulai");

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_pegawaiId_key" ON "pengguna"("pegawaiId");

-- CreateIndex
CREATE UNIQUE INDEX "berkas_path_key" ON "berkas"("path");

-- CreateIndex
CREATE INDEX "pendidikan_pegawaiId_status_idx" ON "pendidikan"("pegawaiId", "status");

-- CreateIndex
CREATE INDEX "pendidikan_status_idx" ON "pendidikan"("status");

-- CreateIndex
CREATE INDEX "pelatihan_pegawaiId_status_idx" ON "pelatihan"("pegawaiId", "status");

-- CreateIndex
CREATE INDEX "pelatihan_kategori_level_idx" ON "pelatihan"("kategori", "level");

-- CreateIndex
CREATE INDEX "pelatihan_status_idx" ON "pelatihan"("status");

-- CreateIndex
CREATE INDEX "pelatihan_nama_idx" ON "pelatihan"("nama");

-- CreateIndex
CREATE INDEX "prestasi_pegawaiId_status_idx" ON "prestasi"("pegawaiId", "status");

-- CreateIndex
CREATE INDEX "prestasi_status_idx" ON "prestasi"("status");

-- CreateIndex
CREATE INDEX "organisasi_pegawaiId_status_idx" ON "organisasi"("pegawaiId", "status");

-- CreateIndex
CREATE INDEX "organisasi_status_idx" ON "organisasi"("status");

-- CreateIndex
CREATE INDEX "riwayat_validasi_jenisItem_itemId_idx" ON "riwayat_validasi"("jenisItem", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "periode_tahunAkademik_semester_key" ON "periode"("tahunAkademik", "semester");

-- CreateIndex
CREATE UNIQUE INDEX "kinerja_pegawaiId_periodeId_key" ON "kinerja"("pegawaiId", "periodeId");

-- CreateIndex
CREATE UNIQUE INDEX "skor_referensi_kelompok_kunci_key" ON "skor_referensi"("kelompok", "kunci");

-- CreateIndex
CREATE INDEX "hasil_penilaian_periodeId_kategoriTalenta_idx" ON "hasil_penilaian"("periodeId", "kategoriTalenta");

-- CreateIndex
CREATE UNIQUE INDEX "hasil_penilaian_pegawaiId_periodeId_key" ON "hasil_penilaian"("pegawaiId", "periodeId");

-- CreateIndex
CREATE UNIQUE INDEX "kesenjangan_pegawaiId_periodeId_key" ON "kesenjangan"("pegawaiId", "periodeId");

-- CreateIndex
CREATE INDEX "rencana_pengembangan_pegawaiId_periodeId_idx" ON "rencana_pengembangan"("pegawaiId", "periodeId");

-- CreateIndex
CREATE INDEX "notifikasi_penerimaId_dibaca_idx" ON "notifikasi"("penerimaId", "dibaca");

-- CreateIndex
CREATE INDEX "audit_log_entitas_entitasId_idx" ON "audit_log"("entitas", "entitasId");

-- CreateIndex
CREATE INDEX "audit_log_createdAt_idx" ON "audit_log"("createdAt");

-- AddForeignKey
ALTER TABLE "pegawai" ADD CONSTRAINT "pegawai_unitKerjaId_fkey" FOREIGN KEY ("unitKerjaId") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_unit_kerja" ADD CONSTRAINT "riwayat_unit_kerja_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_unit_kerja" ADD CONSTRAINT "riwayat_unit_kerja_unitKerjaId_fkey" FOREIGN KEY ("unitKerjaId") REFERENCES "unit_kerja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengguna" ADD CONSTRAINT "pengguna_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berkas" ADD CONSTRAINT "berkas_diunggahOlehId_fkey" FOREIGN KEY ("diunggahOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendidikan" ADD CONSTRAINT "pendidikan_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendidikan" ADD CONSTRAINT "pendidikan_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendidikan" ADD CONSTRAINT "pendidikan_divalidasiOlehId_fkey" FOREIGN KEY ("divalidasiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pelatihan" ADD CONSTRAINT "pelatihan_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pelatihan" ADD CONSTRAINT "pelatihan_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pelatihan" ADD CONSTRAINT "pelatihan_divalidasiOlehId_fkey" FOREIGN KEY ("divalidasiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestasi" ADD CONSTRAINT "prestasi_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestasi" ADD CONSTRAINT "prestasi_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestasi" ADD CONSTRAINT "prestasi_divalidasiOlehId_fkey" FOREIGN KEY ("divalidasiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisasi" ADD CONSTRAINT "organisasi_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisasi" ADD CONSTRAINT "organisasi_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisasi" ADD CONSTRAINT "organisasi_divalidasiOlehId_fkey" FOREIGN KEY ("divalidasiOlehId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_validasi" ADD CONSTRAINT "riwayat_validasi_validatorId_fkey" FOREIGN KEY ("validatorId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kinerja" ADD CONSTRAINT "kinerja_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kinerja" ADD CONSTRAINT "kinerja_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kinerja" ADD CONSTRAINT "kinerja_diinputOlehId_fkey" FOREIGN KEY ("diinputOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_penilaian" ADD CONSTRAINT "hasil_penilaian_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hasil_penilaian" ADD CONSTRAINT "hasil_penilaian_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kesenjangan" ADD CONSTRAINT "kesenjangan_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kesenjangan" ADD CONSTRAINT "kesenjangan_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rencana_pengembangan" ADD CONSTRAINT "rencana_pengembangan_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rencana_pengembangan" ADD CONSTRAINT "rencana_pengembangan_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_penerimaId_fkey" FOREIGN KEY ("penerimaId") REFERENCES "pengguna"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_aktorId_fkey" FOREIGN KEY ("aktorId") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------- Ditambahkan manual (tidak bisa dinyatakan di schema.prisma) ----------

-- Hanya satu periode aktif dan satu konfigurasi aktif
CREATE UNIQUE INDEX "periode_satu_aktif" ON "periode" ("aktif") WHERE "aktif";
CREATE UNIQUE INDEX "konfigurasi_satu_aktif" ON "konfigurasi_penilaian" ("aktif") WHERE "aktif";

ALTER TABLE "periode" ADD CONSTRAINT "periode_rentang_tanggal" CHECK ("selesai" >= "mulai");
ALTER TABLE "kinerja" ADD CONSTRAINT "kinerja_rentang_nilai"
  CHECK ("ketercapaianProgja" BETWEEN 0 AND 100 AND "kuesioner" BETWEEN 0 AND 100);
ALTER TABLE "berkas" ADD CONSTRAINT "berkas_maks_5mb" CHECK ("ukuran" BETWEEN 1 AND 5242880);
ALTER TABLE "skor_referensi" ADD CONSTRAINT "skor_rentang" CHECK ("skor" BETWEEN 0 AND 100);
ALTER TABLE "konfigurasi_penilaian" ADD CONSTRAINT "konfigurasi_positif"
  CHECK ("plafonPelatihan" > 0 AND "plafonSertifikasi" > 0 AND "plafonPrestasi" > 0
         AND "plafonOrganisasi" > 0 AND "bobotKompetensi" > 0);
