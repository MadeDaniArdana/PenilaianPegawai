# Operasional: pemasangan, backup, pemulihan

## Pemasangan di server

Perlu Docker Engine dan Docker Compose, serta port 80 dan 443 yang bebas.

1. Salin kode ke server, lalu `cp .env.example .env`.
2. Isi `.env`:
   - `DB_USER`, `DB_NAME`, `DB_PASSWORD` (acak, tanpa `@ : / ? #`).
   - `AUTH_SECRET`: `openssl rand -base64 48`.
   - `APP_URL` dan `SITE_ADDRESS`: nama domain. Domain publik mendapat sertifikat HTTPS otomatis dari Caddy.
   - `SEED_ADMIN_EMAIL` dan `SEED_ADMIN_PASSWORD` (minimal 8 karakter): akun Kepegawaian pertama. Dipakai sekali.
   - `KOP_ALAMAT`: alamat pada kop laporan. Kop surat di pojok kiri atas ekspor memakai berkas `public/logo-uti.png`. Nama penanda tangan memakai nama bawaan di `src/modules/ttd/pejabat.ts` (ganti di sana bila pejabat berganti).
3. Logo (opsional): letakkan PNG di `public/logo-uti.png` sebelum membangun image.
4. `docker compose up -d --build`
5. Masuk, ganti kata sandi, lalu periksa **Periode**, **Unit Kerja**, dan **Skor dan Bobot** sebelum mengimpor pegawai.

Hanya port 80 dan 443 yang terbuka. Jangan memakai `docker-compose.dev.yml` di server.

## Backup

Setiap malam, ke lokasi di luar server (NAS atau penyimpanan kampus):

```sh
scripts/backup.sh /mnt/nas/penilaian-kinerja
```

Contoh crontab (pukul 01.00):

```cron
0 1 * * * /opt/penilaian-kinerja/scripts/backup.sh /mnt/nas/penilaian-kinerja >> /var/log/backup-kinerja.log 2>&1
```

Isi tiap folder: `database.dump` dan `bukti.tar.gz`. Backup harian disimpan 30 hari; salinan tanggal 1 disimpan 12 bulan. Backup berisi data pribadi, jadi batasi akses ke foldernya. File `.env` tidak ikut: simpan salinannya di tempat aman.

## Pemulihan

**Menimpa seluruh data saat ini.**

```sh
scripts/pulihkan.sh /mnt/nas/penilaian-kinerja/harian/20270101-010000 --timpa
```

Uji pemulihan ke server percobaan setiap kuartal dan catat hasilnya.

## Pembaruan dan kembali ke versi sebelumnya

1. Jalankan backup.
2. Ambil kode baru, lalu `docker compose up -d --build`. Migrasi database berjalan otomatis (service `migrate`).
3. Bila gagal: kembali ke commit sebelumnya dan bangun ulang. Migrasi tidak dibatalkan otomatis; bila skema sudah berubah, pulihkan juga backup dari langkah 1.

## Pemeriksaan bila bermasalah

```sh
docker compose ps -a              # migrate harus "Exited (0)", yang lain "Up"
docker compose logs app --tail 50
docker compose logs migrate
```

- Pesan "Server sedang bermasalah" saat login: periksa log `app` dan status `db`.
- Akun terkunci karena salah sandi 5 kali: tunggu 15 menit atau `docker compose restart app`.
- Lupa sandi Kepegawaian: belum ada fitur reset untuk akun Kepegawaian. Hubungi tim pengembang.

## Sistem presensi (menu Kedisiplinan)

Isi `PRESENSI_API_URL` (dan `PRESENSI_API_TOKEN` bila perlu) di `.env`. Aplikasi memanggil `GET {PRESENSI_API_URL}?mulai=YYYY-MM-DD&selesai=YYYY-MM-DD` dengan header `Authorization: Bearer <token>`, dan mengharapkan JSON `[{ "nik", "hari_kerja", "hadir_tepat_waktu", "terlambat", "tidak_hadir" }]` (atau dibungkus `{ "data": [...] }`). Bila format endpoint berbeda, sesuaikan `src/modules/kedisiplinan/presensi.ts`. Tanpa endpoint, nilai bisa diisi manual.
