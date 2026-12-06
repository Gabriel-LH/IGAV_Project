package com.igav.igav_project.Config;

import com.igav.igav_project.Model.Entity.Catalog.Brand.Brand;
import com.igav.igav_project.Model.Entity.Catalog.Brand.Model.Model;
import com.igav.igav_project.Model.Entity.Catalog.Category.Category;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Client.ClientStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryCondition;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.Organization.Branch.BranchStatus;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantStatus;
import com.igav.igav_project.Model.Entity.User.GlobalRole;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.Email;
import com.igav.igav_project.Model.Shared.ValueObjects.NombrePersona;
import com.igav.igav_project.Model.Shared.ValueObjects.Telefono;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Component
public class DataSeeder implements CommandLineRunner {

    private final TenantRepository tenantRepository;
    private final BrandRepository brandRepository;
    private final ModelRepository modelRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository productVariantRepository;
    private final BranchRepository branchRepository;
    private final UserRepository userRepository;
    private final ClientRepository clientRepository;
    private final InventoryRepository inventoryRepository;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(
            TenantRepository tenantRepository,
            BrandRepository brandRepository,
            ModelRepository modelRepository,
            CategoryRepository categoryRepository,
            ProductRepository productRepository,
            ProductVariantRepository productVariantRepository,
            BranchRepository branchRepository,
            UserRepository userRepository,
            ClientRepository clientRepository,
            InventoryRepository inventoryRepository,
            PasswordEncoder passwordEncoder) {
        this.tenantRepository = tenantRepository;
        this.brandRepository = brandRepository;
        this.modelRepository = modelRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.productVariantRepository = productVariantRepository;
        this.branchRepository = branchRepository;
        this.userRepository = userRepository;
        this.clientRepository = clientRepository;
        this.inventoryRepository = inventoryRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        Tenant tenant;
        List<ProductVariant> variants;

        if (tenantRepository.count() > 0) {
            tenant = tenantRepository.findAll().get(0);
            variants = productVariantRepository.findAll();
        } else {
            tenant = createTenant();
            tenant = tenantRepository.save(tenant);

            List<Category> categories = createCategories();
            categories = categoryRepository.saveAll(categories);

            List<Brand> brands = createBrands(tenant);
            brands = brandRepository.saveAll(brands);

            List<Model> models = createModels(brands);
            models = modelRepository.saveAll(models);

            Map<String, Category> categoryMap = new HashMap<>();
            for (Category cat : categories) {
                categoryMap.put(cat.getNombre(), cat);
            }

            Map<String, Model> modelMap = new HashMap<>();
            for (Model model : models) {
                modelMap.put(model.getName() + "-" + model.getBrand().getName(), model);
            }

            List<Product> products = createProducts(categoryMap, modelMap);
            products = productRepository.saveAll(products);

            variants = productVariantRepository.saveAll(createProductVariants(products, tenant));
        }

        List<Branch> branches = branchRepository.count() == 0
                ? branchRepository.saveAll(createBranches(tenant))
                : branchRepository.findAll();

        if (!branches.isEmpty()) {
            Branch primaryBranch = branches.get(0);
            Branch secondaryBranch = branches.size() > 1 ? branches.get(1) : primaryBranch;

            if (userRepository.count() == 0) {
                userRepository.saveAll(createUsers(primaryBranch, secondaryBranch));
            } else {
                backfillExistingUsers();
            }
            if (clientRepository.count() == 0) {
                clientRepository.saveAll(createClients(tenant));
            }
            if (inventoryRepository.count() == 0 && !variants.isEmpty()) {
                inventoryRepository.saveAll(createInventoryItems(tenant, primaryBranch, variants));
            }
            backfillLegacyProductImages();
            seedExpandedCatalog(tenant, primaryBranch);
        }

        System.out.println("Data seeding completed successfully!");
    }

    private List<Branch> createBranches(Tenant tenant) {
        return List.of(
                Branch.builder()
                        .tenant(tenant)
                        .code("TENANT-001-SAN-ISIDRO")
                        .name("Sede Central - San Isidro")
                        .address(new Address("Av. Conquistadores 780", "San Isidro", "Lima", "Perú", "15073", "Salón Principal", "15073"))
                        .telefono(new Telefono("+51987654321"))
                        .email(new Email("sanisidro@igav.pe"))
                        .timezone("America/Lima")
                        .isPrimary(true)
                        .status(BranchStatus.ACTIVO)
                        .auditMetadata(AuditMetadata.create("system"))
                        .build(),
                Branch.builder()
                        .tenant(tenant)
                        .code("TENANT-002-SURCO")
                        .name("Sede Jockey - Santiago de Surco")
                        .address(new Address("Av. Javier Prado Este 4200", "Surco", "Lima", "Perú", "15023", "Boulevard", "15023"))
                        .telefono(new Telefono("+51912345678"))
                        .email(new Email("surco@igav.pe"))
                        .timezone("America/Lima")
                        .isPrimary(false)
                        .status(BranchStatus.ACTIVO)
                        .auditMetadata(AuditMetadata.create("system"))
                        .build(),
                Branch.builder()
                        .tenant(tenant)
                        .code("TENANT-003-AREQUIPA")
                        .name("Sede Cayma - Arequipa")
                        .address(new Address("Av. Ejercito 1020", "Cayma", "Arequipa", "Perú", "04017", "Centro Comercial", "04017"))
                        .telefono(new Telefono("+51954123789"))
                        .email(new Email("arequipa@igav.pe"))
                        .timezone("America/Lima")
                        .isPrimary(false)
                        .status(BranchStatus.ACTIVO)
                        .auditMetadata(AuditMetadata.create("system"))
                        .build()
        );
    }

    private List<User> createUsers(Branch primaryBranch, Branch secondaryBranch) {
        String defaultHash = passwordEncoder.encode("admin123");

        User admin = User.create(
                "Admin SaaS",
                "Root",
                new Email("admin.saas@igav.pe"),
                new DocumentoIdentidad(TipoDocumento.DNI, "70000001"),
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200",
                new Telefono("+51999111001"),
                GlobalRole.SUPER_ADMIN,
                new Address("Av. Conquistadores 780", "San Isidro", "Lima", "Perú", "15073", "Oficina", "15073"),
                "system");
        admin.setUsername("admin.saas");
        admin.setUiRole("SUPER_ADMIN");
        admin.setPasswordHash(defaultHash);
        admin.setMustChangePassword(false);
        admin.verifyEmail("system");
        admin.setBranches(Set.of(primaryBranch));

        User seller = User.create(
                "Gabriel",
                "Vendedor",
                new Email("gabriel.vendedor@igav.pe"),
                new DocumentoIdentidad(TipoDocumento.DNI, "70000002"),
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=200",
                new Telefono("+51999111002"),
                GlobalRole.USER,
                new Address("Av. Conquistadores 780", "San Isidro", "Lima", "Perú", "15073", "Salón", "15073"),
                "system");
        seller.setUsername("gabriel.vendedor");
        seller.setUiRole("VENDEDOR");
        seller.setPasswordHash(defaultHash);
        seller.setMustChangePassword(false);
        seller.verifyEmail("system");
        seller.setBranches(Set.of(primaryBranch));

        User laundry = User.create(
                "Patricia",
                "Morales",
                new Email("patricia.tintoreria@igav.pe"),
                new DocumentoIdentidad(TipoDocumento.DNI, "70000003"),
                "https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=200",
                new Telefono("+51999111003"),
                GlobalRole.USER,
                new Address("Av. Javier Prado Este 4200", "Surco", "Lima", "Perú", "15023", "Taller", "15023"),
                "system");
        laundry.setUsername("patricia.tintoreria");
        laundry.setUiRole("ENCARGADO_TINTORERIA");
        laundry.setPasswordHash(defaultHash);
        laundry.setMustChangePassword(false);
        laundry.verifyEmail("system");
        laundry.setBranches(Set.of(secondaryBranch));

        return List.of(admin, seller, laundry);
    }

    private void backfillExistingUsers() {
        String defaultHash = passwordEncoder.encode("admin123");
        List<User> updated = new ArrayList<>();
        for (User existing : userRepository.findAll()) {
            boolean dirty = false;
            if (existing.getPasswordHash() == null || existing.getPasswordHash().isBlank()) {
                existing.setPasswordHash(defaultHash);
                dirty = true;
            }
            if (existing.getUsername() == null || existing.getUsername().isBlank()) {
                String emailVal = existing.getEmail() != null ? existing.getEmail().email() : ("user" + existing.getId());
                String prefix = emailVal.contains("@") ? emailVal.substring(0, emailVal.indexOf('@')) : emailVal;
                existing.setUsername(prefix.toLowerCase(Locale.ROOT));
                dirty = true;
            }
            if (existing.getUiRole() == null || existing.getUiRole().isBlank()) {
                String emailLower = existing.getEmail() != null ? existing.getEmail().email().toLowerCase(Locale.ROOT) : "";
                if (existing.getGlobalRole() == GlobalRole.SUPER_ADMIN) {
                    existing.setUiRole("SUPER_ADMIN");
                } else if (emailLower.contains("tintoreria") || emailLower.contains("lavanderia")) {
                    existing.setUiRole("ENCARGADO_TINTORERIA");
                } else {
                    existing.setUiRole("VENDEDOR");
                }
                dirty = true;
            }
            if (existing.getMustChangePassword() == null) {
                existing.setMustChangePassword(false);
                dirty = true;
            }
            if (dirty) {
                updated.add(existing);
            }
        }
        if (!updated.isEmpty()) {
            userRepository.saveAll(updated);
        }
    }

    private List<Client> createClients(Tenant tenant) {
        String tenantId = tenant.getId().toString();
        return List.of(
                Client.builder()
                        .tenantId(tenantId)
                        .documentoIdentidad(new DocumentoIdentidad(TipoDocumento.DNI, "72839104"))
                        .nombrePersona(NombrePersona.natural("Mariana Sofia", "Valdivia Pastor"))
                        .email("marianavaldivia@gala.pe")
                        .telefono("+51981234567")
                        .clientStatus(ClientStatus.ACTIVE)
                        .address(new Address("Calle Los Cedros 340", "San Isidro", "Lima", "Perú", "15073", "Depto 401", "15073"))
                        .auditMetadata(AuditMetadata.create("system"))
                        .build(),
                Client.builder()
                        .tenantId(tenantId)
                        .documentoIdentidad(new DocumentoIdentidad(TipoDocumento.DNI, "45910283"))
                        .nombrePersona(NombrePersona.natural("Carlos Eduardo", "Mendoza Rivas"))
                        .email("carlos.mendoza@corp.pe")
                        .telefono("+51998765432")
                        .clientStatus(ClientStatus.ACTIVE)
                        .address(new Address("Av. El Sol 512", "Miraflores", "Lima", "Perú", "15074", "Casa", "15074"))
                        .auditMetadata(AuditMetadata.create("system"))
                        .build(),
                Client.builder()
                        .tenantId(tenantId)
                        .documentoIdentidad(new DocumentoIdentidad(TipoDocumento.DNI, "71029384"))
                        .nombrePersona(NombrePersona.natural("Fiorella Maria", "Bolognesi Vega"))
                        .email("fbolognesi@gmail.com")
                        .telefono("+51977112233")
                        .clientStatus(ClientStatus.ACTIVE)
                        .address(new Address("Jr. Batalla de Junin 145", "Barranco", "Lima", "Perú", "15063", "Casa", "15063"))
                        .auditMetadata(AuditMetadata.create("system"))
                        .build()
        );
    }

    private List<InventoryItem> createInventoryItems(
            Tenant tenant,
            Branch branch,
            List<ProductVariant> variants
    ) {
        List<ProductVariant> selected = new ArrayList<>();
        Set<Long> seenProducts = new HashSet<>();
        for (ProductVariant v : variants) {
            if (v.getProduct() != null && seenProducts.add(v.getProduct().getId())) {
                selected.add(v);
                if (selected.size() == 5) {
                    break;
                }
            }
        }
        for (ProductVariant v : variants) {
            if (selected.size() >= 5) {
                break;
            }
            if (!selected.contains(v)) {
                selected.add(v);
            }
        }

        List<InventoryItem> items = new ArrayList<>();
        for (int i = 0; i < selected.size(); i++) {
            ProductVariant variant = selected.get(i);
            items.add(InventoryItem.builder()
                    .tenant(tenant)
                    .branch(branch)
                    .productVariant(variant)
                    .serialCode(String.format("SKU-GAL-%03d", i + 1))
                    .isForRent(true)
                    .isForSale(false)
                    .usageCount(2)
                    .lastMaintance(LocalDate.now())
                    .inventoryCondition(InventoryCondition.Nuevo)
                    .inventoryStatus(InventoryStatus.Disponible)
                    .build());
        }
        return items;
    }

    private Tenant createTenant() {
        return Tenant.builder()
            .nombre("Tienda de Alquiler de Ropa")
            .slug("alquiler-ropa")
            .ownerId("owner-123")
            .razonSocial("Tienda S.A.C.")
            .documentoIdentidad(new DocumentoIdentidad(TipoDocumento.RUC, "20123456789"))
            .tenantConfig("{}")
            .tenantStatus(TenantStatus.ACTIVO)
            .auditMetadata(AuditMetadata.create("system"))
            .build();
    }

    private List<Category> createCategories() {
        List<Category> categories = new ArrayList<>();

        categories.add(Category.builder()
                .nombre("Vestidos")
                .description("Vestidos para eventos especiales y ocasiones formales")
                .level(1)
                .path("/vestidos")
                .slug("vestidos")
                .order(1)
                .isActive(true)
                .showInPos(true)
                .showInEcommerce(true)
                .productCount(0)
                .totalProductCount(0)
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        categories.add(Category.builder()
                .nombre("Ternos")
                .description("Ternos formales para caballeros")
                .level(1)
                .path("/ternos")
                .slug("ternos")
                .order(2)
                .isActive(true)
                .showInPos(true)
                .showInEcommerce(true)
                .productCount(0)
                .totalProductCount(0)
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        categories.add(Category.builder()
                .nombre("Zapatos")
                .description("Zapatos de vestir y casuales para alquiler")
                .level(1)
                .path("/zapatos")
                .slug("zapatos")
                .order(3)
                .isActive(true)
                .showInPos(true)
                .showInEcommerce(true)
                .productCount(0)
                .totalProductCount(0)
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        categories.add(Category.builder()
                .nombre("Accesorios")
                .description("Accesorios complementarios para eventos")
                .level(1)
                .path("/accesorios")
                .slug("accesorios")
                .order(4)
                .isActive(true)
                .showInPos(true)
                .showInEcommerce(true)
                .productCount(0)
                .totalProductCount(0)
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        return categories;
    }

    private List<Brand> createBrands(Tenant tenant) {
        List<Brand> brands = new ArrayList<>();

        brands.add(Brand.builder()
                .tenant(tenant)
                .name("Gucci")
                .slug("gucci")
                .description("Marca de lujo italiana")
                .image("/images/brands/gucci.png")
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        brands.add(Brand.builder()
                .tenant(tenant)
                .name("Prada")
                .slug("prada")
                .description("Casa de moda italiana de alta costura")
                .image("/images/brands/prada.png")
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        brands.add(Brand.builder()
                .tenant(tenant)
                .name("Hugo Boss")
                .slug("hugo-boss")
                .description("Marca de moda alemana")
                .image("/images/brands/hugo-boss.png")
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        brands.add(Brand.builder()
                .tenant(tenant)
                .name("Jimmy Choo")
                .slug("jimmy-choo")
                .description("Marca de calzado de lujo")
                .image("/images/brands/jimmy-choo.png")
                .auditMetadata(AuditMetadata.create("system"))
                .build());

        return brands;
    }

    private List<Model> createModels(List<Brand> brands) {
        List<Model> models = new ArrayList<>();

        for (Brand brand : brands) {
            String modelName = switch (brand.getName()) {
                case "Gucci" -> "Colección Gala 2024";
                case "Prada" -> "Línea Elegante";
                case "Hugo Boss" -> "Executive Series";
                case "Jimmy Choo" -> "Premium Collection";
                default -> "Classic Line";
            };

            models.add(Model.builder()
                    .brand(brand)
                    .name(modelName)
                    .slug(modelName.toLowerCase().replace(" ", "-"))
                    .description("Modelo exclusivo de " + brand.getName() + " para alquiler")
                    .Year(2024)
                    .isActive(true)
                    .auditMetadata(AuditMetadata.create("system"))
                    .build());
        }

        return models;
    }

    private List<Product> createProducts(Map<String, Category> categoryMap, Map<String, Model> modelMap) {
        List<Product> products = new ArrayList<>();

        Category vestidos = categoryMap.get("Vestidos");
        Category ternos = categoryMap.get("Ternos");
        Category zapatos = categoryMap.get("Zapatos");

        Model gucciModel = modelMap.get("Colección Gala 2024-Gucci");
        Model pradaModel = modelMap.get("Línea Elegante-Prada");
        Model hugoBossModel = modelMap.get("Executive Series-Hugo Boss");
        Model jimmyChooModel = modelMap.get("Premium Collection-Jimmy Choo");

        if (gucciModel != null && vestidos != null) {
            products.add(Product.builder()
                    .nombre("Vestido de Noche Gucci")
                    .baseSku("VD-GUCCI-001")
                    .model(gucciModel)
                    .category(vestidos)
                    .description("Elegante vestido de noche de la colección Gala 2024")
                    .isSerial(false)
                    .isRent(true)
                    .isSellable(false)
                    .isDeleted(false)
                    .image(Arrays.asList("/images/products/vestido-gucci-1.jpg", "/images/products/vestido-gucci-2.jpg"))
                    .build());
        }

        if (pradaModel != null && vestidos != null) {
            products.add(Product.builder()
                    .nombre("Vestido Cocktail Prada")
                    .baseSku("VD-PRADA-001")
                    .model(pradaModel)
                    .category(vestidos)
                    .description("Vestido cocktail perfecto para eventos sociales")
                    .isSerial(false)
                    .isRent(true)
                    .isSellable(false)
                    .isDeleted(false)
                    .image(Arrays.asList("/images/products/vestido-prada-1.jpg"))
                    .build());
        }

        if (hugoBossModel != null && ternos != null) {
            products.add(Product.builder()
                    .nombre("Terno Hugo Boss Classic")
                    .baseSku("TN-HB-001")
                    .model(hugoBossModel)
                    .category(ternos)
                    .description("Terno clásico de corte italiano para caballeros")
                    .isSerial(false)
                    .isRent(true)
                    .isSellable(false)
                    .isDeleted(false)
                    .image(Arrays.asList("/images/products/terno-hb-1.jpg", "/images/products/terno-hb-2.jpg"))
                    .build());
        }

        if (jimmyChooModel != null && zapatos != null) {
            products.add(Product.builder()
                    .nombre("Zapatos de Vestir Jimmy Choo")
                    .baseSku("ZP-JC-001")
                    .model(jimmyChooModel)
                    .category(zapatos)
                    .description("Elegantes zapatos de vestir para caballeros")
                    .isSerial(false)
                    .isRent(true)
                    .isSellable(false)
                    .isDeleted(false)
                    .image(Arrays.asList("/images/products/zapatos-jc-1.jpg"))
                    .build());
        }

        if (jimmyChooModel != null && vestidos != null) {
            products.add(Product.builder()
                    .nombre("Tacones Jimmy Choo")
                    .baseSku("TC-JC-001")
                    .model(jimmyChooModel)
                    .category(vestidos)
                    .description("Tacones elegantes para complementar tu vestido")
                    .isSerial(false)
                    .isRent(true)
                    .isSellable(false)
                    .isDeleted(false)
                    .image(Arrays.asList("/images/products/tacones-jc-1.jpg"))
                    .build());
        }

        return products;
    }

    private List<ProductVariant> createProductVariants(List<Product> products, Tenant tenant) {
        List<ProductVariant> variants = new ArrayList<>();

        for (Product product : products) {
            String[] tallas;
            String[] colores;

            if (product.getNombre().contains("Vestido")) {
                tallas = new String[]{"S", "M", "L", "XL"};
                colores = new String[]{"Negro", "Rojo", "Azul", "Blanco"};
            } else if (product.getNombre().contains("Terno")) {
                tallas = new String[]{"38", "40", "42", "44", "46"};
                colores = new String[]{"Negro", "Gris", "Azul Marino"};
            } else {
                tallas = new String[]{"38", "39", "40", "41", "42", "43"};
                colores = new String[]{"Negro", "Café"};
            }

            for (String talla : tallas) {
                for (String color : colores) {
                    Map<String, String> attributes = new HashMap<>();
                    attributes.put("talla", talla);
                    attributes.put("color", color);

                    BigDecimal priceRent = product.getNombre().contains("Vestido") 
                            ? new BigDecimal("150.00") 
                            : product.getNombre().contains("Terno") 
                            ? new BigDecimal("200.00") 
                            : new BigDecimal("50.00");

                    variants.add(ProductVariant.builder()
                            .tenantId(tenant.getId())
                            .product(product)
                            .variantCode(product.getBaseSku() + "-" + talla + "-" + color.substring(0, 3).toUpperCase())
                            .barcode("BAR-" + product.getBaseSku() + "-" + talla + "-" + color.substring(0, 3).toUpperCase())
                            .attributes(attributes)
                            .priceSell(priceRent.multiply(new BigDecimal("3")))
                            .priceRent(priceRent)
                            .rentUnit("dia")
                            .isActive(true)
                            .purchasePrice(priceRent.multiply(new BigDecimal("1.5")))
                            .auditMetadata(AuditMetadata.create("system"))
                            .variantSignature(talla + "-" + color)
                            .imageUrl(new ArrayList<>())
                            .build());
                }
            }
        }

        return variants;
    }

    private void backfillLegacyProductImages() {
        Map<String, String> legacyImages = Map.of(
                "VD-GUCCI-001", "https://images.unsplash.com/photo-1562137369-1a1a0bc66744?q=80&w=800&auto=format&fit=crop",
                "VD-PRADA-001", "https://images.unsplash.com/photo-1518895949257-7621c3c786d7?q=80&w=800&auto=format&fit=crop",
                "TN-HB-001", "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=800&auto=format&fit=crop",
                "ZP-JC-001", "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?q=80&w=800&auto=format&fit=crop",
                "TC-JC-001", "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?q=80&w=800&auto=format&fit=crop"
        );

        List<Product> updated = new ArrayList<>();
        for (Product product : productRepository.findAll()) {
            String targetUrl = legacyImages.get(product.getBaseSku());
            if (targetUrl == null) {
                continue;
            }
            List<String> currentImages = product.getImage();
            String first = (currentImages != null && !currentImages.isEmpty()) ? currentImages.get(0) : null;
            if (first == null || (!first.startsWith("http://") && !first.startsWith("https://"))) {
                product.setImage(new ArrayList<>(List.of(targetUrl)));
                updated.add(product);
            }
        }
        if (!updated.isEmpty()) {
            productRepository.saveAll(updated);
        }
    }

    private void seedExpandedCatalog(Tenant tenant, Branch primaryBranch) {
        Map<String, Category> categoryByName = ensureCatalogCategories();
        Map<String, Model> modelByBrandName = ensureCatalogBrandsAndModels(tenant);

        List<CatalogGarmentSeed> specs = List.of(
                new CatalogGarmentSeed("SKU-GAL-006", "GAL-VAL-006", "Vestido de Gala Esmeralda Imperial",
                        "Vestidos de Gala", "Valentino", "S", "Verde Esmeralda",
                        new BigDecimal("320.00"), new BigDecimal("1650.00"),
                        "Vestido largo en seda satinada esmeralda con escote drapeado y caída fluida para galas de etiqueta.",
                        "https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 3),
                new CatalogGarmentSeed("SKU-GAL-007", "GAL-VAL-007", "Vestido de Noche Rubí Valentino",
                        "Vestidos de Gala", "Valentino", "M", "Rojo Rubí",
                        new BigDecimal("340.00"), new BigDecimal("1780.00"),
                        "Diseño de alta costura en crepé rojo rubí con abertura lateral y espalda escotada.",
                        "https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 4),
                new CatalogGarmentSeed("SKU-GAL-008", "GAL-CH-008", "Vestido de Terciopelo Borgoña Real",
                        "Vestidos de Gala", "Carolina Herrera", "L", "Borgoña",
                        new BigDecimal("290.00"), new BigDecimal("1450.00"),
                        "Terciopelo italiano borgoña de manga larga con silueta estilizada ideal para recepciones nocturnas.",
                        "https://images.unsplash.com/photo-1596783074918-c84cb06531ca?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.EnLavanderia, 5),
                new CatalogGarmentSeed("SKU-GAL-009", "GAL-DIOR-009", "Vestido de Gala Negro Atelier",
                        "Vestidos de Gala", "Dior", "XS", "Negro Ónix",
                        new BigDecimal("310.00"), new BigDecimal("1590.00"),
                        "Vestido negro de etiqueta con bustier estructurado y falda de gasa plisada de movimiento ligero.",
                        "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 12),
                new CatalogGarmentSeed("SKU-GAL-010", "GAL-CH-010", "Vestido de Noche Champán Dorado",
                        "Vestidos de Gala", "Carolina Herrera", "M", "Champán",
                        new BigDecimal("360.00"), new BigDecimal("1920.00"),
                        "Confección en tul bordado tono champán con destellos dorados y cinturón fino de satén.",
                        "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-011", "TER-ARM-011", "Esmoquin Negro Solapa Satén Armani",
                        "Ternos de Gala", "Armani", "L", "Negro",
                        new BigDecimal("280.00"), new BigDecimal("1490.00"),
                        "Esmoquin de lana fría virgen con solapa pico en satén negro, fajín y corbatín incluidos.",
                        "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 3),
                new CatalogGarmentSeed("SKU-GAL-012", "TER-ARM-012", "Terno de Novio Azul Medianoche Slim",
                        "Ternos de Gala", "Armani", "M", "Azul Medianoche",
                        new BigDecimal("260.00"), new BigDecimal("1350.00"),
                        "Conjunto de tres piezas (saco, chaleco y pantalón) en lana italiana azul medianoche corte slim.",
                        "https://images.unsplash.com/photo-1617127365659-c47fa864d8bc?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-013", "TER-HB-013", "Terno Clásico Grafito Ejecutivo",
                        "Ternos de Gala", "Hugo Boss", "XL", "Gris Grafito",
                        new BigDecimal("230.00"), new BigDecimal("1180.00"),
                        "Terno entallado gris grafito con forro transpirable, ideal para matrimonios de día y ceremonia civil.",
                        "https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.EnLavanderia, 6),
                new CatalogGarmentSeed("SKU-GAL-014", "TER-DIOR-014", "Esmoquin de Novio Blanco Marfil",
                        "Ternos de Gala", "Dior", "L", "Marfil",
                        new BigDecimal("310.00"), new BigDecimal("1620.00"),
                        "Saco esmoquin marfil con solapa chal en contraste negro y pantalón de gala con galón lateral.",
                        "https://images.unsplash.com/photo-1598808503746-f34c53b9323e?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 1),
                new CatalogGarmentSeed("SKU-GAL-015", "COC-PRD-015", "Vestido Cóctel Marfil Plisado",
                        "Vestidos", "Prada", "S", "Marfil",
                        new BigDecimal("195.00"), new BigDecimal("890.00"),
                        "Vestido midi color marfil con falda plisada y escote asimétrico para cócteles y bodas civiles.",
                        "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 3),
                new CatalogGarmentSeed("SKU-GAL-016", "SAC-GUC-016", "Saco de Terciopelo Vino Etiqueta",
                        "Sacos y Trajes", "Gucci", "M", "Vino Tinto",
                        new BigDecimal("210.00"), new BigDecimal("980.00"),
                        "Blazer de terciopelo vino con solapa negra satinada, perfecto para eventos cóctel y cenas de gala.",
                        "https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 4),
                new CatalogGarmentSeed("SKU-GAL-017", "COC-CH-017", "Vestido Cóctel Rosa Satinado",
                        "Vestidos", "Carolina Herrera", "M", "Rosa Palo",
                        new BigDecimal("185.00"), new BigDecimal("840.00"),
                        "Vestido midi en satén rosa palo con cintura entallada y caída ligera para recepciones de tarde.",
                        "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-018", "GAL-VAL-018", "Vestido Sirena Azul Zafiro",
                        "Vestidos de Gala", "Valentino", "S", "Azul Zafiro",
                        new BigDecimal("330.00"), new BigDecimal("1720.00"),
                        "Corte sirena estilizado en crepé azul zafiro con cola sutil y apliques brillantes en hombros.",
                        "https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 13),
                new CatalogGarmentSeed("SKU-GAL-019", "ZAP-JC-019", "Zapatos Oxford Charol Negro Gala",
                        "Zapatos", "Jimmy Choo", "MEDIDA_CUSTOM", "Negro Charol",
                        new BigDecimal("85.00"), new BigDecimal("420.00"),
                        "Calzado Oxford en cuero charol italiano con suela cosida, ideal para esmoquin y terno de etiqueta.",
                        "https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 4),
                new CatalogGarmentSeed("SKU-GAL-020", "ACC-SWA-020", "Juego de Joyería Cristal & Clutch Dorado",
                        "Accesorios de Gala", "Swarovski", "MEDIDA_CUSTOM", "Dorado Cristal",
                        new BigDecimal("95.00"), new BigDecimal("460.00"),
                        "Set de collar y aretes en cristal facetado acompañados de cartera clutch metálica dorada.",
                        "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-021", "ZAP-JC-021", "Tacones Stiletto Dorados Gala",
                        "Zapatos", "Jimmy Choo", "MEDIDA_CUSTOM", "Dorado",
                        new BigDecimal("90.00"), new BigDecimal("440.00"),
                        "Tacones stiletto metálicos dorados con pulsera fina al tobillo, ideales para vestidos largos y cóctel.",
                        "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-022", "ACC-CH-022", "Estola de Seda Champán Gala",
                        "Accesorios de Gala", "Carolina Herrera", "MEDIDA_CUSTOM", "Champán",
                        new BigDecimal("70.00"), new BigDecimal("320.00"),
                        "Estola ligera en seda satinada tono champán para cubrir hombros en recepciones nocturnas.",
                        "https://images.unsplash.com/photo-1549062572-544a64fb0c56?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 1),
                new CatalogGarmentSeed("SKU-GAL-023", "ACC-DIOR-023", "Clutch Terciopelo Negro con Pedrería",
                        "Accesorios de Gala", "Dior", "MEDIDA_CUSTOM", "Negro",
                        new BigDecimal("75.00"), new BigDecimal("360.00"),
                        "Cartera de mano rígida en terciopelo negro con broche de pedrería y cadena oculta dorada.",
                        "https://images.unsplash.com/photo-1584917865442-de89df76afd3?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 3),
                new CatalogGarmentSeed("SKU-GAL-024", "ACC-ARM-024", "Set Corbatín y Pañuelo de Seda Negro",
                        "Accesorios de Gala", "Armani", "MEDIDA_CUSTOM", "Negro",
                        new BigDecimal("45.00"), new BigDecimal("210.00"),
                        "Corbatín de seda italiana y pañuelo de bolsillo coordinado para esmoquin y terno de etiqueta.",
                        "https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2),
                new CatalogGarmentSeed("SKU-GAL-025", "ACC-HB-025", "Mancuernillas Plata & Ónix Etiqueta",
                        "Accesorios de Gala", "Hugo Boss", "MEDIDA_CUSTOM", "Plata Ónix",
                        new BigDecimal("40.00"), new BigDecimal("190.00"),
                        "Gemelos de acero rodinado con incrustación de ónix negro para camisas de puño francés.",
                        "https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 1),
                new CatalogGarmentSeed("SKU-GAL-026", "SAC-ARM-026", "Chaleco de Gala Marfil Entallado",
                        "Sacos y Trajes", "Armani", "M", "Marfil",
                        new BigDecimal("85.00"), new BigDecimal("390.00"),
                        "Chaleco cruzado tono marfil con espalda satinada ajustable, ideal para novios y esmoquin.",
                        "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?q=80&w=800&auto=format&fit=crop",
                        InventoryStatus.Disponible, 2)
        );

        for (CatalogGarmentSeed spec : specs) {
            if (inventoryRepository.findBySerialCode(spec.serialCode()).isPresent()) {
                continue;
            }

            Category category = categoryByName.get(spec.categoryName().toLowerCase(Locale.ROOT));
            Model model = modelByBrandName.get(spec.brandName().toLowerCase(Locale.ROOT));
            if (category == null || model == null) {
                continue;
            }

            Product product = productRepository.save(Product.builder()
                    .nombre(spec.nombre())
                    .baseSku(spec.baseSku())
                    .model(model)
                    .category(category)
                    .description(spec.description())
                    .isSerial(true)
                    .isRent(true)
                    .isSellable(true)
                    .isDeleted(false)
                    .image(new ArrayList<>(List.of(spec.imageUrl())))
                    .build());

            Map<String, String> attributes = new HashMap<>();
            attributes.put("talla", spec.talla());
            attributes.put("color", spec.color());

            ProductVariant variant = productVariantRepository.save(ProductVariant.builder()
                    .tenantId(tenant.getId())
                    .product(product)
                    .variantCode(spec.baseSku() + "-V1")
                    .barcode("BAR-" + spec.baseSku() + "-" + spec.talla())
                    .attributes(attributes)
                    .priceRent(spec.priceRent())
                    .priceSell(spec.priceSell())
                    .purchasePrice(spec.priceRent().multiply(new BigDecimal("1.5")))
                    .rentUnit("DIA")
                    .isActive(true)
                    .auditMetadata(AuditMetadata.create("system"))
                    .variantSignature(spec.talla() + "-" + spec.color())
                    .imageUrl(new ArrayList<>(List.of(spec.imageUrl())))
                    .build());

            InventoryItem.InventoryItemBuilder itemBuilder = InventoryItem.builder()
                    .tenant(tenant)
                    .branch(primaryBranch)
                    .productVariant(variant)
                    .serialCode(spec.serialCode())
                    .isForRent(true)
                    .isForSale(true)
                    .usageCount(spec.usageCount())
                    .lastMaintance(LocalDate.now().minusDays(2))
                    .inventoryCondition(spec.usageCount() >= 10 ? InventoryCondition.Usado : InventoryCondition.Nuevo)
                    .inventoryStatus(spec.status());

            if (spec.status() == InventoryStatus.EnLavanderia) {
                itemBuilder.availableAt(LocalDateTime.now().plusHours(20));
            }

            inventoryRepository.save(itemBuilder.build());
        }
    }

    private Map<String, Category> ensureCatalogCategories() {
        Map<String, Category> byName = new HashMap<>();
        for (Category existing : categoryRepository.findAll()) {
            if (existing.getNombre() != null) {
                byName.put(existing.getNombre().toLowerCase(Locale.ROOT), existing);
            }
        }

        List<String[]> requiredCategories = List.of(
                new String[]{"Vestidos", "Vestidos para eventos especiales y cóctel"},
                new String[]{"Ternos", "Ternos formales para caballeros"},
                new String[]{"Zapatos", "Calzado de etiqueta para alquiler"},
                new String[]{"Accesorios", "Accesorios complementarios para eventos"},
                new String[]{"Vestidos de Gala", "Vestidos largos de alta costura y gala nocturna"},
                new String[]{"Ternos de Gala", "Ternos entallados y esmóquines de etiqueta"},
                new String[]{"Sacos y Trajes", "Blazers de terciopelo y sacos formales"},
                new String[]{"Accesorios de Gala", "Joyería, tiaras y carteras de fiesta"}
        );

        int order = byName.size() + 1;
        for (String[] entry : requiredCategories) {
            String key = entry[0].toLowerCase(Locale.ROOT);
            if (!byName.containsKey(key)) {
                String slug = key.replace(" ", "-");
                Category saved = categoryRepository.save(Category.builder()
                        .nombre(entry[0])
                        .description(entry[1])
                        .level(1)
                        .path("/" + slug)
                        .slug(slug)
                        .order(order++)
                        .isActive(true)
                        .showInPos(true)
                        .showInEcommerce(true)
                        .productCount(0)
                        .totalProductCount(0)
                        .auditMetadata(AuditMetadata.create("system"))
                        .build());
                byName.put(key, saved);
            }
        }
        return byName;
    }

    private Map<String, Model> ensureCatalogBrandsAndModels(Tenant tenant) {
        Map<String, Brand> brandByName = new HashMap<>();
        for (Brand existing : brandRepository.findAll()) {
            if (existing.getName() != null) {
                brandByName.put(existing.getName().toLowerCase(Locale.ROOT), existing);
            }
        }

        Map<String, Model> modelByBrandName = new HashMap<>();
        for (Model existing : modelRepository.findAll()) {
            if (existing.getBrand() != null && existing.getBrand().getName() != null) {
                modelByBrandName.putIfAbsent(existing.getBrand().getName().toLowerCase(Locale.ROOT), existing);
            }
        }

        // Brand.name y Model.name tienen length = 20 en BD
        List<String[]> requiredBrands = List.of(
                new String[]{"Valentino", "valentino", "Casa de alta costura italiana", "Alta Costura 2026"},
                new String[]{"Armani", "armani", "Sastrería italiana de etiqueta", "Black Tie 2026"},
                new String[]{"Carolina Herrera", "carolina-herrera", "Moda femenina de gala y cóctel", "Gala Nocturna"},
                new String[]{"Dior", "dior", "Atelier francés de lujo y ceremonia", "Atelier Paris"},
                new String[]{"Swarovski", "swarovski", "Joyería fina y accesorios de cristal", "Brillo Real"},
                new String[]{"Jimmy Choo", "jimmy-choo", "Calzado de lujo para gala y ceremonia", "Premium 2026"},
                new String[]{"Hugo Boss", "hugo-boss", "Sastrería y accesorios ejecutivos", "Executive 2026"}
        );

        for (String[] entry : requiredBrands) {
            String brandKey = entry[0].toLowerCase(Locale.ROOT);
            Brand brand = brandByName.get(brandKey);
            if (brand == null) {
                brand = brandRepository.save(Brand.builder()
                        .tenant(tenant)
                        .name(entry[0])
                        .slug(entry[1])
                        .description(entry[2])
                        .image("/images/brands/" + entry[1] + ".png")
                        .auditMetadata(AuditMetadata.create("system"))
                        .build());
                brandByName.put(brandKey, brand);
            }
            if (!modelByBrandName.containsKey(brandKey)) {
                String modelName = entry[3];
                Model model = modelRepository.save(Model.builder()
                        .brand(brand)
                        .name(modelName)
                        .slug(modelName.toLowerCase(Locale.ROOT).replace(" ", "-"))
                        .description("Colección " + modelName + " de " + entry[0])
                        .Year(2026)
                        .isActive(true)
                        .auditMetadata(AuditMetadata.create("system"))
                        .build());
                modelByBrandName.put(brandKey, model);
            }
        }
        return modelByBrandName;
    }

    private record CatalogGarmentSeed(
            String serialCode,
            String baseSku,
            String nombre,
            String categoryName,
            String brandName,
            String talla,
            String color,
            BigDecimal priceRent,
            BigDecimal priceSell,
            String description,
            String imageUrl,
            InventoryStatus status,
            int usageCount
    ) {
    }
}
