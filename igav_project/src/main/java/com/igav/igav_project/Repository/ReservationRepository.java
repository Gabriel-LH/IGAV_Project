package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Commerce.Reservation.Reservation;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Date;
import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT reservation FROM Reservation reservation WHERE reservation.id = :reservationId")
	Optional<Reservation> findByIdForUpdate(@Param("reservationId") Long reservationId);

	List<Reservation> findByBranchId(Long branchId);

	List<Reservation> findByClientId(Long clientId);

	/**
	 * Detecta si una prenda serializada ya está reservada en un periodo que se solapa.
	 *
	 * @param inventoryItemId ID de la unidad de inventario a validar.
	 * @param startDate Inicio solicitado.
	 * @param endDate Fin solicitado.
	 * @param status Estado de reserva que bloquea la prenda.
	 * @return true si existe colisión de fechas.
	 */
	@Query("SELECT COUNT(reservation) > 0 FROM Reservation reservation " +
		   "JOIN reservation.reservationItems item " +
		   "WHERE item.inventoryItem.id = :inventoryItemId " +
		   "AND reservation.status = :status " +
		   "AND reservation.startDate < :endDate " +
		   "AND reservation.endDate > :startDate")
	boolean existsOverlappingConfirmedReservation(
		@Param("inventoryItemId") Long inventoryItemId,
		@Param("startDate") Date startDate,
		@Param("endDate") Date endDate,
		@Param("status") ReservationStatus status
	);

	List<Reservation> findByStatusAndEndDateBefore(ReservationStatus status, Date date);

	long countByStatus(ReservationStatus status);
}
