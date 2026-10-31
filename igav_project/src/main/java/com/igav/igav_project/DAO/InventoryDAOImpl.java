package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Repository.InventoryRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Implementacion concreta del DAO de inventario utilizando {@link InventoryRepository}.
 *
 * @author IGAV Development Team
 */
@Repository
public class InventoryDAOImpl implements InventoryDAO {

    private final InventoryRepository inventoryRepository;

    public InventoryDAOImpl(InventoryRepository inventoryRepository) {
        this.inventoryRepository = inventoryRepository;
    }

    @Override
    public Optional<InventoryItem> findById(Long id) {
        return inventoryRepository.findById(id);
    }

    @Override
    public Optional<InventoryItem> findByIdForUpdate(Long id) {
        return inventoryRepository.findByIdForUpdate(id);
    }

    @Override
    public List<InventoryItem> findAll() {
        return inventoryRepository.findAll();
    }

    @Override
    public List<InventoryItem> findByBranchId(Long branchId) {
        return inventoryRepository.findByBranchId(branchId);
    }

    @Override
    public InventoryItem save(InventoryItem inventoryItem) {
        return inventoryRepository.save(inventoryItem);
    }
}