# MVP — Minimum Viable Product

## 1. Batas MVP

MVP mencakup semua yang diminta di rapat: data pegawai, rekam jejak berbukti dengan validasi, penilaian otomatis 15/45/40, talent pool, dan ekspor berkop. Yang ditunda adalah modul analisis lanjutan yang ada di spreadsheet tetapi belum dibahas rinci di rapat.

| Area | Masuk MVP (FR prioritas M) | Ditunda ke rilis 2 (S dan C) |
| --- | --- | --- |
| Akun dan periode | Login dua peran, ganti kata sandi pertama, reset kata sandi oleh Kepegawaian, periode tahun akademik dan semester | Reset kata sandi lewat email, akun baca-saja untuk pimpinan |
| Data pegawai | CRUD, status aktif, nonaktif, resign, filter dan sortir, impor Excel, profil sendiri | Riwayat mutasi unit kerja, golongan otomatis dari masa kerja |
| Rekam jejak | Pendidikan, pelatihan, sertifikasi, prestasi, organisasi, unggah bukti 5 MB | Bukti ijazah wajib, impor data pelatihan dari spreadsheet lama |
| Validasi | Terima atau tolak dengan catatan, kunci setelah diterima, notifikasi di aplikasi | Validasi massal, notifikasi email atau WhatsApp |
| Penilaian | Kinerja, mesin hitung, predikat, tutup periode, konfigurasi skor dan bobot | Rincian poin per item, rekap per unit |
| Talent pool | Matriks potensi x kinerja 4x4 dengan label | Kategori lima tingkat berwarna, ambang yang dapat diatur |
| Analisis | Tidak ada | Evaluasi, kesenjangan, rencana pengembangan |
| Laporan | Ekspor PDF dan Excel berkop untuk pegawai dan pelatihan, dengan filter | Ekspor rekam jejak dan rekap nilai |
| Audit | Pencatatan audit di server dan riwayat validasi | Halaman penelusuran log audit |

**Kriteria MVP selesai**

- [ ] Seluruh pegawai TU dan PusTik terimpor, NIK unik, tidak ada duplikat email
- [ ] Pegawai dapat login, menambah pelatihan berbukti 5 MB, dan melihat statusnya
- [ ] Kepegawaian dapat menerima atau menolak; yang ditolak kembali ke pegawai dengan catatan
- [ ] Hanya item berstatus Diterima yang memengaruhi nilai
- [ ] Nilai total satu pegawai contoh cocok dengan hitungan manual Kepegawaian (selisih nol)
- [ ] Ekspor PDF dan Excel berkop, dengan filter jenis unit kerja dan kategori pelatihan
- [ ] Pegawai tidak dapat membuka data pegawai lain lewat URL atau API
- [ ] Seluruh sistem berjalan dengan satu perintah `docker compose up`

## 2. Fase pengerjaan

Estimasi 11 minggu untuk dua pengembang; mulai Senin 7 Desember 2026 sehingga MVP siap sebelum penilaian semester Genap. Tanggal bersifat usulan.

| Fase | Durasi | Hasil | Gerbang (syarat lanjut) |
| --- | --- | --- | --- |
| 0. Persiapan | 1 minggu | Jawaban 9 pertanyaan terbuka PRD, data Excel bersih, repo, Docker, CI | Skor, plafon, dan NIK disetujui Kepegawaian |
| 1. Fondasi | 2 minggu | Login, RBAC, periode, unit kerja, data pegawai CRUD, impor Excel | Impor 55 pegawai berhasil |
| 2. Rekam jejak dan validasi | 3 minggu | Pendidikan, pelatihan, prestasi, organisasi, unggah bukti, alur validasi, notifikasi | Satu siklus kirim, tolak, perbaiki, terima lolos uji |
| 3. Penilaian | 2 minggu | Kinerja, mesin hitung, predikat, konfigurasi skor, tutup periode | Hasil cocok dengan hitungan manual |
| 4. Laporan dan talent pool | 2 minggu | Ekspor PDF dan Excel berkop dengan filter, matriks talent pool | Kop dan format disetujui Kepegawaian |
| 5. UAT dan rilis | 1 minggu | Uji penerimaan, perbaikan, deploy produksi, pelatihan pengguna | Semua kriteria MVP terpenuhi |

```plantuml
@startgantt
projectscale weekly
Project starts 2026-12-07

[Fase 0 Persiapan] lasts 1 week
then [Fase 1 Fondasi] lasts 2 weeks
then [Fase 2 Rekam jejak dan validasi] lasts 3 weeks
then [Fase 3 Penilaian] lasts 2 weeks
then [Fase 4 Laporan dan talent pool] lasts 2 weeks
then [Fase 5 UAT dan rilis] lasts 1 week

[Rilis MVP] happens at [Fase 5 UAT dan rilis]'s end
@endgantt
```

Cara melihat diagram: tempel kode PlantUML ke plantuml.com atau ekstensi PlantUML di VS Code.

**Rilis 2 (setelah MVP):** evaluasi, kesenjangan dan rencana pengembangan (FR-38 sampai FR-40), validasi massal, notifikasi email, rincian poin, kategori talenta berwarna, halaman penelusuran log audit, dan akun baca-saja untuk pimpinan.
