# Guía de Despliegue — Proyecto IGAV SaaS

## 1. Arquitectura de Despliegue y Uso de Maven

El backend (`igav_project`) está construido sobre **Java 21** y **Spring Boot 3.4.13** con **Apache Maven Wrapper (`mvnw` / `mvnw.cmd`)**. Soporta dos modalidades de empaquetado y despliegue:

1. **JAR Ejecutable con Tomcat Embebido** (`target/igav-backend.jar`): mediante `spring-boot-maven-plugin` con `<finalName>igav-backend</finalName>` y generación automática de `build-info` para `/actuator/info`.
2. **Despliegue en Contenedor / Tomcat Externo**: la clase principal `IgavProjectApplication` extiende `SpringBootServletInitializer` para compatibilidad con servidores de aplicaciones Java EE/Jakarta.
3. **Orquestación en Contenedores Docker**: mediante `igav_project/Dockerfile` (multi-stage build con Maven 3.9 + Temurin 21 Alpine y usuario no-root `igav`) y `docker-compose.yml` en la raíz (PostgreSQL 16 + Backend + Prometheus + Grafana).

---

## 2. Perfiles de Entorno y Configuración de Servidores

| Perfil | Archivo de Propiedades | Base de Datos | Propósito y Parámetros de Servidor |
| :--- | :--- | :--- | :--- |
| **`dev`** (por defecto) | `application-dev.properties` | H2 en memoria (`MODE=PostgreSQL`) | Desarrollo local y demos rápidas sin requerir PostgreSQL instalado. Habilita `/h2-console`. |
| **`prod`** | `application-prod.properties` | PostgreSQL 15/16 (`${DB_URL}`) | Entorno productivo con variables de entorno 12-Factor, pool HikariCP (`max=20`, `min-idle=5`), Tomcat (`threads.max=200`, `min-spare=20`, `max-connections=8192`), compresión GZIP HTTP, apagado elegante (`graceful`, timeout 30s) y ocultamiento de stacktraces en respuestas HTTP. |

### Variables de Entorno Soportadas en Producción (`prod`)

```env
SPRING_PROFILES_ACTIVE=prod
DB_URL=jdbc:postgresql://localhost:5433/igav_project
DB_USERNAME=postgres
DB_PASSWORD=<clave_segura>
PORT=8080
```

---

## 3. Procedimiento de Despliegue Paso a Paso

### Opción A: Despliegue Automatizado con Script (`scripts/deploy.ps1` / `scripts/deploy.sh`)

En Windows (PowerShell):
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 -Profile dev
# O para produccion con PostgreSQL:
powershell -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 -Profile prod
```

En Linux / macOS:
```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh dev
```

El script realiza automáticamente:
1. Detección/configuración de JDK 21.
2. Compilación, ejecución de pruebas y empaquetado (`mvnw clean package`).
3. Validación del artefacto `igav_project/target/igav-backend.jar`.
4. Arranque del servidor Tomcat embebido con el perfil seleccionado.
5. Sondeo (health probe) a `http://localhost:8080/actuator/health` hasta confirmar `status = UP`.

### Opción B: Despliegue Manual con Maven

```powershell
cd igav_project
./mvnw clean package
java -jar target/igav-backend.jar --spring.profiles.active=prod
```

### Opción C: Despliegue Completo con Docker Compose (BD + App + Prometheus + Grafana)

```bash
docker compose up -d --build
```
Puertos expuestos:
- Backend IGAV API & Swagger: `http://localhost:8080/swagger-ui.html`
- PostgreSQL: `localhost:5433`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (usuario `admin`, clave `igav2026`)

---

## 4. Observaciones Levantadas y Mejoras Aplicadas al Despliegue

| Observación | Mejora Implementada |
| :--- | :--- |
| El nombre del JAR incluía la versión snapshot (`igav_project-0.0.1-SNAPSHOT.jar`), dificultando la automatización. | Se fijó `<finalName>igav-backend</finalName>` en `pom.xml` y el goal `build-info`. |
| `application-prod.properties` tenía credenciales fijas y carecía de afinamiento para Tomcat/HikariCP y manejo seguro de errores. | Se parametrizó mediante variables `${DB_URL}`, `${DB_USERNAME}`, `${DB_PASSWORD}`, `${PORT}`, apagado `graceful`, compresión HTTP, pool Hikari y `server.error.include-stacktrace=never`. |
| Faltaba verificación automatizada post-despliegue y empaquetado reproducible en contenedor. | Se implementaron `igav_project/Dockerfile`, `docker-compose.yml` con `healthcheck` y los scripts `scripts/deploy.ps1` y `scripts/deploy.sh`. |
