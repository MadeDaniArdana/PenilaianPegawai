-- AlterEnum
ALTER TYPE "Peran" ADD VALUE 'SATPAM';

-- AlterTable
ALTER TABLE "kompetensi_satpam" ADD COLUMN     "catatanValidasi" TEXT,
ADD COLUMN     "diajukanPada" TIMESTAMP(3),
ADD COLUMN     "divalidasiOlehId" TEXT,
ADD COLUMN     "divalidasiPada" TIMESTAMP(3),
ADD COLUMN     "status" "StatusValidasi" NOT NULL DEFAULT 'DITERIMA';

-- AlterTable
ALTER TABLE "pendidikan_satpam" ADD COLUMN     "catatanValidasi" TEXT,
ADD COLUMN     "diajukanPada" TIMESTAMP(3),
ADD COLUMN     "divalidasiOlehId" TEXT,
ADD COLUMN     "divalidasiPada" TIMESTAMP(3),
ADD COLUMN     "status" "StatusValidasi" NOT NULL DEFAULT 'DITERIMA';

-- AlterTable
ALTER TABLE "pengguna" ADD COLUMN     "satpamId" TEXT;

-- CreateIndex
CREATE INDEX "kompetensi_satpam_status_idx" ON "kompetensi_satpam"("status");

-- CreateIndex
CREATE INDEX "pendidikan_satpam_status_idx" ON "pendidikan_satpam"("status");

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_satpamId_key" ON "pengguna"("satpamId");

-- AddForeignKey
ALTER TABLE "pengguna" ADD CONSTRAINT "pengguna_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE SET NULL ON UPDATE CASCADE;

