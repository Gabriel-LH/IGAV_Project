package com.igav.igav_project.DTO;

/**
 * DTO para la actualización de perfil, rol y sucursal de un usuario existente (Maestro de Usuarios).
 */
public record UpdateUserDTO(
    String username,
    String nombres,
    String apellidos,
    String email,
    String rol,
    Long storeId
) {}
