package com.igav.igav_project.DTO;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * DTO para el registro y alta de clientes en la base de datos MySQL (RF-06).
 *
 * @author IGAV Development Team
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CreateCustomerDTO(
    String nombres,
    String apellidos,
    String tipoDocumento,
    String numeroDocumento,
    String email,
    String telefono,
    String direccion,
    Long branchId,
    Long storeId
) {
    public Long resolvedBranchId() {
        return branchId != null ? branchId : storeId;
    }
}
