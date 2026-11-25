#!/bin/sh
# Backup database dan folder bukti. Pemakaian:  scripts/backup.sh /lokasi/di-luar-server
# Retensi: harian 30 hari, salinan tanggal 1 disimpan 12 bulan.
set -eu
export MSYS_NO_PATHCONV=1 # Git Bash di Windows
TUJUAN=${1:?Pemakaian: scripts/backup.sh <folder-tujuan>}
mkdir -p "$TUJUAN/harian" "$TUJUAN/bulanan"
TUJUAN=$(cd "$TUJUAN" && pwd)
cd "$(dirname "$0")/.."

D="$TUJUAN/harian/$(date +%Y%m%d-%H%M%S)"
mkdir "$D.tmp"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' >"$D.tmp/database.dump"
docker compose exec -T app tar -C /data -czf - bukti >"$D.tmp/bukti.tar.gz"
# Pastikan keduanya bisa dibaca sebelum dianggap berhasil.
docker compose exec -T db pg_restore --list <"$D.tmp/database.dump" >/dev/null
tar -tzf - <"$D.tmp/bukti.tar.gz" >/dev/null
mv "$D.tmp" "$D"

if [ "$(date +%d)" = "01" ]; then cp -r "$D" "$TUJUAN/bulanan/"; fi
find "$TUJUAN/harian" -mindepth 1 -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
find "$TUJUAN/bulanan" -mindepth 1 -maxdepth 1 -type d -mtime +366 -exec rm -rf {} +
echo "Backup selesai: $D"
