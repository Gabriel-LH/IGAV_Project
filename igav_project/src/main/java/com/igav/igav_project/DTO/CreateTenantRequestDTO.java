package com.igav.igav_project.DTO;

/**
 * DTO para el onboarding completo: crea un Tenant junto con su usuario
 * propietario y, opcionalmente, su primera sucursal.
 *
 * @author IGAV Development Team
 */
public record CreateTenantRequestDTO(
    String nombre,
    String slug,
    String razonSocial,
    String ruc,
    String ownerNombres,
    String ownerApellidos,
    String ownerEmail,
    String ownerTelefono,
    String ownerTipoDocumento,
    String ownerNumeroDocumento,
    TenantBranchRequestDTO branch
) {

    /**
     * Datos opcionales de la primera sucursal del tenant.
     * Si se informa, el usuario propietario queda asignado a ella.
     */
    public record TenantBranchRequestDTO(
        String code,
        String name,
        String timezone,
        String email,
        String telefono,
        String direccion,
        String ciudad
    ) {}
}
