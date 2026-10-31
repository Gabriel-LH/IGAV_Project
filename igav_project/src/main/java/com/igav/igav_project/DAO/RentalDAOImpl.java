package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Repository.RentalRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Optional;

/**
 * Implementacion del patron DAO para {@link Rental} utilizando Spring Data JPA.
 *
 * @author IGAV Development Team
 */
@Repository
public class RentalDAOImpl implements RentalDAO {

    private final RentalRepository rentalRepository;

    public RentalDAOImpl(RentalRepository rentalRepository) {
        this.rentalRepository = rentalRepository;
    }

    @Override
    public Optional<Rental> findById(Long id) {
        return rentalRepository.findById(id);
    }

    @Override
    public Optional<Rental> findByIdForUpdate(Long id) {
        return rentalRepository.findByIdForUpdate(id);
    }

    @Override
    public List<Rental> findAll() {
        return rentalRepository.findAll();
    }

    @Override
    public List<Rental> findByBranchId(Long branchId) {
        return rentalRepository.findByBranchId(branchId);
    }

    @Override
    public Rental save(Rental rental) {
        return rentalRepository.save(rental);
    }

    @Override
    public boolean existsOverlappingRental(Long inventoryItemId, LocalDateTime outDate, LocalDateTime expectedReturnDate, List<RentalStatus> blockingStatuses) {
        return rentalRepository.existsOverlappingRental(inventoryItemId, outDate, expectedReturnDate, blockingStatuses);
    }

    @Override
    public boolean existsOverlappingConfirmedReservation(Long inventoryItemId, Long reservationId, Date outDate, Date expectedReturnDate, ReservationStatus confirmedStatus) {
        return rentalRepository.existsOverlappingConfirmedReservation(inventoryItemId, reservationId, outDate, expectedReturnDate, confirmedStatus);
    }
}