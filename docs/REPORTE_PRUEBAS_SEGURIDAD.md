# Reporte de Pruebas de Software y Seguridad — Proyecto IGAV SaaS

## 1. Estrategia y Niveles de Testing

El sistema **IGAV SaaS** integra pruebas automatizadas dentro del ciclo de vida de construcción Maven (`mvn test` / `mvn package`) con **JUnit 5**, **Mockito**, **Spring Boot Test (`@SpringBootTest` + `MockMvc`)**, **Spring Security Test** y medición de cobertura con **JaCoCo 0.8.12**:

| Nivel de Prueba | Alcance | Herramientas | Clases de Prueba |
| :--- | :--- | :--- | :--- |
| **Pruebas Unitarias de Dominio y Negocio** | Value Objects (`Email`, `DocumentoIdentidad`), ciclo de alquiler/devolución, caché Guava y reportes POI | JUnit 5, Mockito | `RentalServiceTest`, `RentalPolicyCacheTest`, `ExcelReportServiceTest`, `ClientReportServiceTest`, `DocumentoIdentidadTest`, `EmailTest`, `RentalDAOTest` |
| **Pruebas Unitarias de Mantenimiento y Monitoreo** | Cron jobs (`@Scheduled`), métricas Micrometer (`SimpleMeterRegistry`) y `HealthIndicator` | JUnit 5, Mockito, Micrometer | `MaintenanceSchedulerTest`, `MonitoringComponentsTest` |
| **Pruebas Unitarias de Seguridad** | Firma HMAC-SHA256 de JWT, expiración/tampering, sanitización XSS/CWE-1236 y PII masking en logs | JUnit 5, Mockito, Logback | `JwtTokenProviderTest`, `SecuritySanitizerTest`, `MaskingMessageConverterTest` |
| **Pruebas de Integración Web & Seguridad** | Contexto completo Spring Boot, filtros HTTP, cabeceras OWASP, control de acceso 401/200 y Actuator | `@SpringBootTest`, `MockMvc` | `SecurityIntegrationTest`, `IgavProjectApplicationTests` |

---

## 2. Resultados Reales de Ejecución y Cobertura (JaCoCo)

Ejecución verificada mediante:
```powershell
mvnw.cmd clean test
```

- **Resultado global de pruebas**: **42 pruebas ejecutadas, 0 fallos, 0 errores, 0 omitidas (`BUILD SUCCESS`)**.
- **Reporte HTML de cobertura**: generado automáticamente en `igav_project/target/site/jacoco/index.html`.
- **Métricas globales medidas sobre 183 clases analizadas**:
  - **Cobertura de líneas**: `56.3%` (`1997 / 3547` líneas cubiertas)
  - **Cobertura de instrucciones**: `55.56%` (`9055 / 16297` instrucciones cubiertas)
  - **Paquetes críticos cubiertos**:
    - `com.igav.igav_project.Config`: **99.6%**
    - `com.igav.igav_project.Monitoring`: **91.1%**
    - `com.igav.igav_project.Security`: **87.6%**
    - `com.igav.igav_project.Service`: **54.3%**
    - Entidades core (`Rental`, `InventoryItem`, `Operation`, `Guarantee`, `Sale`): **100%**

---

## 3. Controles y Pruebas de Seguridad (OWASP / CWE)

| Riesgo / Estándar | Control Implementado | Evidencia de Prueba |
| :--- | :--- | :--- |
| **Autenticación Stateless JWT (OWASP A07)** | Firma HMAC-SHA256 en `JwtTokenProvider`, validación de expiración y extracción de claims; filtro `JwtAuthenticationFilter`. | `JwtTokenProviderTest` (token válido, firma alterada, expirado, malformado) + `SecurityIntegrationTest`. |
| **Control de Acceso en Endpoints Sensibles (OWASP A01)** | `/api/v1/customers/report.xlsx` requiere autenticación (`401 Unauthorized` sin JWT válido). | `SecurityIntegrationTest#rejectsUnauthorizedAccessToClientExcelReport` y `allowsAuthorizedAccessWithValidJwt`. |
| **Cabeceras HTTP de Endurecimiento (OWASP Security Headers)** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, `Permissions-Policy`. | `SecurityIntegrationTest#verifiesOwaspHeadersAndMonitoringEndpoints`. |
| **Formula / CSV Injection (CWE-1236)** | `SecuritySanitizer.sanitizeForSpreadsheet()` neutraliza prefijos `=`, `+`, `-`, `@` en `ExcelReportService` y `ClientReportService`. | `SecuritySanitizerTest#testSanitizeForSpreadsheet` + `SecurityIntegrationTest#clientReportServiceNeutralizesExcelFormulaInjection`. |
| **Fuga de PII en Logs (OWASP A09 / LPDP)** | `MaskingMessageConverter` y `JsonSafeMaskingMessageConverter` enmascaran contraseñas, tokens Bearer JWT y DNI en todos los appenders. | `MaskingMessageConverterTest` (`password=******`, `76****48`, `[PROTECTED_TOKEN]`). |
| **Programación Defensiva y Sanitización** | `SecuritySanitizer` usa Guava `Preconditions`/`CharMatcher` y Apache Commons `StringUtils`/`RandomStringUtils.secure()`. | `SecuritySanitizerTest#testSanitizeText`, `testSanitizeDocumento`, `testGenerateSecureTrackingCode`. |

---

## 4. Observaciones Levantadas y Remediaciones Aplicadas

Durante la auditoría de pruebas de software y seguridad se levantaron y resolvieron las siguientes observaciones técnicas:

| ID | Hallazgo / Observación | Severidad | Remediación Aplicada en Código |
| :--- | :--- | :---: | :--- |
| **OBS-SEG-01** | `ClientReportService` exportaba datos de clientes a Excel sin neutralizar fórmulas maliciosas (CWE-1236), a diferencia de `ExcelReportService`. | **Alta** | Se inyectó `SecuritySanitizer` en `ClientReportService.setText(...)` y se validó con prueba de integración dedicada. |
| **OBS-SEG-02** | `SecurityConfig` no configuraba cabeceras de seguridad HTTP explícitas (`Referrer-Policy`, `Permissions-Policy`, `Frame-Options`) ni respuesta `401` JSON/REST uniforme para peticiones no autenticadas. | **Media** | Se añadieron las cabeceras en `SecurityConfig.headers(...)` y `authenticationEntryPoint` devolviendo `HttpServletResponse.SC_UNAUTHORIZED`. |
| **OBS-SEG-03** | No existían pruebas automatizadas para verificar tampering/expiración de JWT, enmascaramiento de PII en Logback ni protección real con `MockMvc`. | **Alta** | Se implementaron `JwtTokenProviderTest`, `MaskingMessageConverterTest` y `SecurityIntegrationTest` (11 pruebas de seguridad nuevas). |
| **OBS-TST-01** | Faltaba reporte cuantitativo de cobertura y verificación de tareas programadas/observabilidad. | **Media** | Se integró `jacoco-maven-plugin:0.8.12` en `pom.xml` y se crearon `MonitoringComponentsTest` y `MaintenanceSchedulerTest`. |
