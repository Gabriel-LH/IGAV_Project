package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Commerce.Operation.Operation;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repositorio JPA para la administración de Operaciones de negocio
 * (reservas, alquileres, ventas y devoluciones).
 *
 * @author IGAV Development Team
 */
public interface OperationRepository extends JpaRepository<Operation, Long> {
}
