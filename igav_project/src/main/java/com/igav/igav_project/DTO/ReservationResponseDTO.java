package com.igav.igav_project.DTO;

import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Respuesta de una reserva con sus prendas reservadas.
 *
 * @author IGAV Development Team
 */
public record ReservationResponseDTO(
    Long id,
    String codigoReserva,
    Long clientId,
    String clienteNombre,
    Long branchId,
    ReservationStatus status,
    LocalDateTime startDate,
    LocalDateTime endDate,
    String hour,
    String notes,
    List<ReservationItemResponseDTO> items
) {}
