package com.igav.igav_project.DTO;

/**
 * Garantía entregada por el cliente al iniciar un alquiler directo.
 *
 * @author IGAV Development Team
 */
public record GuaranteeRequestDTO(
    String type,
    String value,
    String description
) {}
