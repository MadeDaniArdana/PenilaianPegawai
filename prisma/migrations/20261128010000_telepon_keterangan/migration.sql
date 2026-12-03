CREATE TYPE "KeteranganPegawai" AS ENUM ('KONTRAK', 'TETAP', 'MAGANG');
ALTER TABLE pegawai ADD COLUMN "telepon" TEXT, ADD COLUMN "keterangan" "KeteranganPegawai";
