# Plan de Monitoreo y Observabilidad — Proyecto IGAV SaaS

## 1. Arquitectura de Observabilidad

La estrategia de monitoreo cubre los tres pilares de observabilidad sobre **Spring Boot 3.4**:

1. **Logs Estructurados y Seguros (Logback + MDC + PII Masking)**:
   - Configurados en `igav_project/src/main/resources/logback-spring.xml`.
   - **`CorrelationIdFilter`**: genera o propaga `X-Correlation-ID` en cada petición HTTP y puebla el MDC (`correlationId`, `httpMethod`, `httpPath`, `clientIp`), registrando el resultado (`status`) y latencia (`durationMs`) al finalizar la petición.
   - **Appenders activos**:
     - `CONSOLE`: salida legible con código de colores y correlación.
     - `FILE`: `logs/igav-application.log` con rotación por tamaño (`10MB`), compresión diaria `.log.gz` y retención de `30` días (`totalSizeCap=1GB`).
     - `JSON_FILE`: `logs/igav-structured.jsonl` en formato JSON Lines válido para ingesta en ELK/Loki/Grafana, con rotación diaria GZIP.
   - **Seguridad en Logs**: `MaskingMessageConverter` y `JsonSafeMaskingMessageConverter` enmascaran automáticamente contraseñas (`password=******`), tokens Bearer JWT y DNIs (`76****48`).

2. **Niveles de Log por Entorno**:
   - Perfil `dev`: `com.igav.igav_project=DEBUG`, `org.springframework.security=INFO`, `org.hibernate.SQL=WARN`.
   - Perfil `prod`: `com.igav.igav_project=INFO`, `org.springframework.security=WARN`, `org.hibernate.SQL=WARN`.
   - Ajuste dinámico en caliente sin reiniciar el servidor mediante `/actuator/loggers/{logger}`.

3. **Salud y Telemetría de Sistema (Spring Boot Actuator + Micrometer + Prometheus + Grafana)**:
   - Endpoints habilitados en `application.properties`: `/actuator/health`, `/actuator/info`, `/actuator/metrics`, `/actuator/prometheus`, `/actuator/loggers`, `/actuator/scheduledtasks`.
   - **`IgavHealthIndicator`** (`/actuator/health`): verifica conectividad JDBC/JPA real (`inventoryCount`, `rentalCount`), espacio libre en disco (`>= 100 MB`), estado del caché Guava y estado del último respaldo.
   - **`MonitoringController`** (`GET /api/v1/monitoring/summary`): entrega resumen JSON ejecutivo de JVM (Heap usado/máximo, uptime, hilos), caché y KPIs de negocio.
   - **Prometheus** (`monitoring/prometheus.yml`): recolección cada `15s` desde `/actuator/prometheus`.
   - **Grafana** (`monitoring/grafana/provisioning/dashboards/igav-dashboard.json`): dashboard pre-aprovisionado con 8 paneles en tiempo real.

---

## 2. Catálogo de Métricas Clave (KPIs Técnicos y de Negocio)

| Métrica Micrometer / Prometheus | Tipo | Tags | Objetivo / Significado Operativo |
| :--- | :--- | :--- | :--- |
| `igav_inventory_items` | Gauge | `status` (`disponible`, `alquilado`, `lavanderia`, `mantenimiento`) | Visibilidad en tiempo real del stock operativo y cuello de botella en lavandería/taller. |
| `igav_rentals_count` | Gauge | `status` (`alquilado`, `atrasado`, `devuelto`) | Control de mora y detección temprana de contratos atrasados. |
| `igav_reservations_confirmed_count` | Gauge | — | Carga de entregas próximas comprometidas. |
| `igav_rentals_created_total` | Counter | `mode` (`reservation`, `direct`) | Tasa de conversión y demanda comercial. |
| `igav_rentals_returned_total` | Counter | `outcome` (`clean`, `damaged`, `lost`) | Índice de siniestralidad y daño en prendas de gala. |
| `igav_reports_excel_generated_total` / `_duration` | Counter / Timer | `type` (`rentals`, `inventory`) | Rendimiento de generación Apache POI `.xlsx`. |
| `igav_security_auth_attempts_total` | Counter | `outcome` (`success`, `failure`) | Monitoreo de seguridad y detección de ataques de fuerza bruta. |
| `igav_cache_policy_hit_rate` / `_size` | Gauge | — | Eficiencia del caché en memoria Google Guava (`RentalPolicyCache`). |
| `igav_maintenance_jobs_executed_total` / `_duration` | Counter / Timer | `job`, `outcome` | Confiabilidad de las tareas automatizadas `@Scheduled`. |
| `http_server_requests_seconds_*` & `jvm_memory_used_bytes` | Timer / Gauge | `uri`, `status`, `area` | Latencia p95, tasa de errores HTTP 5xx y presión de memoria JVM. |

---

## 3. Reglas de Alerta y Umbrales (`monitoring/alert_rules.yml`)

| Alerta | Condición | Ventana | Severidad | Acción de Respuesta |
| :--- | :--- | :---: | :---: | :--- |
| **`IgavBackendDown`** | `up{job="igav-backend"} == 0` | 1 min | Crítica | Ejecutar `scripts/health-check.ps1`, revisar logs en `logs/igav-application.log` y reiniciar servicio. |
| **`IgavHighErrorRate5xx`** | Ratio HTTP `5xx / total > 5%` | 2 min | Crítica | Filtrar `logs/igav-structured.jsonl` por `"level":"ERROR"` usando `correlationId`. |
| **`IgavHighJvmHeapUsage`** | `Heap usado / Heap max > 85%` | 5 min | Advertencia | Evaluar `RentalPolicyCache` size y ajustar `-Xmx` / contenedores. |
| **`IgavOverdueRentalsSpike`** | `igav_rentals_count{status="atrasado"} > 10` | 5 min | Advertencia | Verificar ejecución de `markOverdueRentals` y activar recordatorios a clientes. |
| **`IgavAuthFailureSpike`** | `> 10` logins fallidos en 5 min | 1 min | Advertencia | Auditar IPs origen (`clientIp`) en `logs/igav-structured.jsonl`. |
