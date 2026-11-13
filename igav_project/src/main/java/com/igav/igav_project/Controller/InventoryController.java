package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.InventoryItemResponseDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Service.InventoryResponseMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controlador REST para la consulta del inventario de prendas unitarias.
 *
 * @author IGAV Development Team
 */
@RestController
@RequestMapping("/api/v1/inventory/items")
@Tag(name = "Inventario", description = "Consulta de prendas unitarias de inventario")
public class InventoryController {

    private final InventoryRepository inventoryRepository;
    private final InventoryResponseMapper responseMapper;

    public InventoryController(
            InventoryRepository inventoryRepository,
            InventoryResponseMapper responseMapper) {
        this.inventoryRepository = inventoryRepository;
        this.responseMapper = responseMapper;
    }

    /**
     * Lista las prendas de inventario con filtros opcionales.
     *
     * @param branchId  Opcional: ID de la sucursal.
     * @param status    Opcional: estado de inventario (Disponible, Reservado, Alquilado, etc.).
     * @param isForRent Opcional: true solo prendas habilitadas para alquiler.
     * @return Lista de prendas.
     */
    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Listar prendas de inventario", description = "Obtiene las prendas unitarias con filtros opcionales por sucursal, estado y uso para alquiler")
    public ResponseEntity<List<InventoryItemResponseDTO>> getInventoryItems(
            @RequestParam(required = false) Long branchId,
            @RequestParam(required = false) InventoryStatus status,
            @RequestParam(required = false) Boolean isForRent) {
        return ResponseEntity.ok(inventoryRepository.search(branchId, status, isForRent)
                .stream().map(responseMapper::toResponse).toList());
    }

    /**
     * Obtiene el detalle de una prenda por ID.
     *
     * @param itemId ID de la prenda.
     * @return DTO de la prenda.
     */
    @GetMapping("/{itemId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Consultar prenda", description = "Obtiene el detalle de una prenda de inventario por ID")
    public ResponseEntity<InventoryItemResponseDTO> getInventoryItem(@PathVariable Long itemId) {
        return ResponseEntity.ok(responseMapper.toResponse(findItem(itemId)));
    }

    /**
     * Busca una prenda por su código serial.
     *
     * @param serialCode Código serial de la prenda.
     * @return DTO de la prenda.
     */
    @GetMapping("/serial/{serialCode}")
    @Transactional(readOnly = true)
    @Operation(summary = "Buscar prenda por serie", description = "Obtiene una prenda de inventario por su código serial")
    public ResponseEntity<InventoryItemResponseDTO> getInventoryItemBySerial(@PathVariable String serialCode) {
        InventoryItem item = inventoryRepository.findBySerialCode(serialCode)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Prenda no encontrada con serie: " + serialCode));
        return ResponseEntity.ok(responseMapper.toResponse(item));
    }

    private InventoryItem findItem(Long itemId) {
        return inventoryRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Prenda de inventario no encontrada con ID: " + itemId));
    }
}
