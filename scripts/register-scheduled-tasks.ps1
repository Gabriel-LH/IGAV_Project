param(
    [switch]$WhatIf
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackupScript = Join-Path $ProjectRoot "scripts\backup-db.ps1"
$HealthScript = Join-Path $ProjectRoot "scripts\health-check.ps1"
$CleanupScript = Join-Path $ProjectRoot "scripts\cleanup-logs.ps1"

$tasks = @(
    @{
        Name = "IGAV-Daily-DB-Backup"
        Schedule = "DAILY"
        Time = "02:00"
        Command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$BackupScript`" -Mode api"
    },
    @{
        Name = "IGAV-Health-Monitor"
        Schedule = "MINUTE"
        Modifier = "5"
        Command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$HealthScript`""
    },
    @{
        Name = "IGAV-Weekly-Log-Cleanup"
        Schedule = "WEEKLY"
        Days = "SUN"
        Time = "03:30"
        Command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$CleanupScript`" -RetentionDays 30"
    }
)

foreach ($t in $tasks) {
    if ($WhatIf) {
        Write-Host "[SIMULACION] Tarea: $($t.Name) | Frecuencia: $($t.Schedule) | Cmd: $($t.Command)" -ForegroundColor Yellow
        continue
    }
    $argsList = @("/Create", "/F", "/TN", $t.Name, "/TR", $t.Command, "/SC", $t.Schedule)
    if ($t.Modifier) { $argsList += @("/MO", $t.Modifier) }
    if ($t.Days) { $argsList += @("/D", $t.Days) }
    if ($t.Time) { $argsList += @("/ST", $t.Time) }
    & schtasks.exe @argsList
    Write-Host "Tarea programada registrada: $($t.Name)" -ForegroundColor Green
}
