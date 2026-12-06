package com.igav.igav_project.DTO;

import java.time.LocalDateTime;
import java.util.List;

/**
 * DTO para la creación de solicitudes de contratos de alquiler u órdenes de venta (RF-04, RF-06).
 *
 * <p>Soporta dos modalidades:</p>
 * <ul>
 *   <li><b>Conversión de reserva</b>: indicar {@code reservationId} con una reserva CONFIRMADO.</li>
 *   <li><b>Alquiler directo</b>: omitir {@code reservationId} e indicar {@code clientId},
 *   {@code branchId}, {@code userId}, {@code items} y {@code fechaDevolucion}.</li>
 * </ul>
 *
 * @author IGAV Development Team
 */
public record CreateRentalRequestDTO(
    Long reservationId,
    Long clientId,
    Long branchId,
    Long userId,
    LocalDateTime fechaEntrega,
    LocalDateTime fechaDevolucion,
    String moneda,
    String observaciones,
    String createdBy,
    List<RentalItemRequestDTO> items,
    List<GuaranteeRequestDTO> guarantees
) {}
