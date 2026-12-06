package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.ProductResponseDTO;
import com.igav.igav_project.DTO.ProductVariantResponseDTO;
import com.igav.igav_project.Model.Entity.Catalog.Brand.Model.Model;
import com.igav.igav_project.Model.Entity.Catalog.Category.Category;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Mapper que transforma entidades del catálogo a sus DTOs de respuesta.
 *
 * @author IGAV Development Team
 */
@Component
public class ProductResponseMapper {

    public ProductResponseDTO toResponse(Product product) {
        Category category = product.getCategory();
        Model model = product.getModel();
        return new ProductResponseDTO(
                product.getId(),
                product.getNombre(),
                product.getBaseSku(),
                product.getDescription(),
                product.isSerial(),
                product.isRent(),
                product.isSellable(),
                product.getImage() != null ? List.copyOf(product.getImage()) : List.of(),
                category != null ? category.getId() : null,
                category != null ? category.getNombre() : null,
                model != null ? model.getId() : null,
                model != null ? model.getName() : null,
                model != null && model.getBrand() != null ? model.getBrand().getName() : null);
    }

    public ProductVariantResponseDTO toVariantResponse(ProductVariant variant) {
        return new ProductVariantResponseDTO(
                variant.getId(),
                variant.getProduct() != null ? variant.getProduct().getId() : null,
                variant.getVariantCode(),
                variant.getBarcode(),
                variant.getAttributes(),
                variant.getPriceSell(),
                variant.getPriceRent(),
                variant.getRentUnit(),
                variant.isActive(),
                variant.getImageUrl() != null ? List.copyOf(variant.getImageUrl()) : List.of());
    }
}
