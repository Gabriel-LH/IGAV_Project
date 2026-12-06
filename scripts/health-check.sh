#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"

HEALTH_JSON="$(curl -fsS "$BASE_URL/actuator/health")"
SUMMARY_JSON="$(curl -fsS "$BASE_URL/api/v1/monitoring/summary")"
PROM_CODE="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/actuator/prometheus")"

echo "=== IGAV Health Check ==="
echo "Health: $HEALTH_JSON"
echo "Summary: $SUMMARY_JSON"
echo "Prometheus HTTP: $PROM_CODE"

if echo "$HEALTH_JSON" | grep -q '"status":"UP"' && [ "$PROM_CODE" = "200" ]; then
  exit 0
fi
exit 1
