package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import java.util.List;
import java.util.Optional;

/**
 * Patron DAO para la gestion de inventario serializado de vestidos y prendas de gala.
 *
 * @author IGAV Development Team
 */
public interface InventoryDAO {
    Optional<InventoryItem> findById(Long id);
    Optional<InventoryItem> findByIdForUpdate(Long id);
    List<InventoryItem> findAll();
    List<InventoryItem> findByBranchId(Long branchId);
    InventoryItem save(InventoryItem inventoryItem);
}