package com.igav.igav_project.DTO;

import java.time.LocalDateTime;
import java.util.List;

/**
 * DTO para la creación de una reserva de prendas para alquiler.
 *
 * @author IGAV Development Team
 */
public record CreateReservationRequestDTO(
    Long branchId,
    Long clientId,
    Long userId,
    LocalDateTime startDate,
    LocalDateTime endDate,
    String hour,
    String notes,
    String moneda,
    String createdBy,
    List<ReservationItemRequestDTO> items
) {}
