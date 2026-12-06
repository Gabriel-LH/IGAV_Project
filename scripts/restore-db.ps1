param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$DbHost = "localhost",
    [int]$DbPort = 5433,
    [string]$DbName = "igav_project",
    [string]$DbUser = "postgres",
    [string]$DbPassword = $(if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { "76801048" })
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    throw "No existe el archivo de respaldo: $BackupFile"
}

$shaFile = "$BackupFile.sha256"
if (Test-Path $shaFile) {
    $expectedHash = ((Get-Content $shaFile -TotalCount 1) -split "\s+")[0].ToLower()
    $actualHash = (Get-FileHash -Path $BackupFile -Algorithm SHA256).Hash.ToLower()
    if ($expectedHash -ne $actualHash) {
        throw "Verificacion SHA-256 FALLIDA! Esperado=$expectedHash, Actual=$actualHash"
    }
    Write-Host "Integridad SHA-256 verificada correctamente ($actualHash)." -ForegroundColor Green
} else {
    Write-Warning "No se encontro $shaFile; omitiendo validacion de checksum."
}

if ($BackupFile -like "*.dump") {
    $pgRestore = Get-Command pg_restore -ErrorAction SilentlyContinue
    if (-not $pgRestore) {
        throw "pg_restore no esta disponible en PATH."
    }
    $env:PGPASSWORD = $DbPassword
    try {
        & pg_restore -h $DbHost -p $DbPort -U $DbUser -d $DbName --clean --if-exists $BackupFile
        if ($LASTEXITCODE -ne 0) {
            throw "pg_restore fallo con codigo $LASTEXITCODE"
        }
    } finally {
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }
    Write-Host "Restauracion PostgreSQL completada exitosamente." -ForegroundColor Green
} else {
    Write-Host "Archivo SQL H2 verificado. Para restaurar en H2 Console o JDBC ejecutar: RUNSCRIPT FROM '$BackupFile';" -ForegroundColor Yellow
}
