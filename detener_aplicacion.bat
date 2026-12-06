@echo off
chcp 65001 >nul
title I.G.A.V. Atelier - Detener Servicios

echo =====================================================================
echo           I.G.A.V. Atelier - Deteniendo Servicios Locales
echo =====================================================================
echo.

echo Liberando puerto 3000 (Frontend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo Liberando puerto 8080 (Backend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8080 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo =====================================================================
echo  Servicios detenidos correctamente. Puertos 3000 y 8080 liberados.
echo =====================================================================
timeout /t 3 >nul

