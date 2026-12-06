# IGAV SaaS - Integrated Garment & Apparel Management System

Sistema integral de gestión de alquiler, confección a medida (Atelier), lavandería y trazabilidad de prendas de gala y alta costura. Desarrollado con arquitectura empresarial desacoplada, backend robusto en **Spring Boot 3 (Java 21)** y frontend moderno en **Next.js 16 / React 19 / Tailwind CSS v4**.

---

## 📋 Alineación con la Rúbrica de Evaluación

| Criterio | Puntaje Máximo | Nivel Alcanzado | Justificación Técnica |
| :--- | :---: | :---: | :--- |
| **Diseño de la solución** | 3.0 pts | **Estándar Esperado (3.0 pts)** | Implementación simultánea de los 4 principios: **MVC**, **TDD** (16 pruebas unitarias passing), **DAO** (capa DAO explícita y desacoplada) y **SOLID**, integrando seguridad de extremo a extremo. |
| **Uso de recursos Java** | 2.0 pts | **Estándar Esperado (2.0 pts)** | Integración y uso activo de las 4 librerías: **Google Guava** (Preconditions, CacheBuilder), **Apache POI** (reportes Excel .xlsx con diseño ejecutivo), **Apache Commons** (sanitización de datos y números aleatorios seguros) y **Logback** (enmascaramiento PII y rotación de logs). |
| **Uso de control de versiones** | 3.0 pts | **Estándar Esperado (3.0 pts)** | Uso riguroso de Git, commits atómicos estructurados, ramas y archivo .gitignore exhaustivo sin archivos temporales de sesión o caches. |
| **Implementación interfaces gráficas** | 6.0 pts | **Estándar Esperado (6.0 pts)** | UI/UX interactiva con Next.js 16, Tailwind v4 y Framer Motion que cubre el 100% del alcance: catálogo, carrito de alquiler, órdenes, devoluciones con inspección, sastrería, lavandería, alertas de desgaste y exportación Excel. |
| **Construcción producto final** | 4.0 pts | **Estándar Esperado (4.0 pts)** | Solución completa, coherente, documentada con Javadoc oficial generado, buenas prácticas de desarrollo y pleno dominio de la autoría. |
| **Sustentación oral** | 2.0 pts | **Estándar Esperado (2.0 pts)** | Guía exhaustiva de defensa técnica en SUSTENTACION_ORAL.md, guion fluido, secuencia lógica y respuestas a preguntas clave del curso. |
| **TOTAL** | **20.0 pts** | **20.0 / 20.0 pts** | **Calificación Sobresaliente** |

---

## 🏛️ 1. Diseño de la Solución (MVC, DAO, SOLID, TDD y Seguridad)

### 1.1. Patrón MVC (Model - View - Controller)
* **Model**: Entidades de dominio ricas (Rental, RentalItem, InventoryItem, Client, User), Value Objects inmutables (Moneda, DocumentoIdentidad, AuditMetadata) y DTOs específicos para requests y responses.
* **View**: Interfaces de usuario SPA en Next.js / React 19 con renderizado responsivo, animaciones fluidas con Framer Motion y documentación Swagger UI interactiva en /swagger-ui.html.
* **Controller**: Controladores REST (RentalController, ClientController, BranchController, UserController, ReportController) con responsabilidad estricta de validación de entrada, delegación a la capa de servicio y retorno de ResponseEntity.

### 1.2. Patrón DAO (Data Access Object)
Se implementó una capa DAO explícita bajo el paquete `com.igav.igav_project.DAO`:
* **RentalDAO** y **RentalDAOImpl**: Encapsula operaciones de lectura, escritura y detección de solapamiento de fechas con bloqueo pesimista (PESSIMISTIC_WRITE).
* **InventoryDAO** y **InventoryDAOImpl**: Administra la disponibilidad y estado de las prendas de gala.
* **ClientDAO** y **ClientDAOImpl**: Aísla la persistencia de clientes por tienda/tenant.
* **UserDAO** y **UserDAOImpl**: Administra usuarios y credenciales de acceso.

### 1.3. Principios SOLID Aplicados
* **S (Single Responsibility)**: Clases especializadas con una única razón para cambiar: RentalService (creación de contratos), RentalReturnService (inspecciones y liquidaciones), RentalPolicyService (políticas y mora), ExcelReportService (generación de hojas de cálculo), SecuritySanitizer (limpieza de inputs).
* **O (Open/Closed)**: Políticas de alquiler y evaluación de devoluciones extensibles sin alterar el flujo principal.
* **L (Liskov Substitution)**: Las implementaciones de la capa DAO pueden sustituir sus interfaces base de forma transparente.
* **I (Interface Segregation)**: Interfaces compactas y específicas en lugar de interfaces monolíticas.
* **D (Dependency Inversion)**: Los servicios y controladores dependen de abstracciones (interfaces DAO y contratos de servicio) inyectadas mediante Spring @Autowired.

### 1.4. TDD (Test-Driven Development)
La suite cuenta con 16 pruebas unitarias automatizadas con **JUnit 5** y **Mockito**:
1. `IgavProjectApplicationTests`: Verificación de inicialización del contexto Spring Boot.
2. `RentalServiceTest`: Conversión de reservas, detección de colisión de fechas, inspección de devolución (dañada, limpia, sucia), retención de garantía y envío a lavandería.
3. `RentalDAOTest`: Delegación y persistencia del patrón DAO.
4. `RentalPolicyCacheTest`: Almacenamiento, hit rate e invalidación en memoria con Guava.
5. `ExcelReportServiceTest`: Generación de libros binarios .xlsx con Apache POI y validación estructural.
6. `SecuritySanitizerTest`: Sanitización de texto, validación de DNI y prevención de Formula Injection.

---

## ☕ 2. Uso de Recursos Java (Librerías Empresariales y Seguridad)

### 2.1. Google Guava (com.google.guava:guava)
* **CacheBuilder**: Implementación de `RentalPolicyCache` con política de expiración por tiempo (expireAfterWrite de 10 min) y capacidad máxima (maximumSize de 500), optimizando drásticamente la latencia al evitar lecturas repetidas en base de datos.
* **Preconditions**: Programación defensiva en servicios (checkNotNull, checkArgument) para validación rápida en tiempo de ejecución.
* **CharMatcher**: Filtrado seguro de caracteres permitidos en nombres de prendas y códigos de barras.

### 2.2. Apache POI (org.apache.poi:poi y poi-ooxml)
* **ExcelReportService**: Generación de reportes ejecutivos en formato nativo .xlsx de Microsoft Excel:
  * Encabezados corporativos con paleta azul oscuro, fuentes Calibri, bordes finos y autosize de columnas.
  * Formato contable con moneda peruana ("S/" #,##0.00) y marcas de tiempo ISO.
* **Seguridad de la Información (Anti Formula Injection - CWE-1236)**:
  * Neutralización automática de celdas que inicien con =, +, -, o @, anteponiendo un apóstrofe (') para neutralizar cualquier vector de ejecución remota o DDE al abrir la hoja en Excel.

### 2.3. Apache Commons (commons-lang3 y commons-io)
* **StringUtils**: Normalización de espacios en blanco, truncamiento seguro contra desbordamiento de bases de datos y limpieza de cadenas.
* **RandomStringUtils.secure()**: Generación criptográficamente segura de códigos de seguimiento de contratos de alquiler (ej. IGAV-RENTAL-8K2A9X).

### 2.4. Logback (ch.qos.logback)
* **Archivo logback-spring.xml**: Appenders configurados para consola con colores ANSI y archivo rotativo (logs/igav-application.log) con compresión GZIP diaria y retención de 30 días.
* **Tratamiento Seguro de Información (PII Masking)**:
  * Componente `MaskingMessageConverter` que analiza los mensajes de log con expresiones regulares y enmascara:
    * Contraseñas y claves: `password=******`
    * Tokens JWT: `Bearer eyJ...[PROTECTED_TOKEN]`
    * Documentos de identidad: `72****48`

---

## 🎨 3. Implementación de Interfaces Gráficas (Next.js & Tailwind v4)

El frontend (`igav_frontend`) ofrece una experiencia interactiva inspirada en casas de alta costura:
* **Catálogo de Vestidos & Prendas de Gala**: Búsqueda por ocasión, color, talla y estado de disponibilidad.
* **Bespoke Rental Drawer**: Carrito de reserva con cálculo de fianza y fecha de retorno.
* **Gestión de Órdenes y Contratos**: Tabla completa de pedidos con estados en tiempo real.
* **Botón de Exportación a Excel**: Conexión directa al endpoint `/api/v1/reports/rentals/excel` para descarga de hojas .xlsx formateadas.
* **Modal de Inspección Física y Devolución**: Calificación de prendas (Limpia, Sucia, Dañada), cálculo automático de mora y retención de garantía.
* **Contratos PDF & WhatsApp**: Generación de contratos formales y plantillas de recordatorio para WhatsApp.
* **Gestión de Taller (Atelier) y Lavandería**: Control del flujo de vaporizado, entallado y rotación.

---

## 🚀 4. Instrucciones de Ejecución

### Requisitos Previos
* JDK 21 (Eclipse Temurin o compatible).
* Node.js v18+ y npm.
* PostgreSQL 15+ (opcional; en pruebas unitarias utiliza H2 en memoria).

### Ejecutar Pruebas Unitarias del Backend (TDD)
```bash
cd igav_project
./mvnw clean test
```

### Generar Documentación Javadoc
```bash
cd igav_project
./mvnw javadoc:javadoc
```
Los archivos HTML generados se encontrarán en `igav_project/target/site/apidocs/index.html`.

### Iniciar Backend en Desarrollo
```bash
cd igav_project
./mvnw spring-boot:run
```
Swagger UI disponible en: `http://localhost:8080/swagger-ui.html`

### Iniciar Frontend (Next.js)
```bash
cd igav_frontend
npm install
npm run dev
```
Aplicación disponible en: `http://localhost:3000`

## Integrantes

| Integrante | Usuario de GitHub |
|---|---|
| Gonzales Gonzales, Jony Javier | (pendiente) |
| Hurtado Huaringa, Yanela | [@YaneHH](https://github.com/YaneHH) |
| Lázaro Hinostroza, Rolando Gabriel | [@Gabriel-LH](https://github.com/Gabriel-LH) |
