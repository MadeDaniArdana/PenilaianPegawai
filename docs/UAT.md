# Uji Penerimaan (UAT)

Diisi bersama Kepegawaian sebelum rilis. Tulis Lulus/Gagal dan catatan.

## Kriteria MVP selesai

| No | Kriteria | Cara menguji | Hasil |
| --- | --- | --- | --- |
| 1 | Seluruh pegawai TU dan PusTik terimpor; NIK unik, email (bila ada) tidak ganda | Impor berkas asli; cocokkan jumlah dengan daftar resmi | |
| 2 | Pegawai login, menambah pelatihan berbukti 5 MB, melihat statusnya | Akun pegawai asli, sertifikat asli, dari laptop dan ponsel | |
| 3 | Kepegawaian menerima atau menolak; yang ditolak kembali dengan catatan | Tolak satu item, perbaiki, terima | |
| 4 | Hanya item Diterima memengaruhi nilai | Catat nilai; tambah item Draf dan Menunggu; nilai tidak berubah | |
| 5 | Nilai satu pegawai contoh cocok dengan hitungan manual (selisih nol) | Pilih pegawai nyata, hitung manual, bandingkan | |
| 6 | Ekspor PDF dan Excel berkop dengan filter jenis unit dan kategori pelatihan | Menu Data Pegawai, Data Pelatihan, atau Rekap Nilai; periksa kop, alamat, tanda tangan, nomor halaman | |
| 7 | Pegawai tidak dapat membuka data pegawai lain lewat URL atau API | Salin alamat unduhan bukti pegawai A, buka dengan akun B | |
| 8 | Berjalan dengan satu perintah `docker compose up` | Di server baru | |

## Perlu keputusan Kepegawaian sebelum dipakai

| Hal | Yang dipakai sistem sekarang |
| --- | --- |
| Rumus: jumlah poin tiap komponen tanpa batas x bobot, total maksimal 100 (berbeda dari Schema Database.md) | Berlaku sejak 26/11/2026 |
| Kumulatif atau per periode | Item Diterima s.d. akhir periode (kumulatif) |
| Item yang hanya punya tahun | Dihitung bila tahunnya tidak melewati tahun akhir periode |
| Skor D-1, D-2, D-4 | Belum diisi, tidak dihitung |
| Pegawai yang mulai bekerja setelah periode berakhir | Tetap dinilai bila berstatus Aktif saat penutupan |
| Klasifikasi unit kerja | Usulan awal di menu Unit Kerja |
| Kop, alamat, nama Ka. Kepegawaian, logo | Belum diisi |

## Di luar rilis ini

Evaluasi, kesenjangan, rencana pengembangan, validasi massal, notifikasi email, halaman log audit, kategori talenta berwarna, rincian poin per item, rekap per unit.
