param(
    [ValidateSet("api", "postgres")]
    [string]$Mode = "api",
    [string]$BaseUrl = "http://localhost:8080",
    [string]$DbHost = "localhost",
    [int]$DbPort = 5433,
    [string]$DbName = "igav_project",
    [string]$DbUser = "postgres",
    [string]$DbPassword = $(if ($env:DB_PASSWORD) { $env:DB_PASSWORD } else { "76801048" }),
    [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackupDir = Join-Path $ProjectRoot "backups"
$LogDir = Join-Path $ProjectRoot "logs"
$HistoryLog = Join-Path $LogDir "backup-history.log"

New-Item -ItemType Directory -Force -Path $BackupDir, $LogDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

function Write-History([string]$msg) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $msg"
    Add-Content -Path $HistoryLog -Value $line -Encoding UTF8
    Write-Host $line
}

if ($Mode -eq "api") {
    Write-Host "Solicitando respaldo via API de mantenimiento ($BaseUrl/api/v1/maintenance/backup)..." -ForegroundColor Cyan
    $result = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/maintenance/backup" -TimeoutSec 30
    Write-History "API BACKUP | success=$($result.success) | engine=$($result.engine) | file=$($result.fileName) | size=$($result.sizeBytes) | sha256=$($result.sha256)"
    if (-not $result.success) {
        Write-Warning $result.message
        exit 1
    }
    exit 0
}

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
    throw "pg_dump no se encuentra en PATH. Use -Mode api o instale PostgreSQL Client Tools."
}

$dumpFile = Join-Path $BackupDir "igav_pg_backup_$timestamp.dump"
$env:PGPASSWORD = $DbPassword
try {
    & pg_dump -h $DbHost -p $DbPort -U $DbUser -F c -f $dumpFile $DbName
    if ($LASTEXITCODE -ne 0) {
        throw "pg_dump fallo con codigo $LASTEXITCODE"
    }
} finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

$hash = (Get-FileHash -Path $dumpFile -Algorithm SHA256).Hash.ToLower()
Set-Content -Path "$dumpFile.sha256" -Value "$hash  $(Split-Path -Leaf $dumpFile)" -Encoding UTF8
$size = (Get-Item $dumpFile).Length
Write-History "PG_DUMP BACKUP | file=$dumpFile | size=$size | sha256=$hash"

# Rotacion por retencion
$cutoff = (Get-Date).AddDays(-$RetentionDays)
$expired = Get-ChildItem -Path $BackupDir -File | Where-Object { $_.LastWriteTime -lt $cutoff }
foreach ($f in $expired) {
    Remove-Item $f.FullName -Force
    Write-History "RETENTION PURGE | removed=$($f.Name)"
}
