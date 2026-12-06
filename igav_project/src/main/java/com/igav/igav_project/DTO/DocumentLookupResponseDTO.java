package com.igav.igav_project.DTO;

/**
 * Respuesta unificada para la consulta rápida de documentos de identidad peruanos (DNI/RUC).
 */
public record DocumentLookupResponseDTO(
        boolean found,
        boolean alreadyRegistered,
        Long existingCustomerId,
        String tipoDocumento,
        String numeroDocumento,
        String nombres,
        String apellidos,
        String nombreCompleto,
        String direccion,
        String email,
        String telefono,
        String estadoSunat,
        String condicionSunat,
        String source
) {}
