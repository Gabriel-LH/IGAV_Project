package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Catalog.Brand.Model.Model;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ModelRepository extends JpaRepository<Model, Long> {
}
