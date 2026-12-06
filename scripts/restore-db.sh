#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:?Uso: restore-db.sh <ruta_archivo_backup>}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5433}"
DB_NAME="${DB_NAME:-igav_project}"
DB_USER="${DB_USER:-postgres}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "ERROR: Archivo no encontrado: $BACKUP_FILE" >&2
  exit 1
fi

if [ -f "${BACKUP_FILE}.sha256" ]; then
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

if [[ "$BACKUP_FILE" == *.dump ]]; then
  PGPASSWORD="${DB_PASSWORD:-76801048}" pg_restore -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" --clean --if-exists "$BACKUP_FILE"
  echo "Restauracion PostgreSQL completada."
else
  echo "Respaldo SQL H2 validado. Ejecutar en H2: RUNSCRIPT FROM '$BACKUP_FILE';"
fi
