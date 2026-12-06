package com.igav.igav_project.DTO;

import java.math.BigDecimal;

/**
 * Ítem solicitado dentro de una reserva: una prenda serializada del inventario.
 *
 * @author IGAV Development Team
 */
public record ReservationItemRequestDTO(
    Long inventoryItemId,
    String serialCode,
    BigDecimal price
) {}
