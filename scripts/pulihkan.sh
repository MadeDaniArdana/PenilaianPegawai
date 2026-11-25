#!/bin/sh
# MENIMPA seluruh database dan folder bukti dengan isi backup.
# Pemakaian:  scripts/pulihkan.sh <folder-backup> --timpa
set -eu
export MSYS_NO_PATHCONV=1
D=${1:?Pemakaian: scripts/pulihkan.sh <folder-backup> --timpa}
[ "${2:-}" = "--timpa" ] || { echo "Data saat ini akan ditimpa. Tambahkan --timpa bila yakin." >&2; exit 1; }
[ -f "$D/database.dump" ] && [ -f "$D/bukti.tar.gz" ] || { echo "Folder backup tidak lengkap: $D" >&2; exit 1; }
D=$(cd "$D" && pwd)
cd "$(dirname "$0")/.."

docker compose stop proxy app
docker compose exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --single-transaction' <"$D/database.dump"
docker compose run --rm --no-deps -T app sh -c 'find /data/bukti -mindepth 1 -delete && tar -C /data -xzf -' <"$D/bukti.tar.gz"
docker compose start app proxy
echo "Pemulihan selesai dari $D"
