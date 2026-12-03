-- AlterTable
ALTER TABLE "hasil_penilaian" ADD COLUMN     "nilaiKedisiplinan" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "konfigurasi_penilaian" ADD COLUMN     "bobotKedisiplinan" DECIMAL(5,2) NOT NULL DEFAULT 20,
ALTER COLUMN "bobotKompetensi" SET DEFAULT 25,
ALTER COLUMN "bobotPelatihan" SET DEFAULT 5,
ALTER COLUMN "bobotSertifikasi" SET DEFAULT 10,
ALTER COLUMN "bobotPrestasi" SET DEFAULT 5,
ALTER COLUMN "bobotOrganisasi" SET DEFAULT 5;

-- CreateTable
CREATE TABLE "kedisiplinan" (
    "id" TEXT NOT NULL,
    "pegawaiId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "hariKerja" INTEGER NOT NULL,
    "hadirTepatWaktu" INTEGER NOT NULL,
    "terlambat" INTEGER NOT NULL DEFAULT 0,
    "tidakHadir" INTEGER NOT NULL DEFAULT 0,
    "sumber" TEXT NOT NULL DEFAULT 'MANUAL',
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kedisiplinan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kedisiplinan_pegawaiId_periodeId_key" ON "kedisiplinan"("pegawaiId", "periodeId");

-- AddForeignKey
ALTER TABLE "kedisiplinan" ADD CONSTRAINT "kedisiplinan_pegawaiId_fkey" FOREIGN KEY ("pegawaiId") REFERENCES "pegawai"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kedisiplinan" ADD CONSTRAINT "kedisiplinan_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Konfigurasi aktif yang masih memakai bobot lama (15/45/40, sub 10/15/10/10) dipindah ke bobot baru (15/25/40/20, sub 5/10/5/5).
UPDATE "konfigurasi_penilaian"
SET "bobotKompetensi" = 25, "bobotKedisiplinan" = 20, "bobotPelatihan" = 5, "bobotSertifikasi" = 10, "bobotPrestasi" = 5, "bobotOrganisasi" = 5
WHERE "aktif" = true AND "bobotPendidikan" = 15 AND "bobotKompetensi" = 45 AND "bobotKinerja" = 40
  AND "bobotPelatihan" = 10 AND "bobotSertifikasi" = 15 AND "bobotPrestasi" = 10 AND "bobotOrganisasi" = 10;
