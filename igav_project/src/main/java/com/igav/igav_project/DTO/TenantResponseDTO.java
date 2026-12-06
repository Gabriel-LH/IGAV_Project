package com.igav.igav_project.DTO;

import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantStatus;

/**
 * DTO de respuesta con la información básica de un tenant.
 *
 * @author IGAV Development Team
 */
public record TenantResponseDTO(
    Long id,
    String nombre,
    String slug,
    String razonSocial,
    String ruc,
    TenantStatus status
) {}
