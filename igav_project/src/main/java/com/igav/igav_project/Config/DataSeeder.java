package com.igav.igav_project.Config;

import com.igav.igav_project.Model.Entity.Catalog.Brand.Brand;
import com.igav.igav_project.Model.Entity.Catalog.Brand.Model.Model;
import com.igav.igav_project.Model.Entity.Catalog.Category.Category;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;

@Component
public class DataSeeder implements CommandLineRunner {

    private final TenantRepository tenantRepository;
    private final BrandRepository brandRepository;
    private final ModelRepository modelRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository productVariantRepository;

    public DataSeeder(
            TenantRepository tenantRepository,
            BrandRepository brandRepository,
            ModelRepository modelRepository,
            CategoryRepository categoryRepository,
            ProductRepository productRepository,
            ProductVariantRepository productVariantRepository) {
        this.tenantRepository = tenantRepository;
        this.brandRepository = brandRepository;
        this.modelRepository = modelRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.productVariantRepository = productVariantRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        if (tenantRepository.count() > 0) {
            return;
        }

        Tenant tenant = createTenant();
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

        List<ProductVariant> variants = createProductVariants(products, tenant);
        productVariantRepository.saveAll(variants);

        System.out.println("Data seeding completed successfully!");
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
