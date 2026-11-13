package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Catalog.Brand.Brand;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BrandRepository extends JpaRepository<Brand, Long> {
}
