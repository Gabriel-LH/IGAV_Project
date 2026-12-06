param(
    [ValidateSet("dev", "prod")]
    [string]$Profile = "dev",
    [switch]$SkipTests,
    [switch]$BuildOnly
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $ProjectRoot "igav_project"
$LogDir = Join-Path $BackendDir "logs"
$JarPath = Join-Path $BackendDir "target\igav-backend.jar"

$CandidateJava = @(
    $env:JAVA_HOME,
    "C:\Users\jony_\.vscode\extensions\redhat.java-1.53.0-win32-x64\jre\21.0.10-win32-x86_64",
    "C:\Users\jony_\.antigravity-ide\extensions\redhat.java-1.58.0-win32-x64\jre\25.0.4.1-win32-x86_64"
) | Where-Object { $_ -and (Test-Path (Join-Path $_ "bin\java.exe")) } | Select-Object -First 1

if ($CandidateJava) {
    $env:JAVA_HOME = $CandidateJava
    $env:Path = "$env:JAVA_HOME\bin;$env:Path"
}

Write-Host "=== IGAV Despliegue Backend (Perfil: $Profile) ===" -ForegroundColor Cyan
Write-Host "JAVA_HOME: $env:JAVA_HOME"

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

Push-Location $BackendDir
try {
    if ($SkipTests) {
        cmd.exe /c "mvnw.cmd clean package -DskipTests"
    } else {
        cmd.exe /c "mvnw.cmd clean package"
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Fallo la compilacion o empaquetado Maven (exitCode=$LASTEXITCODE)"
    }
} finally {
    Pop-Location
}

if (-not (Test-Path $JarPath)) {
    throw "No se encontro el artefacto compilado: $JarPath"
}

Write-Host "Artefacto generado correctamente: $JarPath" -ForegroundColor Green
if ($BuildOnly) {
    exit 0
}

$javaExe = Join-Path $env:JAVA_HOME "bin\java.exe"
if (-not (Test-Path $javaExe)) { $javaExe = "java" }

Write-Host "Iniciando servidor Tomcat embebido con perfil '$Profile'..." -ForegroundColor Yellow
$proc = Start-Process -FilePath $javaExe -ArgumentList "-jar", "`"$JarPath`"", "--spring.profiles.active=$Profile" -WorkingDirectory $BackendDir -PassThru
Write-Host "Proceso iniciado PID=$($proc.Id). Verificando /actuator/health..."

$healthy = $false
for ($i = 1; $i -le 30; $i++) {
    Start-Sleep -Seconds 2
    try {
        $resp = Invoke-RestMethod -Uri "http://localhost:8080/actuator/health" -TimeoutSec 3
        if ($resp.status -eq "UP") {
            $healthy = $true
            break
        }
    } catch { }
}

if (-not $healthy) {
    Write-Warning "El servicio no respondio UP en el tiempo esperado. Revise $LogDir\igav-application.log"
    exit 1
}

Write-Host "Despliegue completado y verificado: http://localhost:8080/actuator/health -> UP" -ForegroundColor Green
