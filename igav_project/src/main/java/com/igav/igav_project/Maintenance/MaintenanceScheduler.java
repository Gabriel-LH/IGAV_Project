package com.igav.igav_project.Maintenance;

import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.Reservation;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Monitoring.IgavMetricsService;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.ReservationRepository;
import com.igav.igav_project.Service.WhatsAppGatewayService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

/**
 * Orquestador de tareas programadas (Cron Jobs) para el mantenimiento autonomo de IGAV SaaS:
 * - Deteccion de alquileres vencidos (ALQUILADO -> ATRASADO)
 * - Expiracion de reservas vencidas (CONFIRMADO -> VENCIDO)
 * - Liberacion automatica de prendas que completaron su ciclo de lavanderia
 * - Respaldo programado de base de datos
 * - Depuracion de respaldos y archivos de log antiguos
 */
@Service
public class MaintenanceScheduler {

    private static final Logger log = LoggerFactory.getLogger(MaintenanceScheduler.class);
    private static final String SYSTEM_CRON_ACTOR = "system-cron";

    private final RentalRepository rentalRepository;
    private final ReservationRepository reservationRepository;
    private final InventoryRepository inventoryRepository;
    private final DatabaseBackupService backupService;
    private final IgavMetricsService metricsService;

    private final String cronOverdueRentals;
    private final String cronExpiredReservations;
    private final String cronLaundryRelease;
    private final String cronDbBackup;
    private final String cronCleanup;
    private final String cronWhatsappReminders;
    private final String logsDir;
    private final int logsRetentionDays;

    @Autowired(required = false)
    private WhatsAppGatewayService whatsAppGatewayService;

    private final Map<String, JobExecutionStatus> jobStatuses = new ConcurrentHashMap<>();

    public record JobExecutionStatus(
            String jobName,
            String cronExpression,
            boolean success,
            int affectedRecords,
            long durationMs,
            String lastRunAt,
            String message
    ) {
    }

    @Autowired
    public MaintenanceScheduler(
            RentalRepository rentalRepository,
            ReservationRepository reservationRepository,
            InventoryRepository inventoryRepository,
            DatabaseBackupService backupService,
            IgavMetricsService metricsService,
            @Value("${igav.maintenance.cron.overdue-rentals:0 0 * * * *}") String cronOverdueRentals,
            @Value("${igav.maintenance.cron.expired-reservations:0 15 * * * *}") String cronExpiredReservations,
            @Value("${igav.maintenance.cron.laundry-release:0 */30 * * * *}") String cronLaundryRelease,
            @Value("${igav.maintenance.cron.db-backup:0 0 2 * * *}") String cronDbBackup,
            @Value("${igav.maintenance.cron.cleanup:0 30 3 * * 0}") String cronCleanup,
            @Value("${igav.maintenance.cron.whatsapp-reminders:0 0 9 * * *}") String cronWhatsappReminders,
            @Value("${igav.maintenance.logs.dir:logs}") String logsDir,
            @Value("${igav.maintenance.logs.retention-days:30}") int logsRetentionDays
    ) {
        this.rentalRepository = rentalRepository;
        this.reservationRepository = reservationRepository;
        this.inventoryRepository = inventoryRepository;
        this.backupService = backupService;
        this.metricsService = metricsService;
        this.cronOverdueRentals = cronOverdueRentals;
        this.cronExpiredReservations = cronExpiredReservations;
        this.cronLaundryRelease = cronLaundryRelease;
        this.cronDbBackup = cronDbBackup;
        this.cronCleanup = cronCleanup;
        this.cronWhatsappReminders = cronWhatsappReminders;
        this.logsDir = logsDir;
        this.logsRetentionDays = Math.max(logsRetentionDays, 1);
    }

    public MaintenanceScheduler(
            RentalRepository rentalRepository,
            ReservationRepository reservationRepository,
            InventoryRepository inventoryRepository,
            DatabaseBackupService backupService
    ) {
        this(
                rentalRepository,
                reservationRepository,
                inventoryRepository,
                backupService,
                null,
                "0 0 * * * *",
                "0 15 * * * *",
                "0 */30 * * * *",
                "0 0 2 * * *",
                "0 30 3 * * 0",
                "0 0 9 * * *",
                "logs",
                30
        );
    }

    @Scheduled(cron = "${igav.maintenance.cron.overdue-rentals:0 0 * * * *}")
    @Transactional
    public int markOverdueRentals() {
        long start = System.nanoTime();
        String jobName = "markOverdueRentals";
        try {
            List<Rental> overdue = rentalRepository
                    .findByStatusAndExpectedReturnDateBeforeAndIsDeletedFalse(RentalStatus.ALQUILADO, LocalDateTime.now());
            for (Rental rental : overdue) {
                rental.setStatus(RentalStatus.ATRASADO);
                rental.setAuditMetadata(updateAudit(rental.getAuditMetadata()));
            }
            if (!overdue.isEmpty()) {
                rentalRepository.saveAll(overdue);
            }
            long durationMs = elapsedMs(start);
            recordSuccess(jobName, cronOverdueRentals, overdue.size(), durationMs,
                    "Alquileres vencidos marcados como ATRASADO: " + overdue.size());
            return overdue.size();
        } catch (Exception ex) {
            recordFailure(jobName, cronOverdueRentals, elapsedMs(start), ex);
            return 0;
        }
    }

    @Scheduled(cron = "${igav.maintenance.cron.expired-reservations:0 15 * * * *}")
    @Transactional
    public int expireStaleReservations() {
        long start = System.nanoTime();
        String jobName = "expireStaleReservations";
        try {
            List<Reservation> stale = reservationRepository
                    .findByStatusAndEndDateBefore(ReservationStatus.CONFIRMADO, new Date());
            for (Reservation reservation : stale) {
                reservation.setStatus(ReservationStatus.VENCIDO);
                reservation.setAuditMetadata(updateAudit(reservation.getAuditMetadata()));
            }
            if (!stale.isEmpty()) {
                reservationRepository.saveAll(stale);
            }
            long durationMs = elapsedMs(start);
            recordSuccess(jobName, cronExpiredReservations, stale.size(), durationMs,
                    "Reservas expiradas marcadas como VENCIDO: " + stale.size());
            return stale.size();
        } catch (Exception ex) {
            recordFailure(jobName, cronExpiredReservations, elapsedMs(start), ex);
            return 0;
        }
    }

    @Scheduled(cron = "${igav.maintenance.cron.laundry-release:0 */30 * * * *}")
    @Transactional
    public int releaseCompletedLaundryItems() {
        long start = System.nanoTime();
        String jobName = "releaseCompletedLaundryItems";
        try {
            List<InventoryItem> readyItems = inventoryRepository
                    .findByInventoryStatusAndAvailableAtBefore(InventoryStatus.EnLavanderia, LocalDateTime.now());
            for (InventoryItem item : readyItems) {
                item.setInventoryStatus(InventoryStatus.Disponible);
                item.setAvailableAt(null);
                item.setLastMaintance(LocalDate.now());
            }
            if (!readyItems.isEmpty()) {
                inventoryRepository.saveAll(readyItems);
            }
            long durationMs = elapsedMs(start);
            recordSuccess(jobName, cronLaundryRelease, readyItems.size(), durationMs,
                    "Prendas liberadas de lavanderia a Disponible: " + readyItems.size());
            return readyItems.size();
        } catch (Exception ex) {
            recordFailure(jobName, cronLaundryRelease, elapsedMs(start), ex);
            return 0;
        }
    }

    @Scheduled(cron = "${igav.maintenance.cron.db-backup:0 0 2 * * *}")
    public DatabaseBackupService.BackupResult scheduledDatabaseBackup() {
        long start = System.nanoTime();
        String jobName = "scheduledDatabaseBackup";
        try {
            DatabaseBackupService.BackupResult result = backupService.performBackup();
            long durationMs = elapsedMs(start);
            if (result.success()) {
                recordSuccess(jobName, cronDbBackup, 1, durationMs,
                        "Respaldo generado: " + result.fileName() + " (" + result.sizeBytes() + " bytes)");
            } else {
                jobStatuses.put(jobName, new JobExecutionStatus(
                        jobName, cronDbBackup, false, 0, durationMs, Instant.now().toString(), result.message()));
                if (metricsService != null) {
                    metricsService.recordMaintenanceJob(jobName, false, 0, durationMs);
                }
            }
            return result;
        } catch (Exception ex) {
            recordFailure(jobName, cronDbBackup, elapsedMs(start), ex);
            return new DatabaseBackupService.BackupResult(
                    false, "unknown", "", "", 0L, "", Instant.now().toString(), ex.getMessage());
        }
    }

    @Scheduled(cron = "${igav.maintenance.cron.cleanup:0 30 3 * * 0}")
    public int cleanupOldFiles() {
        long start = System.nanoTime();
        String jobName = "cleanupOldFiles";
        try {
            int deletedBackups = backupService.purgeExpiredBackups();
            int deletedLogs = purgeOldCompressedLogs();
            int totalDeleted = deletedBackups + deletedLogs;
            long durationMs = elapsedMs(start);
            recordSuccess(jobName, cronCleanup, totalDeleted, durationMs,
                    "Archivos antiguos depurados (backups=" + deletedBackups + ", logs=" + deletedLogs + ")");
            return totalDeleted;
        } catch (Exception ex) {
            recordFailure(jobName, cronCleanup, elapsedMs(start), ex);
            return 0;
        }
    }

    @Scheduled(cron = "${igav.maintenance.cron.whatsapp-reminders:0 0 9 * * *}")
    @Transactional(readOnly = true)
    public int sendUpcomingReturnWhatsAppReminders() {
        long start = System.nanoTime();
        String jobName = "sendUpcomingReturnWhatsAppReminders";
        if (whatsAppGatewayService == null) {
            return 0;
        }
        try {
            Map<String, Object> summary = whatsAppGatewayService.sendUpcomingReturnReminders(rentalRepository.findAll());
            int sent = ((Number) summary.getOrDefault("sent", 0)).intValue();
            String message = String.valueOf(summary.getOrDefault("message", "Recordatorios ejecutados"));
            recordSuccess(jobName, cronWhatsappReminders, sent, elapsedMs(start), message);
            return sent;
        } catch (Exception ex) {
            recordFailure(jobName, cronWhatsappReminders, elapsedMs(start), ex);
            return 0;
        }
    }

    /**
     * Ejecuta manualmente todas las tareas de mantenimiento operativas y retorna sus resultados.
     *
     * @return Mapa con el resumen de ejecucion por cada tarea.
     */
    public Map<String, Object> runAllJobsNow() {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("overdueRentalsMarked", markOverdueRentals());
        summary.put("expiredReservationsMarked", expireStaleReservations());
        summary.put("laundryItemsReleased", releaseCompletedLaundryItems());
        summary.put("backupResult", scheduledDatabaseBackup());
        summary.put("oldFilesCleaned", cleanupOldFiles());
        summary.put("executedAt", Instant.now().toString());
        return summary;
    }

    public Map<String, JobExecutionStatus> getJobStatuses() {
        return Map.copyOf(jobStatuses);
    }

    public Map<String, String> getConfiguredCronSchedules() {
        Map<String, String> schedules = new LinkedHashMap<>();
        schedules.put("markOverdueRentals", cronOverdueRentals);
        schedules.put("expireStaleReservations", cronExpiredReservations);
        schedules.put("releaseCompletedLaundryItems", cronLaundryRelease);
        schedules.put("scheduledDatabaseBackup", cronDbBackup);
        schedules.put("cleanupOldFiles", cronCleanup);
        schedules.put("sendUpcomingReturnWhatsAppReminders", cronWhatsappReminders);
        return schedules;
    }

    private int purgeOldCompressedLogs() throws IOException {
        Path dir = Paths.get(logsDir).toAbsolutePath().normalize();
        if (!Files.exists(dir)) {
            return 0;
        }
        Instant cutoff = Instant.now().minus(logsRetentionDays, ChronoUnit.DAYS);
        int deleted = 0;
        try (Stream<Path> files = Files.list(dir)) {
            for (Path path : files.toList()) {
                if (Files.isRegularFile(path)) {
                    String name = path.getFileName().toString();
                    if (name.endsWith(".gz") || name.endsWith(".zip")) {
                        if (Files.getLastModifiedTime(path).toInstant().isBefore(cutoff)) {
                            Files.deleteIfExists(path);
                            deleted++;
                        }
                    }
                }
            }
        }
        return deleted;
    }

    private AuditMetadata updateAudit(AuditMetadata current) {
        return current != null ? current.update(SYSTEM_CRON_ACTOR) : AuditMetadata.create(SYSTEM_CRON_ACTOR);
    }

    private long elapsedMs(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000L;
    }

    private void recordSuccess(String jobName, String cron, int affected, long durationMs, String msg) {
        log.info("[CRON:{}] {} (durationMs={})", jobName, msg, durationMs);
        jobStatuses.put(jobName, new JobExecutionStatus(
                jobName, cron, true, affected, durationMs, Instant.now().toString(), msg));
        if (metricsService != null) {
            metricsService.recordMaintenanceJob(jobName, true, affected, durationMs);
        }
    }

    private void recordFailure(String jobName, String cron, long durationMs, Exception ex) {
        log.error("[CRON:{}] Error ejecutando tarea programada: {}", jobName, ex.getMessage(), ex);
        jobStatuses.put(jobName, new JobExecutionStatus(
                jobName, cron, false, 0, durationMs, Instant.now().toString(), ex.getMessage()));
        if (metricsService != null) {
            metricsService.recordMaintenanceJob(jobName, false, 0, durationMs);
        }
    }
}
