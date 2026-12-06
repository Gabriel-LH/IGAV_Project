package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Tailoring.TailoringRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TailoringRecordRepository extends JpaRepository<TailoringRecordEntity, Long> {
    List<TailoringRecordEntity> findAllByOrderByIdDesc();
}
