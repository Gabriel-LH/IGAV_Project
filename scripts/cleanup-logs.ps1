param(
    [int]$RetentionDays = 30
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$LogsDirs = @(
    (Join-Path $ProjectRoot "logs"),
    (Join-Path $ProjectRoot "igav_project\logs")
) | Where-Object { Test-Path $_ }

$cutoff = (Get-Date).AddDays(-$RetentionDays)
$purged = 0

foreach ($dir in $LogsDirs) {
    Get-ChildItem -Path $dir -File | Where-Object {
        ($_.Extension -in ".gz", ".zip") -and ($_.LastWriteTime -lt $cutoff)
    } | ForEach-Object {
        Remove-Item $_.FullName -Force
        $purged++
        Write-Host "Eliminado log antiguo: $($_.FullName)"
    }
}

Write-Host "Limpieza de logs completada. Archivos eliminados: $purged (retencion: $RetentionDays dias)." -ForegroundColor Green
