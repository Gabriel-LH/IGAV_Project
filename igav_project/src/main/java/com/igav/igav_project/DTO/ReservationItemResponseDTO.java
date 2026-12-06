package com.igav.igav_project.DTO;

import java.math.BigDecimal;

/**
 * Representación de un ítem dentro de la respuesta de una reserva.
 *
 * @author IGAV Development Team
 */
public record ReservationItemResponseDTO(
    Long id,
    Long inventoryItemId,
    String serialCode,
    String productName,
    BigDecimal price
) {}
