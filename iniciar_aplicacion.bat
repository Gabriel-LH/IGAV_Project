@echo off
chcp 65001 >nul
title I.G.A.V. Atelier - Lanzador de Aplicación

echo =====================================================================
echo           I.G.A.V. Atelier ^& Haute Couture - Salón Privado
echo                     Iniciando Plataforma Completa
echo =====================================================================
echo.

:: Determinar ruta base del proyecto
set "PROJECT_ROOT=%~dp0"
cd /d "%PROJECT_ROOT%"

:: Detectar o configurar JAVA_HOME (requerido Java 21 para Spring Boot 3.4)
set "CUSTOM_JAVA=C:\Users\jony_\.vscode\extensions\redhat.java-1.53.0-win32-x64\jre\21.0.10-win32-x86_64"
if not exist "%CUSTOM_JAVA%\bin\java.exe" (
    set "CUSTOM_JAVA=C:\Users\jony_\.antigravity-ide\extensions\redhat.java-1.58.0-win32-x64\jre\25.0.4.1-win32-x86_64"
)

if exist "%CUSTOM_JAVA%\bin\java.exe" (
    set "JAVA_HOME=%CUSTOM_JAVA%"
    set "PATH=%CUSTOM_JAVA%\bin;%PATH%"
)

echo [1/3] Iniciando Backend (Spring Boot 3.4 en puerto 8080)...
start "IGAV - Backend Spring Boot (Puerto 8080)" cmd /k "cd /d "%PROJECT_ROOT%igav_project" && title IGAV Backend (8080) && mvnw.cmd spring-boot:run"

echo [2/3] Iniciando Frontend (Next.js 16 en puerto 3000)...
start "IGAV - Frontend Next.js (Puerto 3000)" cmd /k "cd /d "%PROJECT_ROOT%igav_frontend" && title IGAV Frontend (3000) && npm run dev"

echo.
echo [3/3] Esperando inicialización del Backend (puerto 8080) antes de abrir navegador...
for /L %%i in (1,1,20) do (
    powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing http://localhost:8080/actuator/health -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
    if not errorlevel 1 goto :backend_ready
    timeout /t 2 /nobreak >nul
)
:backend_ready

echo Abriendo navegador en http://localhost:3000 ...
start http://localhost:3000

echo.
echo =====================================================================
echo  ¡Aplicación iniciada exitosamente!
echo  - Frontend:   http://localhost:3000
echo  - Backend:    http://localhost:8080/api/v1
echo  - Swagger UI: http://localhost:8080/swagger-ui.html
echo  - H2 Console: http://localhost:8080/h2-console
echo.
echo  Puedes minimizar esta ventana. Para detener la app, cierra las dos
echo  ventanas de consola generadas (Backend y Frontend).
echo =====================================================================
pause

