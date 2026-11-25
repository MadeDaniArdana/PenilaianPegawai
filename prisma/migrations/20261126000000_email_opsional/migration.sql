-- Pegawai masuk dengan NIK, sehingga email pegawai boleh kosong. Data yang ada tidak berubah.
ALTER TABLE "pegawai" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "pengguna" ALTER COLUMN "email" DROP NOT NULL;
