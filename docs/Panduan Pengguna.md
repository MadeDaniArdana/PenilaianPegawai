# Panduan Pengguna: Penilaian Kinerja Pegawai UTI

## Masuk pertama kali

1. Buka tautan sistem dari Kepegawaian, isi **NIK** dan kata sandi awal. (Akun Kepegawaian memakai email.)
2. Buat kata sandi baru (minimal 8 karakter).
3. Lupa kata sandi: hubungi Kepegawaian.

## Untuk Pegawai

**Menambah data.** Di menu samping, bagian **Rekam jejak**, pilih Pendidikan, Pelatihan dan Sertifikasi, Prestasi, atau Organisasi, lalu klik **Tambah**.

- **Simpan Draf**: belum dikirim, boleh belum ada bukti.
- **Kirim untuk Validasi**: diperiksa Kepegawaian.
- Bukti: maksimal 5 MB, berupa PDF, foto, atau dokumen. Bukti wajib, kecuali ijazah pada Pendidikan.
- Tanggal ditulis dd/mm/yyyy, contoh 12/03/2026.

**Status**

| Status | Artinya | Yang bisa Anda lakukan |
| --- | --- | --- |
| Draf | Belum dikirim | Ubah, kirim, hapus |
| Menunggu | Sedang diperiksa | Ubah |
| Ditolak | Ada alasan dari Kepegawaian | Klik **Perbaiki**, lalu kirim ulang |
| Diverifikasi | Masuk penilaian dan terkunci | Hubungi Kepegawaian bila ada kesalahan |

**Nilai.** Menu **Nilai Saya** menampilkan nilai per periode. Hanya data berstatus Diverifikasi yang dihitung. Total muncul setelah nilai kinerja diinput.

## Untuk Kepegawaian

**Awal semester**
1. **Periode**: tambah, lalu aktifkan.
2. **Skor dan Bobot**: periksa bobot dan skor. Pendidikan memakai satu jenjang berstatus Diverifikasi dengan skor tertinggi dari SMA/sederajat, D-3, S-1, S-2, dan S-3. Pelatihan, sertifikasi, prestasi, dan organisasi menjumlahkan poin masing-masing sebelum dikalikan dengan bobotnya. Bobot bawaan: Pendidikan 15%, Kompetensi 25% (Pelatihan 5, Sertifikasi 10, Prestasi 5, Organisasi 5), Kinerja 40%, Kedisiplinan 20%.
3. **Data Pegawai > Impor Excel**: unduh templat, isi, unggah, periksa pratinjau, simpan. Unduh daftar kata sandi awal saat itu juga; tidak bisa diunduh lagi.

**Sepanjang semester**
- **Validasi**: pilih item, periksa data dan bukti, lalu **Terima** atau **Tolak** (alasan wajib).
- **Data Pelatihan / Pendidikan / Prestasi / Organisasi**: menambah untuk satu atau banyak pegawai (**Simpan & Terima** bila sudah diperiksa), mengubah data yang sudah Diterima, atau menghapus.
- Pegawai Nonaktif atau Resign: ubah status di Data Pegawai. Akunnya otomatis dinonaktifkan.

**Akhir semester**
1. **Kinerja**: isi Ketercapaian Progja dan Kuesioner (0-100) tiap pegawai aktif, simpan per baris.
   **Kedisiplinan**: klik **Ambil dari presensi** untuk menarik data kehadiran periode itu dari sistem presensi (dicocokkan lewat NIK), atau isi manual lewat menu Aksi. Nilai = hari hadir tepat waktu ÷ hari kerja × 100; pegawai tanpa data dinilai 0.
2. **Evaluasi**: tinjau hasilnya, termasuk kolom Kategori. **Nilai Kompetensi** menampilkan rincian per pegawai (klik nama), dan **Beranda** menampilkan 5 teratas dan 5 terbawah.
3. **Evaluasi > Tutup Periode**. Ditolak bila masih ada pegawai aktif tanpa nilai kinerja. **Penutupan tidak dapat dibatalkan.**
4. **Rekap Nilai**: tabel semua periode seperti lembar REKAP_NILAI, bisa disaring dan diunduh. Laporan data pegawai dan pelatihan diunduh dari menu **Data Pegawai** dan **Data Pelatihan**.

**Rekam Jejak Pegawai.** Menu **Rekam jejak > Rekam Jejak Pegawai** merangkum pendidikan, pelatihan, sertifikasi, prestasi, dan organisasi seluruh pegawai aktif (hanya data Diterima), bisa difilter per nama atau unit kerja dan diekspor (kertas A3).

**Isi yang sama digabung.** Pada ekspor Data Pelatihan, satu pelatihan ditulis sekali dengan daftar pesertanya; pada ekspor Pendidikan, Prestasi, dan Organisasi, nama dan jabatan satu orang ditulis sekali.

**Ekspor Nilai Kompetensi** disusun seperti lembar "NILAI KOMPETENSI": variabel dan level ke bawah, pegawai ke samping (Jumlah dan Nilai), dengan JUMLAH, TOTAL NILAI per variabel, NILAI TENAGA KEPENDIDIKAN, dan di baris terakhir NILAI (25%) = nilai tersebut x 25%, seperti di lembar. Nilai itu juga menjadi nilai Kompetensi di Rekap Nilai dan Evaluasi. PDF memakai A3, sepuluh pegawai per halaman.

**Per unit kerja.** Semua ekspor dikelompokkan per unit kerja dan nomornya mulai dari 1 di tiap unit. Rekap Nilai memberi rata-rata tiap unit, lalu rata-rata seluruh unit di bagian akhir.

**Hapus unit kerja.** Di **Konfigurasi > Unit Kerja**. Hanya unit yang tidak dipakai pegawai (termasuk riwayat penempatan) yang bisa dihapus.

**Aturan periode.** Tanggal harus berada di tahun akademiknya dan tidak tumpang tindih dengan periode lain. Periode bisa dihapus selama belum ditutup dan belum berisi nilai kinerja. Yang dinilai hanya pegawai aktif yang sudah mulai bekerja sebelum periode berakhir. Setelah ditutup, daftar pegawai, nilai kinerja, dan rincian kompetensinya tetap seperti saat penutupan. Tutup Periode ada di menu Evaluasi.

**Tanda tangan laporan.** Semua ekspor PDF dan Excel memuat blok tanda tangan enam penanda (Mengetahui: Wakil Rektor Bidang Kerjasama dan Umum, Wakil Rektor, Ketua Yayasan; Dibuat Oleh: Ka. Kepegawaian, Rektor, Pembina Yayasan) dengan "Disetujui," di tengah. Ruangnya dibiarkan kosong untuk tanda tangan basah.

Semua menu Rekam jejak dan Penilaian juga punya tombol **Ekspor PDF** dan **Ekspor Excel** yang mengikuti filter di halaman itu. Ekspor rekam jejak hanya memuat data Diterima.
