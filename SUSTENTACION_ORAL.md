# Guía Maestra para la Sustentación Oral - Proyecto IGAV

**Puntaje Objetivo en Rúbrica:** 2.0 / 2.0 pts (Estándar Esperado)  
**Criterio:** *Las ideas siguen una secuencia lógica acorde a la estructura de presentación establecida. Las ideas se desarrollan de manera continua, sin pausas (fluidez) y son coherentes con el tema. Demuestra dominio vinculando sus ideas con los conceptos abordados en el curso.*

---

## ⏱️ Estructura y Cronograma de Presentación (7 a 10 Minutos)

| Minuto | Sección | Conceptos Clave del Curso a Mencionar |
| :---: | :--- | :--- |
| **00:00 - 01:30** | **1. Introducción y Problema de Negocio** | Modelo SaaS, trazabilidad de prendas de gala, Multi-tenancy, valor patrimonial de inventario. |
| **01:30 - 03:30** | **2. Arquitectura de Software y Patrones de Diseño** | **MVC**, **DAO**, **SOLID**, Inversión de Dependencias (IoC), Value Objects (DDD). |
| **03:30 - 05:30** | **3. Recursos Java Empresariales y Seguridad** | **Google Guava** (CacheBuilder, Preconditions), **Apache POI** (Reportes Excel .xlsx), **Apache Commons** (Sanitización), **Logback** (Masking PII). |
| **05:30 - 07:30** | **4. Demostración en Vivo del Sistema** | UI Next.js 16 / React 19, Flujo Reserva -> Alquiler -> Inspección Devolución con mora/daño -> Exportación Excel. |
| **07:30 - 09:00** | **5. Metodología TDD y Conclusiones** | **TDD** con JUnit 5 y Mockito (16 pruebas pasando), control de versiones Git, robustez empresarial. |

---

## 🎙️ Guion Verbal Paso a Paso (Fluidez y Terminología Técnica)

### 1. Introducción (Minutos 00:00 - 01:30)
> *"Buenos días estimado docente y miembros del jurado. Hoy tengo el agrado de presentar **IGAV SaaS (Integrated Garment & Apparel Management)**, una plataforma integral diseñada para resolver un problema crítico en la industria de alquiler de vestidos de alta costura y prendas de gala: la custodia temporal, el aseguramiento financiero de prendas de alto valor y la trazabilidad operativa en lavandería y sastrería.*  
> *Para garantizar una solución escalable y mantenible, hemos diseñado una arquitectura basada estrictamente en los estándares de la ingeniería de software moderna, aplicando **MVC, el patrón DAO, principios SOLID, desarrollo guiado por pruebas (TDD)** y un conjunto de **librerías Java de estándar industrial** con consideraciones avanzadas de seguridad."*

### 2. Arquitectura y Patrones de Diseño (Minutos 01:30 - 03:30)
> *"En el diseño arquitectónico hemos aplicado de forma rigurosa:*  
> 1. ***Patrón MVC**: El **Modelo** encapsula la lógica de negocio mediante entidades JPA y Value Objects inmutables como `Moneda` y `DocumentoIdentidad`. La **Vista** está desacoplada en una Single Page Application en Next.js con Tailwind CSS y Swagger UI para la API REST. El **Controlador** actúa como orquestador ligero que valida solicitudes y delega a la capa de servicio.*  
> 2. ***Patrón DAO (Data Access Object)**: Para evitar acoplar la lógica de negocio directamente al framework de persistencia, construimos una capa DAO explícita con interfaces como `RentalDAO`, `InventoryDAO` y `ClientDAO`. Esto garantiza que los servicios dependan de contratos de acceso a datos y no de la tecnología de persistencia subyacente.*  
> 3. ***Principios SOLID**: Cada clase cumple con el principio de Responsabilidad Única (`RentalService` gestiona el alquiler, `RentalReturnService` la liquidación y `RentalPolicyService` las penalidades). Se aplica Inversión de Dependencias mediante inyección por constructor de interfaces (`@Autowired`), facilitando el testing unitario y la sustitución de Liskov.*  
> 4. ***Aspectos de Seguridad**: Seguridad sin estado (Stateless) mediante JWT firmado con HMAC-SHA256, contraseñas hasheadas con BCrypt y aislamiento estricto por Tenant/Sucursal.*"

### 3. Uso de Recursos Java y Seguridad del Tratamiento de Información (Minutos 03:30 - 05:30)
> *"Para maximizar la eficiencia y funcionalidad del proyecto, integramos de manera activa las 4 librerías de apoyo requeridas:*  
> * **Google Guava**: Implementamos `RentalPolicyCache` utilizando `CacheBuilder` con expiración temporal de 10 minutos y límite de 500 entradas. Esto evita consultar la base de datos en cada cálculo de mora, reduciendo la latencia a microsegundos. Además, usamos `Preconditions.checkNotNull` y `checkArgument` para programación defensiva.*  
> * **Apache POI**: Desarrollamos `ExcelReportService`, que genera libros de cálculo `.xlsx` con estilos ejecutivos, cabeceras en azul institucional, formateo contable en soles (`S/ #,##0.00`) y bordes estilizados. Además, contemplamos la vulnerabilidad **CWE-1236 (Formula Injection)**: cualquier campo que inicie con `=, +, -, @` es neutralizado automáticamente antes de incrustarse en la celda.*  
> * **Apache Commons**: Empleamos `StringUtils` para la normalización de espacios y truncamiento de cadenas seguras, y `RandomStringUtils.secure()` para generar códigos criptográficamente seguros de contratos de alquiler.*  
> * **Logback**: Configuramos `logback-spring.xml` con rotación diaria y compresión GZIP de archivos de auditoría. Creamos un `MaskingMessageConverter` que intercepta los logs y enmascara automáticamente contraseñas (`password=******`), tokens JWT y números de DNI para cumplir con normativas de protección de datos personales (LPDP y OWASP).* "

### 4. Demostración Práctica (Minutos 05:30 - 07:30)
> *(Acción en pantalla: Navegar en la aplicación web en http://localhost:3000)*  
> 1. *"Aquí observamos el **Catálogo de Vestidos**, donde seleccionamos una prenda disponible y la agregamos al Carrito de Custodia."*  
> 2. *"En el **Módulo de Órdenes**, formalizamos el contrato indicando cliente, fecha de entrega y fecha de retorno. El sistema valida en tiempo real que la prenda no tenga solapamiento con otra reserva o alquiler en curso."*  
> 3. *"Hacemos clic en el botón **'Exportar Excel'**: el backend procesa con **Apache POI** los contratos y descarga instantáneamente el libro `.xlsx` con formato formal."*  
> 4. *"En la **Inspección de Devolución**, simulamos la entrega de un vestido con rotura de costura (`DAÑADA`) y retraso en días. El sistema calcula la mora, retiene la fianza proporcional y envía automáticamente la prenda a mantenimiento o lavandería según la política del tenant."*  
> 5. *"Mostramos la consola o el archivo `igav-application.log`, donde se evidencia el enmascaramiento seguro de DNI y contraseñas realizado por **Logback**."*

### 5. Metodología TDD y Cierre (Minutos 07:30 - 09:00)
> *"El desarrollo del núcleo del sistema se guio bajo la metodología **TDD (Test-Driven Development)**. Contamos con 16 pruebas unitarias automatizadas con **JUnit 5 y Mockito**, que verifican desde el aislamiento del DAO hasta la prevención de inyecciones en hojas de cálculo y la integridad de los contratos.*  
> *Todo el código se encuentra bajo control de versiones en **Git/GitHub**, con commits semánticos y un archivo `.gitignore` estricto que preserva la higiene del repositorio.*  
> *Con esto concluyo mi sustentación y quedo a disposición para responder cualquier pregunta del jurado. Muchas gracias."*

---

## ❓ Banco de Preguntas Frecuentes del Jurado y Respuestas Modelo

### P1: ¿Por qué crearon una capa DAO si Spring Data JPA ya proporciona Repositories?
> **Respuesta:** *"Spring Data JPA es una abstracción de alto nivel ligada estrechamente a Spring y a JPA. El patrón **DAO (Data Access Object)** es un patrón de diseño agnóstico que encapsula la semántica de negocio para el acceso a datos. Al implementar la interfaz `RentalDAO` y su implementación `RentalDAOImpl`, logramos que la capa de servicio dependa de una interfaz pura del dominio, facilitando el desacoplamiento, la prueba unitaria con mocks y la posibilidad de cambiar la persistencia en el futuro sin modificar los servicios (Principio de Inversión de Dependencias)."*

### P2: ¿Cómo ayuda Google Guava al rendimiento de la aplicación?
> **Respuesta:** *"Mediante `CacheBuilder`, creamos `RentalPolicyCache`. Las políticas de mora y garantía de un tenant rara vez cambian en el día a día. Al almacenarlas en un caché en memoria con expiración de 10 minutos (TTL) y límite de tamaño, evitamos accesos redundantes a disco o consultas SQL hacia PostgreSQL en cada operación de alquiler o devolución, incrementando el Throughput de la aplicación."*

### P3: ¿Qué riesgo de seguridad existe al exportar a Excel con Apache POI y cómo lo solucionaron?
> **Respuesta:** *"El riesgo principal es la vulnerabilidad **CWE-1236 o Formula Injection (CSV Injection)**. Si un atacante ingresa un nombre malicioso como `=CMD|' /C calc'!A0`, al abrir el archivo en Excel se ejecutaría código o macros. En nuestra clase `SecuritySanitizer`, sanitizamos cada celda de texto: si detectamos que inicia con `=`, `+`, `-` o `@`, le anteponemos un apóstrofe `'`, lo cual le indica a Excel que trate el contenido como texto plano literal, neutralizando el ataque."*

### P4: ¿Cómo garantiza Logback la seguridad en el tratamiento de la información sensible?
> **Respuesta:** *"La fuga de información en archivos de registro (Log Leaks) es una de las vulnerabilidades más comunes según OWASP. Creamos la clase `MaskingMessageConverter`, registrada en `logback-spring.xml`. Este convertidor intercepta cada línea de log y aplica expresiones regulares que enmascaran automáticamente contraseñas, tokens Bearer JWT y DNIs (dejando solo los extremos como `72****48`), evitando que credenciales o datos protegidos por la Ley de Protección de Datos Personales se almacenen en texto plano."*

### P5: ¿Cómo aplicaron el principio de Responsabilidad Única (SRP) de SOLID?
> **Respuesta:** *"Separamos responsabilidades en clases modulares: `RentalService` se encarga únicamente de crear contratos y validar periodos; `RentalReturnService` se especializa en la inspección física y disposición hacia lavandería; `RentalPolicyService` calcula penalidades; `ExcelReportService` maneja la generación binaria de hojas de cálculo; y `SecuritySanitizer` la limpieza de entradas. Ninguna clase intenta hacer más de lo que su dominio específico dicta."*
