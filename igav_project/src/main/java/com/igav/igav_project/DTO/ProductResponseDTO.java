package com.igav.igav_project.DTO;

import java.util.List;

/**
 * DTO de respuesta con la información básica de un producto del catálogo.
 *
 * @author IGAV Development Team
 */
public record ProductResponseDTO(
    Long id,
    String nombre,
    String baseSku,
    String descripcion,
    boolean esSerial,
    boolean esAlquiler,
    boolean esVendible,
    List<String> imagenes,
    Long categoriaId,
    String categoriaNombre,
    Long modeloId,
    String modeloNombre,
    String marcaNombre
) {}
