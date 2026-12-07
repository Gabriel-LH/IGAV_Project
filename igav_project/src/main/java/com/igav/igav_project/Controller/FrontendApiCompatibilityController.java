package com.igav.igav_project.Controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.igav.igav_project.DTO.CreateRentalRequestDTO;
import com.igav.igav_project.DTO.GuaranteeRequestDTO;
import com.igav.igav_project.DTO.RentalItemRequestDTO;
import com.igav.igav_project.DTO.RentalItemResponseDTO;
import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.DTO.RentalReturnItemRequestDTO;
import com.igav.igav_project.DTO.RentalReturnRequestDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Catalog.Brand.Model.Model;
import com.igav.igav_project.Model.Entity.Catalog.Category.Category;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Operation.OperationType;
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalItem;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalItemStatus;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Rental.ReturnCondition;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryCondition;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.Organization.Branch.BranchStatus;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.Tailoring.TailoringRecordEntity;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.Email;
import com.igav.igav_project.Model.Shared.ValueObjects.Moneda;
import com.igav.igav_project.Model.Shared.ValueObjects.Telefono;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoMoneda;
import com.igav.igav_project.Repository.BranchRepository;
import com.igav.igav_project.Repository.CategoryRepository;
import com.igav.igav_project.Repository.ClientRepository;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.ModelRepository;
import com.igav.igav_project.Repository.ProductRepository;
import com.igav.igav_project.Repository.ProductVariantRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.TailoringRecordRepository;
import com.igav.igav_project.Repository.TenantRepository;
import com.igav.igav_project.Repository.UserRepository;
import com.igav.igav_project.Service.GarmentRecommendationService;
import com.igav.igav_project.Service.RentalResponseMapper;
import com.igav.igav_project.Service.RentalReturnService;
import com.igav.igav_project.Service.RentalService;
import com.igav.igav_project.Service.WhatsAppGatewayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Controlador puente de compatibilidad REST para los endpoints consumidos por {@code igav_frontend}:
 * {@code /api/v1/stores}, {@code /api/v1/garments}, {@code /api/v1/orders} y {@code /api/v1/tailoring}.
 * Adapta los contratos DTO del frontend hacia los servicios de dominio del backend IGAV.
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Compatibilidad Frontend IGAV", description = "Endpoints adaptadores para tiendas, prendas de gala, ordenes y sastreria")
public class FrontendApiCompatibilityController {

    private static final Set<String> VALID_GARMENT_SIZES = Set.of(
            "XS", "S", "M", "L", "XL", "XXL", "MEDIDA_CUSTOM"
    );
    private static final java.util.regex.Pattern SKU_GAL_PATTERN =
            java.util.regex.Pattern.compile("(?i)^SKU-GAL-(\\d+)$");

    private final BranchRepository branchRepository;
    private final TenantRepository tenantRepository;
    private final InventoryRepository inventoryRepository;
    private final RentalRepository rentalRepository;
    private final ClientRepository clientRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final ModelRepository modelRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository productVariantRepository;
    private final TailoringRecordRepository tailoringRecordRepository;
    private final RentalService rentalService;
    private final RentalReturnService rentalReturnService;
    private final RentalResponseMapper rentalResponseMapper;
    private final GarmentRecommendationService garmentRecommendationService;
    private final ObjectMapper objectMapper;

    @Autowired(required = false)
    private WhatsAppGatewayService whatsAppGatewayService;

    public FrontendApiCompatibilityController(
            BranchRepository branchRepository,
            TenantRepository tenantRepository,
            InventoryRepository inventoryRepository,
            RentalRepository rentalRepository,
            ClientRepository clientRepository,
            UserRepository userRepository,
            CategoryRepository categoryRepository,
            ModelRepository modelRepository,
            ProductRepository productRepository,
            ProductVariantRepository productVariantRepository,
            TailoringRecordRepository tailoringRecordRepository,
            RentalService rentalService,
            RentalReturnService rentalReturnService,
            RentalResponseMapper rentalResponseMapper,
            GarmentRecommendationService garmentRecommendationService,
            ObjectMapper objectMapper
    ) {
        this.branchRepository = branchRepository;
        this.tenantRepository = tenantRepository;
        this.inventoryRepository = inventoryRepository;
        this.rentalRepository = rentalRepository;
        this.clientRepository = clientRepository;
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.modelRepository = modelRepository;
        this.productRepository = productRepository;
        this.productVariantRepository = productVariantRepository;
        this.tailoringRecordRepository = tailoringRecordRepository;
        this.rentalService = rentalService;
        this.rentalReturnService = rentalReturnService;
        this.rentalResponseMapper = rentalResponseMapper;
        this.garmentRecommendationService = garmentRecommendationService;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/stores")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar tiendas (Frontend)", description = "Retorna las sucursales en el formato esperado por igav_frontend")
    public ResponseEntity<List<Map<String, Object>>> getStores() {
        List<Map<String, Object>> stores = branchRepository.findAll().stream()
                .map(this::toFrontendStore)
                .toList();
        return ResponseEntity.ok(stores);
    }

    @PostMapping("/stores")
    @Transactional
    @Operation(summary = "Registrar tienda (Frontend)", description = "Crea una nueva sucursal desde igav_frontend")
    public ResponseEntity<Map<String, Object>> createStore(@RequestBody Map<String, Object> body) {
        Tenant tenant = tenantRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No existe un Tenant configurado en la plataforma."));

        String nombre = firstNonBlank(asString(body.get("nombreComercial")), asString(body.get("nombre")), "Nueva Sede IGAV");
        String code = firstNonBlank(asString(body.get("codigoTenant")), asString(body.get("code")),
                "TENANT-" + String.format("%03d", branchRepository.count() + 1));
        String direccion = firstNonBlank(asString(body.get("direccion")), "Av. Principal 100");
        String ciudad = firstNonBlank(asString(body.get("ciudad")), "Lima");
        String emailRaw = firstNonBlank(asString(body.get("email")), "contacto@igav.pe");
        if (!emailRaw.contains("@")) {
            emailRaw = "contacto@igav.pe";
        }
        String telRaw = firstNonBlank(asString(body.get("telefono")), "+51999888777")
                .replaceAll("[\\s\\-\\(\\)]", "");
        if (!telRaw.matches("^\\+?\\d{9,12}$")) {
            telRaw = "+51999888777";
        }

        Branch branch = Branch.builder()
                .tenant(tenant)
                .code(code)
                .name(nombre)
                .timezone("America/Lima")
                .address(new Address(direccion, ciudad, ciudad, "Perú", "", "", ""))
                .email(new Email(emailRaw))
                .telefono(new Telefono(telRaw))
                .isPrimary(branchRepository.count() == 0)
                .status(BranchStatus.ACTIVO)
                .auditMetadata(AuditMetadata.create("SYSTEM"))
                .build();

        Branch saved = branchRepository.save(branch);
        return new ResponseEntity<>(toFrontendStore(saved), HttpStatus.CREATED);
    }

    @PutMapping("/stores/{id}")
    @Transactional
    @Operation(summary = "Actualizar tienda/sede (Solo Administradores)", description = "Modifica datos de sucursal y estado activo/inactivo")
    public ResponseEntity<Map<String, Object>> updateStore(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Branch branch = branchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sede no encontrada con ID: " + id));

        String nombre = firstNonBlank(asString(body.get("nombreComercial")), asString(body.get("nombre")), "");
        if (!nombre.isBlank()) {
            branch.setName(nombre.length() > 100 ? nombre.substring(0, 100) : nombre);
        }

        String code = firstNonBlank(asString(body.get("codigoTenant")), asString(body.get("code")), "");
        if (!code.isBlank()) {
            branch.setCode(code.length() > 100 ? code.substring(0, 100) : code);
        }

        Address prevAddr = branch.getAddress();
        String direccion = asString(body.get("direccion"));
        String ciudad = asString(body.get("ciudad"));
        if ((direccion != null && !direccion.isBlank()) || (ciudad != null && !ciudad.isBlank())) {
            String nextDir = (direccion != null && !direccion.isBlank())
                    ? direccion
                    : (prevAddr != null ? firstNonBlank(prevAddr.calle(), "Av. Principal 100") : "Av. Principal 100");
            String nextCiudad = (ciudad != null && !ciudad.isBlank())
                    ? ciudad
                    : (prevAddr != null ? firstNonBlank(prevAddr.departamento(), prevAddr.distrito(), "Lima") : "Lima");
            branch.setAddress(new Address(nextDir, nextCiudad, nextCiudad, "Perú", "", "", ""));
        }

        String emailRaw = asString(body.get("email"));
        if (emailRaw != null && emailRaw.contains("@")) {
            branch.setEmail(new Email(emailRaw));
        }

        String telRaw = asString(body.get("telefono"));
        if (telRaw != null && !telRaw.isBlank()) {
            String cleanTel = telRaw.replaceAll("[\\s\\-\\(\\)]", "");
            if (cleanTel.matches("^\\+?\\d{9,12}$")) {
                branch.setTelefono(new Telefono(cleanTel));
            }
        }

        if (body.get("activo") instanceof Boolean activeFlag) {
            if (!activeFlag && branch.isPrimary()) {
                throw new IllegalArgumentException("No se puede desactivar la sede principal.");
            }
            branch.setStatus(activeFlag ? BranchStatus.ACTIVO : BranchStatus.INACTIVO);
        }

        Branch saved = branchRepository.save(branch);
        return ResponseEntity.ok(toFrontendStore(saved));
    }

    @DeleteMapping("/stores/{id}")
    @Transactional
    @Operation(summary = "Eliminar o desactivar tienda/sede (Solo Administradores)", description = "Elimina una sucursal vacía o la marca INACTIVO si tiene registros")
    public ResponseEntity<Map<String, Object>> deleteStore(@PathVariable Long id) {
        Branch branch = branchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sede no encontrada con ID: " + id));
        if (branch.isPrimary()) {
            throw new IllegalArgumentException("No se puede eliminar la sede principal.");
        }

        boolean hasData = !inventoryRepository.findByBranchId(id).isEmpty()
                || !rentalRepository.findByBranchId(id).isEmpty()
                || !branch.getUsers().isEmpty();

        if (hasData) {
            branch.setStatus(BranchStatus.INACTIVO);
            Branch saved = branchRepository.save(branch);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("deleted", false);
            response.put("deactivated", true);
            response.put("id", saved.getId());
            response.put("message", "La sede tiene prendas, contratos o usuarios asociados; se marcó como Inactiva.");
            response.put("store", toFrontendStore(saved));
            return ResponseEntity.ok(response);
        }

        branchRepository.delete(branch);
        branchRepository.flush();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("deleted", true);
        response.put("deactivated", false);
        response.put("id", id);
        response.put("message", "Sede eliminada permanentemente del sistema.");
        return ResponseEntity.ok(response);
    }

    @GetMapping({"/garments", "/garments/store/{storeId}"})
    @Transactional(readOnly = true)
    @Operation(summary = "Listar prendas de gala (Frontend)", description = "Obtiene las prendas unitarias del inventario formateadas para el catalogo UI")
    public ResponseEntity<List<Map<String, Object>>> getGarmentsByStore(
            @PathVariable(required = false) Long storeId
    ) {
        List<InventoryItem> items = storeId != null
                ? inventoryRepository.findByBranchId(storeId)
                : inventoryRepository.findAll();
        if (items.isEmpty() && storeId != null) {
            items = inventoryRepository.findAll();
        }
        List<Map<String, Object>> result = items.stream()
                .map(this::toFrontendGarment)
                .toList();
        return ResponseEntity.ok(result);
    }

    @GetMapping("/garments/recommendations")
    @Transactional(readOnly = true)
    @Operation(
            summary = "Recomendar complementos (Completa el Look)",
            description = "Sugiere calzado, joyería y accesorios disponibles compatibles con las prendas seleccionadas"
    )
    public ResponseEntity<List<Map<String, Object>>> getGarmentRecommendations(
            @RequestParam(required = false) List<Long> garmentIds,
            @RequestParam(required = false) Long storeId,
            @RequestParam(defaultValue = "4") int limit
    ) {
        if (garmentIds == null || garmentIds.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }

        List<InventoryItem> pool = storeId != null
                ? inventoryRepository.findByBranchId(storeId)
                : inventoryRepository.findAll();
        if (pool.isEmpty() && storeId != null) {
            pool = inventoryRepository.findAll();
        }

        Map<Long, InventoryItem> poolById = new LinkedHashMap<>();
        for (InventoryItem item : pool) {
            if (item.getId() != null) {
                poolById.put(item.getId(), item);
            }
        }

        List<InventoryItem> selectedItems = new ArrayList<>();
        List<Long> missingIds = new ArrayList<>();
        for (Long id : garmentIds) {
            if (id == null) {
                continue;
            }
            InventoryItem found = poolById.get(id);
            if (found != null) {
                selectedItems.add(found);
            } else {
                missingIds.add(id);
            }
        }
        if (!missingIds.isEmpty()) {
            selectedItems.addAll(inventoryRepository.findAllById(missingIds));
        }

        List<GarmentRecommendationService.RecommendationResult> recommendations =
                garmentRecommendationService.recommend(selectedItems, pool, limit);

        List<Map<String, Object>> result = recommendations.stream()
                .map(rec -> {
                    Map<String, Object> map = toFrontendGarment(rec.item());
                    map.put("complementCategory", rec.complementCategory());
                    map.put("matchTag", rec.matchTag());
                    map.put("recommendationReason", rec.recommendationReason());
                    map.put("compatibilityScore", rec.compatibilityScore());
                    return map;
                })
                .toList();

        return ResponseEntity.ok(result);
    }

    @GetMapping("/garments/qr/{serialCode}")
    @Transactional(readOnly = true)
    @Operation(
            summary = "Consultar prenda por código QR / SKU",
            description = "Identifica una prenda escaneada y sugiere la siguiente acción operativa (Entrega, Devolución o Lavandería)"
    )
    public ResponseEntity<Map<String, Object>> lookupGarmentByQr(@PathVariable String serialCode) {
        String cleanCode = serialCode != null ? serialCode.trim() : "";
        if (cleanCode.toUpperCase(Locale.ROOT).startsWith("IGAV:")) {
            cleanCode = cleanCode.substring(5).trim();
        }
        final String lookupCode = cleanCode;
        InventoryItem item = inventoryRepository.findBySerialCode(lookupCode)
                .or(() -> inventoryRepository.findAll().stream()
                        .filter(i -> i.getSerialCode() != null && i.getSerialCode().equalsIgnoreCase(lookupCode))
                        .findFirst())
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada para el código QR: " + lookupCode));

        Map<String, Object> activeOrderMap = null;
        if (item.getId() != null) {
            for (Rental rental : rentalRepository.findAll()) {
                if (rental.getStatus() == RentalStatus.ALQUILADO
                        || rental.getStatus() == RentalStatus.RESERVADO_FISICO
                        || rental.getStatus() == RentalStatus.ATRASADO) {
                    boolean matchesItem = rental.getRentalItems().stream()
                            .anyMatch(ri -> ri.getInventoryItem() != null && item.getId().equals(ri.getInventoryItem().getId()));
                    if (matchesItem) {
                        activeOrderMap = toFrontendOrder(rental, rentalResponseMapper.toResponse(rental));
                        break;
                    }
                }
            }
        }

        String suggestedAction = switch (item.getInventoryStatus()) {
            case Disponible -> "CHECKOUT";
            case Alquilado, Reservado, AlquiladoPendienteEntrega -> "RETURN";
            case EnLavanderia -> "RELEASE_LAUNDRY";
            default -> "VIEW";
        };

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("garment", toFrontendGarment(item));
        response.put("activeOrder", activeOrderMap);
        response.put("suggestedAction", suggestedAction);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/garments/next-code")
    @Transactional(readOnly = true)
    @Operation(summary = "Obtener siguiente SKU correlativo", description = "Calcula el próximo código SKU-GAL-XXX disponible en inventario")
    public ResponseEntity<Map<String, String>> getNextGarmentCode() {
        return ResponseEntity.ok(Map.of("nextCode", generateNextGarmentSku()));
    }

    @PostMapping("/garments")
    @Transactional
    @Operation(summary = "Registrar prenda de gala (Frontend)", description = "Crea un nuevo producto, variante e item de inventario desde igav_frontend")
    public ResponseEntity<Map<String, Object>> createGarment(@RequestBody Map<String, Object> body) {
        String nombre = asString(body.get("nombre"));
        String codigoUnico = asString(body.get("codigoUnico"));
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("El nombre de la prenda es obligatorio.");
        }
        if (codigoUnico == null || codigoUnico.isBlank() || "AUTO".equalsIgnoreCase(codigoUnico)) {
            codigoUnico = generateNextGarmentSku();
        }
        String cleanNombre = nombre.length() > 500 ? nombre.substring(0, 500) : nombre;
        String cleanSku = codigoUnico.length() > 100 ? codigoUnico.substring(0, 100) : codigoUnico;
        if (inventoryRepository.findBySerialCode(cleanSku).isPresent()) {
            throw new IllegalArgumentException("Ya existe una prenda registrada con el código: " + cleanSku);
        }

        Tenant tenant = tenantRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No existe un Tenant configurado en la plataforma."));
        Branch branch = branchRepository.findById(resolveBranchId(asLong(body.get("storeId"))))
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada."));

        String requestedCategory = firstNonBlank(asString(body.get("categoryName")), "Vestidos de Gala");
        Category category = categoryRepository.findAll().stream()
                .filter(c -> c.getNombre() != null && c.getNombre().equalsIgnoreCase(requestedCategory))
                .findFirst()
                .orElseGet(() -> categoryRepository.findAll().stream().findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("No existen categorías configuradas en el catálogo.")));

        Model model = modelRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No existen modelos configurados en el catálogo."));

        String descripcion = firstNonBlank(asString(body.get("descripcion")), "Prenda de gala disponible para alquiler");
        String imageUrl = asString(body.get("imageUrl"));
        List<String> images = (imageUrl != null && !imageUrl.isBlank())
                ? new ArrayList<>(List.of(imageUrl))
                : new ArrayList<>();

        Product product = Product.builder()
                .nombre(cleanNombre)
                .baseSku(cleanSku)
                .model(model)
                .category(category)
                .description(descripcion)
                .isSerial(true)
                .isRent(true)
                .isSellable(true)
                .isDeleted(false)
                .image(images)
                .build();
        product = productRepository.save(product);

        String rawTalla = firstNonBlank(asString(body.get("talla")), "M").toUpperCase(Locale.ROOT);
        String talla = VALID_GARMENT_SIZES.contains(rawTalla) ? rawTalla : "MEDIDA_CUSTOM";
        String color = firstNonBlank(asString(body.get("color")), "Negro");
        BigDecimal priceRent = asBigDecimal(body.get("precioAlquiler"), new BigDecimal("250.00"));
        BigDecimal priceSell = asBigDecimal(body.get("precioVenta"), priceRent.multiply(new BigDecimal("4")));

        Map<String, String> attrs = new HashMap<>();
        attrs.put("talla", talla);
        attrs.put("color", color);

        ProductVariant variant = ProductVariant.builder()
                .tenantId(tenant.getId())
                .product(product)
                .variantCode(cleanSku + "-V1")
                .barcode(cleanSku)
                .attributes(attrs)
                .priceRent(priceRent)
                .priceSell(priceSell)
                .rentUnit("DIA")
                .isActive(true)
                .auditMetadata(AuditMetadata.create("SYSTEM"))
                .build();
        variant = productVariantRepository.save(variant);

        InventoryItem item = InventoryItem.builder()
                .tenant(tenant)
                .serialCode(cleanSku)
                .productVariant(variant)
                .branch(branch)
                .isForRent(true)
                .isForSale(priceSell.signum() > 0)
                .usageCount(0)
                .lastMaintance(LocalDate.now())
                .inventoryCondition(InventoryCondition.Nuevo)
                .inventoryStatus(InventoryStatus.Disponible)
                .build();
        item = inventoryRepository.save(item);

        return new ResponseEntity<>(toFrontendGarment(item), HttpStatus.CREATED);
    }

    @PostMapping("/garments/batch")
    @Transactional
    @Operation(summary = "Registrar modelo maestro con matriz de tallas", description = "Crea 1 Product maestro, 1 ProductVariant por talla y N unidades InventoryItem con SKU correlativos")
    public ResponseEntity<Map<String, Object>> createGarmentBatch(@RequestBody Map<String, Object> body) {
        String nombre = asString(body.get("nombre"));
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("El nombre de la prenda es obligatorio.");
        }
        Map<String, Integer> sizeQuantities = extractSizeQuantities(body.get("tallasStock"));
        int totalUnits = sizeQuantities.values().stream().mapToInt(Integer::intValue).sum();
        if (totalUnits <= 0) {
            throw new IllegalArgumentException("Debes especificar al menos 1 unidad en alguna talla.");
        }
        if (totalUnits > 50) {
            throw new IllegalArgumentException("Máximo 50 unidades por registro en lote.");
        }

        String cleanNombre = nombre.length() > 500 ? nombre.substring(0, 500) : nombre;
        List<String> allocatedSkus = allocateNextGarmentSkus(totalUnits);
        String baseSku = allocatedSkus.get(0);

        Tenant tenant = tenantRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No existe un Tenant configurado en la plataforma."));
        Branch branch = branchRepository.findById(resolveBranchId(asLong(body.get("storeId"))))
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada."));

        String requestedCategory = firstNonBlank(asString(body.get("categoryName")), "Vestidos de Gala");
        Category category = categoryRepository.findAll().stream()
                .filter(c -> c.getNombre() != null && c.getNombre().equalsIgnoreCase(requestedCategory))
                .findFirst()
                .orElseGet(() -> categoryRepository.findAll().stream().findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("No existen categorías configuradas en el catálogo.")));

        Model model = modelRepository.findAll().stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("No existen modelos configurados en el catálogo."));

        String descripcion = firstNonBlank(asString(body.get("descripcion")), "Prenda de gala disponible para alquiler");
        String imageUrl = asString(body.get("imageUrl"));
        List<String> images = (imageUrl != null && !imageUrl.isBlank())
                ? new ArrayList<>(List.of(imageUrl))
                : new ArrayList<>();

        Product product = Product.builder()
                .nombre(cleanNombre)
                .baseSku(baseSku)
                .model(model)
                .category(category)
                .description(descripcion)
                .isSerial(true)
                .isRent(true)
                .isSellable(true)
                .isDeleted(false)
                .image(images)
                .build();
        product = productRepository.save(product);

        String color = firstNonBlank(asString(body.get("color")), "Negro");
        BigDecimal priceRent = asBigDecimal(body.get("precioAlquiler"), new BigDecimal("250.00"));
        BigDecimal priceSell = asBigDecimal(body.get("precioVenta"), priceRent.multiply(new BigDecimal("4")));

        List<Map<String, Object>> createdItems = new ArrayList<>();
        int skuCursor = 0;
        for (Map.Entry<String, Integer> entry : sizeQuantities.entrySet()) {
            String talla = entry.getKey();
            int qty = entry.getValue();
            String firstVariantSku = allocatedSkus.get(skuCursor);

            Map<String, String> attrs = new HashMap<>();
            attrs.put("talla", talla);
            attrs.put("color", color);

            ProductVariant variant = ProductVariant.builder()
                    .tenantId(tenant.getId())
                    .product(product)
                    .variantCode(baseSku + "-" + talla)
                    .barcode(firstVariantSku)
                    .attributes(attrs)
                    .priceRent(priceRent)
                    .priceSell(priceSell)
                    .rentUnit("DIA")
                    .isActive(true)
                    .auditMetadata(AuditMetadata.create("SYSTEM"))
                    .build();
            variant = productVariantRepository.save(variant);

            for (int u = 0; u < qty; u++) {
                String unitSku = allocatedSkus.get(skuCursor++);
                InventoryItem item = InventoryItem.builder()
                        .tenant(tenant)
                        .serialCode(unitSku)
                        .productVariant(variant)
                        .branch(branch)
                        .isForRent(true)
                        .isForSale(priceSell.signum() > 0)
                        .usageCount(0)
                        .lastMaintance(LocalDate.now())
                        .inventoryCondition(InventoryCondition.Nuevo)
                        .inventoryStatus(InventoryStatus.Disponible)
                        .build();
                item = inventoryRepository.save(item);
                createdItems.add(toFrontendGarment(item));
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("productId", product.getId());
        response.put("createdCount", createdItems.size());
        response.put("items", createdItems);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    @PostMapping("/garments/{id}/add-units")
    @Transactional
    @Operation(summary = "Agregar tallas o unidades adicionales a un modelo existente", description = "Reutiliza el Product y variantes existentes creando nuevas unidades InventoryItem correlativas")
    public ResponseEntity<Map<String, Object>> addGarmentUnits(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        InventoryItem baseItem = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda base no encontrada con ID: " + id));
        ProductVariant baseVariant = baseItem.getProductVariant();
        Product product = baseVariant != null ? baseVariant.getProduct() : null;
        if (baseVariant == null || product == null) {
            throw new IllegalStateException("La prenda base no tiene variante o producto asociado.");
        }

        Map<String, Integer> sizeQuantities = extractSizeQuantities(body.get("tallasStock"));
        int totalUnits = sizeQuantities.values().stream().mapToInt(Integer::intValue).sum();
        if (totalUnits <= 0) {
            throw new IllegalArgumentException("Debes indicar al menos 1 unidad nueva para agregar.");
        }
        if (totalUnits > 50) {
            throw new IllegalArgumentException("Máximo 50 unidades nuevas por operación.");
        }

        String defaultColor = baseVariant.getAttributes() != null
                ? baseVariant.getAttributes().getOrDefault("color", "Negro")
                : "Negro";
        String color = firstNonBlank(asString(body.get("color")), defaultColor);
        BigDecimal priceRent = baseVariant.getPriceRent() != null ? baseVariant.getPriceRent() : new BigDecimal("250.00");
        BigDecimal priceSell = baseVariant.getPriceSell() != null ? baseVariant.getPriceSell() : priceRent.multiply(new BigDecimal("4"));

        List<ProductVariant> existingVariants = productVariantRepository.findByProductId(product.getId());
        List<String> allocatedSkus = allocateNextGarmentSkus(totalUnits);
        List<Map<String, Object>> createdItems = new ArrayList<>();
        int skuCursor = 0;

        for (Map.Entry<String, Integer> entry : sizeQuantities.entrySet()) {
            String talla = entry.getKey();
            int qty = entry.getValue();

            ProductVariant targetVariant = existingVariants.stream()
                    .filter(v -> v.getAttributes() != null
                            && talla.equalsIgnoreCase(v.getAttributes().getOrDefault("talla", ""))
                            && color.equalsIgnoreCase(v.getAttributes().getOrDefault("color", color)))
                    .findFirst()
                    .orElse(null);

            if (targetVariant == null) {
                Map<String, String> attrs = new HashMap<>();
                attrs.put("talla", talla);
                attrs.put("color", color);
                String firstSku = allocatedSkus.get(skuCursor);
                targetVariant = ProductVariant.builder()
                        .tenantId(baseItem.getTenant().getId())
                        .product(product)
                        .variantCode(product.getBaseSku() + "-" + talla + "-" + (existingVariants.size() + 1))
                        .barcode(firstSku)
                        .attributes(attrs)
                        .priceRent(priceRent)
                        .priceSell(priceSell)
                        .rentUnit("DIA")
                        .isActive(true)
                        .auditMetadata(AuditMetadata.create("SYSTEM"))
                        .build();
                targetVariant = productVariantRepository.save(targetVariant);
                existingVariants.add(targetVariant);
            }

            for (int u = 0; u < qty; u++) {
                String unitSku = allocatedSkus.get(skuCursor++);
                InventoryItem newItem = InventoryItem.builder()
                        .tenant(baseItem.getTenant())
                        .serialCode(unitSku)
                        .productVariant(targetVariant)
                        .branch(baseItem.getBranch())
                        .isForRent(true)
                        .isForSale(priceSell.signum() > 0)
                        .usageCount(0)
                        .lastMaintance(LocalDate.now())
                        .inventoryCondition(InventoryCondition.Nuevo)
                        .inventoryStatus(InventoryStatus.Disponible)
                        .build();
                newItem = inventoryRepository.save(newItem);
                createdItems.add(toFrontendGarment(newItem));
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("productId", product.getId());
        response.put("createdCount", createdItems.size());
        response.put("items", createdItems);
        return new ResponseEntity<>(response, HttpStatus.CREATED);
    }

    private Map<String, Integer> extractSizeQuantities(Object rawVal) {
        Map<String, Integer> quantities = new LinkedHashMap<>();
        for (Map<String, Object> entry : asListOfMaps(rawVal)) {
            String rawTalla = firstNonBlank(asString(entry.get("talla")), "M").toUpperCase(Locale.ROOT);
            String normalizedTalla = VALID_GARMENT_SIZES.contains(rawTalla) ? rawTalla : "MEDIDA_CUSTOM";
            Long qtyLong = asLong(entry.get("cantidad"));
            int qty = qtyLong != null ? qtyLong.intValue() : 0;
            if (qty > 0) {
                quantities.merge(normalizedTalla, qty, Integer::sum);
            }
        }
        return quantities;
    }

    private List<String> allocateNextGarmentSkus(int count) {
        int maxNum = 0;
        Set<String> existingCodes = new HashSet<>();
        for (InventoryItem existing : inventoryRepository.findAll()) {
            String code = existing.getSerialCode();
            if (code == null) continue;
            existingCodes.add(code.trim().toUpperCase(Locale.ROOT));
            java.util.regex.Matcher matcher = SKU_GAL_PATTERN.matcher(code.trim());
            if (matcher.matches()) {
                try {
                    int n = Integer.parseInt(matcher.group(1));
                    if (n > maxNum) {
                        maxNum = n;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }
        List<String> result = new ArrayList<>(count);
        int nextNum = maxNum + 1;
        while (result.size() < count) {
            String candidate = String.format("SKU-GAL-%03d", nextNum++);
            String key = candidate.toUpperCase(Locale.ROOT);
            if (!existingCodes.contains(key) && inventoryRepository.findBySerialCode(candidate).isEmpty()) {
                existingCodes.add(key);
                result.add(candidate);
            }
        }
        return result;
    }

    @PutMapping("/garments/{id}")
    @Transactional
    @Operation(summary = "Actualizar prenda del maestro (Solo Administradores)", description = "Modifica datos, precios, imagen o estado de una prenda")
    public ResponseEntity<Map<String, Object>> updateGarment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        InventoryItem item = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada con ID: " + id));
        ProductVariant variant = item.getProductVariant();
        Product product = variant != null ? variant.getProduct() : null;
        if (variant == null || product == null) {
            throw new IllegalStateException("La prenda no tiene variante o producto asociado.");
        }

        String requestedSku = asString(body.get("codigoUnico"));
        if (requestedSku != null && !requestedSku.isBlank()) {
            String cleanSku = requestedSku.length() > 100 ? requestedSku.substring(0, 100) : requestedSku;
            if (!cleanSku.equalsIgnoreCase(item.getSerialCode())) {
                Optional<InventoryItem> existingWithCode = inventoryRepository.findBySerialCode(cleanSku);
                if (existingWithCode.isPresent() && !existingWithCode.get().getId().equals(item.getId())) {
                    throw new IllegalArgumentException("Ya existe otra prenda registrada con el código: " + cleanSku);
                }
                item.setSerialCode(cleanSku);
                product.setBaseSku(cleanSku);
                variant.setBarcode(cleanSku);
            }
        }

        String requestedNombre = asString(body.get("nombre"));
        if (requestedNombre != null && !requestedNombre.isBlank()) {
            product.setNombre(requestedNombre.length() > 500 ? requestedNombre.substring(0, 500) : requestedNombre);
        }

        if (body.containsKey("descripcion")) {
            String desc = asString(body.get("descripcion"));
            product.setDescription(desc != null ? desc : "");
        }

        String requestedCategory = asString(body.get("categoryName"));
        if (requestedCategory != null && !requestedCategory.isBlank()) {
            categoryRepository.findAll().stream()
                    .filter(c -> c.getNombre() != null && c.getNombre().equalsIgnoreCase(requestedCategory))
                    .findFirst()
                    .ifPresent(product::setCategory);
        }

        if (body.containsKey("imageUrl")) {
            String imageUrl = asString(body.get("imageUrl"));
            List<String> updatedImages = new ArrayList<>();
            if (imageUrl != null && !imageUrl.isBlank()) {
                updatedImages.add(imageUrl);
            }
            product.setImage(updatedImages);
        }

        Map<String, String> attrs = variant.getAttributes() != null
                ? new HashMap<>(variant.getAttributes())
                : new HashMap<>();
        String rawTalla = asString(body.get("talla"));
        if (rawTalla != null && !rawTalla.isBlank()) {
            String upperTalla = rawTalla.toUpperCase(Locale.ROOT);
            attrs.put("talla", VALID_GARMENT_SIZES.contains(upperTalla) ? upperTalla : "MEDIDA_CUSTOM");
        }
        String color = asString(body.get("color"));
        if (color != null && !color.isBlank()) {
            attrs.put("color", color);
        }
        variant.setAttributes(attrs);

        if (body.containsKey("precioAlquiler")) {
            BigDecimal priceRent = asBigDecimal(body.get("precioAlquiler"), variant.getPriceRent());
            if (priceRent != null && priceRent.signum() > 0) {
                variant.setPriceRent(priceRent);
            }
        }
        if (body.containsKey("precioVenta")) {
            BigDecimal priceSell = asBigDecimal(body.get("precioVenta"), BigDecimal.ZERO);
            if (priceSell != null && priceSell.signum() >= 0) {
                variant.setPriceSell(priceSell);
                item.setForSale(priceSell.signum() > 0);
            }
        }

        String requestedStatus = asString(body.get("estado"));
        if (requestedStatus != null && !requestedStatus.isBlank()) {
            item.setInventoryStatus(parseInventoryStatus(requestedStatus));
            if (item.getInventoryStatus() != InventoryStatus.EnLavanderia) {
                item.setAvailableAt(null);
            }
        }

        productRepository.save(product);
        productVariantRepository.save(variant);
        InventoryItem saved = inventoryRepository.save(item);
        return ResponseEntity.ok(toFrontendGarment(saved));
    }

    @DeleteMapping("/garments/{id}")
    @Transactional
    @Operation(summary = "Eliminar o retirar prenda del maestro (Solo Administradores)", description = "Elimina la prenda si no tiene contratos; de lo contrario la marca como Retirada")
    public ResponseEntity<Map<String, Object>> deleteGarment(@PathVariable Long id) {
        InventoryItem item = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada con ID: " + id));

        boolean hasHistory = !item.getRentalItems().isEmpty()
                || !item.getSaleItems().isEmpty()
                || item.getInventoryStatus() == InventoryStatus.Alquilado
                || item.getInventoryStatus() == InventoryStatus.Reservado
                || item.getInventoryStatus() == InventoryStatus.Vendido;

        if (hasHistory) {
            item.setInventoryStatus(InventoryStatus.Retirado);
            InventoryItem saved = inventoryRepository.save(item);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("deleted", false);
            response.put("retired", true);
            response.put("id", saved.getId());
            response.put("message", "La prenda tiene historial de contratos; se marcó como Retirada para conservar la auditoría.");
            response.put("garment", toFrontendGarment(saved));
            return ResponseEntity.ok(response);
        }

        ProductVariant variant = item.getProductVariant();
        if (variant != null) {
            variant.getInventoryItems().remove(item);
        }
        inventoryRepository.delete(item);
        inventoryRepository.flush();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("deleted", true);
        response.put("retired", false);
        response.put("id", id);
        response.put("message", "Prenda eliminada permanentemente del catálogo.");
        return ResponseEntity.ok(response);
    }

    private String generateNextGarmentSku() {
        int maxNum = 0;
        for (InventoryItem existing : inventoryRepository.findAll()) {
            String code = existing.getSerialCode();
            if (code == null) continue;
            java.util.regex.Matcher matcher = SKU_GAL_PATTERN.matcher(code.trim());
            if (matcher.matches()) {
                try {
                    int n = Integer.parseInt(matcher.group(1));
                    if (n > maxNum) {
                        maxNum = n;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }
        int nextNum = maxNum + 1;
        String candidate = String.format("SKU-GAL-%03d", nextNum);
        while (inventoryRepository.findBySerialCode(candidate).isPresent()) {
            nextNum++;
            candidate = String.format("SKU-GAL-%03d", nextNum);
        }
        return candidate;
    }

    private InventoryStatus parseInventoryStatus(String status) {
        return switch (status.trim().toUpperCase(Locale.ROOT)) {
            case "DISPONIBLE" -> InventoryStatus.Disponible;
            case "RESERVADO" -> InventoryStatus.Reservado;
            case "ALQUILADO" -> InventoryStatus.Alquilado;
            case "EN_TINTORERIA", "EN_LAVANDERIA" -> InventoryStatus.EnLavanderia;
            case "EN_REPARACION", "EN_MANTENIMIENTO" -> InventoryStatus.EnMantenimiento;
            case "VENDIDO" -> InventoryStatus.Vendido;
            case "DADO_DE_BAJA", "RETIRADO" -> InventoryStatus.Retirado;
            default -> throw new IllegalArgumentException("Estado de prenda no válido: " + status);
        };
    }

    @PatchMapping("/garments/{id}/release")
    @Transactional
    @Operation(summary = "Liberar prenda de lavandería", description = "Marca una prenda como DISPONIBLE tras limpieza")
    public ResponseEntity<Map<String, Object>> releaseGarment(@PathVariable Long id) {
        InventoryItem item = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada con ID: " + id));
        item.setInventoryStatus(InventoryStatus.Disponible);
        item.setAvailableAt(null);
        InventoryItem saved = inventoryRepository.save(item);
        return ResponseEntity.ok(toFrontendGarment(saved));
    }

    @PatchMapping("/garments/{id}/reset-wear")
    @Transactional
    @Operation(summary = "Restablecer contador de desgaste", description = "Reinicia el contador de usos y habilita la prenda")
    public ResponseEntity<Map<String, Object>> resetGarmentWear(@PathVariable Long id) {
        InventoryItem item = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada con ID: " + id));
        item.setUsageCount(0);
        item.setLastMaintance(LocalDate.now());
        if (item.getInventoryStatus() == InventoryStatus.EnMantenimiento || item.getInventoryStatus() == InventoryStatus.EnLavanderia) {
            item.setInventoryStatus(InventoryStatus.Disponible);
        }
        InventoryItem saved = inventoryRepository.save(item);
        return ResponseEntity.ok(toFrontendGarment(saved));
    }

    @PatchMapping("/garments/{id}/retire")
    @Transactional
    @Operation(summary = "Retirar prenda del catálogo", description = "Marca la prenda como DADO_DE_BAJA")
    public ResponseEntity<Map<String, Object>> retireGarment(@PathVariable Long id) {
        InventoryItem item = inventoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Prenda no encontrada con ID: " + id));
        item.setInventoryStatus(InventoryStatus.Retirado);
        InventoryItem saved = inventoryRepository.save(item);
        return ResponseEntity.ok(toFrontendGarment(saved));
    }

    @GetMapping("/orders")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar ordenes de alquiler (Frontend)", description = "Retorna los contratos de alquiler en el formato Order de igav_frontend")
    public ResponseEntity<List<Map<String, Object>>> getOrders() {
        List<Map<String, Object>> orders = rentalRepository.findAll().stream()
                .map(rental -> toFrontendOrder(rental, rentalResponseMapper.toResponse(rental)))
                .toList();
        return ResponseEntity.ok(orders);
    }

    @PostMapping("/orders")
    @Transactional
    @Operation(summary = "Crear orden de alquiler (Frontend)", description = "Registra un alquiler directo a partir del carrito del frontend")
    public ResponseEntity<Map<String, Object>> createOrder(@RequestBody Map<String, Object> body) {
        Long requestedStoreId = asLong(body.get("storeId"));
        Long branchId = resolveBranchId(requestedStoreId);
        Long clientId = resolveClientId(asLong(body.get("customerId")));
        Long userId = resolveDefaultUserId();

        LocalDateTime fechaEntrega = parseDateTime(asString(body.get("fechaEntregaAcordada")), LocalDateTime.now());
        LocalDateTime fechaDevolucion = parseDateTime(asString(body.get("fechaDevolucionAcordada")), fechaEntrega.plusDays(3));
        if (!fechaDevolucion.isAfter(fechaEntrega)) {
            fechaDevolucion = fechaEntrega.plusDays(1);
        }

        List<Map<String, Object>> rawItems = asListOfMaps(body.get("items"));
        if (rawItems.isEmpty()) {
            throw new IllegalArgumentException("La orden debe contener al menos una prenda.");
        }

        List<RentalItemRequestDTO> rentalItems = new ArrayList<>();
        List<String> itemModes = new ArrayList<>();
        boolean hasSale = false;
        boolean hasRental = false;
        BigDecimal totalGarantia = BigDecimal.ZERO;
        for (Map<String, Object> rawItem : rawItems) {
            Long garmentId = asLong(rawItem.get("garmentId"));
            String rawItemType = firstNonBlank(asString(rawItem.get("tipoItem")), "ALQUILAR").toUpperCase(Locale.ROOT);
            boolean isSaleItem = "VENTA".equals(rawItemType);
            String normalizedItemMode = isSaleItem ? "VENTA" : "ALQUILAR";
            itemModes.add(normalizedItemMode);
            if (isSaleItem) {
                hasSale = true;
            } else {
                hasRental = true;
            }

            BigDecimal precio = asBigDecimal(rawItem.get("precioAplicado"), null);
            if (isSaleItem && (precio == null || precio.signum() <= 0) && garmentId != null) {
                InventoryItem inv = inventoryRepository.findById(garmentId).orElse(null);
                if (inv != null && inv.getProductVariant() != null) {
                    BigDecimal sellPrice = inv.getProductVariant().getPriceSell();
                    if (sellPrice != null && sellPrice.signum() > 0) {
                        precio = sellPrice;
                    } else if (inv.getProductVariant().getPriceRent() != null) {
                        precio = inv.getProductVariant().getPriceRent().multiply(new BigDecimal("3"));
                    }
                }
            }
            BigDecimal garantia = isSaleItem ? BigDecimal.ZERO : asBigDecimal(rawItem.get("garantiaAplicada"), BigDecimal.ZERO);
            rentalItems.add(new RentalItemRequestDTO(garmentId, null, precio, null));
            totalGarantia = totalGarantia.add(garantia.max(BigDecimal.ZERO));
        }

        String resolvedOrderMode = (hasSale && !hasRental) ? "VENTA" : (hasSale ? "MIXTO" : "ALQUILAR");
        BigDecimal initialGuaranteeAmount = hasRental
                ? (totalGarantia.signum() > 0 ? totalGarantia : new BigDecimal("100.00"))
                : new BigDecimal("1.00");

        CreateRentalRequestDTO createRequest = new CreateRentalRequestDTO(
                null,
                clientId,
                branchId,
                userId,
                fechaEntrega,
                fechaDevolucion,
                "PEN",
                asString(body.get("observaciones")),
                firstNonBlank(asString(body.get("createdBy")), "SYSTEM"),
                rentalItems,
                List.of(new GuaranteeRequestDTO("Dinero", initialGuaranteeAmount.toPlainString(),
                        hasRental ? "Garantia de alquiler" : "Registro temporal de venta"))
        );

        RentalResponseDTO createdDto = rentalService.createRental(createRequest);
        Rental persisted = rentalRepository.findById(createdDto.id())
                .orElseThrow(() -> new ResourceNotFoundException("Alquiler recién creado no encontrado: " + createdDto.id()));

        persisted.setOrderMode(resolvedOrderMode);
        List<RentalItem> persistedItems = persisted.getRentalItems();
        for (int i = 0; i < persistedItems.size(); i++) {
            RentalItem ri = persistedItems.get(i);
            String mode = i < itemModes.size() ? itemModes.get(i) : "ALQUILAR";
            ri.setItemMode(mode);
            if ("VENTA".equals(mode)) {
                ri.setStatus(RentalItemStatus.Devuelto);
                InventoryItem inv = ri.getInventoryItem();
                if (inv != null) {
                    inv.setInventoryStatus(InventoryStatus.Vendido);
                    inv.setAvailableAt(null);
                    inventoryRepository.save(inv);
                }
            }
        }

        if ("VENTA".equals(resolvedOrderMode)) {
            persisted.getGuarantees().clear();
            persisted.setDamageWaiverFee(BigDecimal.ZERO);
            persisted.setStatus(RentalStatus.DEVUELTO);
            persisted.setActualReturnDate(LocalDateTime.now());
            if (persisted.getOperation() != null) {
                persisted.getOperation().setOperationType(OperationType.VENTA);
            }
        }

        String eventGroup = asString(body.get("grupoEvento"));
        if (eventGroup != null && !eventGroup.isBlank()) {
            persisted.setEventGroupName(eventGroup.length() > 160 ? eventGroup.substring(0, 160) : eventGroup);
        }
        LocalDate parsedEventDate = parseLocalDate(asString(body.get("fechaEvento")));
        if (parsedEventDate != null) {
            persisted.setEventDate(parsedEventDate);
        }
        BigDecimal bundleDiscount = asBigDecimal(body.get("descuentoPack"), null);
        if (bundleDiscount != null && bundleDiscount.signum() > 0) {
            persisted.setBundleDiscount(bundleDiscount);
        }
        BigDecimal damageWaiver = "VENTA".equals(resolvedOrderMode)
                ? BigDecimal.ZERO
                : asBigDecimal(body.get("seguroDanos"), null);
        if (damageWaiver != null && damageWaiver.signum() > 0) {
            persisted.setDamageWaiverFee(damageWaiver);
        }
        BigDecimal advancePaid = asBigDecimal(body.get("montoAdelanto"), null);
        if (advancePaid != null && advancePaid.signum() >= 0) {
            persisted.setAdvancePaid(advancePaid);
        }
        String signatureDataUrl = sanitizeImageDataUrl(asString(body.get("firmaClienteDataUrl")));
        if (signatureDataUrl != null) {
            persisted.setCustomerSignatureDataUrl(signatureDataUrl);
        }
        persisted = rentalRepository.save(persisted);
        RentalResponseDTO refreshedDto = rentalResponseMapper.toResponse(persisted);

        if (whatsAppGatewayService != null) {
            try {
                whatsAppGatewayService.sendOrderReceiptAsync(persisted, refreshedDto);
            } catch (Exception ignored) {
                // No interrumpir el registro de la orden si WhatsApp falla
            }
        }
        return new ResponseEntity<>(toFrontendOrder(persisted, refreshedDto), HttpStatus.CREATED);
    }

    @PostMapping("/orders/{id}/convert-to-sale")
    @Transactional
    @Operation(summary = "Convertir alquiler en compra", description = "Convierte una orden de alquiler activo en compraventa definitiva descontando lo ya pagado")
    public ResponseEntity<Map<String, Object>> convertOrderToSale(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        Rental rental = rentalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + id));
        if (rental.getStatus() == RentalStatus.ANULADO) {
            throw new IllegalArgumentException("No se puede convertir a compra una orden cancelada.");
        }
        if ("VENTA".equalsIgnoreCase(rental.getOrderMode())) {
            throw new IllegalArgumentException("Esta orden ya fue registrada como compra definitiva.");
        }

        RentalResponseDTO beforeDto = rentalResponseMapper.toResponse(rental);
        BigDecimal prevSubtotal = beforeDto.subtotal() != null ? beforeDto.subtotal() : BigDecimal.ZERO;
        BigDecimal prevGarantia = beforeDto.garantiaTotal() != null ? beforeDto.garantiaTotal() : BigDecimal.ZERO;
        BigDecimal prevBundleDiscount = rental.getBundleDiscount() != null ? rental.getBundleDiscount() : BigDecimal.ZERO;
        BigDecimal prevDamageWaiver = rental.getDamageWaiverFee() != null ? rental.getDamageWaiverFee() : BigDecimal.ZERO;
        BigDecimal prevNetPayable = prevSubtotal.subtract(prevBundleDiscount).max(BigDecimal.ZERO)
                .add(prevDamageWaiver)
                .add(prevGarantia);
        BigDecimal yaPagadoPrevio = rental.getAdvancePaid() != null ? rental.getAdvancePaid() : prevNetPayable;

        BigDecimal newSubtotal = BigDecimal.ZERO;
        for (RentalItem ri : rental.getRentalItems()) {
            InventoryItem inv = ri.getInventoryItem();
            ProductVariant variant = inv != null ? inv.getProductVariant() : ri.getProductVariant();
            BigDecimal currentPrice = ri.getPriceAtMoment() != null ? ri.getPriceAtMoment() : BigDecimal.ZERO;
            BigDecimal salePrice;
            if ("VENTA".equalsIgnoreCase(ri.getItemMode())) {
                salePrice = currentPrice;
            } else {
                BigDecimal variantSell = (variant != null && variant.getPriceSell() != null && variant.getPriceSell().signum() > 0)
                        ? variant.getPriceSell()
                        : null;
                salePrice = variantSell != null ? variantSell : currentPrice.multiply(new BigDecimal("3"));
            }
            ri.setItemMode("VENTA");
            ri.setPriceAtMoment(salePrice);
            ri.setListPrice(salePrice);
            ri.setStatus(RentalItemStatus.Devuelto);
            if (inv != null) {
                inv.setInventoryStatus(InventoryStatus.Vendido);
                inv.setAvailableAt(null);
                inventoryRepository.save(inv);
            }
            newSubtotal = newSubtotal.add(salePrice);
        }

        TipoMoneda currency = rental.getSubTotal() != null && rental.getSubTotal().tipoMoneda() != null
                ? rental.getSubTotal().tipoMoneda()
                : TipoMoneda.PEN;
        rental.setSubTotal(new Moneda(newSubtotal, currency));
        rental.getGuarantees().clear();
        rental.setDamageWaiverFee(BigDecimal.ZERO);
        rental.setOrderMode("VENTA");
        rental.setStatus(RentalStatus.DEVUELTO);
        rental.setActualReturnDate(LocalDateTime.now());
        if (rental.getOperation() != null) {
            rental.getOperation().setOperationType(OperationType.VENTA);
        }

        BigDecimal netSaleTotal = newSubtotal.subtract(prevBundleDiscount).max(BigDecimal.ZERO);
        BigDecimal diferenciaAPagar = netSaleTotal.subtract(yaPagadoPrevio).max(BigDecimal.ZERO);
        boolean liquidarDiferencia = body == null || !Boolean.FALSE.equals(body.get("liquidarDiferencia"));
        rental.setAdvancePaid(liquidarDiferencia ? netSaleTotal : yaPagadoPrevio.min(netSaleTotal));

        Rental saved = rentalRepository.save(rental);
        RentalResponseDTO afterDto = rentalResponseMapper.toResponse(saved);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", "Orden convertida a compraventa definitiva correctamente.");
        response.put("precioVentaTotal", netSaleTotal);
        response.put("yaPagadoPrevio", yaPagadoPrevio);
        response.put("diferenciaAPagar", diferenciaAPagar);
        response.put("order", toFrontendOrder(saved, afterDto));
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/orders/{id}/signature")
    @Transactional
    @Operation(summary = "Guardar firma digital del cliente", description = "Adjunta la firma capturada en pantalla al contrato de alquiler")
    public ResponseEntity<Map<String, Object>> saveOrderSignature(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Rental rental = rentalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + id));
        String signatureDataUrl = sanitizeImageDataUrl(asString(body.get("firmaClienteDataUrl")));
        if (signatureDataUrl == null) {
            throw new IllegalArgumentException("Se requiere una firma digital válida en formato data:image.");
        }
        rental.setCustomerSignatureDataUrl(signatureDataUrl);
        Rental saved = rentalRepository.save(rental);
        return ResponseEntity.ok(toFrontendOrder(saved, rentalResponseMapper.toResponse(saved)));
    }

    @PatchMapping("/orders/{id}/payment")
    @Transactional
    @Operation(summary = "Registrar pago de saldo pendiente", description = "Registra un abono adicional o liquida el saldo pendiente del contrato")
    public ResponseEntity<Map<String, Object>> registerOrderPayment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Rental rental = rentalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + id));
        RentalResponseDTO dto = rentalResponseMapper.toResponse(rental);

        BigDecimal baseSubtotal = dto.subtotal() != null ? dto.subtotal() : BigDecimal.ZERO;
        BigDecimal garantiaTotal = dto.garantiaTotal() != null ? dto.garantiaTotal() : BigDecimal.ZERO;
        BigDecimal bundleDiscount = rental.getBundleDiscount() != null ? rental.getBundleDiscount() : BigDecimal.ZERO;
        BigDecimal damageWaiver = rental.getDamageWaiverFee() != null ? rental.getDamageWaiverFee() : BigDecimal.ZERO;
        BigDecimal netPayable = baseSubtotal.subtract(bundleDiscount).max(BigDecimal.ZERO)
                .add(damageWaiver)
                .add(garantiaTotal);

        boolean settleAll = Boolean.TRUE.equals(body.get("liquidarSaldo"));
        if (settleAll) {
            rental.setAdvancePaid(netPayable);
        } else {
            BigDecimal currentPaid = rental.getAdvancePaid() != null ? rental.getAdvancePaid() : BigDecimal.ZERO;
            BigDecimal addPayment = asBigDecimal(body.get("montoPagoAdicional"), BigDecimal.ZERO);
            if (addPayment.signum() <= 0) {
                throw new IllegalArgumentException("El monto del pago adicional debe ser mayor a cero.");
            }
            rental.setAdvancePaid(currentPaid.add(addPayment).min(netPayable));
        }

        Rental saved = rentalRepository.save(rental);
        return ResponseEntity.ok(toFrontendOrder(saved, rentalResponseMapper.toResponse(saved)));
    }

    @PutMapping("/orders/{id}")
    @Transactional
    @Operation(summary = "Actualizar contrato u orden (Solo Administradores)", description = "Modifica fechas acordadas, grupo/evento u observaciones del contrato")
    public ResponseEntity<Map<String, Object>> updateOrder(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Rental rental = rentalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + id));
        if (rental.getStatus() == RentalStatus.ANULADO) {
            throw new IllegalArgumentException("No se puede editar un contrato anulado.");
        }

        LocalDateTime nextDelivery = parseDateTime(asString(body.get("fechaEntregaAcordada")), rental.getOutDate());
        LocalDateTime nextReturn = parseDateTime(asString(body.get("fechaDevolucionAcordada")), rental.getExpectedReturnDate());
        if (nextReturn != null && nextDelivery != null && !nextReturn.isAfter(nextDelivery)) {
            throw new IllegalArgumentException("La fecha de devolución debe ser posterior a la fecha de entrega.");
        }
        if (nextDelivery != null) {
            rental.setOutDate(nextDelivery);
        }
        if (nextReturn != null) {
            rental.setExpectedReturnDate(nextReturn);
        }

        if (body.containsKey("grupoEvento")) {
            String eventGroup = asString(body.get("grupoEvento"));
            if (eventGroup == null || eventGroup.isBlank()) {
                rental.setEventGroupName(null);
            } else {
                rental.setEventGroupName(eventGroup.length() > 160 ? eventGroup.substring(0, 160) : eventGroup);
            }
        }
        if (body.containsKey("fechaEvento")) {
            rental.setEventDate(parseLocalDate(asString(body.get("fechaEvento"))));
        }
        if (body.containsKey("observaciones")) {
            String notes = asString(body.get("observaciones"));
            rental.setNotes(notes != null && notes.length() > 500 ? notes.substring(0, 500) : notes);
        }

        Rental saved = rentalRepository.save(rental);
        return ResponseEntity.ok(toFrontendOrder(saved, rentalResponseMapper.toResponse(saved)));
    }

    @PatchMapping("/orders/{id}/cancel")
    @Transactional
    @Operation(summary = "Anular contrato u orden (Solo Administradores)", description = "Anula un alquiler activo y libera sus prendas a DISPONIBLE")
    public ResponseEntity<Map<String, Object>> cancelOrder(@PathVariable Long id) {
        Rental rental = rentalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + id));

        if (rental.getStatus() == RentalStatus.ANULADO) {
            throw new IllegalArgumentException("El contrato ya se encuentra anulado.");
        }
        if ("VENTA".equalsIgnoreCase(rental.getOrderMode()) || rental.getStatus() == RentalStatus.DEVUELTO) {
            throw new IllegalArgumentException("No se puede anular un contrato completado o de venta definitiva.");
        }

        rental.setStatus(RentalStatus.ANULADO);
        rental.setCancelDate(LocalDateTime.now());
        for (RentalItem ri : rental.getRentalItems()) {
            if (!"VENTA".equalsIgnoreCase(ri.getItemMode())) {
                ri.setStatus(RentalItemStatus.Disponible);
                InventoryItem inv = ri.getInventoryItem();
                if (inv != null) {
                    inv.setInventoryStatus(InventoryStatus.Disponible);
                    inv.setAvailableAt(null);
                    inventoryRepository.save(inv);
                }
            }
        }

        Rental saved = rentalRepository.save(rental);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", "Contrato anulado y prendas liberadas al catálogo.");
        response.put("order", toFrontendOrder(saved, rentalResponseMapper.toResponse(saved)));
        return ResponseEntity.ok(response);
    }

    @PostMapping("/orders/return")
    @Transactional
    @Operation(summary = "Procesar devolucion (Frontend)", description = "Recibe la inspeccion de devolucion desde igav_frontend y actualiza inventario/garantias")
    public ResponseEntity<Map<String, Object>> processOrderReturn(@RequestBody Map<String, Object> body) {
        Long orderId = asLong(body.get("orderId"));
        if (orderId == null) {
            throw new IllegalArgumentException("El campo orderId es obligatorio.");
        }
        Rental rental = rentalRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Orden no encontrada con ID: " + orderId));
        if ("VENTA".equalsIgnoreCase(rental.getOrderMode())) {
            throw new IllegalArgumentException("Esta orden corresponde a una compra definitiva y no requiere devolución.");
        }

        List<Map<String, Object>> incidencias = asListOfMaps(body.get("incidencias"));
        Map<Long, Map<String, Object>> byGarment = new HashMap<>();
        for (Map<String, Object> inc : incidencias) {
            Long garmentId = asLong(inc.get("garmentId"));
            if (garmentId != null) {
                byGarment.put(garmentId, inc);
            }
        }

        List<RentalReturnItemRequestDTO> returnItems = new ArrayList<>();
        List<InventoryItem> soldItemsToRestore = new ArrayList<>();
        for (RentalItem rentalItem : rental.getRentalItems()) {
            InventoryItem inv = rentalItem.getInventoryItem();
            Long inventoryItemId = inv.getId();
            if ("VENTA".equalsIgnoreCase(rentalItem.getItemMode())) {
                soldItemsToRestore.add(inv);
                returnItems.add(new RentalReturnItemRequestDTO(
                        inventoryItemId, ReturnCondition.LIMPIA, BigDecimal.ZERO, "Prenda adquirida en venta definitiva"));
                continue;
            }
            Map<String, Object> inc = byGarment.get(inventoryItemId);
            if (inc != null) {
                String tipo = firstNonBlank(asString(inc.get("tipoIncidencia")), "MANCHA");
                ReturnCondition cond = mapReturnCondition(tipo);
                BigDecimal rawCharge = asBigDecimal(inc.get("montoDescuentoGarantia"), BigDecimal.ZERO);
                BigDecimal damageCharge = (cond == ReturnCondition.DANADA || cond == ReturnCondition.PERDIDA)
                        ? rawCharge
                        : BigDecimal.ZERO;
                String desc = firstNonBlank(asString(inc.get("descripcion")), "Incidencia reportada desde portal UI");
                returnItems.add(new RentalReturnItemRequestDTO(inventoryItemId, cond, damageCharge, desc));
            } else {
                returnItems.add(new RentalReturnItemRequestDTO(
                        inventoryItemId, ReturnCondition.LIMPIA, BigDecimal.ZERO, "Devolución sin incidencias"));
            }
        }

        String inspectedBy = firstNonBlank(asString(body.get("updatedBy")), "SYSTEM");
        RentalResponseDTO updated = rentalReturnService.processReturn(
                orderId, new RentalReturnRequestDTO(returnItems, inspectedBy));
        for (InventoryItem soldInv : soldItemsToRestore) {
            soldInv.setInventoryStatus(InventoryStatus.Vendido);
            soldInv.setAvailableAt(null);
            inventoryRepository.save(soldInv);
        }
        Rental persisted = rentalRepository.findById(orderId).orElse(rental);

        List<String> validPhotos = extractValidPhotos(body.get("evidenciaFotos"));
        if (!validPhotos.isEmpty()) {
            try {
                persisted.setReturnEvidencePhotosJson(objectMapper.writeValueAsString(validPhotos));
                persisted = rentalRepository.save(persisted);
            } catch (Exception ignored) {
                // No bloquear devolución por serialización de fotos
            }
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("success", true);
        response.put("message", "Devolución procesada correctamente con actualización de inventario y liquidación de garantía.");
        response.put("order", toFrontendOrder(persisted, updated));
        return ResponseEntity.ok(response);
    }

    @GetMapping("/tailoring")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar registros de sastreria (Frontend)", description = "Retorna registros de taller/sastreria activos")
    public ResponseEntity<List<TailoringRecordEntity>> getTailoringRecords() {
        return ResponseEntity.ok(tailoringRecordRepository.findAllByOrderByIdDesc());
    }

    @PostMapping("/tailoring")
    @Transactional
    @Operation(summary = "Registrar ficha de sastrería", description = "Crea una ficha de entallado y ajustes en base de datos")
    public ResponseEntity<TailoringRecordEntity> createTailoringRecord(@RequestBody Map<String, Object> body) {
        String orderCodigo = firstNonBlank(asString(body.get("orderCodigo")), "ORD-MANUAL");
        String clienteNombre = firstNonBlank(asString(body.get("clienteNombre")), "Cliente");
        String prendaNombre = firstNonBlank(asString(body.get("prendaNombre")), "Prenda de Gala");
        String prendaSku = firstNonBlank(asString(body.get("prendaSku")), "SKU-GAL");
        String sastreAsignado = firstNonBlank(asString(body.get("sastreAsignado")), "Sastre Principal");
        String instrucciones = firstNonBlank(asString(body.get("instruccionesSastre")), "Ajuste estándar");
        String fechaPrueba = firstNonBlank(asString(body.get("fechaPrueba")), LocalDateTime.now().toString());
        String estado = firstNonBlank(asString(body.get("estado")), "PENDIENTE_MEDICION");

        TailoringRecordEntity entity = TailoringRecordEntity.builder()
                .orderCodigo(orderCodigo)
                .clienteNombre(clienteNombre)
                .prendaNombre(prendaNombre)
                .prendaSku(prendaSku)
                .sastreAsignado(sastreAsignado)
                .bastaPantalonCm(asDouble(body.get("bastaPantalonCm")))
                .cinturaCm(asDouble(body.get("cinturaCm")))
                .talleSacoCm(asDouble(body.get("talleSacoCm")))
                .largoMangaCm(asDouble(body.get("largoMangaCm")))
                .hombroCm(asDouble(body.get("hombroCm")))
                .instruccionesSastre(instrucciones)
                .fechaPrueba(fechaPrueba)
                .estado(estado)
                .build();
        return new ResponseEntity<>(tailoringRecordRepository.save(entity), HttpStatus.CREATED);
    }

    @PatchMapping("/tailoring/{id}/status")
    @Transactional
    @Operation(summary = "Actualizar estado de sastrería", description = "Actualiza el estado de la ficha de sastrería")
    public ResponseEntity<TailoringRecordEntity> updateTailoringStatus(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        TailoringRecordEntity entity = tailoringRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ficha de sastrería no encontrada con ID: " + id));
        String nuevoEstado = firstNonBlank(asString(body.get("estado")), "ENTALLADO_LISTO_ENTREGA");
        entity.setEstado(nuevoEstado);
        return ResponseEntity.ok(tailoringRecordRepository.save(entity));
    }

    @PutMapping("/tailoring/{id}")
    @Transactional
    @Operation(summary = "Actualizar ficha de sastrería (Solo Administradores)", description = "Edita medidas, sastre asignado, instrucciones o estado de una ficha de sastrería")
    public ResponseEntity<TailoringRecordEntity> updateTailoringRecord(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        TailoringRecordEntity entity = tailoringRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ficha de sastrería no encontrada con ID: " + id));

        String orderCodigo = asString(body.get("orderCodigo"));
        if (orderCodigo != null && !orderCodigo.isBlank()) {
            entity.setOrderCodigo(orderCodigo);
        }
        String clienteNombre = asString(body.get("clienteNombre"));
        if (clienteNombre != null && !clienteNombre.isBlank()) {
            entity.setClienteNombre(clienteNombre);
        }
        String prendaNombre = asString(body.get("prendaNombre"));
        if (prendaNombre != null && !prendaNombre.isBlank()) {
            entity.setPrendaNombre(prendaNombre);
        }
        String prendaSku = asString(body.get("prendaSku"));
        if (prendaSku != null && !prendaSku.isBlank()) {
            entity.setPrendaSku(prendaSku);
        }
        String sastre = asString(body.get("sastreAsignado"));
        if (sastre != null && !sastre.isBlank()) {
            entity.setSastreAsignado(sastre);
        }
        if (body.containsKey("bastaPantalonCm")) {
            entity.setBastaPantalonCm(asDouble(body.get("bastaPantalonCm")));
        }
        if (body.containsKey("cinturaCm")) {
            entity.setCinturaCm(asDouble(body.get("cinturaCm")));
        }
        if (body.containsKey("talleSacoCm")) {
            entity.setTalleSacoCm(asDouble(body.get("talleSacoCm")));
        }
        if (body.containsKey("largoMangaCm")) {
            entity.setLargoMangaCm(asDouble(body.get("largoMangaCm")));
        }
        if (body.containsKey("hombroCm")) {
            entity.setHombroCm(asDouble(body.get("hombroCm")));
        }
        if (body.containsKey("instruccionesSastre")) {
            String notes = asString(body.get("instruccionesSastre"));
            entity.setInstruccionesSastre(notes != null ? notes : "");
        }
        String fechaPrueba = asString(body.get("fechaPrueba"));
        if (fechaPrueba != null && !fechaPrueba.isBlank()) {
            entity.setFechaPrueba(fechaPrueba);
        }
        String estado = asString(body.get("estado"));
        if (estado != null && !estado.isBlank()) {
            entity.setEstado(estado);
        }

        return ResponseEntity.ok(tailoringRecordRepository.save(entity));
    }

    @DeleteMapping("/tailoring/{id}")
    @Transactional
    @Operation(summary = "Eliminar ficha de sastrería (Solo Administradores)", description = "Elimina permanentemente la ficha técnica de sastrería")
    public ResponseEntity<Map<String, Object>> deleteTailoringRecord(@PathVariable Long id) {
        TailoringRecordEntity entity = tailoringRecordRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ficha de sastrería no encontrada con ID: " + id));
        tailoringRecordRepository.delete(entity);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("deleted", true);
        response.put("id", id);
        response.put("message", "Ficha de sastrería eliminada correctamente.");
        return ResponseEntity.ok(response);
    }

    @GetMapping("/dashboard/counts")
    @Transactional(readOnly = true)
    @Operation(summary = "Conteos resumidos para Sidebar y Panel", description = "Retorna contadores ligeros sin cargar colecciones completas")
    public ResponseEntity<Map<String, Long>> getDashboardCounts() {
        List<InventoryItem> items = inventoryRepository.findAll();
        long garmentsCount = items.size();
        long laundryCount = items.stream()
                .filter(i -> i.getInventoryStatus() == InventoryStatus.EnLavanderia)
                .count();
        long rotationAlertCount = items.stream()
                .filter(i -> i.getUsageCount() >= 12)
                .count();
        long customersCount = clientRepository.count();
        long usersCount = userRepository.count();
        long pendingTailoringCount = tailoringRecordRepository.findAll().stream()
                .filter(t -> !"ENTALLADO_LISTO_ENTREGA".equals(t.getEstado()))
                .count();
        long activeOrdersCount = rentalRepository.findAll().stream()
                .filter(r -> r.getStatus() == RentalStatus.ALQUILADO || r.getStatus() == RentalStatus.ATRASADO)
                .count();

        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("garmentsCount", garmentsCount);
        counts.put("laundryCount", laundryCount);
        counts.put("rotationAlertCount", rotationAlertCount);
        counts.put("customersCount", customersCount);
        counts.put("usersCount", usersCount);
        counts.put("pendingTailoringCount", pendingTailoringCount);
        counts.put("activeOrdersCount", activeOrdersCount);
        return ResponseEntity.ok(counts);
    }

    private Map<String, Object> toFrontendStore(Branch branch) {
        Address address = branch.getAddress();
        String dir = address != null ? firstNonBlank(address.calle(), "Lima, Perú") : "Lima, Perú";
        String city = address != null ? firstNonBlank(address.departamento(), address.distrito(), "Lima") : "Lima";

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", branch.getId());
        map.put("codigoTenant", branch.getCode());
        map.put("nombre", branch.getName());
        map.put("nombreComercial", branch.getName());
        map.put("direccion", dir);
        map.put("telefono", branch.getTelefono() != null ? branch.getTelefono().value() : "+51999888777");
        map.put("ciudad", city);
        map.put("esSedePrincipal", branch.isPrimary());
        map.put("activo", branch.getStatus() == BranchStatus.ACTIVO);
        return map;
    }

    private Map<String, Object> toFrontendGarment(InventoryItem item) {
        ProductVariant variant = item.getProductVariant();
        Product product = variant != null ? variant.getProduct() : null;
        Map<String, String> attrs = variant != null && variant.getAttributes() != null
                ? variant.getAttributes()
                : Map.of();

        String rawTalla = attrs.getOrDefault("talla", "M").toUpperCase(Locale.ROOT);
        String talla = VALID_GARMENT_SIZES.contains(rawTalla) ? rawTalla : "MEDIDA_CUSTOM";
        String color = attrs.getOrDefault("color", "Negro");
        BigDecimal priceRent = variant != null && variant.getPriceRent() != null
                ? variant.getPriceRent()
                : new BigDecimal("150.00");
        BigDecimal priceSell = variant != null && variant.getPriceSell() != null
                ? variant.getPriceSell()
                : priceRent.multiply(new BigDecimal("3"));
        BigDecimal guarantee = priceRent.multiply(new BigDecimal("0.5")).setScale(2, RoundingMode.HALF_UP);

        String categoryName = product != null && product.getCategory() != null
                ? product.getCategory().getNombre()
                : "Vestidos de Noche";

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", item.getId());
        map.put("productId", product != null ? product.getId() : null);
        map.put("codigoUnico", item.getSerialCode());
        map.put("nombre", product != null ? product.getNombre() : "Prenda de Gala " + item.getSerialCode());
        map.put("descripcion", product != null ? product.getDescription() : "Prenda exclusiva disponible para alquiler");
        map.put("color", color);
        map.put("talla", talla);
        map.put("precioAlquiler", priceRent);
        map.put("precioVenta", priceSell);
        map.put("depositoGarantia", guarantee);
        map.put("estado", mapInventoryStatus(item.getInventoryStatus()));
        map.put("usosAcumulados", item.getUsageCount());
        map.put("maxUsosRecomendados", 12);
        map.put("horasTintoreriaBloqueo", 24);
        map.put("categoryName", categoryName);
        map.put("imageUrl", resolveProductImage(product, categoryName));
        return map;
    }

    private Map<String, Object> toFrontendOrder(Rental rental, RentalResponseDTO dto) {
        Client client = rental.getClient();
        String doc = client != null && client.getDocumentoIdentidad() != null
                ? client.getDocumentoIdentidad().numero()
                : "00000000";
        String phone = client != null && client.getTelefono() != null
                ? client.getTelefono()
                : "+51987654321";

        List<Map<String, Object>> orderItems = new ArrayList<>();
        List<RentalItemResponseDTO> dtoItems = dto.items() != null ? dto.items() : List.of();
        boolean hasSaleItem = false;
        boolean hasRentalItem = false;
        for (int i = 0; i < dtoItems.size(); i++) {
            RentalItemResponseDTO itemDto = dtoItems.get(i);
            RentalItem rentalItem = i < rental.getRentalItems().size() ? rental.getRentalItems().get(i) : null;
            BigDecimal itemPrice = rentalItem != null && rentalItem.getPriceAtMoment() != null
                    ? rentalItem.getPriceAtMoment()
                    : BigDecimal.ZERO;
            String itemMode = rentalItem != null && rentalItem.getItemMode() != null
                    ? rentalItem.getItemMode().toUpperCase(Locale.ROOT)
                    : "ALQUILAR";
            if ("VENTA".equals(itemMode)) {
                hasSaleItem = true;
            } else {
                hasRentalItem = true;
            }
            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("garmentId", itemDto.inventoryItemId());
            itemMap.put("garmentName", itemDto.productName());
            itemMap.put("garmentSku", itemDto.serialCode());
            itemMap.put("tipoItem", itemMode);
            itemMap.put("precioAplicado", itemPrice);
            itemMap.put("garantiaAplicada", "VENTA".equals(itemMode) ? BigDecimal.ZERO : itemDto.garantiaAplicada());
            orderItems.add(itemMap);
        }

        String orderMode = rental.getOrderMode() != null && !rental.getOrderMode().isBlank()
                ? rental.getOrderMode().toUpperCase(Locale.ROOT)
                : ((hasSaleItem && !hasRentalItem) ? "VENTA" : (hasSaleItem ? "MIXTO" : "ALQUILAR"));

        BigDecimal baseSubtotal = dto.subtotal() != null ? dto.subtotal() : BigDecimal.ZERO;
        BigDecimal garantiaTotal = "VENTA".equals(orderMode)
                ? BigDecimal.ZERO
                : (dto.garantiaTotal() != null ? dto.garantiaTotal() : BigDecimal.ZERO);
        BigDecimal bundleDiscount = rental.getBundleDiscount() != null ? rental.getBundleDiscount() : BigDecimal.ZERO;
        BigDecimal damageWaiver = rental.getDamageWaiverFee() != null ? rental.getDamageWaiverFee() : BigDecimal.ZERO;
        BigDecimal netPayable = baseSubtotal.subtract(bundleDiscount).max(BigDecimal.ZERO)
                .add(damageWaiver)
                .add(garantiaTotal);
        BigDecimal advancePaid = rental.getAdvancePaid() != null ? rental.getAdvancePaid() : netPayable;
        BigDecimal pendingBalance = netPayable.subtract(advancePaid).max(BigDecimal.ZERO);
        BigDecimal totalDisplay = ("VENTA".equals(orderMode) || bundleDiscount.signum() > 0 || damageWaiver.signum() > 0)
                ? netPayable
                : dto.totalCargos();

        Map<String, Object> order = new LinkedHashMap<>();
        order.put("id", dto.id());
        order.put("codigoContrato", dto.codigoAlquiler());
        order.put("customerId", dto.clientId());
        order.put("clienteDocumento", doc);
        order.put("clienteNombreCompleto", dto.clienteNombreCompleto());
        order.put("clienteTelefono", phone);
        order.put("storeId", dto.branchId());
        order.put("tipo", orderMode);
        order.put("fechaEntregaAcordada", dto.fechaSalida() != null ? dto.fechaSalida().toString() : LocalDateTime.now().toString());
        order.put("fechaDevolucionAcordada", dto.fechaDevolucionPrevista() != null ? dto.fechaDevolucionPrevista().toString() : LocalDateTime.now().plusDays(3).toString());
        order.put("subtotal", baseSubtotal);
        order.put("montoGarantiaTotal", garantiaTotal);
        order.put("descuentoGarantia", dto.garantiaAplicada());
        order.put("montoPenalizacion", dto.mora());
        order.put("montoTotal", totalDisplay);
        order.put("garantiaDevueltaNeta", dto.garantiaDevuelta());
        order.put("estado", mapRentalStatus(dto.status()));
        order.put("grupoEvento", rental.getEventGroupName());
        order.put("fechaEvento", rental.getEventDate() != null ? rental.getEventDate().toString() : null);
        order.put("descuentoPack", bundleDiscount);
        order.put("seguroDanos", damageWaiver);
        order.put("tieneSeguroDanos", damageWaiver.signum() > 0);
        order.put("montoAdelanto", advancePaid);
        order.put("saldoPendiente", pendingBalance);
        order.put("firmaClienteDataUrl", rental.getCustomerSignatureDataUrl());
        order.put("evidenciaFotos", parsePhotosJson(rental.getReturnEvidencePhotosJson()));
        order.put("items", orderItems);
        return order;
    }

    private String mapInventoryStatus(InventoryStatus status) {
        if (status == null) {
            return "DISPONIBLE";
        }
        return switch (status) {
            case Disponible -> "DISPONIBLE";
            case Reservado -> "RESERVADO";
            case Alquilado, AlquiladoPendienteEntrega, EnTransito -> "ALQUILADO";
            case EnLavanderia -> "EN_TINTORERIA";
            case EnMantenimiento -> "EN_REPARACION";
            case Vendido, VendidoPendienteEntrega -> "VENDIDO";
            case Retirado -> "DADO_DE_BAJA";
        };
    }

    private String mapRentalStatus(RentalStatus status) {
        if (status == null) {
            return "CONFIRMADA";
        }
        return switch (status) {
            case ALQUILADO, ATRASADO -> "EN_ALQUILER";
            case DEVUELTO -> "COMPLETADA";
            case SUCIO -> "DEVUELTO_PENDIENTE_TINTORERIA";
            case ANULADO -> "CANCELADA";
            default -> "CONFIRMADA";
        };
    }

    private ReturnCondition mapReturnCondition(String tipoIncidencia) {
        return switch (tipoIncidencia.toUpperCase(Locale.ROOT)) {
            case "ROTURA_DANIO" -> ReturnCondition.DANADA;
            case "PERDIDA_TOTAL" -> ReturnCondition.PERDIDA;
            case "MANCHA" -> ReturnCondition.SUCIA;
            default -> ReturnCondition.LIMPIA;
        };
    }

    private String resolveProductImage(Product product, String categoryName) {
        if (product != null && product.getImage() != null && !product.getImage().isEmpty()) {
            String first = product.getImage().get(0);
            if (first != null && (first.startsWith("http://") || first.startsWith("https://"))) {
                return first;
            }
        }
        String lower = categoryName != null ? categoryName.toLowerCase(Locale.ROOT) : "";
        if (lower.contains("terno")) {
            return "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=800&auto=format&fit=crop";
        }
        if (lower.contains("zapato")) {
            return "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?q=80&w=800&auto=format&fit=crop";
        }
        return "https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800&auto=format&fit=crop";
    }

    private Long resolveBranchId(Long requestedStoreId) {
        if (requestedStoreId != null && branchRepository.existsById(requestedStoreId)) {
            return requestedStoreId;
        }
        return branchRepository.findAll().stream().findFirst()
                .map(Branch::getId)
                .orElseThrow(() -> new ResourceNotFoundException("No hay sucursales registradas en la BD."));
    }

    private Long resolveClientId(Long requestedCustomerId) {
        if (requestedCustomerId != null && clientRepository.existsById(requestedCustomerId)) {
            return requestedCustomerId;
        }
        return clientRepository.findAll().stream().findFirst()
                .map(Client::getId)
                .orElseThrow(() -> new ResourceNotFoundException("No hay clientes registrados en la BD."));
    }

    private Long resolveDefaultUserId() {
        return userRepository.findAll().stream().findFirst()
                .map(User::getId)
                .orElseThrow(() -> new ResourceNotFoundException("No hay usuarios responsables registrados en la BD."));
    }

    private LocalDateTime parseDateTime(String raw, LocalDateTime fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            if (raw.length() == 10) {
                return LocalDate.parse(raw).atTime(12, 0);
            }
            return LocalDateTime.parse(raw);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private String asString(Object val) {
        return val != null ? String.valueOf(val).trim() : null;
    }

    private Long asLong(Object val) {
        if (val == null) {
            return null;
        }
        if (val instanceof Number n) {
            return n.longValue();
        }
        try {
            return Long.parseLong(String.valueOf(val).trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private BigDecimal asBigDecimal(Object val, BigDecimal fallback) {
        if (val == null) {
            return fallback;
        }
        if (val instanceof BigDecimal bd) {
            return bd;
        }
        if (val instanceof Number n) {
            return BigDecimal.valueOf(n.doubleValue());
        }
        try {
            return new BigDecimal(String.valueOf(val).trim());
        } catch (Exception ex) {
            return fallback;
        }
    }

    private double asDouble(Object val) {
        if (val == null) {
            return 0.0;
        }
        if (val instanceof Number n) {
            return n.doubleValue();
        }
        try {
            return Double.parseDouble(String.valueOf(val).trim());
        } catch (Exception ex) {
            return 0.0;
        }
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> asListOfMaps(Object val) {
        if (!(val instanceof List<?> list)) {
            return List.of();
        }
        List<Map<String, Object>> result = new ArrayList<>();
        for (Object elem : list) {
            if (elem instanceof Map<?, ?> m) {
                Map<String, Object> converted = new LinkedHashMap<>();
                for (Map.Entry<?, ?> e : m.entrySet()) {
                    if (e.getKey() != null) {
                        converted.put(String.valueOf(e.getKey()), e.getValue());
                    }
                }
                result.add(converted);
            }
        }
        return result;
    }

    private String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c;
            }
        }
        return "";
    }

    private LocalDate parseLocalDate(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(raw.length() > 10 ? raw.substring(0, 10) : raw);
        } catch (Exception ex) {
            return null;
        }
    }

    private String sanitizeImageDataUrl(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("data:image/") && trimmed.length() <= 250_000) {
            return trimmed;
        }
        return null;
    }

    private List<String> extractValidPhotos(Object rawVal) {
        if (!(rawVal instanceof List<?> list)) {
            return List.of();
        }
        List<String> valid = new ArrayList<>();
        for (Object elem : list) {
            if (elem instanceof String str) {
                String clean = sanitizeImageDataUrl(str);
                if (clean != null) {
                    valid.add(clean);
                    if (valid.size() >= 4) {
                        break;
                    }
                }
            }
        }
        return valid;
    }

    private List<String> parsePhotosJson(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            List<String> parsed = objectMapper.readValue(json, new TypeReference<>() {});
            return parsed != null ? parsed : List.of();
        } catch (Exception ex) {
            return List.of();
        }
    }
}
