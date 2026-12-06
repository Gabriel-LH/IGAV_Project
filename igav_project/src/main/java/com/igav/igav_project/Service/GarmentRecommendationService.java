package com.igav.igav_project.Service;

import com.igav.igav_project.Model.Entity.Catalog.Product.Product;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Motor de recomendaciones "Completa el Look" para sugerir calzado, joyería y
 * accesorios disponibles compatibles con las prendas seleccionadas por el cliente o vendedor.
 */
@Service
public class GarmentRecommendationService {

    public enum GarmentArchetype {
        DRESS,
        SUIT,
        WOMENS_HEELS,
        MENS_SHOES,
        WOMENS_ACCESSORY,
        MENS_ACCESSORY,
        OTHER
    }

    public enum ComplementSlot {
        WOMENS_HEELS("Calzado de Gala"),
        JEWELRY("Joyería"),
        CLUTCH("Cartera / Clutch"),
        STOLE("Estola"),
        MENS_SHOES("Calzado Formal"),
        BOWTIE("Corbatín y Pañuelo"),
        CUFFLINKS("Mancuernillas"),
        VEST("Chaleco de Gala"),
        DRESS("Vestido Recomendado"),
        SUIT("Traje Recomendado"),
        OTHER("Complemento de Gala");

        private final String label;

        ComplementSlot(String label) {
            this.label = label;
        }

        public String label() {
            return label;
        }
    }

    public record RecommendationResult(
            InventoryItem item,
            String complementCategory,
            String matchTag,
            String recommendationReason,
            int compatibilityScore
    ) {
    }

    private record ScoredCandidate(
            InventoryItem item,
            ComplementSlot slot,
            String matchTag,
            String recommendationReason,
            int score
    ) {
    }

    private static final Set<String> WARM_OR_JEWEL_TONES = Set.of(
            "rojo", "rubi", "borgona", "vino", "esmeralda", "verde", "champan", "dorado", "marfil", "rosa"
    );

    private static final Set<String> WARM_COMPLEMENT_TONES = Set.of(
            "dorado", "champan", "marfil", "negro", "cristal", "plata"
    );

    private static final Set<String> COOL_OR_FORMAL_TONES = Set.of(
            "negro", "onix", "azul", "zafiro", "medianoche", "grafito", "gris", "marfil", "blanco"
    );

    private static final Set<String> COOL_COMPLEMENT_TONES = Set.of(
            "negro", "charol", "plata", "onix", "marfil", "dorado"
    );

    private static final List<String> COLOR_TOKENS = List.of(
            "negro", "dorado", "champan", "marfil", "plata", "rojo", "esmeralda", "azul", "vino", "borgona", "gris"
    );

    private static final List<String> OCCASION_TOKENS = List.of(
            "gala", "noche", "etiqueta", "coctel", "novio"
    );

    public List<RecommendationResult> recommend(
            List<InventoryItem> selectedItems,
            List<InventoryItem> catalogPool,
            int limit
    ) {
        if (selectedItems == null || selectedItems.isEmpty() || catalogPool == null || catalogPool.isEmpty()) {
            return List.of();
        }

        int effectiveLimit = Math.max(1, Math.min(limit, 8));
        Set<Long> selectedIds = selectedItems.stream()
                .map(InventoryItem::getId)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));

        EnumSet<GarmentArchetype> selectedArchetypes = EnumSet.noneOf(GarmentArchetype.class);
        EnumSet<ComplementSlot> selectedSlots = EnumSet.noneOf(ComplementSlot.class);
        for (InventoryItem selected : selectedItems) {
            GarmentArchetype archetype = classify(selected);
            selectedArchetypes.add(archetype);
            selectedSlots.add(resolveSlot(selected, archetype));
        }

        boolean hasDress = selectedArchetypes.contains(GarmentArchetype.DRESS);
        boolean hasSuit = selectedArchetypes.contains(GarmentArchetype.SUIT);
        boolean hasWomensComplement = selectedArchetypes.contains(GarmentArchetype.WOMENS_HEELS)
                || selectedArchetypes.contains(GarmentArchetype.WOMENS_ACCESSORY);
        boolean hasMensComplement = selectedArchetypes.contains(GarmentArchetype.MENS_SHOES)
                || selectedArchetypes.contains(GarmentArchetype.MENS_ACCESSORY);

        boolean reverseWomensMode = !hasDress && !hasSuit && hasWomensComplement;
        boolean reverseMensMode = !hasDress && !hasSuit && hasMensComplement;

        InventoryItem primaryItem = resolvePrimaryItem(selectedItems);
        String primaryShortName = shortenName(extractProductName(primaryItem));

        List<ScoredCandidate> candidates = new ArrayList<>();
        for (InventoryItem candidate : catalogPool) {
            if (candidate == null || candidate.getInventoryStatus() != InventoryStatus.Disponible) {
                continue;
            }
            if (candidate.getId() != null && selectedIds.contains(candidate.getId())) {
                continue;
            }

            GarmentArchetype candidateArchetype = classify(candidate);
            ComplementSlot candidateSlot = resolveSlot(candidate, candidateArchetype);

            int baseScore = computeBaseCompatibility(
                    candidateArchetype,
                    candidateSlot,
                    hasDress,
                    hasSuit,
                    reverseWomensMode,
                    reverseMensMode,
                    selectedSlots
            );
            if (baseScore <= 0) {
                continue;
            }

            HarmonyMatch harmony = evaluateColorAndOccasionHarmony(selectedItems, candidate, candidateSlot);
            int freshnessBonus = candidate.getUsageCount() <= 5 ? 3 : 0;
            int totalScore = baseScore + harmony.bonus() + freshnessBonus;

            String reason = buildReason(candidateSlot, primaryShortName, harmony.hasColorMatch());
            candidates.add(new ScoredCandidate(candidate, candidateSlot, harmony.tag(), reason, totalScore));
        }

        if (candidates.isEmpty()) {
            return List.of();
        }

        candidates.sort(Comparator
                .comparingInt(ScoredCandidate::score).reversed()
                .thenComparingInt(c -> c.item().getUsageCount())
                .thenComparing(c -> c.item().getId(), Comparator.nullsLast(Long::compareTo)));

        // Seleccionar primero un representante por cada slot distinto para ofrecer variedad real
        List<ScoredCandidate> picked = new ArrayList<>();
        Set<Long> pickedIds = new LinkedHashSet<>();
        Map<ComplementSlot, ScoredCandidate> bestBySlot = new LinkedHashMap<>();

        for (ScoredCandidate candidate : candidates) {
            bestBySlot.putIfAbsent(candidate.slot(), candidate);
        }

        for (ScoredCandidate slotBest : bestBySlot.values()) {
            if (picked.size() >= effectiveLimit) {
                break;
            }
            picked.add(slotBest);
            if (slotBest.item().getId() != null) {
                pickedIds.add(slotBest.item().getId());
            }
        }

        // Completar si aún faltan cupos hasta effectiveLimit
        for (ScoredCandidate candidate : candidates) {
            if (picked.size() >= effectiveLimit) {
                break;
            }
            Long cid = candidate.item().getId();
            if (cid == null || !pickedIds.contains(cid)) {
                picked.add(candidate);
                if (cid != null) {
                    pickedIds.add(cid);
                }
            }
        }

        return picked.stream()
                .map(c -> new RecommendationResult(
                        c.item(),
                        c.slot().label(),
                        c.matchTag(),
                        c.recommendationReason(),
                        c.score()
                ))
                .toList();
    }

    /**
     * Clasifica una prenda inspeccionando primero su nombre de producto antes que la categoría
     * o descripción para evitar falsos positivos en datos heredados (ej. "Tacones Jimmy Choo").
     */
    public GarmentArchetype classify(InventoryItem item) {
        if (item == null) {
            return GarmentArchetype.OTHER;
        }
        String name = normalize(extractProductName(item));
        String category = normalize(extractCategoryName(item));
        String description = normalize(extractDescription(item));

        if (containsAny(name, "tacon", "stiletto", "sandalia", "zapatilla")) {
            return GarmentArchetype.WOMENS_HEELS;
        }
        if (containsAny(name, "oxford", "zapato", "mocasin", "charol", "derby")) {
            return GarmentArchetype.MENS_SHOES;
        }
        if (containsAny(name, "corbat", "panuelo", "mancuernilla", "gemelo", "fajin", "chaleco", "tirante")) {
            return GarmentArchetype.MENS_ACCESSORY;
        }
        if (containsAny(name, "joyer", "collar", "arete", "tiara", "clutch", "cartera", "estola", "chal", "bolso", "pulsera")) {
            return GarmentArchetype.WOMENS_ACCESSORY;
        }
        if (containsAny(name, "vestido", "falda", "enterizo")) {
            return GarmentArchetype.DRESS;
        }
        if (containsAny(name, "terno", "esmoquin", "smoking", "saco", "blazer", "traje", "frac")) {
            return GarmentArchetype.SUIT;
        }

        // Respaldo por categoría
        if (category.contains("vestido")) {
            return GarmentArchetype.DRESS;
        }
        if (containsAny(category, "terno", "saco", "traje")) {
            return GarmentArchetype.SUIT;
        }
        if (category.contains("zapato")) {
            return containsAny(description, "caballero", "esmoquin", "terno", "hombre")
                    ? GarmentArchetype.MENS_SHOES
                    : GarmentArchetype.WOMENS_HEELS;
        }
        if (category.contains("accesorio")) {
            return containsAny(description, "caballero", "esmoquin", "terno", "hombre", "camisa")
                    ? GarmentArchetype.MENS_ACCESSORY
                    : GarmentArchetype.WOMENS_ACCESSORY;
        }
        return GarmentArchetype.OTHER;
    }

    public ComplementSlot resolveSlot(InventoryItem item, GarmentArchetype archetype) {
        String name = normalize(extractProductName(item));
        return switch (archetype) {
            case WOMENS_HEELS -> ComplementSlot.WOMENS_HEELS;
            case MENS_SHOES -> ComplementSlot.MENS_SHOES;
            case DRESS -> ComplementSlot.DRESS;
            case SUIT -> ComplementSlot.SUIT;
            case WOMENS_ACCESSORY -> {
                if (containsAny(name, "estola", "chal", "capa")) {
                    yield ComplementSlot.STOLE;
                }
                if (containsAny(name, "joyer", "collar", "arete", "tiara", "pulsera")) {
                    yield ComplementSlot.JEWELRY;
                }
                if (containsAny(name, "clutch", "cartera", "bolso")) {
                    yield ComplementSlot.CLUTCH;
                }
                yield ComplementSlot.OTHER;
            }
            case MENS_ACCESSORY -> {
                if (containsAny(name, "mancuernilla", "gemelo")) {
                    yield ComplementSlot.CUFFLINKS;
                }
                if (containsAny(name, "chaleco")) {
                    yield ComplementSlot.VEST;
                }
                if (containsAny(name, "corbat", "panuelo", "fajin")) {
                    yield ComplementSlot.BOWTIE;
                }
                yield ComplementSlot.OTHER;
            }
            case OTHER -> ComplementSlot.OTHER;
        };
    }

    private int computeBaseCompatibility(
            GarmentArchetype candidateArchetype,
            ComplementSlot candidateSlot,
            boolean hasDress,
            boolean hasSuit,
            boolean reverseWomensMode,
            boolean reverseMensMode,
            Set<ComplementSlot> selectedSlots
    ) {
        int best = 0;

        if (hasDress) {
            if (candidateArchetype == GarmentArchetype.WOMENS_HEELS) {
                best = Math.max(best, selectedSlots.contains(ComplementSlot.WOMENS_HEELS) ? 45 : 95);
            } else if (candidateArchetype == GarmentArchetype.WOMENS_ACCESSORY) {
                best = Math.max(best, selectedSlots.contains(candidateSlot) ? 45 : 92);
            }
        }

        if (hasSuit) {
            if (candidateArchetype == GarmentArchetype.MENS_SHOES) {
                best = Math.max(best, selectedSlots.contains(ComplementSlot.MENS_SHOES) ? 45 : 95);
            } else if (candidateArchetype == GarmentArchetype.MENS_ACCESSORY) {
                best = Math.max(best, selectedSlots.contains(candidateSlot) ? 45 : 92);
            }
        }

        if (reverseWomensMode) {
            if (candidateArchetype == GarmentArchetype.DRESS) {
                best = Math.max(best, 95);
            } else if ((candidateArchetype == GarmentArchetype.WOMENS_HEELS || candidateArchetype == GarmentArchetype.WOMENS_ACCESSORY)
                    && !selectedSlots.contains(candidateSlot)) {
                best = Math.max(best, 84);
            }
        }

        if (reverseMensMode) {
            if (candidateArchetype == GarmentArchetype.SUIT) {
                best = Math.max(best, 95);
            } else if ((candidateArchetype == GarmentArchetype.MENS_SHOES || candidateArchetype == GarmentArchetype.MENS_ACCESSORY)
                    && !selectedSlots.contains(candidateSlot)) {
                best = Math.max(best, 84);
            }
        }

        return best;
    }

    private record HarmonyMatch(int bonus, String tag, boolean hasColorMatch) {
    }

    private HarmonyMatch evaluateColorAndOccasionHarmony(
            List<InventoryItem> selectedItems,
            InventoryItem candidate,
            ComplementSlot candidateSlot
    ) {
        String candidateColor = normalize(extractColor(candidate));
        String candidateText = normalize(extractProductName(candidate) + " " + extractDescription(candidate) + " " + extractCategoryName(candidate));

        boolean exactColor = false;
        boolean warmOrCoolHarmony = false;
        boolean sharedOccasion = false;

        for (InventoryItem selected : selectedItems) {
            String selectedColor = normalize(extractColor(selected));
            String selectedText = normalize(extractProductName(selected) + " " + extractDescription(selected) + " " + extractCategoryName(selected));

            for (String token : COLOR_TOKENS) {
                if (selectedColor.contains(token) && candidateColor.contains(token)) {
                    exactColor = true;
                    break;
                }
            }

            if ((containsAny(selectedColor, WARM_OR_JEWEL_TONES) && containsAny(candidateColor, WARM_COMPLEMENT_TONES))
                    || (containsAny(selectedColor, COOL_OR_FORMAL_TONES) && containsAny(candidateColor, COOL_COMPLEMENT_TONES))) {
                warmOrCoolHarmony = true;
            }

            for (String occ : OCCASION_TOKENS) {
                if (selectedText.contains(occ) && candidateText.contains(occ)) {
                    sharedOccasion = true;
                    break;
                }
            }
        }

        int bonus = 0;
        if (exactColor) {
            bonus += 18;
        } else if (warmOrCoolHarmony) {
            bonus += 12;
        }
        if (sharedOccasion) {
            bonus += 6;
        }

        String tag;
        if (exactColor) {
            tag = "Misma paleta";
        } else if (warmOrCoolHarmony) {
            tag = "Combina en tono";
        } else if (sharedOccasion) {
            tag = "Ideal para Gala";
        } else if (candidateSlot == ComplementSlot.DRESS || candidateSlot == ComplementSlot.SUIT) {
            tag = "Sugerencia principal";
        } else {
            tag = "Complemento esencial";
        }

        return new HarmonyMatch(bonus, tag, exactColor || warmOrCoolHarmony);
    }

    private String buildReason(ComplementSlot slot, String primaryShortName, boolean hasColorMatch) {
        if (slot == ComplementSlot.DRESS || slot == ComplementSlot.SUIT) {
            return "Prenda ideal para lucir junto a " + primaryShortName + ".";
        }
        if (hasColorMatch) {
            return "Armoniza en tono y realza " + primaryShortName + ".";
        }
        return "Cierra el look con " + slot.label().toLowerCase(Locale.ROOT) + " para " + primaryShortName + ".";
    }

    private InventoryItem resolvePrimaryItem(List<InventoryItem> selectedItems) {
        for (InventoryItem item : selectedItems) {
            GarmentArchetype type = classify(item);
            if (type == GarmentArchetype.DRESS || type == GarmentArchetype.SUIT) {
                return item;
            }
        }
        return selectedItems.get(0);
    }

    private String shortenName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "tu prenda";
        }
        if (raw.length() <= 32) {
            return raw;
        }
        return raw.substring(0, 29).trim() + "...";
    }

    private String extractProductName(InventoryItem item) {
        ProductVariant variant = item != null ? item.getProductVariant() : null;
        Product product = variant != null ? variant.getProduct() : null;
        return product != null && product.getNombre() != null ? product.getNombre() : "";
    }

    private String extractDescription(InventoryItem item) {
        ProductVariant variant = item != null ? item.getProductVariant() : null;
        Product product = variant != null ? variant.getProduct() : null;
        return product != null && product.getDescription() != null ? product.getDescription() : "";
    }

    private String extractCategoryName(InventoryItem item) {
        ProductVariant variant = item != null ? item.getProductVariant() : null;
        Product product = variant != null ? variant.getProduct() : null;
        return product != null && product.getCategory() != null && product.getCategory().getNombre() != null
                ? product.getCategory().getNombre()
                : "";
    }

    private String extractColor(InventoryItem item) {
        ProductVariant variant = item != null ? item.getProductVariant() : null;
        if (variant != null && variant.getAttributes() != null) {
            String color = variant.getAttributes().get("color");
            if (color != null) {
                return color;
            }
        }
        return "";
    }

    private boolean containsAny(String haystack, String... needles) {
        if (haystack == null || haystack.isEmpty()) {
            return false;
        }
        for (String needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private boolean containsAny(String haystack, Set<String> needles) {
        if (haystack == null || haystack.isEmpty()) {
            return false;
        }
        for (String needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String normalize(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        return Normalizer.normalize(input, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }
}
