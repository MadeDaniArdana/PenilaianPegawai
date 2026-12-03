-- Jabatan pegawai dibakukan menjadi tiga pilihan. Salinan jabatan pada periode tertutup tidak diubah.
UPDATE pegawai SET "jabatan" = CASE
  WHEN "jabatan" ~* '^(ka\.?|kepala)\s+(tata usaha|tu)\M' THEN 'Kepala Tata Usaha'
  WHEN "jabatan" ~* '^(ka\.?|kepala)\M' THEN 'Kepala Bagian'
  ELSE 'Staff'
END;
