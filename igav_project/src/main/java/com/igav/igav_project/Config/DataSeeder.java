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
}
