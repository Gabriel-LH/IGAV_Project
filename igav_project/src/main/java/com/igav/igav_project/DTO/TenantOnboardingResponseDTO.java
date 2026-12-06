package com.igav.igav_project.DTO;

import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantStatus;

/**
 * Respuesta del onboarding: tenant creado junto con el usuario propietario
 * y la sucursal inicial (si aplica).
 *
 * @author IGAV Development Team
 */
public record TenantOnboardingResponseDTO(
    Long tenantId,
    String nombre,
    String slug,
    String razonSocial,
    String ruc,
    TenantStatus status,
    Long userId,
    String userEmail,
    Long branchId
) {}
