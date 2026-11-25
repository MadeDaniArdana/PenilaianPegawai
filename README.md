# Penilaian Kinerja Pegawai UTI

Penilaian tenaga kependidikan per semester. Dokumen desain ada di `Document Pendukung/`.

- [Panduan pengguna](docs/Panduan%20Pengguna.md)
- [Operasional: pemasangan, backup, pemulihan](docs/Operasional.md)
- [Daftar uji penerimaan](docs/UAT.md)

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

Tes ujung ke ujung memakai stack uji terpisah (volume sendiri, port 8443), sehingga data stack utama aman. Opsi `-p kinerja-e2e` wajib dipakai di ketiga perintah:

```sh
docker compose -p kinerja-e2e -f docker-compose.yml -f docker-compose.e2e.yml up -d --build
npx playwright install chromium && npm run test:e2e
docker compose -p kinerja-e2e -f docker-compose.yml -f docker-compose.e2e.yml down -v
```

## Data uji dari spreadsheet lama

Memuat berkas "FTIK - TENAGA KEPENDIDIKAN" (pegawai, rekam jejak, nilai kinerja) ke database pada `DATABASE_URL`. **Hanya untuk pengembangan**: sebagian isian dikarang (NIK `DUMMY-<baris>`, tanggal pelatihan, tahun lulus, berkas bukti). Aman diulang.

```
npx tsx --conditions=react-server scripts/muat-contoh.ts "FTIK - TENAGA KEPENDIDIKAN (sertikom).xlsx"
```

## Bukti

Maksimal 5 MB. Tipe dikenali dari isi berkas: PDF, JPG, PNG, GIF, WEBP, BMP, TIFF, HEIC, Word/Excel/PowerPoint, OpenDocument, RTF. Berkas eksekusi, skrip, teks polos, ZIP biasa, dan dokumen bermakro ditolak.

Berkas disimpan di volume `bukti` (Docker). `npm run dev` menyimpan ke `./data/bukti` di komputer, padahal databasenya sama: bukti yang diunggah lewat satu mode tidak bisa dibuka dari mode lain.

## Impor pegawai

Unduh templat di Data Pegawai > Impor Excel. Kolom: NIK, NITK (opsional), Nama, Jabatan, Unit Kerja (harus sudah terdaftar), Mulai Kerja (dd/mm/yyyy), Email (opsional), Status (kosong = Aktif). Pegawai masuk memakai NIK. Impor hanya menambah pegawai baru. Daftar kata sandi awal hanya bisa diunduh sekali.
