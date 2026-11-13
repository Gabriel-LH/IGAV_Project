package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    /**
     * Busca productos aplicando filtros opcionales de alquiler, venta y estado.
     *
     * @param isRent          true para solo alquilerables, false para excluirlos, null para todos.
     * @param isSellable      true para solo vendibles, false para excluirlos, null para todos.
     * @param includeDeleted  true para incluir productos eliminados.
     * @return Lista de productos que cumplen los filtros.
     */
    @Query("SELECT product FROM Product product " +
           "WHERE (:isRent IS NULL OR product.isRent = :isRent) " +
           "AND (:isSellable IS NULL OR product.isSellable = :isSellable) " +
           "AND (:includeDeleted = true OR product.isDeleted = false)")
    List<Product> search(
            @Param("isRent") Boolean isRent,
            @Param("isSellable") Boolean isSellable,
            @Param("includeDeleted") boolean includeDeleted);
}
