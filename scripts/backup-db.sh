#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-api}"
BASE_URL="${BASE_URL:-http://localhost:8080}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5433}"
DB_NAME="${DB_NAME:-igav_project}"
DB_USER="${DB_USER:-postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_ROOT/backups"
LOG_FILE="$PROJECT_ROOT/logs/backup-history.log"

mkdir -p "$BACKUP_DIR" "$PROJECT_ROOT/logs"
TS="$(date +%Y%m%d_%H%M%S)"

if [ "$MODE" = "api" ]; then
  RESPONSE="$(curl -fsS -X POST "$BASE_URL/api/v1/maintenance/backup")"
  echo "$(date -Iseconds) | API BACKUP | $RESPONSE" | tee -a "$LOG_FILE"
  exit 0
fi

DUMP_FILE="$BACKUP_DIR/igav_pg_backup_${TS}.dump"
PGPASSWORD="${DB_PASSWORD:-76801048}" pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -F c -f "$DUMP_FILE" "$DB_NAME"
sha256sum "$DUMP_FILE" > "${DUMP_FILE}.sha256"
echo "$(date -Iseconds) | PG_DUMP BACKUP | file=$DUMP_FILE" | tee -a "$LOG_FILE"

find "$BACKUP_DIR" -type f \( -name "*.dump" -o -name "*.sql" -o -name "*.sha256" \) -mtime +"$RETENTION_DAYS" -delete
