package com.igav.igav_project.DTO;

import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryCondition;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;

import java.time.LocalDateTime;

/**
 * DTO de respuesta con la información de una prenda unitaria de inventario.
 *
 * @author IGAV Development Team
 */
public record InventoryItemResponseDTO(
    Long id,
    String serialCode,
    Long productId,
    String productName,
    Long productVariantId,
    String variantCode,
    Long branchId,
    boolean isForRent,
    boolean isForSale,
    InventoryCondition condition,
    InventoryStatus status,
    LocalDateTime availableAt,
    int usageCount
) {}
