package com.igav.igav_project.Monitoring;

import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.ReservationRepository;
import com.igav.igav_project.Service.RentalPolicyCache;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * Servicio central de metricas clave de negocio y rendimiento con Micrometer + Prometheus.
 * Registra indicadores en tiempo real sobre inventario, contratos de alquiler, reservas,
 * autenticacion, exportacion de reportes, tareas programadas y eficiencia del cache Guava.
 */
@Service
public class IgavMetricsService {

    private final MeterRegistry meterRegistry;
    private final InventoryRepository inventoryRepository;
    private final RentalRepository rentalRepository;
    private final ReservationRepository reservationRepository;
    private final RentalPolicyCache rentalPolicyCache;

    public IgavMetricsService(
            MeterRegistry meterRegistry,
            InventoryRepository inventoryRepository,
            RentalRepository rentalRepository,
            ReservationRepository reservationRepository,
            RentalPolicyCache rentalPolicyCache
    ) {
        this.meterRegistry = meterRegistry;
        this.inventoryRepository = inventoryRepository;
        this.rentalRepository = rentalRepository;
        this.reservationRepository = reservationRepository;
        this.rentalPolicyCache = rentalPolicyCache;
        registerGauges();
    }

    private void registerGauges() {
        registerInventoryGauge("disponible", () -> inventoryRepository.countByInventoryStatus(InventoryStatus.Disponible));
        registerInventoryGauge("alquilado", () -> inventoryRepository.countByInventoryStatus(InventoryStatus.Alquilado));
        registerInventoryGauge("lavanderia", () -> inventoryRepository.countByInventoryStatus(InventoryStatus.EnLavanderia));
        registerInventoryGauge("mantenimiento", () -> inventoryRepository.countByInventoryStatus(InventoryStatus.EnMantenimiento));

        registerRentalGauge("alquilado", () -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.ALQUILADO));
        registerRentalGauge("atrasado", () -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.ATRASADO));
        registerRentalGauge("devuelto", () -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.DEVUELTO));

        Gauge.builder("igav.reservations.confirmed.count", () -> safeCount(() -> reservationRepository.countByStatus(ReservationStatus.CONFIRMADO)))
                .description("Cantidad actual de reservas confirmadas pendientes de entrega")
                .register(meterRegistry);

        Gauge.builder("igav.cache.policy.hit.rate", rentalPolicyCache, RentalPolicyCache::getHitRate)
                .description("Tasa de aciertos (hit rate) del cache de politicas con Guava")
                .register(meterRegistry);

        Gauge.builder("igav.cache.policy.size", rentalPolicyCache, RentalPolicyCache::getEstimatedSize)
                .description("Cantidad de entradas almacenadas en el cache de politicas")
                .register(meterRegistry);
    }

    private void registerInventoryGauge(String statusTag, Supplier<Long> countSupplier) {
        Gauge.builder("igav.inventory.items", () -> safeCount(countSupplier))
                .tag("status", statusTag)
                .description("Cantidad de prendas en inventario agrupadas por estado operativo")
                .register(meterRegistry);
    }

    private void registerRentalGauge(String statusTag, Supplier<Long> countSupplier) {
        Gauge.builder("igav.rentals.count", () -> safeCount(countSupplier))
                .tag("status", statusTag)
                .description("Cantidad de contratos de alquiler agrupados por estado")
                .register(meterRegistry);
    }

    private double safeCount(Supplier<Long> supplier) {
        try {
            return supplier.get();
        } catch (Exception ex) {
            return 0.0;
        }
    }

    public void recordRentalCreated(String mode) {
        Counter.builder("igav.rentals.created.total")
                .tag("mode", mode != null ? mode : "unknown")
                .description("Total de contratos de alquiler creados")
                .register(meterRegistry)
                .increment();
    }

    public void recordRentalReturned(String outcome) {
        Counter.builder("igav.rentals.returned.total")
                .tag("outcome", outcome != null ? outcome : "unknown")
                .description("Total de devoluciones de alquiler procesadas por resultado de inspeccion")
                .register(meterRegistry)
                .increment();
    }

    public void recordExcelReport(String reportType, long durationMs) {
        String type = reportType != null ? reportType : "unknown";
        Counter.builder("igav.reports.excel.generated.total")
                .tag("type", type)
                .description("Total de reportes Excel (.xlsx) generados con Apache POI")
                .register(meterRegistry)
                .increment();
        Timer.builder("igav.reports.excel.duration")
                .tag("type", type)
                .description("Latencia de generacion de reportes Excel")
                .register(meterRegistry)
                .record(Math.max(durationMs, 0L), TimeUnit.MILLISECONDS);
    }

    public void recordAuthAttempt(boolean success) {
        Counter.builder("igav.security.auth.attempts.total")
                .tag("outcome", success ? "success" : "failure")
                .description("Total de intentos de autenticacion JWT")
                .register(meterRegistry)
                .increment();
    }

    public void recordMaintenanceJob(String jobName, boolean success, int affectedRecords, long durationMs) {
        String name = jobName != null ? jobName : "unknown";
        Counter.builder("igav.maintenance.jobs.executed.total")
                .tag("job", name)
                .tag("outcome", success ? "success" : "failure")
                .description("Total de ejecuciones de tareas programadas de mantenimiento")
                .register(meterRegistry)
                .increment();
        if (affectedRecords > 0) {
            Counter.builder("igav.maintenance.jobs.records.affected.total")
                    .tag("job", name)
                    .description("Registros procesados por tareas programadas de mantenimiento")
                    .register(meterRegistry)
                    .increment(affectedRecords);
        }
        Timer.builder("igav.maintenance.jobs.duration")
                .tag("job", name)
                .description("Duracion de ejecucion de tareas programadas")
                .register(meterRegistry)
                .record(Math.max(durationMs, 0L), TimeUnit.MILLISECONDS);
    }

    /**
     * Genera una instantanea estructurada de las metricas de negocio clave del sistema.
     *
     * @return Mapa ordenado con el estado del inventario, alquileres, reservas y cache.
     */
    public Map<String, Object> getSnapshot() {
        Map<String, Object> inventory = new LinkedHashMap<>();
        inventory.put("disponible", (long) safeCount(() -> inventoryRepository.countByInventoryStatus(InventoryStatus.Disponible)));
        inventory.put("alquilado", (long) safeCount(() -> inventoryRepository.countByInventoryStatus(InventoryStatus.Alquilado)));
        inventory.put("enLavanderia", (long) safeCount(() -> inventoryRepository.countByInventoryStatus(InventoryStatus.EnLavanderia)));
        inventory.put("enMantenimiento", (long) safeCount(() -> inventoryRepository.countByInventoryStatus(InventoryStatus.EnMantenimiento)));

        Map<String, Object> rentals = new LinkedHashMap<>();
        rentals.put("alquilados", (long) safeCount(() -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.ALQUILADO)));
        rentals.put("atrasados", (long) safeCount(() -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.ATRASADO)));
        rentals.put("devueltos", (long) safeCount(() -> rentalRepository.countByStatusAndIsDeletedFalse(RentalStatus.DEVUELTO)));

        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("inventory", inventory);
        snapshot.put("rentals", rentals);
        snapshot.put("confirmedReservations", (long) safeCount(() -> reservationRepository.countByStatus(ReservationStatus.CONFIRMADO)));
        snapshot.put("policyCacheHitRate", rentalPolicyCache.getHitRate());
        snapshot.put("policyCacheSize", rentalPolicyCache.getEstimatedSize());
        return snapshot;
    }
}
