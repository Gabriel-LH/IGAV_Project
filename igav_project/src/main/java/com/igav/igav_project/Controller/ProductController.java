package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.ProductResponseDTO;
import com.igav.igav_project.DTO.ProductVariantResponseDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Repository.ProductRepository;
import com.igav.igav_project.Repository.ProductVariantRepository;
import com.igav.igav_project.Service.ProductResponseMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controlador REST para la consulta del catálogo de productos y sus variantes.
 *
 * @author IGAV Development Team
 */
@RestController
@RequestMapping("/api/v1/products")
@Tag(name = "Catálogo de productos", description = "Consulta de productos y variantes del catálogo")
public class ProductController {

    private final ProductRepository productRepository;
    private final ProductVariantRepository productVariantRepository;
    private final ProductResponseMapper responseMapper;

    public ProductController(
            ProductRepository productRepository,
            ProductVariantRepository productVariantRepository,
            ProductResponseMapper responseMapper) {
        this.productRepository = productRepository;
        this.productVariantRepository = productVariantRepository;
        this.responseMapper = responseMapper;
    }

    /**
     * Lista los productos del catálogo con filtros opcionales.
     *
     * @param isRent         Opcional: true solo alquilerables, false excluye alquilerables.
     * @param isSellable     Opcional: true solo vendibles, false excluye vendibles.
     * @param includeDeleted Opcional: incluir productos eliminados (default false).
     * @return Lista de productos.
     */
    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Listar productos", description = "Obtiene el catálogo de productos con filtros opcionales por alquiler, venta y estado")
    public ResponseEntity<List<ProductResponseDTO>> getProducts(
            @RequestParam(required = false) Boolean isRent,
            @RequestParam(required = false) Boolean isSellable,
            @RequestParam(defaultValue = "false") boolean includeDeleted) {
        return ResponseEntity.ok(productRepository.search(isRent, isSellable, includeDeleted)
                .stream().map(responseMapper::toResponse).toList());
    }

    /**
     * Obtiene el detalle de un producto por ID.
     *
     * @param productId ID del producto.
     * @return DTO del producto.
     */
    @GetMapping("/{productId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Consultar producto", description = "Obtiene el detalle de un producto del catálogo")
    public ResponseEntity<ProductResponseDTO> getProduct(@PathVariable Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Producto no encontrado con ID: " + productId));
        return ResponseEntity.ok(responseMapper.toResponse(product));
    }

    /**
     * Lista las variantes (talla, color, precios) de un producto.
     *
     * @param productId ID del producto.
     * @return Lista de variantes del producto.
     */
    @GetMapping("/{productId}/variants")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar variantes de un producto", description = "Obtiene las variantes con tallas, colores y precios de un producto")
    public ResponseEntity<List<ProductVariantResponseDTO>> getProductVariants(@PathVariable Long productId) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Producto no encontrado con ID: " + productId);
        }
        return ResponseEntity.ok(productVariantRepository.findByProductId(productId)
                .stream().map(responseMapper::toVariantResponse).toList());
    }
}
