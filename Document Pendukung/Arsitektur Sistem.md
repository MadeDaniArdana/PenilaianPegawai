# Arsitektur Sistem

## 1. Gambaran arsitektur

Satu aplikasi Next.js (monolit modular) melayani antarmuka dan logika di server, berbicara ke PostgreSQL lewat Prisma, dan menyimpan bukti di volume disk. Seluruhnya berjalan dalam Docker Compose di satu server UTI. Monolit dipilih karena penggunanya puluhan sampai ratusan orang dan tim kecil; memecah menjadi layanan terpisah hanya menambah biaya operasi.

```plantuml
@startuml
skinparam componentStyle rectangle
actor "Kepegawaian" as KP
actor "Pegawai" as PG

node "Browser" {
  [Antarmuka Web React] as UI
}

node "Server UTI (Docker Compose)" {
  component "Caddy atau Nginx\nHTTPS" as PX

  node "Container app" {
    [Next.js App Router\nServer Components, Server Actions,\nRoute Handlers] as NX
    [Layanan domain\npegawai, rekam jejak, validasi,\npenilaian, laporan] as SVC
    [Mesin penilaian\nfungsi murni] as CALC
    [Prisma Client] as ORM
    [Penyimpan file\nStorageDriver] as STO
  }

  database "PostgreSQL" as DB
  folder "Volume bukti" as VOL
  [Backup harian\npg_dump dan arsip bukti] as BK
}

KP --> UI
PG --> UI
UI --> PX : HTTPS
PX --> NX
NX --> SVC
SVC --> CALC
SVC --> ORM
SVC --> STO
ORM --> DB
STO --> VOL
BK --> DB
BK --> VOL
@enduml
```

**Keputusan teknologi**

| Lapisan | Pilihan | Alasan |
| --- | --- | --- |
| Framework | Next.js App Router, TypeScript mode ketat | Ditetapkan di rapat; satu basis kode untuk UI dan server |
| Database | PostgreSQL | Ditetapkan di rapat; transaksi dan constraint kuat untuk data penilaian |
| ORM | Prisma | Ditetapkan di rapat (catatan menulis "OLM"); skema, migrasi, dan tipe dari satu sumber |
| Kontainer | Docker dan Docker Compose | Ditetapkan di rapat; lingkungan sama di dev dan produksi |
| Autentikasi | Auth.js dengan Credentials, kata sandi di-hash argon2 | Cukup untuk dua peran; tanpa ketergantungan layanan luar |
| Validasi | Zod, dipakai di form dan di server | Satu skema untuk dua sisi |
| UI | Tailwind CSS, komponen shadcn/ui, TanStack Table, React Hook Form | Tabel dengan filter dan sortir adalah inti aplikasi |
| Ekspor Excel | ExcelJS | Menulis .xlsx tanpa Excel terpasang |
| Ekspor PDF | @react-pdf/renderer | Kop dan tabel tanpa browser headless, image Docker tetap kecil |
| Penyimpanan bukti | Disk lokal di volume Docker lewat StorageDriver | Mudah diganti ke S3 atau MinIO tanpa ubah layanan |
| Pengujian | Vitest (mesin penilaian, layanan), Playwright (alur utama) | Rumus nilai harus teruji |
| Log | pino, JSON ke stdout | Dibaca oleh Docker |

## 2. Struktur kode dan lapisan

Kode dikelompokkan per modul domain, bukan per jenis file, agar satu fitur ada di satu folder.

```text
penilaian-kinerja-pegawai-uti/
  docker-compose.yml
  Dockerfile
  .env.example
  prisma/
    schema.prisma
    migrations/
    seed.ts                 skor referensi, bobot, unit kerja, akun Kepegawaian awal
  src/
    app/
      (auth)/login/
      (kepegawaian)/        pegawai, validasi, penilaian, talent-pool, laporan, konfigurasi
      (pegawai)/            profil, rekam-jejak, nilai-saya
      api/
        berkas/[id]/        unduh bukti (cek hak akses)
        ekspor/[jenis]/     PDF dan Excel
    modules/
      pegawai/              schema.ts (zod), queries.ts, service.ts, actions.ts
      pendidikan/
      pelatihan/
      prestasi/
      organisasi/
      validasi/
      kinerja/
      penilaian/
      talent-pool/
      laporan/
    lib/
      auth.ts  rbac.ts  db.ts  storage.ts  audit.ts
      scoring/              engine.ts, engine.test.ts, config.ts
      export/               excel.ts, pdf/kop.tsx
    components/             tabel data, form, badge status, dialog validasi
  tests/                    e2e Playwright
```

**Aturan lapisan**

1. Halaman membaca data lewat `queries.ts`; perubahan lewat Server Action di `actions.ts`.
2. Setiap action memanggil `requireRole()` lebih dulu, memvalidasi masukan dengan Zod, lalu memanggil `service.ts`. Logika bisnis hanya ada di `service.ts` dan `lib/scoring`.
3. Mesin penilaian (`lib/scoring/engine.ts`) adalah fungsi murni: masukan berupa daftar item Diterima dan konfigurasi, keluaran berupa nilai. Ini membuatnya mudah diuji.
4. Service yang mengubah data menulis ke `AuditLog` dalam transaksi yang sama.

**Otorisasi.** Pemeriksaan dilakukan di server pada setiap action dan route handler, bukan hanya dengan menyembunyikan menu. Peran Pegawai selalu memakai `pegawaiId` dari sesi, tidak pernah dari parameter URL atau form, sehingga pegawai tidak bisa membaca atau mengubah data orang lain. Middleware hanya mengarahkan pengguna yang belum login.

**Perhitungan nilai.** Untuk periode yang masih terbuka, nilai dihitung saat dibaca dari item berstatus Diterima. Saat Kepegawaian menutup periode, hasil dihitung sekali dan disimpan di `HasilPenilaian` beserta salinan konfigurasi yang dipakai; periode tertutup tidak berubah walau skor referensi diubah.

**Unggah bukti.** Alurnya: server menerima multipart, menolak bila lebih dari 5 MB, memeriksa tipe dari isi file, mengganti nama menjadi UUID, menyimpan di volume `/data/bukti/<tahun>/<uuid>`, dan mencatat metadata di tabel `Berkas`. Unduhan lewat `api/berkas/[id]` yang memeriksa bahwa pemohon adalah pemilik berkas atau Kepegawaian, dikirim dengan `Content-Disposition: attachment`.

**Notifikasi.** Tabel `Notifikasi` di database; lonceng di header membaca jumlah belum dibaca lewat polling ringan tiap 30 detik. Email dapat ditambahkan lewat SMTP di rilis berikutnya tanpa mengubah modul validasi.

## 3. Docker, konfigurasi, dan operasi

**docker-compose.yml**

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER} -d ${DB_NAME}"]
      interval: 10s
      timeout: 5s
      retries: 5

  app:
    build: .
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@db:5432/${DB_NAME}
      AUTH_SECRET: ${AUTH_SECRET}
      APP_URL: ${APP_URL}
      UPLOAD_DIR: /data/bukti
      MAX_UPLOAD_MB: "5"
      TZ: Asia/Jakarta
    volumes:
      - bukti:/data/bukti
    expose:
      - "3000"

  proxy:
    image: caddy:2-alpine
    restart: unless-stopped
    depends_on:
      - app
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data

volumes:
  pgdata:
  bukti:
  caddy_data:
```

**Dockerfile** (multi-stage, output standalone)

```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
RUN mkdir -p /data/bukti && chown -R node:node /data /app
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node server.js"]
```

Catatan: `next.config` perlu `output: "standalone"`. Pada image standalone, jalankan Prisma CLI dari image build atau tambahkan paket `prisma` ke dependencies agar `migrate deploy` tersedia; uji langkah ini sebelum rilis.

**Variabel lingkungan (.env.example)**

| Variabel | Fungsi |
| --- | --- |
| DB\_USER, DB\_PASSWORD, DB\_NAME | Kredensial PostgreSQL |
| AUTH\_SECRET | Kunci penanda sesi, acak minimal 32 karakter |
| APP\_URL | URL publik aplikasi, untuk HTTPS dan tautan |
| UPLOAD\_DIR, MAX\_UPLOAD\_MB | Folder bukti dan batas ukuran (5) |
| SEED\_ADMIN\_EMAIL, SEED\_ADMIN\_PASSWORD | Akun Kepegawaian pertama, dipakai sekali oleh seed |

**Keamanan operasional**

- Hanya port 80 dan 443 terbuka; database tidak dipublikasikan ke luar jaringan Docker.
- Rahasia hanya di file `.env` server, tidak masuk repo; `.env.example` berisi nama variabel saja.
- Header keamanan (CSP, X-Content-Type-Options, frame-ancestors) diatur di Caddy atau `next.config`.
- Akun Kepegawaian awal wajib ganti kata sandi pada login pertama.

**Backup dan pemulihan**

1. Setiap malam: `pg_dump` ke file terkompres dan arsip folder bukti ke lokasi di luar server (NAS atau penyimpanan kampus).
2. Retensi 30 hari; salinan bulanan disimpan 12 bulan.
3. Uji pemulihan ke server percobaan setiap kuartal, dicatat hasilnya.

**Pengembangan, pengujian, dan rilis**

1. Lokal: `docker compose up db` lalu `npm run dev`; migrasi dengan `npx prisma migrate dev`.
2. Setiap pull request menjalankan lint, type-check, Vitest, dan build.
3. Rilis: tarik kode, `docker compose build app`, `docker compose up -d`; migrasi berjalan otomatis saat container app mulai. Simpan tag image per rilis agar dapat dikembalikan.
