package com.igav.igav_project.DTO;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * DTO de respuesta con la información de una variante de producto
 * (talla, color, precios de venta y alquiler).
 *
 * @author IGAV Development Team
 */
public record ProductVariantResponseDTO(
    Long id,
    Long productId,
    String variantCode,
    String barcode,
    Map<String, String> attributes,
    BigDecimal priceSell,
    BigDecimal priceRent,
    String rentUnit,
    boolean isActive,
    List<String> imagenes
) {}
