param(
    [string]$BaseUrl = "http://localhost:8080"
)

$ErrorActionPreference = "Stop"

try {
    $health = Invoke-RestMethod -Uri "$BaseUrl/actuator/health" -TimeoutSec 5
    $summary = Invoke-RestMethod -Uri "$BaseUrl/api/v1/monitoring/summary" -TimeoutSec 5
    $promResponse = Invoke-WebRequest -Uri "$BaseUrl/actuator/prometheus" -UseBasicParsing -TimeoutSec 5

    Write-Host "=== IGAV Health Check ===" -ForegroundColor Cyan
    Write-Host "Actuator Status : $($health.status)" -ForegroundColor $(if ($health.status -eq "UP") { "Green" } else { "Red" })
    Write-Host "JVM Heap Used   : $($summary.jvm.heapUsedMb) MB / $($summary.jvm.heapMaxMb) MB"
    Write-Host "JVM Uptime      : $($summary.jvm.uptimeSeconds) s | Threads: $($summary.jvm.activeThreads)"
    Write-Host "Policy Cache    : size=$($summary.cache.size) | hitRate=$($summary.cache.hitRate)"
    Write-Host "Prometheus Feed : HTTP $($promResponse.StatusCode) ($($promResponse.Content.Length) bytes)"

    if ($health.status -ne "UP") {
        exit 1
    }
    exit 0
} catch {
    Write-Host "HEALTH CHECK FAILED: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
