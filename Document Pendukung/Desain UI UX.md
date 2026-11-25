# Desain UI/UX

## 1. Prinsip, navigasi, dan gaya visual

Aplikasi ini dipakai dua kelompok dengan kebutuhan berbeda: Kepegawaian bekerja dengan tabel besar dan antrean validasi, sedangkan pegawai hanya mengisi beberapa formulir per semester. Karena itu antarmukanya dibuat berbasis tabel untuk Kepegawaian dan berbasis kartu dan formulir sederhana untuk pegawai.

**Prinsip desain**

1. Tabel dulu: filter, sortir, dan ekspor selalu ada di atas tabel, sesuai permintaan rapat.
2. Status selalu terlihat: setiap item rekam jejak menampilkan lencana status (Draf, Menunggu, Diterima, Ditolak) dan alasan bila ditolak.
3. Validasi dua klik: Kepegawaian melihat bukti dan data berdampingan, lalu menerima atau menolak tanpa pindah halaman.
4. Pegawai tidak pernah bingung "apa yang harus saya isi": kategori dipilih dulu, lalu hanya field yang relevan yang muncul.
5. Bahasa Indonesia sederhana, tanpa istilah teknis pada pesan kesalahan.
6. Dapat dipakai di laptop dan ponsel; tabel lebar bergulir horizontal dengan kolom nama terkunci.

**Peta navigasi**

| Peran | Menu (urutan sidebar) |
| --- | --- |
| Kepegawaian | Beranda, Data Pegawai, Validasi (lencana jumlah menunggu), Data Pelatihan, Pendidikan, Prestasi dan Organisasi, Kinerja, Penilaian, Talent Pool, Laporan, Konfigurasi (Periode, Skor dan Bobot, Unit Kerja, Pengguna). Rilis 2: Evaluasi, Kesenjangan, Rencana Pengembangan |
| Pegawai | Beranda, Profil Saya, Rekam Jejak Saya (tab Pendidikan, Pelatihan dan Sertifikasi, Prestasi, Organisasi), Nilai Saya |

Header memuat nama sistem, pemilih periode aktif, lonceng notifikasi, dan menu akun (ganti kata sandi, keluar).

**Sistem visual**

| Elemen | Ketentuan |
| --- | --- |
| Warna utama | Mengikuti identitas UTI; biru tua sebagai placeholder sampai ada panduan merek resmi |
| Tipografi | Sans-serif sistem (Inter bila tersedia), 14 px badan teks, 16 px pada formulir ponsel |
| Jarak | Kelipatan 8 px; tinggi baris tabel 44 px |
| Status validasi | Draf abu-abu, Menunggu kuning, Diterima hijau, Ditolak merah; selalu disertai teks, tidak hanya warna |
| Status pegawai | Aktif hijau, Nonaktif abu-abu, Resign merah muda |
| Kategori talenta | Sangat Rendah abu tua, Rendah merah, Sedang kuning, Tinggi oranye, Sangat Tinggi hijau (mengikuti warna lembar TALENT POOL) |
| Ikon | Satu set ikon garis yang konsisten (mis. Lucide) |

## 2. Spesifikasi halaman

**2.1 Data Pegawai (Kepegawaian)** — FR-05 sampai FR-12

```text
+---------------------------------------------------------------------------------------------+
| UTI  Penilaian Kinerja Pegawai        Periode: 2026/2027 Ganjil v        [lonceng 3]  Akun v |
+-------------+-------------------------------------------------------------------------------+
| Beranda     | Data Pegawai                                   [Impor Excel] [Ekspor v] [+ Tambah]|
| Data Pegawai|                                                                               |
| Validasi (3)| [Cari nama atau NIK...]  Jenis Unit v  Unit Kerja v  Jabatan v  Status v [Reset]|
| Pelatihan   | 55 pegawai ditemukan                                                          |
| ...         | +--+----------+-------+------------------+--------------+----------+-------+----+|
|             | |No| NIK      | NITK  | Nama             | Jabatan      | Unit     | Mulai |Stat||
|             | +--+----------+-------+------------------+--------------+----------+-------+----+|
|             | | 1| 2128..   | -     | Siska M., S.Kom. | Ka. TU, FTIK | FTIK     | 2021  |Aktif|
|             | | 2| 1428..   | 7700..| Dwi R., S.Kom.   | Staf TU, FTIK| FTIK     | 2014  |Aktif|
|             | +--+----------+-------+------------------+--------------+----------+-------+----+|
|             |                                         Aksi per baris: [Edit] [Hapus]       |
+-------------+-------------------------------------------------------------------------------+
```

- Kolom: No, NIK, NITK, Nama, Jabatan, Unit Kerja, Mulai Kerja, Email, Status, Aksi. Nama bagian (mis. FTIK) tampil di kolom Unit Kerja dan boleh di belakang jabatan.
- Status dapat diubah dari menu baris (Aktif, Nonaktif, Resign) tanpa membuka formulir.
- Hapus membuka dialog konfirmasi yang menyebut nama pegawai.
- Ekspor memakai filter yang sedang aktif; pilihannya PDF atau Excel.
- Formulir Tambah dan Edit berupa panel samping: NIK (dibuat sistem atau diisi), NITK (opsional), nama, jabatan, unit kerja, tanggal mulai, email, status.

**2.2 Antrean Validasi (Kepegawaian)** — FR-21 sampai FR-24

```text
+------------------------------------------------------------------------------------------+
| Validasi    [Semua 3] [Pendidikan 0] [Pelatihan 2] [Prestasi 1] [Organisasi 0]            |
| Filter: Pegawai v   Unit v   Diajukan sejak v                                             |
+--------------------------------------+---------------------------------------------------+
| Daftar menunggu                      | Detail                                            |
| > Dwi Rahmawati  Pelatihan  hari ini | Dwi Rahmawati, S.Kom. - Staf TU, FTIK             |
|   Putri Marina   Pelatihan  kemarin  | Kategori : Pelatihan Eksternal                    |
|   Elin M. Fitri  Prestasi   3 hari   | Nama     : Workshop Karya Tulis Ilmiah            |
|                                      | Lembaga  : KEMENRISTEKDIKTI    Level: Nasional    |
|                                      | Tanggal  : 12 Mar 2026                            |
|                                      | Bukti    : [pratinjau sertifikat.pdf  1,8 MB]     |
|                                      |                                                   |
|                                      | Catatan (wajib bila ditolak): [................]  |
|                                      | [ Tolak ]                         [ Terima ]      |
+--------------------------------------+---------------------------------------------------+
```

- Bukti PDF dan gambar tampil langsung di panel; jenis lain menampilkan tombol Unduh.
- Setelah Terima atau Tolak, item berikutnya otomatis terbuka.
- Tolak tanpa catatan tidak dapat dikirim.

**2.3 Formulir Pelatihan (Pegawai)** — FR-17 sampai FR-20

```text
+---------------------------------------------------------------+
| Tambah Pelatihan atau Sertifikasi                              |
|                                                               |
| 1. Pilih kategori                                             |
|   ( ) Pelatihan Internal   ( ) Pelatihan Eksternal            |
|   ( ) Sertifikasi Kompetensi                                  |
|                                                               |
| 2. Isi data                                                   |
|   Peserta        : Dwi Rahmawati, S.Kom.        (otomatis)    |
|   Nama / skema   : [................................]         |
|   Jenis pelatihan: [................................]         |
|   Lembaga        : [Universitas Teknokrat Indonesia] (internal)|
|   Level          : [Lokal v]                                  |
|   Tanggal        : [12/03/2026]  s.d. [12/03/2026]            |
|                                                               |
| 3. Bukti (wajib, maks. 5 MB)                                  |
|   [ Tarik berkas ke sini atau klik untuk memilih ]            |
|                                                               |
|              [ Simpan Draf ]        [ Kirim untuk Validasi ]  |
+---------------------------------------------------------------+
```

- Memilih Internal mengisi lembaga dengan nama universitas (masih dapat diubah).
- Berkas lebih dari 5 MB ditolak seketika dengan pesan jelas; tipe berbahaya ditolak.
- Untuk Kepegawaian, field Peserta berupa pencarian pegawai yang dapat memilih lebih dari satu orang.

**2.4 Rekam Jejak Saya (Pegawai)**

Tab Pendidikan, Pelatihan dan Sertifikasi, Prestasi, Organisasi. Tiap tab berisi tabel milik sendiri: nama, level atau jenjang, tahun, lencana status, aksi (Lihat, Edit bila belum Diterima, Hapus bila Draf). Item Ditolak menampilkan catatan Kepegawaian di baris dan tombol Perbaiki. Item Diterima tampil dengan ikon gembok dan tulisan "Hubungi Kepegawaian untuk perubahan".

**2.5 Penilaian dan Nilai Saya**

```text
+-----------------------------------------------------------------+
| Nilai Saya - 2026/2027 Ganjil                                   |
|                                                                 |
|  +------------+   +------------+   +------------+               |
|  | Pendidikan |   | Kompetensi |   |  Kinerja   |               |
|  |   80,00    |   |   38,15    |   |   87,50    |               |
|  |  bobot 15% |   |  bobot 45% |   |  bobot 40% |               |
|  +------------+   +------------+   +------------+               |
|                                                                 |
|  Total 64,17    Predikat: Cukup Baik    Talenta: Tinggi         |
|                                                                 |
|  Rincian kompetensi:                                            |
|   Pelatihan 76,67 | Sertifikasi 30,00 | Prestasi 0 | Organisasi 50,00 |
|  Hanya data berstatus Diterima yang dihitung. 1 item menunggu.  |
+-----------------------------------------------------------------+
```

Halaman Penilaian untuk Kepegawaian berupa tabel per periode: nama, pendidikan, kompetensi, kinerja, total, predikat, kategori talenta, dengan tombol Hitung Ulang dan Tutup Periode (dialog konfirmasi yang menjelaskan bahwa nilai akan terkunci). Halaman Kinerja berupa tabel dengan sel Ketercapaian Progja dan Kuesioner yang dapat diisi langsung dan disimpan per baris.

**2.6 Talent Pool**

```text
               Kinerja  Rendah    Sedang    Tinggi    Sangat Tinggi
                         0-44      45-64     65-84     85-100
Potensi Sangat Baik 85+  [  1 ]    [  0 ]    [  2 ]    [  3 ]
Potensi Baik       65-84 [  0 ]    [  2 ]    [  5 ]    [  4 ]
Potensi Cukup      45-64 [  1 ]    [  3 ]    [  6 ]    [  2 ]
Potensi Kurang      0-44 [  0 ]    [  1 ]    [  0 ]    [  0 ]
```

Angka di atas hanya contoh tata letak. Setiap sel berwarna sesuai kategori talenta; klik sel membuka daftar nama dan nilainya. Filter periode dan unit kerja ada di atas matriks.

**2.7 Halaman lain**

| Halaman | Isi singkat |
| --- | --- |
| Login | Email, kata sandi, tombol Masuk; tautan "Lupa kata sandi? Hubungi Kepegawaian"; layar ganti kata sandi pada login pertama |
| Beranda Kepegawaian | Kartu: jumlah pegawai aktif, validasi menunggu, periode aktif, pegawai belum mengisi data; pintasan ke antrean |
| Beranda Pegawai | Status kelengkapan data, item yang ditolak dan perlu diperbaiki, tombol cepat Tambah Pelatihan |
| Data Pelatihan (Kepegawaian) | Tabel satu baris per orang per pelatihan; filter kategori (Internal, Eksternal, Sertifikasi), jenis, level, unit, periode; ekspor PDF dan Excel |
| Laporan | Pilih jenis laporan, atur filter, lihat pratinjau 10 baris pertama, unduh PDF atau Excel |
| Konfigurasi | Periode (buat, aktifkan, tutup), Skor dan Bobot (tabel dapat diubah, dengan peringatan dampak), Unit Kerja, Pengguna (reset kata sandi, aktif atau nonaktif) |

## 3. Komponen, pesan, dan laporan

**Komponen yang dipakai ulang**

| Komponen | Dipakai di | Perilaku kunci |
| --- | --- | --- |
| Tabel data | Hampir semua halaman Kepegawaian | Sortir per kolom, filter di atas, paginasi sisi server (25 baris), kolom nama terkunci di ponsel, status kosong dengan ajakan bertindak |
| Lencana status | Pegawai, validasi, periode | Warna dan teks selalu berpasangan |
| Pengunggah berkas | Semua formulir rekam jejak | Seret dan lepas, cek ukuran 5 MB di browser sebelum dikirim, bilah progres, pratinjau nama dan ukuran, tombol ganti |
| Pratinjau bukti | Antrean validasi, detail item | PDF dan gambar inline, jenis lain unduh |
| Dialog konfirmasi | Hapus pegawai, tutup periode, ubah skor | Menyebut dampak dengan kalimat jelas; tombol berbahaya berwarna merah |
| Lonceng notifikasi | Header | Jumlah belum dibaca, daftar 10 terbaru, tautan langsung ke item |
| Pemilih periode | Header | Menampilkan periode aktif; Kepegawaian dapat melihat periode lama (hanya baca bila ditutup) |
| Tombol ekspor | Data Pegawai, Pelatihan, Laporan | Menu PDF atau Excel; memakai filter yang sedang aktif dan menyebutnya di berkas hasil |

**Keadaan setiap halaman.** Setiap tabel dan formulir memiliki tampilan memuat (kerangka abu-abu), kosong (kalimat penjelasan dan tombol Tambah), dan galat (pesan dan tombol Coba Lagi). Simpan berhasil ditampilkan sebagai toast yang hilang sendiri; kesalahan validasi tampil di bawah field dan fokus pindah ke field pertama yang salah.

**Pesan penting (Bahasa Indonesia)**

| Situasi | Pesan |
| --- | --- |
| Berkas lebih dari 5 MB | Ukuran berkas 7,2 MB melebihi batas 5 MB. Kecilkan ukurannya atau pilih berkas lain. |
| Tipe berkas tidak diizinkan | Jenis berkas ini tidak dapat diunggah. Gunakan PDF, foto, atau dokumen. |
| Kirim tanpa bukti | Bukti wajib dilampirkan sebelum dikirim untuk validasi. |
| Item diterima | Pelatihan Anda sudah divalidasi dan masuk penilaian. |
| Item ditolak | Pelatihan Anda ditolak: {catatan}. Perbaiki lalu kirim ulang. |
| Edit item yang sudah diterima (pegawai) | Data yang sudah divalidasi hanya dapat diubah Kepegawaian. Hubungi Kepegawaian bila ada kesalahan. |
| Tutup periode | Menutup periode 2026/2027 Ganjil akan mengunci nilai 55 pegawai. Lanjutkan? |
| Login salah | Email atau kata sandi salah. |
| NIK sudah ada | NIK ini sudah dipakai oleh {nama}. |

**Aksesibilitas.** Kontras teks minimal 4,5:1; semua fungsi dapat dijalankan dengan keyboard; fokus selalu terlihat; setiap input punya label; target sentuh minimal 44 px; lencana status memakai teks, bukan hanya warna.

**Format laporan (PDF dan Excel)**

| Unsur | PDF | Excel |
| --- | --- | --- |
| Kop | Logo UTI di kiri, nama universitas, unit penerbit (Kepegawaian), alamat resmi (isi dari konfigurasi), garis pemisah | Tiga baris teratas berisi nama universitas, judul laporan, dan filter yang dipakai |
| Judul dan periode | Judul laporan, periode atau tanggal data, tanggal cetak | Sama |
| Tabel | Header berulang tiap halaman, kolom sesuai jenis laporan | Header dibekukan, filter otomatis aktif, lebar kolom menyesuaikan |
| Penutup | Blok tanda tangan: "Mengetahui, Ka. Kepegawaian" dan nama; nomor halaman "x dari y" | Tidak ada |
| Orientasi | Lanskap untuk tabel lebar | Tidak berlaku |

| Laporan | Kolom |
| --- | --- |
| Data pegawai | No, NIK, NITK, Nama, Jabatan, Unit Kerja, Mulai Kerja, Email, Status |
| Data pelatihan | No, Nama atau Skema, Peserta (satu orang per baris), Jenis, Lembaga, Level, Kategori, Tanggal; dapat diurutkan per nama pelatihan agar peserta satu pelatihan berkelompok |
| Rekam jejak pegawai (rilis 2) | Pendidikan, pelatihan, sertifikasi, prestasi, organisasi per pegawai |
| Rekap penilaian (rilis 2) | Tahun akademik, semester, nama, jabatan, nilai tiap variabel, total, predikat |
