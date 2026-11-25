# Flow Sistem

## 1. Alur bisnis dan status

Satu siklus penilaian berjalan per semester. Kepegawaian menyiapkan data dan periode, pegawai melengkapi rekam jejak kapan saja, Kepegawaian memvalidasi, lalu di akhir semester kinerja diinput dan periode ditutup.

**Alur satu semester**

1. **Persiapan (Kepegawaian).** Impor data pegawai, buat akun, buat periode baru (tahun akademik dan semester), periksa skor dan bobot.
2. **Pengisian (Pegawai).** Kepegawaian membagikan tautan sistem. Pegawai login dan menambah pendidikan, pelatihan, sertifikasi, prestasi, dan organisasi dengan bukti.
3. **Pengiriman.** Item yang dikirim berstatus Menunggu dan memunculkan notifikasi ke Kepegawaian.
4. **Validasi (Kepegawaian).** Kepegawaian memeriksa bukti lalu menerima atau menolak dengan catatan. Yang ditolak kembali ke pegawai untuk diperbaiki; yang diterima terkunci dan mulai dihitung.
5. **Kinerja (Kepegawaian).** Di akhir semester Kepegawaian menginput Ketercapaian Program Kerja dan Kuesioner per pegawai.
6. **Penilaian.** Sistem menghitung nilai dari item berstatus Diterima. Kepegawaian meninjau tabel penilaian dan talent pool.
7. **Penutupan periode.** Kepegawaian menutup periode; hasil disimpan sebagai snapshot dan tidak berubah lagi.
8. **Pelaporan.** Kepegawaian mengekspor laporan PDF atau Excel berkop dengan filter. Rilis 2: evaluasi, kesenjangan, dan rencana pengembangan untuk semester berikutnya.

**Diagram status item rekam jejak**

```plantuml
@startuml
[*] --> Draf : pegawai atau Kepegawaian\nmembuat item
Draf --> Menunggu : kirim\n(bukti terlampir)
Draf --> [*] : hapus draf
Menunggu --> Menunggu : pemilik mengedit
Menunggu --> Diterima : Kepegawaian menerima
Menunggu --> Ditolak : Kepegawaian menolak\n(catatan wajib)
Ditolak --> Menunggu : pemilik memperbaiki\ndan kirim ulang
Diterima --> Diterima : hanya Kepegawaian mengedit\n(tercatat di audit)

note right of Diterima
  Hanya status ini
  yang masuk penilaian
end note
@enduml
```

**Diagram status periode**

```plantuml
@startuml
[*] --> Dibuat : Kepegawaian membuat periode
Dibuat --> Aktif : diaktifkan\n(periode lain nonaktif)
Aktif --> Ditutup : tutup periode\n(kinerja semua pegawai aktif lengkap)
Ditutup --> [*]

note right of Ditutup
  Nilai terkunci sebagai snapshot.
  Perubahan skor tidak memengaruhi.
end note
@enduml
```

**Status pegawai.** Aktif, Nonaktif, dan Resign dapat saling diganti oleh Kepegawaian. Resign dan Nonaktif menonaktifkan akun login dan mengeluarkan pegawai dari perhitungan periode berikutnya; riwayatnya tetap tersimpan.

## 2. Sequence diagram

Empat alur teknis yang paling menentukan: login, pengiriman dan validasi, penutupan periode, dan ekspor.

**2.1 Login dan ganti kata sandi pertama**

```plantuml
@startuml
actor Pengguna as U
participant "Web" as WEB
participant "Auth.js" as AUTH
database "PostgreSQL" as DB

U -> WEB : email dan kata sandi
WEB -> AUTH : signIn(credentials)
AUTH -> DB : cari user aktif
DB --> AUTH : user dan passwordHash
AUTH -> AUTH : verifikasi argon2
alt cocok
  AUTH --> WEB : sesi (cookie httpOnly)
  alt wajibGantiSandi
    WEB --> U : arahkan ke Ganti Kata Sandi
  else sudah diganti
    WEB --> U : arahkan ke Beranda sesuai peran
  end
else tidak cocok
  AUTH --> WEB : galat umum
  WEB --> U : Email atau kata sandi salah.
end
@enduml
```

**2.2 Pegawai mengirim pelatihan, Kepegawaian memvalidasi**

```plantuml
@startuml
actor Pegawai as PG
actor Kepegawaian as KP
participant "Web (Next.js)" as WEB
participant "Server Action" as SA
participant "Layanan Pelatihan" as SVC
participant "Penyimpan File" as FS
database "PostgreSQL" as DB

PG -> WEB : isi form dan pilih berkas
WEB -> WEB : cek ukuran maksimum 5 MB
PG -> WEB : Kirim untuk Validasi
WEB -> SA : kirimPelatihan(data, berkas)
SA -> SA : requireRole(PEGAWAI), pegawaiId dari sesi
SA -> SVC : buatPelatihan()
SVC -> FS : simpan berkas dengan nama UUID
FS --> SVC : path
SVC -> DB : INSERT berkas dan pelatihan (MENUNGGU)
SVC -> DB : INSERT notifikasi untuk Kepegawaian
SVC --> WEB : berhasil
WEB --> PG : Terkirim, menunggu validasi

...

KP -> WEB : buka Antrean Validasi
WEB -> DB : baca item MENUNGGU
KP -> WEB : Terima atau Tolak (dengan catatan)
WEB -> SA : validasiItem(id, keputusan, catatan)
SA -> SA : requireRole(KEPEGAWAIAN)
alt keputusan Tolak tanpa catatan
  SA --> WEB : galat, catatan wajib
else valid
  SA -> SVC : validasi()
  SVC -> DB : UPDATE status, validator, waktu
  SVC -> DB : INSERT riwayat_validasi dan audit_log
  SVC -> DB : INSERT notifikasi untuk pegawai
  SVC --> WEB : berhasil
  WEB --> KP : buka item berikutnya
end
@enduml
```

**2.3 Penutupan periode**

```plantuml
@startuml
actor Kepegawaian as KP
participant "Web" as WEB
participant "Layanan Penilaian" as SVC
participant "Mesin Penilaian" as CALC
database "PostgreSQL" as DB

KP -> WEB : Tutup periode
WEB -> SVC : tutupPeriode(periodeId)
SVC -> DB : ambil pegawai AKTIF dan kinerja periode
alt ada pegawai aktif tanpa nilai kinerja
  SVC --> WEB : daftar yang belum diinput
  WEB --> KP : Lengkapi kinerja dulu
else kinerja lengkap
  SVC -> DB : ambil konfigurasi aktif dan skor referensi
  loop setiap pegawai aktif
    SVC -> DB : ambil item DITERIMA sampai akhir periode
    SVC -> CALC : hitungPenilaian(item, kinerja, konfigurasi)
    CALC --> SVC : nilai, predikat, kategori talenta
  end
  SVC -> DB : BEGIN
  SVC -> DB : INSERT hasil_penilaian dengan snapshot konfigurasi
  SVC -> DB : UPDATE periode (ditutup)
  SVC -> DB : INSERT audit_log
  SVC -> DB : COMMIT
  SVC --> WEB : ringkasan jumlah pegawai dan rata-rata
  WEB --> KP : Periode terkunci
end
@enduml
```

**2.4 Ekspor laporan**

```plantuml
@startuml
actor Kepegawaian as KP
participant "Web" as WEB
participant "Route Handler\n/api/ekspor/{jenis}" as API
participant "Layanan Laporan" as SVC
database "PostgreSQL" as DB

KP -> WEB : atur filter, pilih PDF atau Excel
WEB -> API : GET /api/ekspor/pelatihan?format=pdf&kategori=SERTIFIKASI_KOMPETENSI
API -> API : requireRole(KEPEGAWAIAN)
API -> SVC : buatLaporan(jenis, format, filter)
SVC -> DB : query dengan filter (hanya status DITERIMA)
DB --> SVC : baris data
alt format PDF
  SVC -> SVC : render kop dan tabel (react-pdf)
else format Excel
  SVC -> SVC : tulis baris kop dan tabel (ExcelJS)
end
SVC --> API : aliran berkas
API --> WEB : Content-Disposition attachment
WEB --> KP : berkas terunduh
@enduml
```

**Aturan yang muncul dari alur ini**

- Periode tidak dapat ditutup bila ada pegawai aktif tanpa nilai kinerja; sistem menampilkan daftar nama yang belum lengkap.
- Ekspor data pelatihan hanya memuat item Diterima, sesuai rapat bahwa data baru "masuk database" setelah divalidasi.
- Semua perubahan status menulis riwayat validasi dan audit dalam transaksi yang sama dengan perubahan data.
