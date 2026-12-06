package com.igav.igav_project.DTO;

import java.math.BigDecimal;

/**
 * Prenda solicitada para un alquiler directo (sin reserva previa).
 *
 * @author IGAV Development Team
 */
public record RentalItemRequestDTO(
    Long inventoryItemId,
    String serialCode,
    BigDecimal price,
    String notes
) {}
