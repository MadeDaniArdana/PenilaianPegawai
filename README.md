# Penilaian Kinerja Pegawai UTI

Penilaian tenaga kependidikan per semester. Dokumen desain ada di `Document Pendukung/`.

## Menjalankan

1. Salin `.env.example` menjadi `.env` dan isi semua nilainya.
2. `docker compose up -d --build`
3. Buka `https://localhost` (atau domain di `SITE_ADDRESS`) dan masuk dengan `SEED_ADMIN_EMAIL`. Kata sandi awal wajib diganti.

Untuk `localhost`, Caddy memakai sertifikat lokal sehingga browser menampilkan peringatan. Dengan domain publik, sertifikat diurus otomatis.

Service `migrate` menjalankan `prisma migrate deploy` dan seed setiap kali stack dinyalakan, lalu selesai; `app` baru mulai bila itu berhasil. Seed tidak menimpa data yang sudah ada.

## Pengembangan

```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db   # PostgreSQL di 127.0.0.1:54329
npm ci
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```

`npm run lint`, `npm run typecheck`, `npm test`. Tes integrasi memakai database terpisah berakhiran `_tes`.

Tes ujung ke ujung (`npm run test:e2e`) berjalan terhadap stack Docker yang **baru**:
`docker compose down -v` (menghapus seluruh data, jangan di server produksi), `docker compose up -d --build`, `npx playwright install chromium`, lalu `npm run test:e2e`.

## Impor pegawai

Unduh templat di Data Pegawai > Impor Excel. Kolom: NIK, NITK (opsional), Nama, Jabatan, Unit Kerja (harus sudah terdaftar), Mulai Kerja (dd/mm/yyyy), Email, Status (kosong = Aktif). Impor hanya menambah pegawai baru. Daftar kata sandi awal hanya bisa diunduh sekali.
