-- CreateTable
CREATE TABLE "kinerja_satpam" (
    "id" TEXT NOT NULL,
    "satpamId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "ketercapaianProgja" DECIMAL(5,2) NOT NULL,
    "kuesioner" DECIMAL(5,2) NOT NULL,
    "diinputOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kinerja_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kedisiplinan_satpam" (
    "id" TEXT NOT NULL,
    "satpamId" TEXT NOT NULL,
    "periodeId" TEXT NOT NULL,
    "hariKerja" INTEGER NOT NULL,
    "hadirTepatWaktu" INTEGER NOT NULL,
    "terlambat" INTEGER NOT NULL DEFAULT 0,
    "tidakHadir" INTEGER NOT NULL DEFAULT 0,
    "sumber" TEXT NOT NULL DEFAULT 'MANUAL',
    "diperbaruiPada" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kedisiplinan_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kinerja_satpam_satpamId_periodeId_key" ON "kinerja_satpam"("satpamId", "periodeId");

-- CreateIndex
CREATE UNIQUE INDEX "kedisiplinan_satpam_satpamId_periodeId_key" ON "kedisiplinan_satpam"("satpamId", "periodeId");

-- AddForeignKey
ALTER TABLE "kinerja_satpam" ADD CONSTRAINT "kinerja_satpam_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kinerja_satpam" ADD CONSTRAINT "kinerja_satpam_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kinerja_satpam" ADD CONSTRAINT "kinerja_satpam_diinputOlehId_fkey" FOREIGN KEY ("diinputOlehId") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kedisiplinan_satpam" ADD CONSTRAINT "kedisiplinan_satpam_satpamId_fkey" FOREIGN KEY ("satpamId") REFERENCES "satpam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kedisiplinan_satpam" ADD CONSTRAINT "kedisiplinan_satpam_periodeId_fkey" FOREIGN KEY ("periodeId") REFERENCES "periode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

