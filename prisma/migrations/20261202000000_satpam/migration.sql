-- CreateEnum
CREATE TYPE "TimSatpam" AS ENUM ('TIM_A', 'TIM_B', 'TIM_C', 'TIM_D');

-- CreateEnum
CREATE TYPE "JabatanSatpam" AS ENUM ('PJ_WILAYAH', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "SabukKarate" AS ENUM ('PUTIH', 'KUNING', 'HIJAU', 'BIRU', 'COKLAT', 'HITAM');

-- CreateTable
CREATE TABLE "satpam" (
    "id" TEXT NOT NULL,
    "nik" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "jabatan" "JabatanSatpam" NOT NULL,
    "tim" "TimSatpam" NOT NULL,
    "mulaiKerja" DATE NOT NULL,
    "email" TEXT NOT NULL,
    "telepon" TEXT,
    "status" "StatusPegawai" NOT NULL DEFAULT 'AKTIF',
    "tanggalResign" DATE,
    "dihapusPada" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "satpam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pendidikan_satpam" (
    "id" TEXT NOT NULL,
    "satpamId" TEXT NOT NULL,
    "jenjang" "JenjangPendidikan" NOT NULL,
    "jurusan" TEXT NOT NULL,
    "institusi" TEXT NOT NULL,
    "tahunLulus" INTEGER NOT NULL,
    "ijazahId" TEXT,
    "transkripId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pendidikan_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nilai_satpam" (
    "id" TEXT NOT NULL,
    "satpamId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "lari20m" DECIMAL(6,2),
    "wallSit" DECIMAL(6,2),
    "illinois" DECIMAL(6,2),
    "pushUp" INTEGER,
    "sitUp" INTEGER,
    "bleep" DECIMAL(6,2),
    "sabuk" "SabukKarate",
    "sertifikatKarate" BOOLEAN NOT NULL DEFAULT false,
    "driver" BOOLEAN NOT NULL DEFAULT false,
    "adzan" BOOLEAN NOT NULL DEFAULT false,
    "kelistrikan" BOOLEAN NOT NULL DEFAULT false,
    "diinputOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nilai_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "satpam_nik_key" ON "satpam"("nik");

-- CreateIndex
CREATE INDEX "satpam_tim_status_idx" ON "satpam"("tim", "status");

-- CreateIndex
CREATE INDEX "pendidikan_satpam_satpamId_idx" ON "pendidikan_satpam"("satpamId");

-- CreateIndex
CREATE UNIQUE INDEX "nilai_satpam_satpamId_periodeId_key" ON "nilai_satpam"("satpamId", "periodeId");

-- AddForeignKey
ALTER TABLE "pendidikan_satpam" ADD CONSTRAINT "pendidikan_satpam_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendidikan_satpam" ADD CONSTRAINT "pendidikan_satpam_ijazahId_fkey" FOREIGN KEY ("ijazahId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendidikan_satpam" ADD CONSTRAINT "pendidikan_satpam_transkripId_fkey" FOREIGN KEY ("transkripId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nilai_satpam" ADD CONSTRAINT "nilai_satpam_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nilai_satpam" ADD CONSTRAINT "nilai_satpam_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nilai_satpam" ADD CONSTRAINT "nilai_satpam_diinputOlehId_fkey" FOREIGN KEY ("diinputOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

