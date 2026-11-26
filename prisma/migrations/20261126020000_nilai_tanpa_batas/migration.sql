-- Nilai komponen kini berupa jumlah poin yang bisa melebihi 999,99. Hanya memperlebar; data tidak berubah.
ALTER TABLE "hasil_penilaian"
  ALTER COLUMN "nilaiPendidikan" TYPE DECIMAL(9,2),
  ALTER COLUMN "nilaiPelatihan" TYPE DECIMAL(9,2),
  ALTER COLUMN "nilaiSertifikasi" TYPE DECIMAL(9,2),
  ALTER COLUMN "nilaiPrestasi" TYPE DECIMAL(9,2),
  ALTER COLUMN "nilaiOrganisasi" TYPE DECIMAL(9,2),
  ALTER COLUMN "nilaiKompetensi" TYPE DECIMAL(9,2),
  ALTER COLUMN "potensi" TYPE DECIMAL(9,2);
