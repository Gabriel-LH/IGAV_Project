package com.igav.igav_project.Controller;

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
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalItem;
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
import com.igav.igav_project.Model.Shared.ValueObjects.Telefono;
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
            RentalResponseMapper rentalResponseMapper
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

    @PostMapping("/garments")
    @Transactional
    @Operation(summary = "Registrar prenda de gala (Frontend)", description = "Crea un nuevo producto, variante e item de inventario desde igav_frontend")
    public ResponseEntity<Map<String, Object>> createGarment(@RequestBody Map<String, Object> body) {
        String nombre = asString(body.get("nombre"));
        String codigoUnico = asString(body.get("codigoUnico"));
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("El nombre de la prenda es obligatorio.");
        }
        if (codigoUnico == null || codigoUnico.isBlank()) {
            throw new IllegalArgumentException("El código SKU de la prenda es obligatorio.");
        }
        if (inventoryRepository.findBySerialCode(codigoUnico).isPresent()) {
            throw new IllegalArgumentException("Ya existe una prenda registrada con el código: " + codigoUnico);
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
        List<String> images = (imageUrl != null && !imageUrl.isBlank()) ? List.of(imageUrl) : List.of();

        Product product = Product.builder()
                .nombre(nombre)
                .baseSku(codigoUnico)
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
                .variantCode(codigoUnico + "-V1")
                .barcode(codigoUnico)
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
                .serialCode(codigoUnico)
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
        BigDecimal totalGarantia = BigDecimal.ZERO;
        for (Map<String, Object> rawItem : rawItems) {
            Long garmentId = asLong(rawItem.get("garmentId"));
            BigDecimal precio = asBigDecimal(rawItem.get("precioAplicado"), null);
            BigDecimal garantia = asBigDecimal(rawItem.get("garantiaAplicada"), BigDecimal.ZERO);
            rentalItems.add(new RentalItemRequestDTO(garmentId, null, precio, null));
            totalGarantia = totalGarantia.add(garantia.max(BigDecimal.ZERO));
        }

        if (totalGarantia.signum() <= 0) {
            totalGarantia = new BigDecimal("100.00");
        }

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
                List.of(new GuaranteeRequestDTO("Dinero", totalGarantia.toPlainString(), "Garantia de alquiler"))
        );

        RentalResponseDTO createdDto = rentalService.createRental(createRequest);
        Rental persisted = rentalRepository.findById(createdDto.id())
                .orElseThrow(() -> new ResourceNotFoundException("Alquiler recién creado no encontrado: " + createdDto.id()));
        if (whatsAppGatewayService != null) {
            try {
                whatsAppGatewayService.sendOrderReceiptAsync(persisted, createdDto);
            } catch (Exception ignored) {
                // No interrumpir el registro del alquiler si WhatsApp falla
            }
        }
        return new ResponseEntity<>(toFrontendOrder(persisted, createdDto), HttpStatus.CREATED);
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

        List<Map<String, Object>> incidencias = asListOfMaps(body.get("incidencias"));
        Map<Long, Map<String, Object>> byGarment = new HashMap<>();
        for (Map<String, Object> inc : incidencias) {
            Long garmentId = asLong(inc.get("garmentId"));
            if (garmentId != null) {
                byGarment.put(garmentId, inc);
            }
        }

        List<RentalReturnItemRequestDTO> returnItems = new ArrayList<>();
        for (RentalItem rentalItem : rental.getRentalItems()) {
            Long inventoryItemId = rentalItem.getInventoryItem().getId();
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
        Rental persisted = rentalRepository.findById(orderId).orElse(rental);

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
        for (int i = 0; i < dtoItems.size(); i++) {
            RentalItemResponseDTO itemDto = dtoItems.get(i);
            BigDecimal itemPrice = i < rental.getRentalItems().size()
                    && rental.getRentalItems().get(i).getPriceAtMoment() != null
                    ? rental.getRentalItems().get(i).getPriceAtMoment()
                    : BigDecimal.ZERO;
            Map<String, Object> itemMap = new LinkedHashMap<>();
            itemMap.put("garmentId", itemDto.inventoryItemId());
            itemMap.put("garmentName", itemDto.productName());
            itemMap.put("garmentSku", itemDto.serialCode());
            itemMap.put("tipoItem", "ALQUILAR");
            itemMap.put("precioAplicado", itemPrice);
            itemMap.put("garantiaAplicada", itemDto.garantiaAplicada());
            orderItems.add(itemMap);
        }

        Map<String, Object> order = new LinkedHashMap<>();
        order.put("id", dto.id());
        order.put("codigoContrato", dto.codigoAlquiler());
        order.put("customerId", dto.clientId());
        order.put("clienteDocumento", doc);
        order.put("clienteNombreCompleto", dto.clienteNombreCompleto());
        order.put("clienteTelefono", phone);
        order.put("storeId", dto.branchId());
        order.put("tipo", "ALQUILAR");
        order.put("fechaEntregaAcordada", dto.fechaSalida() != null ? dto.fechaSalida().toString() : LocalDateTime.now().toString());
        order.put("fechaDevolucionAcordada", dto.fechaDevolucionPrevista() != null ? dto.fechaDevolucionPrevista().toString() : LocalDateTime.now().plusDays(3).toString());
        order.put("subtotal", dto.subtotal());
        order.put("montoGarantiaTotal", dto.garantiaTotal());
        order.put("descuentoGarantia", dto.garantiaAplicada());
        order.put("montoPenalizacion", dto.mora());
        order.put("montoTotal", dto.totalCargos());
        order.put("garantiaDevueltaNeta", dto.garantiaDevuelta());
        order.put("estado", mapRentalStatus(dto.status()));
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
            case Retirado, Vendido, VendidoPendienteEntrega -> "DADO_DE_BAJA";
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
}
