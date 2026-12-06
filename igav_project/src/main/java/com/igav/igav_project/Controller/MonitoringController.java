package com.igav.igav_project.Controller;

import com.igav.igav_project.Monitoring.IgavMetricsService;
import com.igav.igav_project.Service.RentalPolicyCache;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;
import java.lang.management.MemoryUsage;
import java.lang.management.RuntimeMXBean;
import java.lang.management.ThreadMXBean;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Controlador REST para consultar en tiempo real la telemetria de rendimiento, salud JVM
 * y metricas clave de negocio de la plataforma IGAV SaaS.
 */
@RestController
@RequestMapping("/api/v1/monitoring")
@Tag(name = "Monitoreo y Observabilidad", description = "Endpoints de telemetria JVM, metricas de negocio y estado de salud")
public class MonitoringController {

    private final IgavMetricsService metricsService;
    private final RentalPolicyCache rentalPolicyCache;

    public MonitoringController(IgavMetricsService metricsService, RentalPolicyCache rentalPolicyCache) {
        this.metricsService = metricsService;
        this.rentalPolicyCache = rentalPolicyCache;
    }

    @GetMapping("/summary")
    @Operation(
            summary = "Resumen ejecutivo de monitoreo",
            description = "Retorna estado general, telemetria JVM (Heap, Threads, Uptime), metricas clave de negocio y cache Guava"
    )
    public ResponseEntity<Map<String, Object>> getMonitoringSummary() {
        MemoryMXBean memoryBean = ManagementFactory.getMemoryMXBean();
        MemoryUsage heapUsage = memoryBean.getHeapMemoryUsage();
        RuntimeMXBean runtimeBean = ManagementFactory.getRuntimeMXBean();
        ThreadMXBean threadBean = ManagementFactory.getThreadMXBean();

        long heapUsedMb = heapUsage.getUsed() / (1024 * 1024);
        long heapMaxMb = heapUsage.getMax() > 0 ? heapUsage.getMax() / (1024 * 1024) : -1;

        Map<String, Object> jvm = new LinkedHashMap<>();
        jvm.put("heapUsedMb", heapUsedMb);
        jvm.put("heapMaxMb", heapMaxMb);
        jvm.put("uptimeSeconds", runtimeBean.getUptime() / 1000L);
        jvm.put("activeThreads", threadBean.getThreadCount());

        Map<String, Object> cache = new LinkedHashMap<>();
        cache.put("size", rentalPolicyCache.getEstimatedSize());
        cache.put("hitRate", rentalPolicyCache.getHitRate());
        cache.put("stats", rentalPolicyCache.getCacheStats());

        Map<String, Object> endpoints = new LinkedHashMap<>();
        endpoints.put("health", "/actuator/health");
        endpoints.put("info", "/actuator/info");
        endpoints.put("metrics", "/actuator/metrics");
        endpoints.put("prometheus", "/actuator/prometheus");
        endpoints.put("scheduledTasks", "/actuator/scheduledtasks");

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("status", "UP");
        summary.put("timestamp", Instant.now().toString());
        summary.put("jvm", jvm);
        summary.put("businessMetrics", metricsService.getSnapshot());
        summary.put("cache", cache);
        summary.put("endpoints", endpoints);

        return ResponseEntity.ok(summary);
    }
}
