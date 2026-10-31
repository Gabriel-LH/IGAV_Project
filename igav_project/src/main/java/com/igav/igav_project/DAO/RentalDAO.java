package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Optional;

/**
 * Patron DAO (Data Access Object) para la entidad {@link Rental}.
 * Encapsula y desacopla la logica de acceso a datos de la capa de servicio.
 * Cumple con el principio de Inversion de Dependencias (SOLID).
 *
 * @author IGAV Development Team
 */
public interface RentalDAO {
    Optional<Rental> findById(Long id);
    Optional<Rental> findByIdForUpdate(Long id);
    List<Rental> findAll();
    List<Rental> findByBranchId(Long branchId);
    Rental save(Rental rental);
    boolean existsOverlappingRental(Long inventoryItemId, LocalDateTime outDate, LocalDateTime expectedReturnDate, List<RentalStatus> blockingStatuses);
    boolean existsOverlappingConfirmedReservation(Long inventoryItemId, Long reservationId, Date outDate, Date expectedReturnDate, ReservationStatus confirmedStatus);
}