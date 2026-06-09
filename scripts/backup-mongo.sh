#!/usr/bin/env bash
#
# Massar — nightly MongoDB backup to off-site object storage (via rclone).
#
# Dumps the database from the running `db` container, gzips it, uploads it to a
# remote bucket (Cloudflare R2 / Backblaze B2 / S3), and prunes old copies.
#
# Setup once:
#   sudo apt-get install -y rclone
#   rclone config                     # create a remote named e.g. "r2"
#   chmod +x scripts/backup-mongo.sh
# Cron (run nightly at 02:30, log to a file):
#   30 2 * * * /opt/massar/scripts/backup-mongo.sh >> /var/log/massar-backup.log 2>&1
#
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-/opt/massar}"
COMPOSE_FILE="${COMPOSE_FILE:-$PROJECT_DIR/docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-$PROJECT_DIR/.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/massar}"

# Load Mongo creds + rclone settings from the server .env
set -a; [ -f "$ENV_FILE" ] && . "$ENV_FILE"; set +a

REMOTE="${BACKUP_RCLONE_REMOTE:?set BACKUP_RCLONE_REMOTE in .env}"
REMOTE_PATH="${BACKUP_RCLONE_PATH:?set BACKUP_RCLONE_PATH in .env}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
DB_NAME="${MONGODB_DB:-massar_db}"

ts="$(date +%Y%m%d-%H%M%S)"
archive="$BACKUP_DIR/massar-${DB_NAME}-${ts}.archive.gz"
mkdir -p "$BACKUP_DIR"

echo "[$(date -Is)] dumping ${DB_NAME} ..."
docker compose -f "$COMPOSE_FILE" exec -T db \
  mongodump \
    --username "$MONGO_INITDB_ROOT_USERNAME" \
    --password "$MONGO_INITDB_ROOT_PASSWORD" \
    --authenticationDatabase admin \
    --db "$DB_NAME" --archive --gzip > "$archive"

echo "[$(date -Is)] dumped $(du -h "$archive" | cut -f1) -> $archive"

echo "[$(date -Is)] uploading to ${REMOTE}:${REMOTE_PATH} ..."
rclone copy "$archive" "${REMOTE}:${REMOTE_PATH}/" --transfers 1 --retries 3

# Prune old backups (local + remote)
find "$BACKUP_DIR" -name 'massar-*.archive.gz' -mtime +"$RETENTION_DAYS" -delete
rclone delete "${REMOTE}:${REMOTE_PATH}/" --min-age "${RETENTION_DAYS}d" || true

echo "[$(date -Is)] backup complete."

# ── Restore (manual) ─────────────────────────────────────────────────────────
# rclone copy r2:massar-backups/massar-massar_db-YYYYMMDD-HHMMSS.archive.gz .
# docker compose -f docker-compose.prod.yml exec -T db \
#   mongorestore --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" \
#   --authenticationDatabase admin --gzip --archive --drop \
#   < massar-massar_db-YYYYMMDD-HHMMSS.archive.gz
