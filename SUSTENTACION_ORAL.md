# Guía Maestra para la Sustentación Oral — Proyecto IGAV SaaS

**Objetivo en Rúbrica Final:** 20.0 / 20.0 pts (Estándar Esperado)  
**Criterio de Sustentación Oral (2.0 pts):** *Las ideas siguen una secuencia lógica acorde a la estructura de presentación establecida, se desarrollan con fluidez y coherencia, y demuestran dominio vinculando la solución con los conceptos abordados en el curso.*

---

## ⏱️ Cronograma Estructurado de Presentación (8 a 10 Minutos)

| Minuto | Sección | Conceptos Clave y Evidencia en Vivo |
| :---: | :--- | :--- |
| **00:00 - 01:15** | **1. Introducción y Producto Final** | Alcance completo IGAV SaaS (Next.js 16 + Spring Boot 3.4.13 Java 21), arquitectura MVC/DAO/SOLID, coherencia código-documentación. |
| **01:15 - 03:00** | **2. Pruebas de Software y Seguridad** | JUnit 5, Mockito, `@SpringBootTest`/`MockMvc` (**42 pruebas pasando, 0 fallos**), cobertura **JaCoCo (56.3% líneas; 87.6% Security; 91.1% Monitoring)**, JWT HMAC-SHA256, CWE-1236, PII masking y cabeceras OWASP. |
| **03:00 - 04:30** | **3. Despliegue con Maven y Contenedores** | Empaquetado `mvnw clean package` (`igav-backend.jar`), `build-info`, perfiles `dev`/`prod` (12-Factor), afinamiento Tomcat/HikariCP, `Dockerfile` multi-stage, `docker-compose.yml` y script `deploy.ps1`. |
| **04:30 - 06:45** | **4. Monitoreo y Observabilidad** | Logback estructurado JSON (`igav-structured.jsonl`) + `CorrelationIdFilter` (MDC) + PII masking; Spring Boot Actuator (`/actuator/health`, `IgavHealthIndicator`), Micrometer (`/actuator/prometheus`), KPIs IGAV (`igav_inventory_items`, `igav_rentals_count`, `igav_cache_policy_hit_rate`), reglas de alerta y dashboard Grafana. |
| **06:45 - 08:30** | **5. Mantenimiento Automatizado** | 5 Cron Jobs `@Scheduled` (`MaintenanceScheduler`), backups automatizados con **SHA-256** y retención de 14 días (`DatabaseBackupService`), API `/api/v1/maintenance/*` y scripts operativos (`backup-db`, `restore-db`, `health-check`, `cleanup-logs`, Task Scheduler/cron). |
| **08:30 - 09:30** | **6. Demo Rápida y Cierre** | Mostrar `/actuator/health`, `/api/v1/monitoring/summary`, disparo de `POST /api/v1/maintenance/backup` y lectura de `igav-structured.jsonl`. |

---

## 🎙️ Guion Verbal Paso a Paso

### 1. Introducción y Construcción del Producto (00:00 - 01:15)
> *"Buenos días estimado docente. Presentamos **IGAV SaaS**, una plataforma empresarial completa para la gestión de alquiler, sastrería y lavandería de prendas de gala, desarrollada con Spring Boot 3.4.13 en Java 21 y Next.js 16.*  
> *Más allá de las funcionalidades de negocio, hemos estructurado el proyecto bajo estándares de calidad, seguridad, despliegue reproducible, observabilidad y mantenimiento automatizado para garantizar su operación continua en producción."*

### 2. Pruebas de Software y Seguridad (01:15 - 03:00)
> *"En el frente de calidad y seguridad integramos pruebas unitarias, de seguridad y de integración web con JUnit 5, Mockito y MockMvc, alcanzando **42 pruebas automatizadas en verde** y medición objetiva de cobertura mediante **JaCoCo**.*  
> *En el taller de seguridad levantamos y corregimos observaciones concretas: en `ClientReportService` mitigamos la vulnerabilidad **CWE-1236 (Excel Formula Injection)** usando `SecuritySanitizer`; en `SecurityConfig` añadimos cabeceras de endurecimiento OWASP (`X-Content-Type-Options`, `Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) y respuesta `401 Unauthorized` estándar; y verificamos con `JwtTokenProviderTest` y `MaskingMessageConverterTest` la integridad HMAC-SHA256 de tokens y el enmascaramiento de contraseñas, JWT y DNI en los logs."*

### 3. Despliegue del Proyecto (03:00 - 04:30)
> *"El despliegue utiliza **Maven** (`mvnw clean package`) generando un artefacto predecible (`igav-backend.jar`) con metadatos de compilación (`build-info`). Separamos el entorno de desarrollo (`dev` con H2 en modo PostgreSQL) del entorno productivo (`prod`), que sigue la metodología 12-Factor usando variables de entorno, pool HikariCP configurado, compresión HTTP, apagado `graceful` de Tomcat y desactivación de stacktraces en respuestas.*  
> *Además, automatizamos el despliegue con el script `scripts/deploy.ps1` (y `.sh`) y empaquetamos toda la topología —PostgreSQL, Backend, Prometheus y Grafana— en `Dockerfile` y `docker-compose.yml`."*

### 4. Monitoreo y Observabilidad (04:30 - 06:45)
> *"Nuestro sistema de monitoreo implementa los tres pilares clave:*  
> *1. **Logs estructurados**: mediante `CorrelationIdFilter` inyectamos un `X-Correlation-ID` en el MDC y escribimos trazas tanto en texto legible como en formato **JSON Lines (`igav-structured.jsonl`)**, con niveles diferenciados entre `dev` (`DEBUG`) y `prod` (`INFO`/`WARN`) y enmascaramiento de datos sensibles.*  
> *2. **Salud del sistema**: `IgavHealthIndicator` en `/actuator/health` verifica conectividad real de base de datos, espacio libre en disco, caché Guava y estado del último respaldo.*  
> *3. **Métricas clave**: `IgavMetricsService` exporta a Micrometer y Prometheus indicadores de negocio y rendimiento —como estado de prendas (`igav_inventory_items`), alquileres atrasados (`igav_rentals_count`), intentos de autenticación (`igav_security_auth_attempts_total`) y tasa de aciertos del caché Guava— conectados a alertas YAML y un dashboard preconfigurado en **Grafana**."*

### 5. Mantenimiento Automatizado (06:45 - 08:30)
> *"Para la sostenibilidad operativa implementamos cinco **cron jobs** mediante Spring `@Scheduled` en `MaintenanceScheduler`: detección horaria de alquileres atrasados, expiración de reservas, liberación automática de lavandería cada 30 minutos, respaldo diario de base de datos a las 02:00 AM y limpieza semanal de archivos expirados.*  
> *El servicio `DatabaseBackupService` genera respaldos reales verificados con hash **SHA-256** y política de retención de 14 días. Todo esto está respaldado por scripts operativos en `scripts/` (`backup-db`, `restore-db`, `health-check`, `cleanup-logs`), programación nativa en Windows/Linux y documentación de procedimientos en `docs/PLAN_MANTENIMIENTO.md`."*

---

## ❓ Banco de Preguntas Frecuentes del Jurado

1. **¿Qué herramientas usaron para pruebas de seguridad y qué vulnerabilidades mitigaron?**  
   *Usamos `@SpringBootTest` + `MockMvc`, JUnit 5 y Mockito para validar control de acceso (`401` vs `200`), tampering/expiración de JWT HMAC-SHA256, cabeceras OWASP, neutralización de Formula Injection (CWE-1236) al exportar Excel y enmascaramiento de PII (contraseñas, tokens y DNI) en Logback.*
2. **¿Cómo garantizan la trazabilidad de un error en producción?**  
   *Cada solicitud recibe un `X-Correlation-ID` en `CorrelationIdFilter` almacenado en el MDC de Logback. Así podemos filtrar todos los eventos de una misma transacción en `logs/igav-structured.jsonl` sin exponer datos personales gracias a `JsonSafeMaskingMessageConverter`.*
3. **¿Cómo verifican que un respaldo de base de datos no esté corrupto antes de restaurarlo?**  
   *Tanto `DatabaseBackupService` como `scripts/backup-db.ps1` generan un archivo acompañante `.sha256`. Antes de ejecutar la restauración, `scripts/restore-db.ps1` (y `.sh`) recalcula el hash SHA-256 y detiene el proceso si detecta alteraciones.*
4. **¿Qué diferencia hay entre el perfil `dev` y `prod` al desplegar con Maven?**  
   *El perfil `dev` facilita pruebas inmediatas con H2 en modo PostgreSQL y logs `DEBUG`. El perfil `prod` externaliza credenciales en variables de entorno, ajusta el pool HikariCP y los hilos de Tomcat, habilita `shutdown=graceful`, compresión HTTP y oculta detalles internos de excepciones.*
