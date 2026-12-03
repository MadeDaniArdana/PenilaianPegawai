-- AlterTable
ALTER TABLE "satpam" ADD COLUMN     "unitKerjaId" TEXT;

-- CreateTable
CREATE TABLE "unit_kerja_satpam" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tim" "TimSatpam" NOT NULL,

    CONSTRAINT "unit_kerja_satpam_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unit_kerja_satpam_nama_key" ON "unit_kerja_satpam"("nama");

-- CreateIndex
CREATE INDEX "unit_kerja_satpam_tim_idx" ON "unit_kerja_satpam"("tim");

-- AddForeignKey
ALTER TABLE "satpam" ADD CONSTRAINT "satpam_unitKerjaId_fkey" FOREIGN KEY ("unitKerjaId") REFERENCES "unit_kerja_satpam"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Unit kerja satpam bawaan per tim.
INSERT INTO "unit_kerja_satpam" ("id", "nama", "tim") VALUES
  (gen_random_uuid()::text, 'Gedung A', 'TIM_A'), (gen_random_uuid()::text, 'GSG', 'TIM_A'),
  (gen_random_uuid()::text, 'Indoor', 'TIM_A'), (gen_random_uuid()::text, 'Masjid', 'TIM_A'),
  (gen_random_uuid()::text, 'ICT', 'TIM_B'), (gen_random_uuid()::text, 'Taman Masjid', 'TIM_B'),
  (gen_random_uuid()::text, 'Rektorat', 'TIM_C'), (gen_random_uuid()::text, 'Gedung B', 'TIM_C'), (gen_random_uuid()::text, 'PU', 'TIM_C'),
  (gen_random_uuid()::text, 'Gedong Meneng', 'TIM_D');
