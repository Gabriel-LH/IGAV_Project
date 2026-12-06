# Plan de Mantenimiento Automatizado y Continuidad Operativa — IGAV SaaS

## 1. Catálogo de Cron Jobs Automatizados

El backend ejecuta tareas periódicas de mantenimiento autónomo mediante `SchedulingConfig` (`@EnableScheduling`) y `MaintenanceScheduler` (`@Scheduled`), con estado consultable en `GET /api/v1/maintenance/status` y en `/actuator/scheduledtasks`:

| Job (`MaintenanceScheduler`) | Expresión Cron (Spring) | Frecuencia | Función en el Sistema |
| :--- | :--- | :--- | :--- |
| **`markOverdueRentals`** | `0 0 * * * *` | Cada hora (minuto 00) | Detecta contratos en estado `ALQUILADO` cuya `expectedReturnDate` expiró, los cambia a `ATRASADO` y actualiza `AuditMetadata` (`system-cron`). |
| **`expireStaleReservations`** | `0 15 * * * *` | Cada hora (minuto 15) | Marca reservas `CONFIRMADO` vencidas como `VENCIDO` para liberar capacidad operativa. |
| **`releaseCompletedLaundryItems`** | `0 */30 * * * *` | Cada 30 minutos | Libera automáticamente a estado `Disponible` las prendas en `EnLavanderia` cuyo `availableAt` ya se cumplió. |
| **`scheduledDatabaseBackup`** | `0 0 2 * * *` | Diario a las 02:00 AM | Invoca `DatabaseBackupService.performBackup()` generando respaldo completo y checksum SHA-256. |
| **`cleanupOldFiles`** | `0 30 3 * * 0` | Domingos 03:30 AM | Purga respaldos mayores a `14` días y logs `.gz`/`.zip` mayores a `30` días. |

Además, se proveen integraciones a nivel de sistema operativo:
- **Windows Task Scheduler**: `scripts/register-scheduled-tasks.ps1` (soporta simulación `-WhatIf`).
- **Linux Cron**: `scripts/crontab.example`.

---

## 2. Política de Backups y Recuperación

| Parámetro | Configuración | Detalle |
| :--- | :--- | :--- |
| **Frecuencia** | Diaria (`02:00 AM`) + bajo demanda | Automática vía `@Scheduled` o script `backup-db.ps1` / `.sh`, y manual vía `POST /api/v1/maintenance/backup`. |
| **Motor soportado** | H2 (`SCRIPT TO`) / PostgreSQL (`pg_dump -F c`) | Adaptación automática según JDBC URL del perfil activo (`dev` vs `prod`). |
| **Verificación de integridad** | Checksum **SHA-256** | Cada respaldo genera su archivo acompañante `.sha256` validado antes de restaurar. |
| **Retención** | **14 días** (`igav.maintenance.backup.retention-days`) | Rotación y purga automática sin intervención manual. |
| **Objetivos de recuperación** | **RPO**: 24 horas / **RTO**: < 15 minutos | Restauración controlada con `scripts/restore-db.ps1` o `restore-db.sh`. |

---

## 3. Catálogo de Scripts Funcionales (`scripts/`)

| Script (Windows / Linux) | Propósito | Uso Típico |
| :--- | :--- | :--- |
| `deploy.ps1` / `deploy.sh` | Compilar, probar, empaquetar JAR y validar `/actuator/health` | `.\scripts\deploy.ps1 -Profile dev` |
| `backup-db.ps1` / `backup-db.sh` | Ejecutar respaldo (API o `pg_dump`), calcular SHA-256 y rotar backups | `.\scripts\backup-db.ps1 -Mode api` |
| `restore-db.ps1` / `restore-db.sh` | Validar SHA-256 y restaurar backup en PostgreSQL o instruir H2 | `.\scripts\restore-db.ps1 -BackupFile <ruta>` |
| `health-check.ps1` / `health-check.sh` | Sondear Actuator health, Prometheus y `/api/v1/monitoring/summary` | `.\scripts\health-check.ps1` |
| `cleanup-logs.ps1` / `cleanup-logs.sh` | Eliminar archivos comprimidos de log (`.gz`/`.zip`) expirados | `.\scripts\cleanup-logs.ps1 -RetentionDays 30` |
| `register-scheduled-tasks.ps1` | Registrar tareas en el Programador de Tareas de Windows | `.\scripts\register-scheduled-tasks.ps1 -WhatIf` |

---

## 4. Procedimientos Operativos Estándar (SOPs)

### SOP-01: Respaldo de Emergencia Antes de Despliegue
1. Verificar salud actual: `powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1`.
2. Disparar respaldo inmediato: `powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -Mode api` (o `-Mode postgres`).
3. Confirmar creación del archivo y su `.sha256` en `backups/` y registro en `logs/backup-history.log`.

### SOP-02: Restauración ante Corrupción o Pérdida de Datos
1. Detener la aplicación (`detener_aplicacion.bat`) para evitar escrituras concurrentes.
2. Ejecutar `powershell -ExecutionPolicy Bypass -File .\scripts\restore-db.ps1 -BackupFile <ruta_al_backup>` (el script abortará automáticamente si el SHA-256 no coincide).
3. Iniciar nuevamente la aplicación y verificar `/actuator/health` y conteo de entidades.

### SOP-03: Ejecución Manual de Mantenimiento de Negocio
- Consultar programación y última ejecución: `GET http://localhost:8080/api/v1/maintenance/status`.
- Ejecutar todas las tareas bajo demanda: `POST http://localhost:8080/api/v1/maintenance/jobs/run-all`.
