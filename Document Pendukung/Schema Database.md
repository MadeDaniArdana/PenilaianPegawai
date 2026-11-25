# Schema Database

## 1. ERD

Database memiliki 19 tabel dalam dua kelompok: data pegawai dan rekam jejak (diagram 1), serta penilaian dan analisis (diagram 2). Nama field sama dengan skema Prisma di bagian 2. Item rekam jejak (pendidikan, pelatihan, prestasi, organisasi) berbagi pola yang sama: milik satu pegawai, punya satu berkas bukti, dan melewati alur validasi.

**Diagram 1. Pegawai, rekam jejak, dan validasi**

```plantuml
@startuml
hide circle
skinparam linetype ortho

entity "UnitKerja" as UnitKerja {
  * id : uuid <<PK>>
  --
  * nama : text <<unique>>
  * jenis : JenisUnitKerja
}

entity "Pegawai" as Pegawai {
  * id : uuid <<PK>>
  --
  * nik : text <<unique>>
  nitk : text <<unique>>
  * nama : text
  * jabatan : text
  * unitKerjaId : uuid <<FK>>
  * mulaiKerja : date
  * email : text <<unique>>
  * status : StatusPegawai
  dihapusPada : timestamp
}

entity "User" as User {
  * id : uuid <<PK>>
  --
  * email : text <<unique>>
  * passwordHash : text
  * peran : Peran
  pegawaiId : uuid <<FK>>
  * wajibGantiSandi : boolean
}

entity "RiwayatUnitKerja" as RiwayatUnitKerja {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * unitKerjaId : uuid <<FK>>
  * jabatan : text
  * mulai : date
  selesai : date
}

entity "Pendidikan" as Pendidikan {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * jenjang : JenjangPendidikan
  * jurusan : text
  * institusi : text
  * tahunLulus : int
  berkasId : uuid <<FK>>
  * status : StatusValidasi
}

entity "Pelatihan" as Pelatihan {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * kategori : KategoriPelatihan
  * nama : text
  * jenis : text
  * lembaga : text
  * level : LevelKegiatan
  * tanggalMulai : date
  berkasId : uuid <<FK>>
  * status : StatusValidasi
}

entity "Prestasi" as Prestasi {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * nama : text
  * level : LevelKegiatan
  * hasil : HasilPrestasi
  * tahun : int
  berkasId : uuid <<FK>>
  * status : StatusValidasi
}

entity "Organisasi" as Organisasi {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * nama : text
  * peran : PeranOrganisasi
  * tahun : int
  berkasId : uuid <<FK>>
  * status : StatusValidasi
}

entity "Berkas" as Berkas {
  * id : uuid <<PK>>
  --
  * namaAsli : text
  * mime : text
  * ukuran : int
  * path : text
  * diunggahOlehId : uuid <<FK>>
}

entity "RiwayatValidasi" as RiwayatValidasi {
  * id : uuid <<PK>>
  --
  * jenisItem : JenisItem
  * itemId : uuid
  * status : StatusValidasi
  catatan : text
  * validatorId : uuid <<FK>>
}

UnitKerja ||--o{ Pegawai : menaungi
Pegawai ||--o| User : punya akun
Pegawai ||--o{ RiwayatUnitKerja : riwayat unit
UnitKerja ||--o{ RiwayatUnitKerja
Pegawai ||--o{ Pendidikan
Pegawai ||--o{ Pelatihan
Pegawai ||--o{ Prestasi
Pegawai ||--o{ Organisasi
Berkas |o--o{ Pendidikan : bukti
Berkas |o--o{ Pelatihan : bukti
Berkas |o--o{ Prestasi : bukti
Berkas |o--o{ Organisasi : bukti
User ||--o{ RiwayatValidasi : memvalidasi
Pendidikan ..> RiwayatValidasi
Pelatihan ..> RiwayatValidasi
Prestasi ..> RiwayatValidasi
Organisasi ..> RiwayatValidasi

note bottom of RiwayatValidasi
  Merujuk item lewat jenisItem dan itemId,
  tanpa foreign key (garis putus-putus).
end note
@enduml
```

**Diagram 2. Penilaian dan analisis**

```plantuml
@startuml
hide circle
skinparam linetype ortho

entity "Periode" as Periode {
  * id : uuid <<PK>>
  --
  * tahunAkademik : text
  * semester : Semester
  * mulai : date
  * selesai : date
  * aktif : boolean
  * ditutup : boolean
}

entity "Pegawai" as Pegawai {
  * id : uuid <<PK>>
}

entity "User" as User {
  * id : uuid <<PK>>
}

entity "Kinerja" as Kinerja {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * periodeId : uuid <<FK>>
  * ketercapaianProgja : decimal
  * kuesioner : decimal
  * diinputOlehId : uuid <<FK>>
}

entity "KonfigurasiPenilaian" as KonfigurasiPenilaian {
  * id : uuid <<PK>>
  --
  * bobotPendidikan : decimal
  * bobotKompetensi : decimal
  * bobotKinerja : decimal
  * bobotPelatihan : decimal
  * bobotSertifikasi : decimal
  * bobotPrestasi : decimal
  * bobotOrganisasi : decimal
  * plafon : decimal
  * aktif : boolean
}

entity "SkorReferensi" as SkorReferensi {
  * id : uuid <<PK>>
  --
  * kelompok : KelompokSkor
  * kunci : text
  * skor : decimal
}

entity "HasilPenilaian" as HasilPenilaian {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * periodeId : uuid <<FK>>
  * nilaiPendidikan : decimal
  * nilaiKompetensi : decimal
  * nilaiKinerja : decimal
  * total : decimal
  * predikat : Predikat
  * kategoriTalenta : KategoriTalenta
  * konfigurasiSnapshot : json
}

entity "Kesenjangan" as Kesenjangan {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * periodeId : uuid <<FK>>
  pendidikan : text
  kompetensi : text
  kinerja : text
}

entity "RencanaPengembangan" as RencanaPengembangan {
  * id : uuid <<PK>>
  --
  * pegawaiId : uuid <<FK>>
  * periodeId : uuid <<FK>>
  * jenis : JenisRencana
  * langkah : text
  * tercapai : boolean
}

entity "Notifikasi" as Notifikasi {
  * id : uuid <<PK>>
  --
  * penerimaId : uuid <<FK>>
  * judul : text
  * dibaca : boolean
}

entity "AuditLog" as AuditLog {
  * id : uuid <<PK>>
  --
  aktorId : uuid <<FK>>
  * aksi : text
  * entitas : text
  * entitasId : text
  sebelum : json
  sesudah : json
}

Pegawai ||--o{ Kinerja
Periode ||--o{ Kinerja
User ||--o{ Kinerja : menginput
Pegawai ||--o{ HasilPenilaian
Periode ||--o{ HasilPenilaian
Pegawai ||--o{ Kesenjangan
Periode ||--o{ Kesenjangan
Pegawai ||--o{ RencanaPengembangan
Periode ||--o{ RencanaPengembangan
User ||--o{ Notifikasi
User |o--o{ AuditLog
KonfigurasiPenilaian ..> HasilPenilaian : disalin saat periode ditutup
SkorReferensi ..> HasilPenilaian : disalin saat periode ditutup
@enduml
```

Cara melihat diagram: tempel kode ke plantuml.com atau ekstensi PlantUML di VS Code.

## 2. Skema Prisma (schema.prisma)

Ditulis untuk PostgreSQL. Nama model dan field memakai bahasa Indonesia; nama tabel di database snake\_case lewat `@map`. Bila memakai Prisma versi terbaru yang memindahkan URL koneksi ke `prisma.config.ts`, sesuaikan blok `datasource` dan `generator` mengikuti dokumentasi versi tersebut.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ---------- ENUM ----------

enum Peran {
  KEPEGAWAIAN
  PEGAWAI
}

enum StatusPegawai {
  AKTIF
  NONAKTIF
  RESIGN
}

enum JenisUnitKerja {
  FAKULTAS
  BIRO_BAGIAN
  LEMBAGA
  UPT_PUSAT
  PIMPINAN
}

enum Semester {
  GANJIL
  GENAP
}

enum JenjangPendidikan {
  SMA
  D1
  D2
  D3
  D4
  S1
  S2
  S3
}

enum KategoriPelatihan {
  INTERNAL
  EKSTERNAL
  SERTIFIKASI_KOMPETENSI
}

enum LevelKegiatan {
  LOKAL
  REGIONAL
  NASIONAL
  INTERNASIONAL
}

enum HasilPrestasi {
  JUARA
  PESERTA
}

enum PeranOrganisasi {
  KETUA
  WAKIL
  SEKRETARIS
  BENDAHARA
  KOORDINATOR
  ANGGOTA
}

enum StatusValidasi {
  DRAF
  MENUNGGU
  DITERIMA
  DITOLAK
}

enum JenisItem {
  PENDIDIKAN
  PELATIHAN
  PRESTASI
  ORGANISASI
}

enum KelompokSkor {
  PENDIDIKAN
  LEVEL_PELATIHAN
  LEVEL_SERTIFIKASI
  PRESTASI
  ORGANISASI
}

enum Predikat {
  KURANG_BAIK
  CUKUP_BAIK
  BAIK
  SANGAT_BAIK
}

enum TingkatPotensi {
  KURANG
  CUKUP
  BAIK
  SANGAT_BAIK
}

enum TingkatKinerja {
  RENDAH
  SEDANG
  TINGGI
  SANGAT_TINGGI
}

enum KategoriTalenta {
  SANGAT_RENDAH
  RENDAH
  SEDANG
  TINGGI
  SANGAT_TINGGI
}

enum JenisRencana {
  PENDIDIKAN
  PELATIHAN
  SERTIFIKASI
}

// ---------- PEGAWAI DAN AKUN ----------

model UnitKerja {
  id      String         @id @default(uuid())
  nama    String         @unique
  jenis   JenisUnitKerja
  pegawai Pegawai[]
  riwayat RiwayatUnitKerja[]

  @@index([jenis])
  @@map("unit_kerja")
}

model Pegawai {
  id          String        @id @default(uuid())
  nik         String        @unique
  nitk        String?       @unique
  nama        String
  jabatan     String
  unitKerjaId String
  unitKerja   UnitKerja     @relation(fields: [unitKerjaId], references: [id])
  mulaiKerja  DateTime      @db.Date
  email       String        @unique
  status      StatusPegawai @default(AKTIF)
  tanggalResign DateTime?   @db.Date
  dihapusPada DateTime?
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  user        User?
  riwayatUnit RiwayatUnitKerja[]
  pendidikan  Pendidikan[]
  pelatihan   Pelatihan[]
  prestasi    Prestasi[]
  organisasi  Organisasi[]
  kinerja     Kinerja[]
  hasil       HasilPenilaian[]
  kesenjangan Kesenjangan[]
  rencana     RencanaPengembangan[]

  @@index([unitKerjaId, status])
  @@index([status])
  @@index([nama])
  @@map("pegawai")
}

model RiwayatUnitKerja {
  id          String    @id @default(uuid())
  pegawaiId   String
  pegawai     Pegawai   @relation(fields: [pegawaiId], references: [id])
  unitKerjaId String
  unitKerja   UnitKerja @relation(fields: [unitKerjaId], references: [id])
  jabatan     String
  mulai       DateTime  @db.Date
  selesai     DateTime? @db.Date

  @@index([pegawaiId, mulai])
  @@map("riwayat_unit_kerja")
}

model User {
  id              String    @id @default(uuid())
  email           String    @unique
  passwordHash    String
  peran           Peran
  wajibGantiSandi Boolean   @default(true)
  aktif           Boolean   @default(true)
  terakhirLogin   DateTime?
  pegawaiId       String?   @unique
  pegawai         Pegawai?  @relation(fields: [pegawaiId], references: [id])
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  validasiPendidikan Pendidikan[]
  validasiPelatihan  Pelatihan[]
  validasiPrestasi   Prestasi[]
  validasiOrganisasi Organisasi[]
  riwayatValidasi    RiwayatValidasi[]
  kinerjaDiinput     Kinerja[]
  berkas             Berkas[]
  notifikasi         Notifikasi[]
  auditLog           AuditLog[]

  @@map("pengguna")
}

// ---------- BERKAS ----------

model Berkas {
  id             String   @id @default(uuid())
  namaAsli       String
  mime           String
  ukuran         Int // byte, maksimum 5 MB (5242880) dicek di aplikasi
  path           String   @unique
  sha256         String?
  diunggahOlehId String
  diunggahOleh   User     @relation(fields: [diunggahOlehId], references: [id])
  createdAt      DateTime @default(now())

  pendidikan Pendidikan[]
  pelatihan  Pelatihan[]
  prestasi   Prestasi[]
  organisasi Organisasi[]

  @@map("berkas")
}

// ---------- REKAM JEJAK (semua melewati validasi) ----------

model Pendidikan {
  id               String            @id @default(uuid())
  pegawaiId        String
  pegawai          Pegawai           @relation(fields: [pegawaiId], references: [id])
  jenjang          JenjangPendidikan
  jurusan          String
  institusi        String
  tahunLulus       Int
  berkasId         String?
  berkas           Berkas?           @relation(fields: [berkasId], references: [id], onDelete: SetNull)
  status           StatusValidasi    @default(DRAF)
  diajukanPada     DateTime?
  divalidasiOlehId String?
  divalidasiOleh   User?             @relation(fields: [divalidasiOlehId], references: [id], onDelete: SetNull)
  divalidasiPada   DateTime?
  catatanValidasi  String?           @db.Text
  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt

  @@index([pegawaiId, status])
  @@index([status])
  @@map("pendidikan")
}

model Pelatihan {
  id               String            @id @default(uuid())
  pegawaiId        String
  pegawai          Pegawai           @relation(fields: [pegawaiId], references: [id])
  kategori         KategoriPelatihan
  nama             String // nama atau skema pelatihan, diketik
  jenis            String // mis. Pelayanan Prima, diketik
  lembaga          String // penyelenggara, diketik
  level            LevelKegiatan
  tanggalMulai     DateTime          @db.Date
  tanggalSelesai   DateTime?         @db.Date
  berkasId         String?
  berkas           Berkas?           @relation(fields: [berkasId], references: [id], onDelete: SetNull)
  status           StatusValidasi    @default(DRAF)
  diajukanPada     DateTime?
  divalidasiOlehId String?
  divalidasiOleh   User?             @relation(fields: [divalidasiOlehId], references: [id], onDelete: SetNull)
  divalidasiPada   DateTime?
  catatanValidasi  String?           @db.Text
  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt

  @@index([pegawaiId, status])
  @@index([kategori, level])
  @@index([status])
  @@index([nama])
  @@map("pelatihan")
}

model Prestasi {
  id               String         @id @default(uuid())
  pegawaiId        String
  pegawai          Pegawai        @relation(fields: [pegawaiId], references: [id])
  nama             String
  level            LevelKegiatan
  hasil            HasilPrestasi
  tahun            Int
  berkasId         String?
  berkas           Berkas?        @relation(fields: [berkasId], references: [id], onDelete: SetNull)
  status           StatusValidasi @default(DRAF)
  diajukanPada     DateTime?
  divalidasiOlehId String?
  divalidasiOleh   User?          @relation(fields: [divalidasiOlehId], references: [id], onDelete: SetNull)
  divalidasiPada   DateTime?
  catatanValidasi  String?        @db.Text
  createdAt        DateTime       @default(now())
  updatedAt        DateTime       @updatedAt

  @@index([pegawaiId, status])
  @@index([status])
  @@map("prestasi")
}

model Organisasi {
  id               String          @id @default(uuid())
  pegawaiId        String
  pegawai          Pegawai         @relation(fields: [pegawaiId], references: [id])
  nama             String // organisasi atau kepanitiaan
  peran            PeranOrganisasi
  tahun            Int
  berkasId         String?
  berkas           Berkas?         @relation(fields: [berkasId], references: [id], onDelete: SetNull)
  status           StatusValidasi  @default(DRAF)
  diajukanPada     DateTime?
  divalidasiOlehId String?
  divalidasiOleh   User?           @relation(fields: [divalidasiOlehId], references: [id], onDelete: SetNull)
  divalidasiPada   DateTime?
  catatanValidasi  String?         @db.Text
  createdAt        DateTime        @default(now())
  updatedAt        DateTime        @updatedAt

  @@index([pegawaiId, status])
  @@index([status])
  @@map("organisasi")
}

model RiwayatValidasi {
  id          String         @id @default(uuid())
  jenisItem   JenisItem
  itemId      String // merujuk ke tabel sesuai jenisItem, tanpa foreign key
  status      StatusValidasi
  catatan     String?        @db.Text
  validatorId String
  validator   User           @relation(fields: [validatorId], references: [id])
  createdAt   DateTime       @default(now())

  @@index([jenisItem, itemId])
  @@map("riwayat_validasi")
}

// ---------- PERIODE DAN PENILAIAN ----------

model Periode {
  id            String    @id @default(uuid())
  tahunAkademik String // contoh: 2026/2027
  semester      Semester
  mulai         DateTime  @db.Date
  selesai       DateTime  @db.Date
  aktif         Boolean   @default(false)
  ditutup       Boolean   @default(false)
  ditutupPada   DateTime?

  kinerja     Kinerja[]
  hasil       HasilPenilaian[]
  kesenjangan Kesenjangan[]
  rencana     RencanaPengembangan[]

  @@unique([tahunAkademik, semester])
  @@map("periode")
}

model Kinerja {
  id                 String   @id @default(uuid())
  pegawaiId          String
  pegawai            Pegawai  @relation(fields: [pegawaiId], references: [id])
  periodeId          String
  periode            Periode  @relation(fields: [periodeId], references: [id])
  ketercapaianProgja Decimal  @db.Decimal(5, 2) // 0-100
  kuesioner          Decimal  @db.Decimal(5, 2) // 0-100
  catatan            String?  @db.Text
  diinputOlehId      String
  diinputOleh        User     @relation(fields: [diinputOlehId], references: [id])
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  @@unique([pegawaiId, periodeId])
  @@map("kinerja")
}

model SkorReferensi {
  id       String       @id @default(uuid())
  kelompok KelompokSkor
  kunci    String // PENDIDIKAN: S3 | LEVEL_*: NASIONAL | PRESTASI: NASIONAL:JUARA | ORGANISASI: KETUA
  skor     Decimal      @db.Decimal(5, 2)

  @@unique([kelompok, kunci])
  @@map("skor_referensi")
}

model KonfigurasiPenilaian {
  id               String   @id @default(uuid())
  aktif            Boolean  @default(true)
  bobotPendidikan  Decimal  @db.Decimal(5, 2) @default(15)
  bobotKompetensi  Decimal  @db.Decimal(5, 2) @default(45)
  bobotKinerja     Decimal  @db.Decimal(5, 2) @default(40)
  bobotPelatihan   Decimal  @db.Decimal(5, 2) @default(10)
  bobotSertifikasi Decimal  @db.Decimal(5, 2) @default(15)
  bobotPrestasi    Decimal  @db.Decimal(5, 2) @default(10)
  bobotOrganisasi  Decimal  @db.Decimal(5, 2) @default(10)
  plafonPelatihan  Decimal  @db.Decimal(7, 2) @default(300)
  plafonSertifikasi Decimal @db.Decimal(7, 2) @default(300)
  plafonPrestasi   Decimal  @db.Decimal(7, 2) @default(300)
  plafonOrganisasi Decimal  @db.Decimal(7, 2) @default(300)
  ambangCukup      Int      @default(45) // nilai < 45 = Kurang
  ambangBaik       Int      @default(65) // 45 s.d. < 65 = Cukup
  ambangSangatBaik Int      @default(85) // 65 s.d. < 85 = Baik; 85 ke atas = Sangat Baik
  createdAt        DateTime @default(now())

  @@map("konfigurasi_penilaian")
}

model HasilPenilaian {
  id                 String          @id @default(uuid())
  pegawaiId          String
  pegawai            Pegawai         @relation(fields: [pegawaiId], references: [id])
  periodeId          String
  periode            Periode         @relation(fields: [periodeId], references: [id])
  jabatan            String // salinan saat periode ditutup
  unitKerja          String // salinan saat periode ditutup
  nilaiPendidikan    Decimal         @db.Decimal(5, 2)
  nilaiPelatihan     Decimal         @db.Decimal(5, 2)
  nilaiSertifikasi   Decimal         @db.Decimal(5, 2)
  nilaiPrestasi      Decimal         @db.Decimal(5, 2)
  nilaiOrganisasi    Decimal         @db.Decimal(5, 2)
  nilaiKompetensi    Decimal         @db.Decimal(5, 2)
  nilaiKinerja       Decimal         @db.Decimal(5, 2)
  total              Decimal         @db.Decimal(5, 2)
  predikat           Predikat
  potensi            Decimal         @db.Decimal(5, 2)
  tingkatPotensi     TingkatPotensi
  tingkatKinerja     TingkatKinerja
  kategoriTalenta    KategoriTalenta
  konfigurasiSnapshot Json // bobot, plafon, skor referensi yang dipakai
  dihitungPada       DateTime        @default(now())

  @@unique([pegawaiId, periodeId])
  @@index([periodeId, kategoriTalenta])
  @@map("hasil_penilaian")
}

model Kesenjangan {
  id          String  @id @default(uuid())
  pegawaiId   String
  pegawai     Pegawai @relation(fields: [pegawaiId], references: [id])
  periodeId   String
  periode     Periode @relation(fields: [periodeId], references: [id])
  pendidikan  String? @db.Text
  kompetensi  String? @db.Text
  kinerja     String? @db.Text
  langkah     String? @db.Text

  @@unique([pegawaiId, periodeId])
  @@map("kesenjangan")
}

model RencanaPengembangan {
  id        String       @id @default(uuid())
  pegawaiId String
  pegawai   Pegawai      @relation(fields: [pegawaiId], references: [id])
  periodeId String
  periode   Periode      @relation(fields: [periodeId], references: [id])
  jenis     JenisRencana
  langkah   String       @db.Text
  rencanaWaktu String? // mis. Mei - Juni 2027
  tercapai  Boolean      @default(false)
  catatan   String?      @db.Text

  @@index([pegawaiId, periodeId])
  @@map("rencana_pengembangan")
}

// ---------- PENDUKUNG ----------

model Notifikasi {
  id         String   @id @default(uuid())
  penerimaId String
  penerima   User     @relation(fields: [penerimaId], references: [id], onDelete: Cascade)
  judul      String
  isi        String?  @db.Text
  tautan     String?
  dibaca     Boolean  @default(false)
  createdAt  DateTime @default(now())

  @@index([penerimaId, dibaca])
  @@map("notifikasi")
}

model AuditLog {
  id        String   @id @default(uuid())
  aktorId   String?
  aktor     User?    @relation(fields: [aktorId], references: [id], onDelete: SetNull)
  aksi      String // mis. PEGAWAI_UBAH_STATUS, VALIDASI_TERIMA
  entitas   String // nama tabel
  entitasId String
  sebelum   Json?
  sesudah   Json?
  createdAt DateTime @default(now())

  @@index([entitas, entitasId])
  @@index([createdAt])
  @@map("audit_log")
}
```

## 3. Aturan data dan perhitungan

**Transisi status validasi** (berlaku untuk pendidikan, pelatihan, prestasi, dan organisasi)

| Dari | Ke | Oleh | Syarat |
| --- | --- | --- | --- |
| (baru) | Draf | Pegawai atau Kepegawaian | Disimpan tanpa dikirim |
| Draf atau Ditolak | Menunggu | Pemilik atau Kepegawaian | Semua field wajib terisi; bukti terunggah (kecuali pendidikan) |
| Menunggu | Diterima | Kepegawaian | Mencatat validator dan waktu; item mulai dihitung |
| Menunggu | Ditolak | Kepegawaian | Catatan alasan wajib; item kembali ke pegawai |
| Diterima | Diterima (diedit) | Kepegawaian saja | Perubahan dicatat di audit; pegawai tidak bisa mengedit |

Pegawai boleh mengedit item berstatus Draf, Menunggu, atau Ditolak. Setiap perubahan status menulis satu baris `RiwayatValidasi` dan satu notifikasi. Item yang dibuat oleh Kepegawaian atas nama pegawai tetap melewati status yang sama, dan Kepegawaian dapat langsung menerimanya.

**Aturan integritas**

- `Pegawai.nik` unik dan tidak berubah; `nitk` unik bila diisi. Penghapusan pegawai berupa soft delete (`dihapusPada`) agar rekam jejak dan hasil penilaian lama tetap utuh.
- Pegawai berstatus Nonaktif atau Resign tidak ikut perhitungan periode berikutnya dan akunnya dinonaktifkan; asumsi ini perlu dikonfirmasi.
- `Kinerja` unik per (pegawai, periode); nilai 0-100 diperiksa di aplikasi dan dengan CHECK constraint di migrasi SQL.
- `Berkas.ukuran` maksimum 5.242.880 byte; satu berkas dimiliki satu item.
- Periode yang `ditutup` tidak dapat diubah, dan `HasilPenilaian` miliknya tidak dihitung ulang.
- Hanya satu `Periode` dengan `aktif = true` dan satu `KonfigurasiPenilaian` dengan `aktif = true`, dijaga dengan partial unique index di migrasi SQL.

**Mesin penilaian** (`src/lib/scoring/engine.ts`, fungsi murni; plafon 300 hanya contoh)

```ts
type Konfigurasi = {
  bobot: { pendidikan: number; kompetensi: number; kinerja: number;
           pelatihan: number; sertifikasi: number; prestasi: number; organisasi: number };
  plafon: { pelatihan: number; sertifikasi: number; prestasi: number; organisasi: number };
  skor: {
    pendidikan: Record<string, number>;       // S3: 100, S2: 90, ...
    levelPelatihan: Record<string, number>;   // NASIONAL: 90, ...
    levelSertifikasi: Record<string, number>;
    prestasi: Record<string, number>;         // "NASIONAL:JUARA": 80, ...
    organisasi: Record<string, number>;       // KETUA: 100, ...
  };
  ambang: { cukup: number; baik: number; sangatBaik: number }; // 45, 65, 85
};

export type ItemDiterima = {
  pendidikan: { jenjang: string }[];
  pelatihan: { kategori: string; level: string }[];
  prestasi: { level: string; hasil: string }[];
  organisasi: { peran: string }[];
};

const klip = (n: number) => Math.min(100, Math.max(0, n));
const nilaiDariPoin = (poin: number, plafon: number) => klip((poin / plafon) * 100);
const jumlah = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function tingkat(n: number, a: Konfigurasi["ambang"]): 0 | 1 | 2 | 3 {
  return n >= a.sangatBaik ? 3 : n >= a.baik ? 2 : n >= a.cukup ? 1 : 0;
}

export function hitungPenilaian(
  item: ItemDiterima,
  kinerja: { progja: number; kuesioner: number },
  cfg: Konfigurasi,
) {
  const s = cfg.skor;
  const b = cfg.bobot;

  const nPendidikan = Math.max(0, ...item.pendidikan.map((p) => s.pendidikan[p.jenjang] ?? 0));

  const pelatihan = item.pelatihan.filter((p) => p.kategori !== "SERTIFIKASI_KOMPETENSI");
  const sertifikasi = item.pelatihan.filter((p) => p.kategori === "SERTIFIKASI_KOMPETENSI");

  const nPelatihan = nilaiDariPoin(jumlah(pelatihan.map((p) => s.levelPelatihan[p.level] ?? 0)), cfg.plafon.pelatihan);
  const nSertifikasi = nilaiDariPoin(jumlah(sertifikasi.map((p) => s.levelSertifikasi[p.level] ?? 0)), cfg.plafon.sertifikasi);
  const nPrestasi = nilaiDariPoin(jumlah(item.prestasi.map((p) => s.prestasi[`${p.level}:${p.hasil}`] ?? 0)), cfg.plafon.prestasi);
  const nOrganisasi = nilaiDariPoin(jumlah(item.organisasi.map((o) => s.organisasi[o.peran] ?? 0)), cfg.plafon.organisasi);

  const nKompetensi =
    (b.pelatihan * nPelatihan + b.sertifikasi * nSertifikasi +
     b.prestasi * nPrestasi + b.organisasi * nOrganisasi) / b.kompetensi;

  const nKinerja = (kinerja.progja + kinerja.kuesioner) / 2;
  const total = (b.pendidikan * nPendidikan + b.kompetensi * nKompetensi + b.kinerja * nKinerja) / 100;
  const potensi = (nPendidikan + nKompetensi) / 2;

  const idxPotensi = tingkat(potensi, cfg.ambang);
  const idxKinerja = tingkat(nKinerja, cfg.ambang);
  const jumlahIdx = idxPotensi + idxKinerja; // 0..6
  const kategoriTalenta =
    jumlahIdx <= 1 ? "SANGAT_RENDAH" : jumlahIdx === 2 ? "RENDAH" :
    jumlahIdx === 3 ? "SEDANG" : jumlahIdx === 4 ? "TINGGI" : "SANGAT_TINGGI";
  const predikat = ["KURANG_BAIK", "CUKUP_BAIK", "BAIK", "SANGAT_BAIK"][tingkat(total, cfg.ambang)];

  return { nPendidikan, nPelatihan, nSertifikasi, nPrestasi, nOrganisasi,
           nKompetensi, nKinerja, total, potensi, predikat, idxPotensi, idxKinerja, kategoriTalenta };
}
```

**Kasus uji acuan** (dengan skor dan bobot di atas, plafon 300 per variabel)

| Masukan | Perhitungan | Hasil |
| --- | --- | --- |
| S-1; pelatihan 2 lokal dan 1 nasional; sertifikasi 1 nasional; tanpa prestasi; organisasi 3 anggota; progja 100, kuesioner 75 | Pendidikan 80; Pelatihan 230/300 = 76,67; Sertifikasi 90/300 = 30; Prestasi 0; Organisasi 150/300 = 50; Kompetensi (10 x 76,67 + 15 x 30 + 10 x 0 + 10 x 50) / 45 = 38,15; Kinerja 87,5 | Total 64,17 (Cukup Baik); Potensi 59,07 (Cukup); Kinerja Sangat Tinggi; kategori talenta Tinggi |

Kasus ini menjadi unit test pertama. Tambahkan juga satu pegawai nyata dari spreadsheet yang dihitung manual oleh Kepegawaian sebagai kasus penerimaan.

## 4. Data awal (seed)

| Tabel | Isi seed |
| --- | --- |
| SkorReferensi PENDIDIKAN | S3 100, S2 90, S1 80, D3 70, SMA 60 (D1, D2, D4 menunggu keputusan Kepegawaian) |
| SkorReferensi LEVEL\_PELATIHAN dan LEVEL\_SERTIFIKASI | INTERNASIONAL 100, NASIONAL 90, REGIONAL 80, LOKAL 70 |
| SkorReferensi PRESTASI | INTERNASIONAL:JUARA 100, INTERNASIONAL:PESERTA 90, NASIONAL:JUARA 80, NASIONAL:PESERTA 70, REGIONAL:JUARA 60, REGIONAL:PESERTA 50, LOKAL:JUARA 40, LOKAL:PESERTA 30 |
| SkorReferensi ORGANISASI | KETUA 100, WAKIL 90, SEKRETARIS 80, BENDAHARA 70, KOORDINATOR 60, ANGGOTA 50 |
| KonfigurasiPenilaian | Bobot 15/45/40; pelatihan 10, sertifikasi 15, prestasi 10, organisasi 10; plafon 300 (contoh); ambang 45/65/85 |
| UnitKerja (usulan klasifikasi, konfirmasi ke Kepegawaian) | FAKULTAS: FTIK, FEB, FSIP. BIRO\_BAGIAN: BAAK, Kepegawaian, Keuangan, Humas dan Marketing, Administrasi dan Kesekretariatan, Kerumahtanggaan, Kemahasiswaan, Magister dan Kelas Karyawan, Pelatihan Combased dan PKL. LEMBAGA: LPM, LPPM. UPT\_PUSAT: PusTik, Perpustakaan. PIMPINAN: Wakil Rektor, Wakil Rektor I, Wakil Rektor IV |
| User | Satu akun KEPEGAWAIAN awal dari SEED\_ADMIN\_EMAIL, wajib ganti kata sandi |
| Periode | Satu periode contoh yang aktif |

## 5. Pemetaan spreadsheet ke tabel

| Sheet FTIK | Tujuan di database | Catatan |
| --- | --- | --- |
| DATA PEGAWAI | Pegawai, UnitKerja | Baris sekat (FTIK, FEB, ...) dibuang; nama bagian menjadi UnitKerja |
| DATA PELATIHAN | Pelatihan | Kolom peserta berisi banyak nama; dipecah menjadi satu baris per orang. Level "Provinsi" dipetakan ke REGIONAL. Bukti belum ada: status awal Diterima dengan tanda "data lama tanpa bukti" bila Kepegawaian setuju |
| REKAM JEJAK PEGAWAI | Pendidikan, Pelatihan, Prestasi, Organisasi | Sel berisi daftar bernomor dipecah per item |
| TABEL PENILAIAN | KonfigurasiPenilaian, SkorReferensi | Satu kali impor lewat seed |
| NILAI KOMPETENSI | Dihitung oleh mesin penilaian | Tidak disimpan; formula sheet dipakai hanya sebagai pembanding |
| NILAI\_KINERJA | Kinerja | Kolom Ketercapaian Progja dan Kuisioner; rerata dihitung |
| REKAP\_NILAI dan EVALUASI | HasilPenilaian | Bobot lama 60/40 tidak diimpor sebagai hasil resmi |
| TALENT POOL | Aturan kategori di mesin penilaian | Tabel 4x4 menjadi fungsi, bukan data |
| KESENJANGAN | Kesenjangan | Rilis 2 |
| RENCANA PENGEMBANGAN | RencanaPengembangan | Rilis 2 |
| Sheet14 | Tidak diimpor | Berisi golongan berdasarkan masa kerja; menjadi FR-45 bila aturannya resmi |
| Sheet15 | Tidak diimpor | Versi awal data pelatihan dengan kolom peserta bernomor |
