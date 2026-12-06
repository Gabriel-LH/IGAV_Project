#!/usr/bin/env bash
set -euo pipefail

PROFILE="${1:-dev}"
SKIP_TESTS="${SKIP_TESTS:-false}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$PROJECT_ROOT/igav_project"
JAR_PATH="$BACKEND_DIR/target/igav-backend.jar"

echo "=== IGAV Despliegue Backend (Perfil: $PROFILE) ==="
cd "$BACKEND_DIR"

if [ "$SKIP_TESTS" = "true" ]; then
  ./mvnw clean package -DskipTests
else
  ./mvnw clean package
fi

if [ ! -f "$JAR_PATH" ]; then
  echo "ERROR: No se encontro $JAR_PATH" >&2
  exit 1
fi

echo "Artefacto generado: $JAR_PATH"
nohup java -jar "$JAR_PATH" --spring.profiles.active="$PROFILE" > "$BACKEND_DIR/logs/server-stdout.log" 2>&1 &
APP_PID=$!
echo "Proceso iniciado PID=$APP_PID. Esperando /actuator/health..."

for i in $(seq 1 30); do
  sleep 2
  if curl -fsS "http://localhost:8080/actuator/health" | grep -q '"UP"'; then
    echo "Despliegue verificado: /actuator/health -> UP (PID=$APP_PID)"
    exit 0
  fi
done

echo "ERROR: El servidor no respondio UP a tiempo." >&2
exit 1
