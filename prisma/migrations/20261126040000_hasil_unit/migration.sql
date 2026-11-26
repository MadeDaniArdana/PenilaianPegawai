-- Unit pegawai saat periode ditutup. Data lama diisi dari nama unit yang tersimpan bila masih cocok.
ALTER TABLE "hasil_penilaian" ADD COLUMN "unitKerjaId" TEXT;
UPDATE "hasil_penilaian" h SET "unitKerjaId" = u."id" FROM "unit_kerja" u WHERE u."nama" = h."unitKerja";
