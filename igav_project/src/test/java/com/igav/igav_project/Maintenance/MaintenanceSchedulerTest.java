package com.igav.igav_project.Maintenance;

import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.Reservation;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.ReservationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@DisplayName("Pruebas Unitarias - Cron Jobs y Mantenimiento Automatizado")
class MaintenanceSchedulerTest {

    private RentalRepository rentalRepository;
    private ReservationRepository reservationRepository;
    private InventoryRepository inventoryRepository;
    private DatabaseBackupService backupService;
    private MaintenanceScheduler scheduler;

    @BeforeEach
    void setUp() {
        rentalRepository = mock(RentalRepository.class);
        reservationRepository = mock(ReservationRepository.class);
        inventoryRepository = mock(InventoryRepository.class);
        backupService = mock(DatabaseBackupService.class);
        scheduler = new MaintenanceScheduler(
                rentalRepository, reservationRepository, inventoryRepository, backupService);
    }

    @Test
    @DisplayName("Debe marcar alquileres vencidos como ATRASADO")
    void marksOverdueRentalsAsAtrasado() {
        Rental rental = Rental.builder()
                .id(1L)
                .status(RentalStatus.ALQUILADO)
                .expectedReturnDate(LocalDateTime.now().minusHours(5))
                .build();
        when(rentalRepository.findByStatusAndExpectedReturnDateBeforeAndIsDeletedFalse(
                eq(RentalStatus.ALQUILADO), any())).thenReturn(List.of(rental));

        int count = scheduler.markOverdueRentals();

        assertEquals(1, count);
        assertEquals(RentalStatus.ATRASADO, rental.getStatus());
        verify(rentalRepository).saveAll(List.of(rental));
        assertTrue(scheduler.getJobStatuses().get("markOverdueRentals").success());
    }

    @Test
    @DisplayName("Debe expirar reservas confirmadas cuya fecha fin ya paso")
    void expiresStaleReservations() {
        Reservation reservation = Reservation.builder()
                .id(2L)
                .status(ReservationStatus.CONFIRMADO)
                .build();
        when(reservationRepository.findByStatusAndEndDateBefore(
                eq(ReservationStatus.CONFIRMADO), any())).thenReturn(List.of(reservation));

        int count = scheduler.expireStaleReservations();

        assertEquals(1, count);
        assertEquals(ReservationStatus.VENCIDO, reservation.getStatus());
        verify(reservationRepository).saveAll(List.of(reservation));
    }

    @Test
    @DisplayName("Debe liberar prendas de lavanderia cuando availableAt ya vencio")
    void releasesCompletedLaundryItems() {
        InventoryItem item = InventoryItem.builder()
                .id(3L)
                .serialCode("SER-003")
                .inventoryStatus(InventoryStatus.EnLavanderia)
                .availableAt(LocalDateTime.now().minusMinutes(10))
                .build();
        when(inventoryRepository.findByInventoryStatusAndAvailableAtBefore(
                eq(InventoryStatus.EnLavanderia), any())).thenReturn(List.of(item));

        int count = scheduler.releaseCompletedLaundryItems();

        assertEquals(1, count);
        assertEquals(InventoryStatus.Disponible, item.getInventoryStatus());
        assertNull(item.getAvailableAt());
        verify(inventoryRepository).saveAll(List.of(item));
    }

    @Test
    @DisplayName("Debe ejecutar el respaldo programado de base de datos y registrar su estado")
    void runsScheduledDatabaseBackup() {
        DatabaseBackupService.BackupResult expected = new DatabaseBackupService.BackupResult(
                true, "H2", "igav_h2_backup.sql", "backups/igav_h2_backup.sql", 2048L, "deadbeef", "2026-12-05T21:00:00Z", "OK");
        when(backupService.performBackup()).thenReturn(expected);

        DatabaseBackupService.BackupResult actual = scheduler.scheduledDatabaseBackup();

        assertTrue(actual.success());
        assertEquals("igav_h2_backup.sql", actual.fileName());
        assertTrue(scheduler.getJobStatuses().get("scheduledDatabaseBackup").success());
    }
}
