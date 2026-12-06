package com.igav.igav_project.Controller;

import com.igav.igav_project.Maintenance.DatabaseBackupService;
import com.igav.igav_project.Maintenance.MaintenanceScheduler;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Controlador REST de operaciones para supervisar cron jobs, ejecutar mantenimiento bajo demanda
 * y disparar respaldos inmediatos de base de datos.
 */
@RestController
@RequestMapping("/api/v1/maintenance")
@Tag(name = "Mantenimiento y Operaciones", description = "Endpoints para cron jobs automatizados y respaldos de base de datos")
public class MaintenanceAdminController {

    private final MaintenanceScheduler maintenanceScheduler;
    private final DatabaseBackupService backupService;

    public MaintenanceAdminController(
            MaintenanceScheduler maintenanceScheduler,
            DatabaseBackupService backupService
    ) {
        this.maintenanceScheduler = maintenanceScheduler;
        this.backupService = backupService;
    }

    @GetMapping("/status")
    @Operation(
            summary = "Estado de tareas programadas y respaldos",
            description = "Muestra las expresiones cron activas, historial de ejecucion y el ultimo backup registrado"
    )
    public ResponseEntity<Map<String, Object>> getMaintenanceStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("timestamp", Instant.now().toString());
        status.put("cronSchedules", maintenanceScheduler.getConfiguredCronSchedules());
        status.put("jobExecutions", maintenanceScheduler.getJobStatuses());
        status.put("backupDirectory", backupService.getBackupDir());
        status.put("backupRetentionDays", backupService.getRetentionDays());
        status.put("lastBackup", backupService.getLastBackup().orElse(null));
        return ResponseEntity.ok(status);
    }

    @PostMapping("/jobs/run-all")
    @Operation(
            summary = "Ejecutar tareas de mantenimiento ahora",
            description = "Dispara inmediatamente la deteccion de alquileres vencidos, expiracion de reservas, liberacion de lavanderia, backup y limpieza"
    )
    public ResponseEntity<Map<String, Object>> runAllJobs() {
        return ResponseEntity.ok(maintenanceScheduler.runAllJobsNow());
    }

    @PostMapping("/backup")
    @Operation(
            summary = "Ejecutar respaldo de base de datos ahora",
            description = "Genera un backup completo de la BD con suma de verificacion SHA-256"
    )
    public ResponseEntity<DatabaseBackupService.BackupResult> triggerBackup() {
        return ResponseEntity.ok(backupService.performBackup());
    }
}
