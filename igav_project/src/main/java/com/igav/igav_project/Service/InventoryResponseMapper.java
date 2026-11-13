package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.InventoryItemResponseDTO;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import org.springframework.stereotype.Component;

/**
 * Mapper que transforma la entidad {@link InventoryItem} a su DTO de respuesta.
 *
 * @author IGAV Development Team
 */
@Component
public class InventoryResponseMapper {

    public InventoryItemResponseDTO toResponse(InventoryItem item) {
        ProductVariant variant = item.getProductVariant();
        Branch branch = item.getBranch();
        return new InventoryItemResponseDTO(
                item.getId(),
                item.getSerialCode(),
                variant != null && variant.getProduct() != null ? variant.getProduct().getId() : null,
                variant != null && variant.getProduct() != null ? variant.getProduct().getNombre() : null,
                variant != null ? variant.getId() : null,
                variant != null ? variant.getVariantCode() : null,
                branch != null ? branch.getId() : null,
                item.isForRent(),
                item.isForSale(),
                item.getInventoryCondition(),
                item.getInventoryStatus(),
                item.getAvailableAt(),
                item.getUsageCount());
    }
}
