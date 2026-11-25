# PRD — Product Requirements Document

## 1. Latar belakang, tujuan, dan ruang lingkup

Kepegawaian Universitas Teknokrat Indonesia (UTI) kini mengelola data tenaga kependidikan (tendik), pelatihan, dan penilaian di Google Sheets (13 sheet dalam satu file FTIK). Akibatnya data diketik manual, bukti pelatihan tidak diverifikasi, dan nilai dihitung dengan formula yang terpisah-pisah. Sistem ini memindahkan seluruhnya ke satu aplikasi web dengan validasi bukti dan perhitungan nilai otomatis.

**Tujuan**

1. Satu basis data pegawai yang dikelola Kepegawaian, termasuk status aktif, nonaktif, dan resign.
2. Pegawai memperbarui sendiri pendidikan, pelatihan, sertifikasi, prestasi, dan organisasi, tetapi hanya data yang sudah divalidasi Kepegawaian yang masuk penilaian.
3. Nilai akhir per semester dihitung otomatis dengan bobot Pendidikan 15%, Kompetensi 45%, Kinerja 40%.
4. Laporan (pegawai, pelatihan, rekam jejak, penilaian) dapat diekspor ke PDF dan Excel dengan kop universitas dan filter.

**Ukuran keberhasilan (usulan, konfirmasi ke Kepegawaian)**

| Ukuran | Target |
| --- | --- |
| Data pegawai TU dan PusTik terimpor lengkap | 100% dari sekitar 55 pegawai (±40 TU + ±15 PusTik) |
| Data penilaian yang berstatus Diterima dan berbukti | 100% |
| Waktu Kepegawaian menyiapkan rekap nilai satu semester | Dari manual menjadi tabel penilaian otomatis dan satu klik tutup periode |
| Pegawai yang sudah login dan mengisi data di akhir semester pertama | ≥ 90% |

**Di dalam ruang lingkup:** data pegawai, pendidikan, pelatihan dan sertifikasi, prestasi, organisasi dan kepanitiaan, kinerja, penilaian, evaluasi, talent pool, analisis kesenjangan, rencana pengembangan, ekspor, notifikasi validasi.

**Di luar ruang lingkup (rilis ini):** penggajian dan absensi, penilaian dosen, integrasi otomatis ke PDDikti/Forlap, aplikasi mobile native.

**Pemangku kepentingan**

| Pihak | Peran |
| --- | --- |
| Kepegawaian UTI | Pemilik proses dan pengguna utama (admin) |
| Tendik (TU fakultas, biro, lembaga, PusTik) | Pengguna yang mengisi dan memperbarui data sendiri |
| Pimpinan (Rektorat, dekan) | Penerima laporan (dibaca lewat ekspor) |
| Tim pengembang | Membangun dan merawat sistem |

## 2. Peran pengguna dan hak akses

Ada dua peran. Pegawai tidak bisa menambah dirinya sendiri; hanya Kepegawaian yang membuat akun dan data pegawai. Semua data yang ditambah pegawai wajib divalidasi Kepegawaian sebelum masuk penilaian.

| Fitur | Kepegawaian | Pegawai (tendik) |
| --- | --- | --- |
| Kelola data pegawai (tambah, edit, hapus, pindah unit kerja) | Penuh | Tidak ada; hanya melihat profil sendiri |
| Ubah status pegawai (aktif, nonaktif, resign) | Ya | Tidak |
| Impor data pegawai dari Excel | Ya | Tidak |
| Pendidikan | Tambah, edit, validasi, hapus | Tambah dan edit milik sendiri selama belum Diterima |
| Pelatihan dan sertifikasi | Tambah untuk siapa saja, edit kapan saja, validasi | Tambah dan edit milik sendiri selama belum Diterima, unggah bukti |
| Prestasi, organisasi, dan kepanitiaan | Sama seperti pelatihan | Sama seperti pelatihan |
| Validasi (terima atau tolak, dengan catatan) | Ya | Tidak |
| Input nilai kinerja | Ya | Hanya melihat nilai sendiri |
| Periode (tahun akademik, semester) | Kelola dan tutup | Melihat |
| Penilaian, evaluasi, talent pool, kesenjangan, rencana pengembangan | Lihat semua, kelola | Lihat data sendiri |
| Ekspor PDF dan Excel dengan kop universitas | Semua data, dengan filter | Data sendiri |
| Konfigurasi bobot dan skor | Ya | Tidak |
| Log audit | Lihat | Tidak |

Catatan peran: pimpinan (rektorat, dekan) tidak diminta di rapat. Di MVP mereka menerima laporan lewat ekspor dari Kepegawaian; akun baca-saja dicatat sebagai pengembangan berikutnya.

## 3. Kebutuhan fungsional

Prioritas: **M** = wajib di MVP, **S** = rilis 2 (setelah MVP), **C** = nanti. Sumbernya rekaman rapat (R), catatan hasil rapat (C), dan spreadsheet FTIK (S).

| ID | Modul | Kebutuhan | Prioritas |
| --- | --- | --- | --- |
| FR-01 | Akun | Login dengan email dan kata sandi untuk dua peran: Kepegawaian dan Pegawai (R) | M |
| FR-02 | Akun | Akun pegawai dibuat Kepegawaian saat data pegawai ditambah; kata sandi awal wajib diganti pada login pertama | M |
| FR-03 | Akun | Kepegawaian dapat mereset kata sandi pegawai (manual; reset lewat email menyusul) | M |
| FR-04 | Periode | Kelola periode: tahun akademik (mis. 2026/2027) dan semester Ganjil atau Genap; satu periode aktif; periode yang ditutup mengunci nilainya (C) | M |
| FR-05 | Data pegawai | Daftar pegawai dengan kolom NIK (primary), NITK (opsional, tetap ditampilkan), nama, jabatan, unit kerja, mulai kerja, email, dan status (R, S) | M |
| FR-06 | Data pegawai | Tabel satu daftar tanpa baris sekat; nama bagian (FTIK, FEB, Kerumahtanggaan, dst.) menjadi kolom Unit Kerja dan boleh disertakan di belakang jabatan, mis. "Ka. Tata Usaha, FTIK" (R) | M |
| FR-07 | Data pegawai | Status pegawai: Aktif, Nonaktif, Resign; hanya Kepegawaian yang mengubah (R, C) | M |
| FR-08 | Data pegawai | Kolom Aksi per baris: Edit dan Hapus, hanya untuk Kepegawaian; hapus meminta konfirmasi (R, C) | M |
| FR-09 | Data pegawai | Tambah pegawai manual oleh Kepegawaian; pegawai tidak dapat menambah dirinya sendiri (R) | M |
| FR-10 | Data pegawai | Impor awal dari Excel: sekitar 40 pegawai TU dan sekitar 15 pegawai PusTik, dengan pratinjau dan laporan baris bermasalah (R) | M |
| FR-11 | Data pegawai | Pemindahan unit kerja oleh Kepegawaian, dengan riwayat unit kerja (R) | S |
| FR-12 | Data pegawai | Filter dan sortir: jenis unit kerja, unit kerja, jabatan, status; cari nama atau NIK (R, C) | M |
| FR-13 | Data pegawai | Pegawai melihat profilnya sendiri; data identitas tidak dapat diubah pegawai | M |
| FR-14 | Pendidikan | Satu pegawai boleh punya banyak riwayat pendidikan; menambah jenjang baru tidak menimpa yang lama (R) | M |
| FR-15 | Pendidikan | Isian: jenjang, jurusan, asal sekolah atau perguruan tinggi, tahun lulus; bukti ijazah opsional di MVP (R, S) | M |
| FR-16 | Pendidikan | Penambahan dan perubahan oleh pegawai wajib divalidasi Kepegawaian (R) | M |
| FR-17 | Pelatihan | Kategori (dropdown): Pelatihan Internal, Pelatihan Eksternal, Sertifikasi Kompetensi (R, S) | M |
| FR-18 | Pelatihan | Isian: kategori, nama atau skema, jenis pelatihan (teks bebas), lembaga (teks bebas, UTI untuk internal), level (dropdown: Lokal, Regional, Nasional, Internasional), tanggal pelaksanaan, bukti (R, S) | M |
| FR-19 | Pelatihan | Peserta otomatis dari akun yang login; Kepegawaian bisa memilih satu atau banyak pegawai sebagai peserta (R) | M |
| FR-20 | Pelatihan | Bukti wajib; semua jenis file yang aman (PDF, foto, dokumen), maksimum 5 MB per file; sistem menolak file lebih besar (R, C) | M |
| FR-21 | Validasi | Alur: Draf, Menunggu validasi, Diterima atau Ditolak; yang Ditolak kembali ke pegawai dengan catatan; hanya yang Diterima masuk penilaian (R, C) | M |
| FR-22 | Validasi | Pegawai boleh mengedit sebelum Diterima; setelah Diterima terkunci dan hanya Kepegawaian yang mengubah (R) | M |
| FR-23 | Validasi | Notifikasi di aplikasi: pengajuan baru ke Kepegawaian, hasil validasi ke pegawai (R) | M |
| FR-24 | Validasi | Antrean validasi dengan filter (jenis, unit, pegawai) dan validasi beberapa item sekaligus | S |
| FR-25 | Prestasi | Isian: nama, level, hasil (Juara atau Peserta), tahun, bukti; divalidasi (R, S) | M |
| FR-26 | Organisasi | Isian: nama kegiatan atau organisasi, peran (Ketua, Wakil, Sekretaris, Bendahara, Koordinator, Anggota), tahun, bukti; divalidasi (R, S) | M |
| FR-27 | Kinerja | Kepegawaian menginput Ketercapaian Program Kerja dan Kuesioner per pegawai per periode; nilai kinerja = rata-rata keduanya (C, S) | M |
| FR-28 | Kinerja | Pegawai hanya melihat nilai kinerjanya (C) | M |
| FR-29 | Penilaian | Hitung otomatis nilai Pendidikan, Kompetensi, Kinerja dan total dengan bobot 15%, 45%, 40%; kompetensi terdiri dari Pelatihan 10%, Sertifikasi 15%, Prestasi 10%, Organisasi 10% (R, S) | M |
| FR-30 | Penilaian | Tabel skor (jenjang, level, peran, juara) dan bobot dapat diubah Kepegawaian tanpa deploy ulang | M |
| FR-31 | Penilaian | Nilai pendidikan diambil dari jenjang paling tinggi atau terbaru yang berstatus Diterima (R, C) | M |
| FR-32 | Penilaian | Predikat: Kurang Baik 0-44, Cukup Baik 45-64, Baik 65-84, Sangat Baik 85-100 (S) | M |
| FR-33 | Penilaian | Penutupan periode menyimpan snapshot nilai sehingga tidak berubah bila data berubah kemudian | M |
| FR-34 | Penilaian | Rincian per pegawai: item mana yang menyumbang berapa poin | S |
| FR-35 | Penilaian | Rekap nilai rerata per periode dan per unit kerja (S) | S |
| FR-36 | Talent pool | Potensi = rata-rata nilai Pendidikan dan Kompetensi; tempatkan pegawai pada matriks Potensi x Kinerja 4x4, label "Potensi X / Kinerja Y" (C, S) | M |
| FR-37 | Talent pool | Kategori talenta lima tingkat (Sangat Rendah sampai Sangat Tinggi) dengan warna, dan ambang "batas" yang dapat diatur (C, S) | S |
| FR-38 | Evaluasi | Halaman evaluasi per periode: nilai tiap variabel, total, predikat, kategori talenta (S) | S |
| FR-39 | Kesenjangan | Catatan kesenjangan pendidikan, kompetensi, dan kinerja per pegawai per periode (S) | S |
| FR-40 | Pengembangan | Rencana pengembangan: langkah, rencana pelaksanaan (pendidikan, pelatihan, sertifikasi), ketercapaian (S) | S |
| FR-41 | Laporan | Ekspor PDF dan Excel dengan kop universitas untuk daftar pegawai dan data pelatihan; satu baris per orang per pelatihan (R) | M |
| FR-42 | Laporan | Filter ekspor: jenis unit kerja, unit kerja, jabatan, status (pegawai); kategori dan jenis pelatihan, level, periode (pelatihan) (R, C) | M |
| FR-43 | Laporan | Ekspor rekam jejak per pegawai dan rekap nilai (S) | S |
| FR-44 | Audit | Log audit: siapa, apa, kapan, nilai sebelum dan sesudah, termasuk setiap keputusan validasi; halaman penelusuran log menyusul di rilis 2 | M |
| FR-45 | Golongan | Golongan otomatis dari masa kerja seperti pada lembar Sheet14 (butuh aturan resmi) | C |

## 4. Aturan bisnis penilaian

Aturan ini diambil dari lembar TABEL PENILAIAN dan TALENT POOL serta catatan rapat. Seluruh skor disimpan sebagai data referensi yang dapat diubah Kepegawaian.

**Bobot**

| Variabel | Bobot | Keterangan |
| --- | --- | --- |
| Kualifikasi Pendidikan | 15% | Skor jenjang tertinggi atau terbaru |
| Kompetensi | 45% | Pelatihan 10% + Sertifikasi Kompetensi 15% + Prestasi 10% + Kepanitiaan dan Organisasi 10% |
| Kinerja | 40% | Rata-rata Ketercapaian Program Kerja dan Kuesioner, diinput Kepegawaian |

**Skor referensi**

| Tabel | Skor |
| --- | --- |
| Pendidikan | S-3 100, S-2 90, S-1 80, D-3 70, SMA 60 |
| Level pelatihan dan sertifikasi | Internasional 100, Nasional 90, Regional 80, Lokal 70 |
| Prestasi (level, hasil) | Internasional: Juara 100, Peserta 90. Nasional: Juara 80, Peserta 70. Regional: Juara 60, Peserta 50. Lokal: Juara 40, Peserta 30 |
| Kepanitiaan dan organisasi (peran) | Ketua 100, Wakil 90, Sekretaris 80, Bendahara 70, Koordinator 60, Anggota 50 |
| Predikat | Kurang Baik 0-44, Cukup Baik 45-64, Baik 65-84, Sangat Baik 85-100 |

**Rumus (diusulkan, lihat pertanyaan 1)**

```text
Nilai Pendidikan  = skor jenjang tertinggi (status Diterima, s.d. akhir periode)
Poin variabel     = jumlah skor semua item Diterima, s.d. akhir periode
Nilai variabel    = min(100, Poin variabel / Plafon variabel x 100)
Nilai Kompetensi  = (10 x N.Pelatihan + 15 x N.Sertifikasi + 10 x N.Prestasi + 10 x N.Organisasi) / 45
Nilai Kinerja     = (Ketercapaian Progja + Kuesioner) / 2
Total             = 0,15 x N.Pendidikan + 0,45 x N.Kompetensi + 0,40 x N.Kinerja
Potensi           = (N.Pendidikan + N.Kompetensi) / 2
```

**Talent pool.** Potensi dan Kinerja masing-masing dibagi dalam empat rentang: 0-44, 45-64, 65-84, 85-100. Kategori talenta dari lembar TALENT POOL mengikuti penjumlahan indeks rentang (Kurang atau Rendah = 0, Cukup atau Sedang = 1, Baik atau Tinggi = 2, Sangat Baik atau Sangat Tinggi = 3): 0-1 Sangat Rendah, 2 Rendah, 3 Sedang, 4 Tinggi, 5-6 Sangat Tinggi. Warna pada lembar menunjukkan pola ini; pemetaan warna ke label legenda perlu dikonfirmasi.

## 5. Kebutuhan non-fungsional

| Aspek | Kebutuhan |
| --- | --- |
| Keamanan akun | Kata sandi di-hash (argon2 atau bcrypt), sesi dalam cookie httpOnly, pembatasan percobaan login, hak akses diperiksa di server pada setiap permintaan |
| Keamanan file | Maksimum 5 MB, tipe diperiksa dari isi file (bukan hanya ekstensi), file eksekusi dan skrip ditolak, disimpan di luar folder publik, diakses lewat endpoint yang memeriksa hak akses |
| Privasi | Data pribadi (NIK, email, ijazah) hanya terlihat oleh pemilik dan Kepegawaian; ikuti UU Pelindungan Data Pribadi (UU 27/2022) |
| Kinerja | Daftar 1.000 pegawai tampil di bawah 2 detik; ekspor 500 baris selesai di bawah 10 detik |
| Ketersediaan dan pemulihan | Backup harian database dan folder bukti, disimpan 30 hari; uji pemulihan tiap kuartal |
| Keterlacakan | Setiap perubahan data dan keputusan validasi tercatat di log audit |
| Kegunaan | Bahasa Indonesia, responsif (laptop dan ponsel), format tanggal dd/mm/yyyy, zona waktu Asia/Jakarta |
| Skalabilitas | Dirancang untuk seluruh unit UTI; awalnya FTIK, TU, dan PusTik |
| Kualitas kode | TypeScript mode ketat; rumus penilaian dicakup unit test; migrasi database lewat Prisma Migrate |

## 6. Pertanyaan terbuka

Default yang dipakai dokumen ini tertulis di tiap butir; ubah bila Kepegawaian menetapkan lain.

1. **Normalisasi nilai kompetensi.** Lembar lama menjumlah skor tanpa batas (mis. nilai pelatihan 1.040), sedangkan total harus 0-100. Default: nilai variabel = jumlah poin dibagi plafon, maksimum 100; plafon awal 300 per variabel hanya contoh dan harus ditetapkan Kepegawaian.
2. **Kumulatif atau per periode.** Default: item Diterima dihitung kumulatif sampai akhir periode, karena rekam jejak bersifat kumulatif dan nilai kompetensi pada lembar tidak berubah antar semester.
3. **Bobot lama.** Lembar EVALUASI dan REKAP\_NILAI masih memakai Kompetensi 60% dan Kinerja 40% (mis. 82,2 x 0,6 = 49,32). Sistem memakai 15/45/40 dari TABEL PENILAIAN; data historis 2020-2021 tidak dihitung ulang.
4. **NIC atau NIK.** Rekaman menyebut "NIC", tetapi lembar DATA PEGAWAI punya kolom NIK (nomor induk internal) dan NITK. Default: NIK, dibuat Kepegawaian, menjadi pengenal utama; NITK opsional.
5. **Level "Provinsi".** Satu baris di lembar (Kearsipan, UNILA) memakai level Provinsi, yang tidak ada di daftar level. Default: dipetakan ke Regional.
6. **Skor jenjang D1, D2, D4.** Tabel skor hanya memuat S-3 sampai SMA, sedangkan rekam jejak memuat D-1. Default: jenjang tanpa skor tidak dihitung sampai Kepegawaian mengisinya.
7. **Bukti ijazah.** Default: opsional di MVP, wajib untuk pelatihan, sertifikasi, prestasi, dan organisasi.
8. **Fitur batas di TALENT POOL.** Default: ambang rentang nilai (45/65/85) dapat diatur di menu Konfigurasi. Konfirmasi apakah yang dimaksud ambang nilai, batas jumlah, atau hal lain.
9. **Pendidikan paling tinggi atau terbaru.** Default: skor tertinggi; bila sama, yang tahun lulusnya terbaru.
