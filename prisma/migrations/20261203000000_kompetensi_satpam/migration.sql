-- CreateEnum
CREATE TYPE "JenisKompetensiSatpam" AS ENUM ('TES_FISIK', 'BELA_DIRI', 'DRIVER', 'AZAN', 'KELISTRIKAN');

-- CreateTable
CREATE TABLE "kompetensi_satpam" (
    "id" TEXT NOT NULL,
    "satpamId" TEXT NOT NULL,
    "jenis" "JenisKompetensiSatpam" NOT NULL,
    "keterangan" TEXT NOT NULL,
    "buktiId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kompetensi_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kompetensi_satpam_satpamId_jenis_idx" ON "kompetensi_satpam"("satpamId", "jenis");

-- AddForeignKey
ALTER TABLE "kompetensi_satpam" ADD CONSTRAINT "kompetensi_satpam_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kompetensi_satpam" ADD CONSTRAINT "kompetensi_satpam_buktiId_fkey" FOREIGN KEY ("buktiId") REFERENCES "berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

