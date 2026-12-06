package com.igav.igav_project.Monitoring;

import com.igav.igav_project.Maintenance.DatabaseBackupService;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.ReservationRepository;
import com.igav.igav_project.Service.RentalPolicyCache;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.Status;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("Pruebas Unitarias - Monitoreo, Metricas Micrometer y HealthIndicator")
class MonitoringComponentsTest {

    @Test
    @DisplayName("IgavMetricsService debe registrar contadores, timers y gauges de negocio")
    void recordsBusinessAndPerformanceMetrics() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        InventoryRepository inventoryRepo = mock(InventoryRepository.class);
        RentalRepository rentalRepo = mock(RentalRepository.class);
        ReservationRepository reservationRepo = mock(ReservationRepository.class);
        RentalPolicyCache cache = new RentalPolicyCache();

        when(inventoryRepo.countByInventoryStatus(InventoryStatus.Disponible)).thenReturn(12L);
        when(inventoryRepo.countByInventoryStatus(InventoryStatus.Alquilado)).thenReturn(4L);
        when(rentalRepo.countByStatusAndIsDeletedFalse(RentalStatus.ALQUILADO)).thenReturn(3L);
        when(reservationRepo.countByStatus(ReservationStatus.CONFIRMADO)).thenReturn(2L);

        IgavMetricsService metricsService = new IgavMetricsService(
                registry, inventoryRepo, rentalRepo, reservationRepo, cache);

        metricsService.recordRentalCreated("direct");
        metricsService.recordRentalReturned("clean");
        metricsService.recordExcelReport("rentals", 45L);
        metricsService.recordAuthAttempt(true);
        metricsService.recordMaintenanceJob("markOverdueRentals", true, 2, 15L);

        assertEquals(1.0, registry.get("igav.rentals.created.total").tag("mode", "direct").counter().count());
        assertEquals(1.0, registry.get("igav.rentals.returned.total").tag("outcome", "clean").counter().count());
        assertEquals(1.0, registry.get("igav.reports.excel.generated.total").tag("type", "rentals").counter().count());
        assertEquals(1.0, registry.get("igav.security.auth.attempts.total").tag("outcome", "success").counter().count());
        assertEquals(1.0, registry.get("igav.maintenance.jobs.executed.total")
                .tag("job", "markOverdueRentals").tag("outcome", "success").counter().count());
        assertEquals(12.0, registry.get("igav.inventory.items").tag("status", "disponible").gauge().value());

        Map<String, Object> snapshot = metricsService.getSnapshot();
        assertEquals(2L, snapshot.get("confirmedReservations"));
    }

    @Test
    @DisplayName("IgavHealthIndicator debe reportar UP con detalles de BD, disco, cache y respaldo")
    void healthIndicatorReportsUpWithDetails() {
        InventoryRepository inventoryRepo = mock(InventoryRepository.class);
        RentalRepository rentalRepo = mock(RentalRepository.class);
        RentalPolicyCache cache = new RentalPolicyCache();
        DatabaseBackupService backupService = mock(DatabaseBackupService.class);

        when(inventoryRepo.count()).thenReturn(20L);
        when(rentalRepo.count()).thenReturn(5L);
        when(backupService.getLastBackup()).thenReturn(Optional.of(
                new DatabaseBackupService.BackupResult(true, "H2", "b.sql", "/tmp/b.sql", 1024L, "abc", "2026-12-05T20:00:00Z", "OK")));

        IgavHealthIndicator indicator = new IgavHealthIndicator(inventoryRepo, rentalRepo, cache, backupService);
        Health health = indicator.health();

        assertEquals(Status.UP, health.getStatus());
        assertEquals("OK", health.getDetails().get("databaseConnectivity"));
        assertEquals(20L, health.getDetails().get("inventoryCount"));
        assertEquals(true, health.getDetails().get("lastBackupSuccess"));
    }
}
