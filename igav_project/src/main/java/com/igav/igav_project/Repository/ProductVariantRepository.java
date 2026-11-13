package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {

    List<ProductVariant> findByProductId(Long productId);
}
