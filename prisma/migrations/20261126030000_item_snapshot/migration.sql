-- Salinan item yang dihitung saat periode ditutup. Kolom baru; data lama tidak berubah.
ALTER TABLE "hasil_penilaian" ADD COLUMN "itemSnapshot" JSONB;
