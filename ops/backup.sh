#!/usr/bin/env bash
# Nightly backup: the database, and everything candidates uploaded.
#
#   sudo /opt/cefermock/ops/backup.sh
#
# Keeps 14 days. Run by the cefermock-backup systemd timer at 03:20.
#
# The uploads matter as much as the database: a scanned Writing paper
# exists in exactly one place, and a row pointing at a file that is gone
# is not a backup of anything.
set -euo pipefail

DEST="${DEST:-/var/backups/cefermock}"
DB_NAME="${DB_NAME:-cefermock}"
MEDIA_DIR="${MEDIA_DIR:-/opt/cefermock/media}"
KEEP_DAYS="${KEEP_DAYS:-14}"

stamp="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$DEST"

# Owned by root and readable by nobody else: a dump holds every candidate's
# name and Telegram handle.
chmod 700 "$DEST"

db="$DEST/db-$stamp.sql.gz"
media="$DEST/media-$stamp.tar.gz"

# --no-owner so the dump can be restored into a differently-named role.
sudo -u postgres pg_dump --no-owner --clean --if-exists "$DB_NAME" | gzip -9 > "$db.part"
mv "$db.part" "$db"

if [[ -d "$MEDIA_DIR" ]]; then
  tar -czf "$media.part" -C "$(dirname "$MEDIA_DIR")" "$(basename "$MEDIA_DIR")"
  mv "$media.part" "$media"
else
  echo "warning: $MEDIA_DIR does not exist, no uploads backed up" >&2
fi

chmod 600 "$DEST"/*.gz 2>/dev/null || true

# A zero-length dump means pg_dump failed while the pipe still succeeded.
# Better to fail loudly tonight than to find out when restoring.
if [[ ! -s "$db" ]]; then
  echo "ERROR: the database dump is empty" >&2
  exit 1
fi

# Only ever delete our own files, and only after tonight's succeeded.
find "$DEST" -maxdepth 1 -name 'db-*.sql.gz' -mtime "+$KEEP_DAYS" -delete
find "$DEST" -maxdepth 1 -name 'media-*.tar.gz' -mtime "+$KEEP_DAYS" -delete

echo "database $(du -h "$db" | cut -f1)  $db"
[[ -f "$media" ]] && echo "uploads  $(du -h "$media" | cut -f1)  $media"
echo "kept: $(find "$DEST" -maxdepth 1 -name '*.gz' | wc -l | tr -d ' ') files, $KEEP_DAYS days"
