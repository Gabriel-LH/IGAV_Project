package com.igav.igav_project.Monitoring;

import com.igav.igav_project.Maintenance.DatabaseBackupService;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Service.RentalPolicyCache;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

import java.io.File;
import java.util.Optional;

/**
 * Indicador personalizado de salud para Spring Boot Actuator ({@code /actuator/health}).
 * Verifica conectividad real con el repositorio JPA, espacio libre en disco,
 * estado del cache Guava y ultimo respaldo registrado.
 */
@Component("igavSystem")
public class IgavHealthIndicator implements HealthIndicator {

    private static final long MIN_FREE_DISK_MB = 100L;

    private final InventoryRepository inventoryRepository;
    private final RentalRepository rentalRepository;
    private final RentalPolicyCache rentalPolicyCache;
    private final DatabaseBackupService backupService;

    @Autowired
    public IgavHealthIndicator(
            InventoryRepository inventoryRepository,
            RentalRepository rentalRepository,
            RentalPolicyCache rentalPolicyCache,
            ObjectProvider<DatabaseBackupService> backupServiceProvider
    ) {
        this(inventoryRepository, rentalRepository, rentalPolicyCache, backupServiceProvider.getIfAvailable());
    }

    public IgavHealthIndicator(
            InventoryRepository inventoryRepository,
            RentalRepository rentalRepository,
            RentalPolicyCache rentalPolicyCache,
            DatabaseBackupService backupService
    ) {
        this.inventoryRepository = inventoryRepository;
        this.rentalRepository = rentalRepository;
        this.rentalPolicyCache = rentalPolicyCache;
        this.backupService = backupService;
    }

    @Override
    public Health health() {
        try {
            long inventoryCount = inventoryRepository.count();
            long rentalCount = rentalRepository.count();
            long usableSpaceMb = new File(".").getUsableSpace() / (1024L * 1024L);

            Health.Builder builder = usableSpaceMb >= MIN_FREE_DISK_MB ? Health.up() : Health.down();
            builder.withDetail("databaseConnectivity", "OK")
                    .withDetail("inventoryCount", inventoryCount)
                    .withDetail("rentalCount", rentalCount)
                    .withDetail("diskFreeMb", usableSpaceMb)
                    .withDetail("diskThresholdMb", MIN_FREE_DISK_MB)
                    .withDetail("policyCacheSize", rentalPolicyCache.getEstimatedSize())
                    .withDetail("policyCacheHitRate", rentalPolicyCache.getHitRate());

            if (backupService != null) {
                Optional<DatabaseBackupService.BackupResult> lastBackup = backupService.getLastBackup();
                builder.withDetail("lastBackup", lastBackup.map(DatabaseBackupService.BackupResult::timestamp).orElse("none"));
                lastBackup.ifPresent(b -> builder.withDetail("lastBackupSuccess", b.success()));
            }

            return builder.build();
        } catch (Exception ex) {
            return Health.down(ex)
                    .withDetail("databaseConnectivity", "ERROR")
                    .withDetail("reason", ex.getMessage())
                    .build();
        }
    }
}
