# Use Case dan Activity Diagram (PlantUML)

## 1. Use case

Dua aktor memakai 18 use case. Kepegawaian memiliki akses kelola dan validasi; Pegawai hanya mengisi rekam jejak sendiri dan melihat nilainya.

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Kepegawaian" as KP
actor "Pegawai" as PG

rectangle "Penilaian Kinerja Pegawai UTI" {
  usecase "UC-01 Login dan ganti kata sandi" as UC01
  usecase "UC-02 Kelola periode" as UC02
  usecase "UC-03 Kelola data pegawai" as UC03
  usecase "UC-04 Impor data pegawai dari Excel" as UC04
  usecase "UC-05 Ubah status dan unit kerja pegawai" as UC05
  usecase "UC-06 Kelola pendidikan" as UC06
  usecase "UC-07 Kelola pelatihan dan sertifikasi" as UC07
  usecase "UC-08 Kelola prestasi dan organisasi" as UC08
  usecase "UC-09 Unggah bukti (maks. 5 MB)" as UC09
  usecase "UC-10 Validasi item" as UC10
  usecase "UC-11 Input kinerja" as UC11
  usecase "UC-12 Lihat dan hitung penilaian" as UC12
  usecase "UC-13 Tutup periode" as UC13
  usecase "UC-14 Lihat talent pool" as UC14
  usecase "UC-15 Ekspor laporan PDF dan Excel" as UC15
  usecase "UC-16 Lihat nilai dan rekam jejak sendiri" as UC16
  usecase "UC-17 Atur skor dan bobot" as UC17
  usecase "UC-18 Terima notifikasi" as UC18
}

KP --> UC01
KP --> UC02
KP --> UC03
KP --> UC04
KP --> UC05
KP --> UC06
KP --> UC07
KP --> UC08
KP --> UC10
KP --> UC11
KP --> UC12
KP --> UC13
KP --> UC14
KP --> UC15
KP --> UC17
KP --> UC18

PG --> UC01
PG --> UC06
PG --> UC07
PG --> UC08
PG --> UC16
PG --> UC18

UC07 ..> UC09 : <<include>>
UC08 ..> UC09 : <<include>>
UC09 ..> UC06 : <<extend>>
UC10 ..> UC18 : <<include>>
UC13 ..> UC12 : <<include>>
UC14 ..> UC12 : <<include>>
@enduml
```

**Daftar use case**

| ID | Use case | Aktor | Prasyarat | Hasil | FR |
| --- | --- | --- | --- | --- | --- |
| UC-01 | Login dan ganti kata sandi | Keduanya | Akun aktif | Sesi dimulai; login pertama wajib ganti kata sandi | FR-01, FR-02 |
| UC-02 | Kelola periode | Kepegawaian | Login | Periode dibuat, diaktifkan, atau ditutup | FR-04 |
| UC-03 | Kelola data pegawai | Kepegawaian | Login | Pegawai ditambah, diubah, dihapus (soft delete), difilter | FR-05 s.d. FR-09, FR-12 |
| UC-04 | Impor data pegawai | Kepegawaian | Berkas Excel sesuai templat | Pegawai baru dan akun tersimpan; laporan hasil impor | FR-10 |
| UC-05 | Ubah status dan unit kerja | Kepegawaian | Pegawai ada | Status Aktif, Nonaktif, atau Resign; riwayat unit tersimpan | FR-07, FR-11 |
| UC-06 | Kelola pendidikan | Keduanya | Login | Riwayat pendidikan bertambah (tidak menimpa) dan menunggu validasi | FR-14 s.d. FR-16 |
| UC-07 | Kelola pelatihan dan sertifikasi | Keduanya | Login | Item berstatus Draf atau Menunggu | FR-17 s.d. FR-19 |
| UC-08 | Kelola prestasi dan organisasi | Keduanya | Login | Item berstatus Draf atau Menunggu | FR-25, FR-26 |
| UC-09 | Unggah bukti | Keduanya | Berkas maks. 5 MB, tipe aman | Berkas tersimpan dan terkait ke item | FR-20 |
| UC-10 | Validasi item | Kepegawaian | Ada item Menunggu | Diterima (terkunci, mulai dihitung) atau Ditolak (kembali ke pegawai) | FR-21 s.d. FR-24 |
| UC-11 | Input kinerja | Kepegawaian | Periode aktif | Nilai progja dan kuesioner tersimpan per pegawai | FR-27, FR-28 |
| UC-12 | Lihat dan hitung penilaian | Kepegawaian | Periode ada | Nilai tiap variabel, total, predikat, kategori talenta | FR-29 s.d. FR-35 |
| UC-13 | Tutup periode | Kepegawaian | Kinerja semua pegawai aktif lengkap | Snapshot hasil tersimpan; periode terkunci | FR-33 |
| UC-14 | Lihat talent pool | Kepegawaian | Penilaian tersedia | Matriks potensi x kinerja dengan daftar nama | FR-36, FR-37 |
| UC-15 | Ekspor laporan | Kepegawaian | Login | Berkas PDF atau Excel berkop dengan filter | FR-41 s.d. FR-43 |
| UC-16 | Lihat nilai dan rekam jejak sendiri | Pegawai | Login | Nilai, rincian, dan status item sendiri | FR-13, FR-28 |
| UC-17 | Atur skor dan bobot | Kepegawaian | Login | Konfigurasi baru berlaku untuk perhitungan berikutnya | FR-30 |
| UC-18 | Terima notifikasi | Keduanya | Login | Daftar notifikasi dan jumlah belum dibaca | FR-23 |

## 2. Activity diagram

Tujuh diagram dengan jalur renang (swimlane) per pelaku: Kepegawaian, Pegawai, dan Sistem.

**AD-01 Tambah pegawai dan akun** (UC-03)

```plantuml
@startuml
|Kepegawaian|
start
:Klik Tambah Pegawai;
:Isi data pegawai;
|Sistem|
:Validasi isian dan keunikan NIK dan email;
while (Ada kesalahan?) is (ya)
  :Tampilkan pesan kesalahan;
  |Kepegawaian|
  :Perbaiki data;
  |Sistem|
  :Validasi ulang;
endwhile (tidak)
:Simpan pegawai berstatus Aktif;
:Buat akun dengan kata sandi awal;
:Catat audit log;
|Kepegawaian|
:Terima konfirmasi;
stop
@enduml
```

**AD-02 Impor data pegawai dari Excel** (UC-04)

```plantuml
@startuml
|Kepegawaian|
start
:Unduh templat Excel;
:Isi data lalu unggah berkas;
|Sistem|
:Baca baris dan validasi;
:Tampilkan pratinjau\n(baris valid dan bermasalah);
|Kepegawaian|
if (Ada baris bermasalah?) then (ya)
  :Perbaiki berkas atau\npilih lewati baris bermasalah;
else (tidak)
  :Lanjut ke konfirmasi;
endif
:Konfirmasi impor;
|Sistem|
:Simpan baris valid dalam satu transaksi;
:Buat akun untuk pegawai baru;
:Tampilkan laporan hasil impor;
|Kepegawaian|
stop
@enduml
```

**AD-03 Pegawai menambah pelatihan atau sertifikasi** (UC-07, UC-09)

```plantuml
@startuml
|Pegawai|
start
:Klik Tambah Pelatihan;
:Pilih kategori\n(Internal, Eksternal, Sertifikasi);
:Isi nama, jenis, lembaga, level, tanggal;
:Pilih berkas bukti;
|Sistem|
while (Berkas lebih dari 5 MB\natau tipe tidak aman?) is (ya)
  :Tampilkan pesan penolakan;
  |Pegawai|
  :Pilih berkas lain;
  |Sistem|
endwhile (tidak)
|Pegawai|
if (Kirim sekarang?) then (ya)
  |Sistem|
  :Status Menunggu;
  :Kirim notifikasi ke Kepegawaian;
else (simpan draf)
  |Sistem|
  :Status Draf;
endif
|Pegawai|
stop
@enduml
```

**AD-04 Validasi item** (UC-10)

```plantuml
@startuml
|Kepegawaian|
start
:Buka Antrean Validasi;
:Pilih item Menunggu;
:Periksa data dan pratinjau bukti;
if (Data dan bukti sesuai?) then (ya)
  :Klik Terima;
  |Sistem|
  :Status Diterima dan item terkunci;
  :Catat validator, waktu, riwayat, audit;
  :Notifikasi diterima ke pegawai;
else (tidak)
  :Isi catatan alasan penolakan;
  :Klik Tolak;
  |Sistem|
  :Status Ditolak;
  :Catat riwayat dan audit;
  :Notifikasi ditolak beserta catatan;
  |Pegawai|
  :Perbaiki item dan kirim ulang;
  |Sistem|
  :Status kembali Menunggu;
endif
|Kepegawaian|
stop
@enduml
```

**AD-05 Penilaian akhir semester dan penutupan periode** (UC-11 sampai UC-13)

```plantuml
@startuml
|Kepegawaian|
start
:Pilih periode aktif;
:Input Ketercapaian Progja dan Kuesioner\ntiap pegawai aktif;
|Sistem|
:Hitung nilai kinerja sebagai rata-rata;
:Hitung nilai pendidikan dan kompetensi\ndari item Diterima;
:Hitung total, predikat, potensi,\ndan kategori talenta;
|Kepegawaian|
:Tinjau tabel penilaian dan talent pool;
if (Perlu koreksi data?) then (ya)
  :Perbaiki item atau nilai kinerja;
  |Sistem|
  :Hitung ulang;
  |Kepegawaian|
endif
:Klik Tutup Periode;
|Sistem|
if (Kinerja semua pegawai aktif lengkap?) then (ya)
  :Simpan hasil penilaian dan snapshot konfigurasi;
  :Kunci periode;
  |Kepegawaian|
  :Terima konfirmasi periode tertutup;
else (tidak)
  :Tampilkan daftar yang belum lengkap;
  |Kepegawaian|
  :Lengkapi nilai kinerja;
endif
stop
@enduml
```

**AD-06 Ekspor laporan** (UC-15)

```plantuml
@startuml
|Kepegawaian|
start
:Buka Data Pegawai atau Data Pelatihan;
:Atur filter\n(jenis unit kerja, unit, jabatan, status\natau kategori, jenis, level);
:Pilih format PDF atau Excel;
|Sistem|
:Ambil data sesuai filter;
if (Format?) then (PDF)
  :Susun kop, tabel, dan tanda tangan;
else (Excel)
  :Susun baris kop, tabel, dan filter otomatis;
endif
:Kirim berkas;
|Kepegawaian|
:Unduh berkas;
stop
@enduml
```

**AD-07 Ubah status atau pindah unit kerja** (UC-05)

```plantuml
@startuml
|Kepegawaian|
start
:Cari pegawai di Data Pegawai;
if (Tindakan?) then (ubah status)
  :Pilih Aktif, Nonaktif, atau Resign;
  |Sistem|
  if (Nonaktif atau Resign?) then (ya)
    :Nonaktifkan akun login;
    :Keluarkan dari perhitungan periode berikutnya;
  else (Aktif)
    :Aktifkan akun login;
  endif
else (pindah unit)
  :Pilih unit kerja dan jabatan baru;
  |Sistem|
  :Tutup riwayat unit lama dan buat yang baru;
endif
:Catat audit log;
|Kepegawaian|
stop
@enduml
```

Cara melihat diagram: tempel kode ke plantuml.com atau ekstensi PlantUML di VS Code. Diagram ini belum dijalankan lewat penerjemah PlantUML; bila ada kesalahan sintaks saat dirender, kirim pesan galatnya agar dapat diperbaiki.
