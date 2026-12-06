# IGAV SaaS - Integrated Garment & Apparel Management System

Sistema integral de gestión de alquiler, confección a medida (Atelier), lavandería y trazabilidad de prendas de gala y alta costura. Desarrollado con arquitectura empresarial desacoplada, backend en **Spring Boot 3.4.13 (Java 21)** y frontend en **Next.js 16 / React 19 / Tailwind CSS v4**.

---

## 🧭 Guía Rápida de Ejecución y Operación

### 1. Ejecutar Batería Completa de Pruebas y Cobertura JaCoCo
```powershell
cd igav_project
.\mvnw.cmd clean test
# Reporte JaCoCo: igav_project\target\site\jacoco\index.html
```

### 2. Empaquetar y Desplegar con Maven y Scripts
```powershell
# Compilar JAR desplegable (target\igav-backend.jar), iniciar Tomcat y validar /actuator/health:
powershell -ExecutionPolicy Bypass -File .\scripts\deploy.ps1 -Profile dev
```

### 3. Verificar Salud, Métricas Prometheus y Resumen Ejecutivo
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1
```
- **Swagger UI**: `http://localhost:8080/swagger-ui.html`
- **Actuator Health**: `http://localhost:8080/actuator/health`
- **Métricas Prometheus**: `http://localhost:8080/actuator/prometheus`
- **Resumen Monitoreo**: `http://localhost:8080/api/v1/monitoring/summary`
- **Estado Mantenimiento y Cron**: `http://localhost:8080/api/v1/maintenance/status`
- **Frontend Next.js**: `http://localhost:3000`

### 4. Ejecutar Respaldo de Base de Datos
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -Mode api
```

### 5. Despliegue Completo con Stack Docker (PostgreSQL + Backend + Prometheus + Grafana)
```bash
docker compose up -d --build
```
- **Prometheus**: `http://localhost:9090`
- **Grafana**: `http://localhost:3001` (`admin` / `igav2026`)

---

## 👥 Integrantes

| Integrante | Usuario de GitHub |
|---|---|
| Gonzales Gonzales, Jony Javier | [@JonyGonzales](https://github.com/JonyGonzales) |
| Hurtado Huaringa, Yanela | [@YaneHH](https://github.com/YaneHH) |
| Lázaro Hinostroza, Rolando Gabriel | [@Gabriel-LH](https://github.com/Gabriel-LH) |
