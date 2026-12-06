package com.igav.igav_project.Service;

import com.igav.igav_project.Model.Entity.Catalog.Category.Category;
import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Service.GarmentRecommendationService.GarmentArchetype;
import com.igav.igav_project.Service.GarmentRecommendationService.RecommendationResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Pruebas Unitarias - GarmentRecommendationService (Completa el Look)")
class GarmentRecommendationServiceTest {

    private GarmentRecommendationService service;

    @BeforeEach
    void setUp() {
        service = new GarmentRecommendationService();
    }

    @Test
    @DisplayName("Vestido seleccionado recomienda tacones, joyeria, clutch y estola disponibles en slots distintos")
    void dressRecommendsWomensComplementsAndExcludesMensAndUnavailable() {
        InventoryItem dress = item(1L, "SKU-GAL-006", "Vestido de Gala Esmeralda Imperial",
                "Vestidos de Gala", "Vestido largo para galas de etiqueta", "Verde Esmeralda",
                InventoryStatus.Disponible, 3);

        InventoryItem heels = item(2L, "SKU-GAL-021", "Tacones Stiletto Dorados Gala",
                "Zapatos", "Tacones stiletto dorados para vestidos", "Dorado",
                InventoryStatus.Disponible, 2);
        InventoryItem jewelry = item(3L, "SKU-GAL-020", "Juego de Joyería Cristal & Clutch Dorado",
                "Accesorios de Gala", "Set de collar y aretes", "Dorado Cristal",
                InventoryStatus.Disponible, 2);
        InventoryItem clutch = item(4L, "SKU-GAL-023", "Clutch Terciopelo Negro con Pedrería",
                "Accesorios de Gala", "Cartera de mano para gala", "Negro",
                InventoryStatus.Disponible, 3);
        InventoryItem stole = item(5L, "SKU-GAL-022", "Estola de Seda Champán Gala",
                "Accesorios de Gala", "Estola ligera para gala", "Champán",
                InventoryStatus.Disponible, 1);

        InventoryItem oxford = item(6L, "SKU-GAL-019", "Zapatos Oxford Charol Negro Gala",
                "Zapatos", "Calzado Oxford para esmoquin de caballero", "Negro Charol",
                InventoryStatus.Disponible, 4);
        InventoryItem bowtie = item(7L, "SKU-GAL-024", "Set Corbatín y Pañuelo de Seda Negro",
                "Accesorios de Gala", "Corbatín para esmoquin y terno", "Negro",
                InventoryStatus.Disponible, 2);
        InventoryItem laundryHeels = item(8L, "SKU-GAL-999", "Tacones Plateados Lavandería",
                "Zapatos", "Tacones en limpieza", "Plata",
                InventoryStatus.EnLavanderia, 1);

        List<InventoryItem> pool = List.of(dress, heels, jewelry, clutch, stole, oxford, bowtie, laundryHeels);
        List<RecommendationResult> results = service.recommend(List.of(dress), pool, 4);

        assertThat(results).hasSize(4);
        assertThat(results)
                .extracting(r -> r.item().getSerialCode())
                .containsExactlyInAnyOrder("SKU-GAL-021", "SKU-GAL-020", "SKU-GAL-023", "SKU-GAL-022")
                .doesNotContain("SKU-GAL-006", "SKU-GAL-019", "SKU-GAL-024", "SKU-GAL-999");

        assertThat(results)
                .extracting(RecommendationResult::complementCategory)
                .doesNotHaveDuplicates();

        assertThat(results).allSatisfy(r -> {
            assertThat(r.matchTag()).isNotBlank();
            assertThat(r.recommendationReason()).isNotBlank();
            assertThat(r.compatibilityScore()).isGreaterThan(0);
        });
    }

    @Test
    @DisplayName("Terno o esmoquin seleccionado recomienda Oxford, corbatin, mancuernillas y chaleco")
    void suitRecommendsMensComplementsAndExcludesWomensItems() {
        InventoryItem suit = item(10L, "SKU-GAL-011", "Esmoquin Negro Solapa Satén Armani",
                "Ternos de Gala", "Esmoquin de etiqueta", "Negro",
                InventoryStatus.Disponible, 3);

        InventoryItem oxford = item(11L, "SKU-GAL-019", "Zapatos Oxford Charol Negro Gala",
                "Zapatos", "Calzado Oxford para esmoquin", "Negro Charol",
                InventoryStatus.Disponible, 4);
        InventoryItem bowtie = item(12L, "SKU-GAL-024", "Set Corbatín y Pañuelo de Seda Negro",
                "Accesorios de Gala", "Corbatín de seda italiana", "Negro",
                InventoryStatus.Disponible, 2);
        InventoryItem cufflinks = item(13L, "SKU-GAL-025", "Mancuernillas Plata & Ónix Etiqueta",
                "Accesorios de Gala", "Gemelos para camisa", "Plata Ónix",
                InventoryStatus.Disponible, 1);
        InventoryItem vest = item(14L, "SKU-GAL-026", "Chaleco de Gala Marfil Entallado",
                "Sacos y Trajes", "Chaleco cruzado ideal para esmoquin", "Marfil",
                InventoryStatus.Disponible, 2);

        InventoryItem heels = item(15L, "SKU-GAL-021", "Tacones Stiletto Dorados Gala",
                "Zapatos", "Tacones de gala", "Dorado",
                InventoryStatus.Disponible, 2);
        InventoryItem stole = item(16L, "SKU-GAL-022", "Estola de Seda Champán Gala",
                "Accesorios de Gala", "Estola para vestido", "Champán",
                InventoryStatus.Disponible, 1);
        InventoryItem anotherSuit = item(17L, "SKU-GAL-012", "Terno de Novio Azul Medianoche Slim",
                "Ternos de Gala", "Terno azul", "Azul Medianoche",
                InventoryStatus.Disponible, 2);

        List<InventoryItem> pool = List.of(suit, oxford, bowtie, cufflinks, vest, heels, stole, anotherSuit);
        List<RecommendationResult> results = service.recommend(List.of(suit), pool, 4);

        assertThat(results).hasSize(4);
        assertThat(results)
                .extracting(r -> r.item().getSerialCode())
                .containsExactlyInAnyOrder("SKU-GAL-019", "SKU-GAL-024", "SKU-GAL-025", "SKU-GAL-026")
                .doesNotContain("SKU-GAL-021", "SKU-GAL-022", "SKU-GAL-012");
    }

    @Test
    @DisplayName("Clasifica Tacones heredados bajo categoria Vestidos como WOMENS_HEELS y sugiere vestidos")
    void legacyHeelsInDressCategoryAreClassifiedAsHeels() {
        InventoryItem legacyHeels = item(20L, "SKU-GAL-005", "Tacones Jimmy Choo",
                "Vestidos", "Tacones elegantes para complementar tu vestido", "Negro",
                InventoryStatus.Disponible, 2);
        InventoryItem dress = item(21L, "SKU-GAL-009", "Vestido de Gala Negro Atelier",
                "Vestidos de Gala", "Vestido negro de etiqueta", "Negro Ónix",
                InventoryStatus.Disponible, 3);
        InventoryItem clutch = item(22L, "SKU-GAL-023", "Clutch Terciopelo Negro con Pedrería",
                "Accesorios de Gala", "Cartera de mano", "Negro",
                InventoryStatus.Disponible, 2);
        InventoryItem oxford = item(23L, "SKU-GAL-019", "Zapatos Oxford Charol Negro Gala",
                "Zapatos", "Calzado Oxford para caballero", "Negro Charol",
                InventoryStatus.Disponible, 2);

        assertThat(service.classify(legacyHeels)).isEqualTo(GarmentArchetype.WOMENS_HEELS);

        List<RecommendationResult> results = service.recommend(
                List.of(legacyHeels),
                List.of(legacyHeels, dress, clutch, oxford),
                4
        );

        assertThat(results)
                .extracting(r -> r.item().getSerialCode())
                .containsExactlyInAnyOrder("SKU-GAL-009", "SKU-GAL-023")
                .doesNotContain("SKU-GAL-005", "SKU-GAL-019");
    }

    @Test
    @DisplayName("Al agregar vestido y tacones al carrito prioriza slots pendientes como joyeria, clutch y estola")
    void multiItemSelectionPrioritizesUncoveredSlots() {
        InventoryItem dress = item(30L, "SKU-GAL-010", "Vestido de Noche Champán Dorado",
                "Vestidos de Gala", "Vestido champán", "Champán",
                InventoryStatus.Disponible, 2);
        InventoryItem heels = item(31L, "SKU-GAL-021", "Tacones Stiletto Dorados Gala",
                "Zapatos", "Tacones dorados", "Dorado",
                InventoryStatus.Disponible, 2);
        InventoryItem legacyHeels = item(32L, "SKU-GAL-005", "Tacones Jimmy Choo",
                "Vestidos", "Tacones clásicos", "Negro",
                InventoryStatus.Disponible, 2);
        InventoryItem jewelry = item(33L, "SKU-GAL-020", "Juego de Joyería Cristal & Clutch Dorado",
                "Accesorios de Gala", "Collar y aretes", "Dorado Cristal",
                InventoryStatus.Disponible, 2);
        InventoryItem clutch = item(34L, "SKU-GAL-023", "Clutch Terciopelo Negro con Pedrería",
                "Accesorios de Gala", "Cartera de mano", "Negro",
                InventoryStatus.Disponible, 3);
        InventoryItem stole = item(35L, "SKU-GAL-022", "Estola de Seda Champán Gala",
                "Accesorios de Gala", "Estola champán", "Champán",
                InventoryStatus.Disponible, 1);

        List<RecommendationResult> results = service.recommend(
                List.of(dress, heels),
                List.of(dress, heels, legacyHeels, jewelry, clutch, stole),
                3
        );

        assertThat(results).hasSize(3);
        assertThat(results)
                .extracting(r -> r.item().getSerialCode())
                .containsExactlyInAnyOrder("SKU-GAL-020", "SKU-GAL-023", "SKU-GAL-022")
                .doesNotContain("SKU-GAL-005");
    }

    private InventoryItem item(
            Long id,
            String serialCode,
            String name,
            String categoryName,
            String description,
            String color,
            InventoryStatus status,
            int usageCount
    ) {
        Category category = Category.builder()
                .nombre(categoryName)
                .build();
        Product product = Product.builder()
                .nombre(name)
                .baseSku(serialCode)
                .description(description)
                .category(category)
                .build();
        ProductVariant variant = ProductVariant.builder()
                .product(product)
                .attributes(Map.of("talla", "M", "color", color))
                .build();
        return InventoryItem.builder()
                .id(id)
                .serialCode(serialCode)
                .productVariant(variant)
                .inventoryStatus(status)
                .usageCount(usageCount)
                .build();
    }
}
