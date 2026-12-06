#!/usr/bin/env bash
set -euo pipefail

RETENTION_DAYS="${1:-30}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

for DIR in "$PROJECT_ROOT/logs" "$PROJECT_ROOT/igav_project/logs"; do
  if [ -d "$DIR" ]; then
    find "$DIR" -type f \( -name "*.gz" -o -name "*.zip" \) -mtime +"$RETENTION_DAYS" -print -delete
  fi
done
echo "Limpieza de logs completada (retencion: $RETENTION_DAYS dias)."
