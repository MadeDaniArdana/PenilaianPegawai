-- Tahun akademik yang sudah punya Ganjil dan Genap mendapat periode setahun penuh.
INSERT INTO periode (id, "tahunAkademik", semester, mulai, selesai, aktif, ditutup)
SELECT gen_random_uuid()::text, g."tahunAkademik", 'GANJIL_GENAP', LEAST(g.mulai, n.mulai), GREATEST(g.selesai, n.selesai), false, false
FROM periode g JOIN periode n ON n."tahunAkademik" = g."tahunAkademik" AND n.semester = 'GENAP'
WHERE g.semester = 'GANJIL'
  AND NOT EXISTS (SELECT 1 FROM periode t WHERE t."tahunAkademik" = g."tahunAkademik" AND t.semester = 'GANJIL_GENAP');
