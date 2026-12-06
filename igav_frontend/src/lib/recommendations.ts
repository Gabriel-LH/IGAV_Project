import { Garment, GarmentRecommendation } from './types';

export type GarmentArchetype =
  | 'DRESS'
  | 'SUIT'
  | 'WOMENS_HEELS'
  | 'MENS_SHOES'
  | 'WOMENS_ACCESSORY'
  | 'MENS_ACCESSORY'
  | 'OTHER';

export type ComplementSlot =
  | 'WOMENS_HEELS'
  | 'JEWELRY'
  | 'CLUTCH'
  | 'STOLE'
  | 'MENS_SHOES'
  | 'BOWTIE'
  | 'CUFFLINKS'
  | 'VEST'
  | 'DRESS'
  | 'SUIT'
  | 'OTHER';

const SLOT_LABELS: Record<ComplementSlot, string> = {
  WOMENS_HEELS: 'Calzado de Gala',
  JEWELRY: 'Joyería',
  CLUTCH: 'Cartera / Clutch',
  STOLE: 'Estola',
  MENS_SHOES: 'Calzado Formal',
  BOWTIE: 'Corbatín y Pañuelo',
  CUFFLINKS: 'Mancuernillas',
  VEST: 'Chaleco de Gala',
  DRESS: 'Vestido Recomendado',
  SUIT: 'Traje Recomendado',
  OTHER: 'Complemento de Gala',
};

const WARM_OR_JEWEL_TONES = ['rojo', 'rubi', 'borgona', 'vino', 'esmeralda', 'verde', 'champan', 'dorado', 'marfil', 'rosa'];
const WARM_COMPLEMENT_TONES = ['dorado', 'champan', 'marfil', 'negro', 'cristal', 'plata'];
const COOL_OR_FORMAL_TONES = ['negro', 'onix', 'azul', 'zafiro', 'medianoche', 'grafito', 'gris', 'marfil', 'blanco'];
const COOL_COMPLEMENT_TONES = ['negro', 'charol', 'plata', 'onix', 'marfil', 'dorado'];

const COLOR_TOKENS = ['negro', 'dorado', 'champan', 'marfil', 'plata', 'rojo', 'esmeralda', 'azul', 'vino', 'borgona', 'gris'];
const OCCASION_TOKENS = ['gala', 'noche', 'etiqueta', 'coctel', 'novio'];

function normalizeText(value?: string): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function containsAny(haystack: string, needles: string[]): boolean {
  if (!haystack) return false;
  return needles.some((needle) => haystack.includes(needle));
}

function shortenName(raw?: string): string {
  if (!raw || !raw.trim()) return 'tu prenda';
  const trimmed = raw.trim();
  return trimmed.length <= 32 ? trimmed : `${trimmed.slice(0, 29).trim()}...`;
}

/**
 * Clasifica una prenda inspeccionando primero su nombre para no confundir tacones
 * heredados bajo la categoría "Vestidos" ni chalecos bajo "Sacos y Trajes".
 */
export function classifyGarmentArchetype(garment: Garment): GarmentArchetype {
  const name = normalizeText(garment.nombre);
  const category = normalizeText(garment.categoryName);
  const description = normalizeText(garment.descripcion);

  if (containsAny(name, ['tacon', 'stiletto', 'sandalia', 'zapatilla'])) {
    return 'WOMENS_HEELS';
  }
  if (containsAny(name, ['oxford', 'zapato', 'mocasin', 'charol', 'derby'])) {
    return 'MENS_SHOES';
  }
  if (containsAny(name, ['corbat', 'panuelo', 'mancuernilla', 'gemelo', 'fajin', 'chaleco', 'tirante'])) {
    return 'MENS_ACCESSORY';
  }
  if (containsAny(name, ['joyer', 'collar', 'arete', 'tiara', 'clutch', 'cartera', 'estola', 'chal', 'bolso', 'pulsera'])) {
    return 'WOMENS_ACCESSORY';
  }
  if (containsAny(name, ['vestido', 'falda', 'enterizo'])) {
    return 'DRESS';
  }
  if (containsAny(name, ['terno', 'esmoquin', 'smoking', 'saco', 'blazer', 'traje', 'frac'])) {
    return 'SUIT';
  }

  if (category.includes('vestido')) return 'DRESS';
  if (containsAny(category, ['terno', 'saco', 'traje'])) return 'SUIT';
  if (category.includes('zapato')) {
    return containsAny(description, ['caballero', 'esmoquin', 'terno', 'hombre']) ? 'MENS_SHOES' : 'WOMENS_HEELS';
  }
  if (category.includes('accesorio')) {
    return containsAny(description, ['caballero', 'esmoquin', 'terno', 'hombre', 'camisa'])
      ? 'MENS_ACCESSORY'
      : 'WOMENS_ACCESSORY';
  }
  return 'OTHER';
}

export function isComplementGarment(garment: Garment): boolean {
  const type = classifyGarmentArchetype(garment);
  return type === 'WOMENS_HEELS' || type === 'MENS_SHOES' || type === 'WOMENS_ACCESSORY' || type === 'MENS_ACCESSORY';
}

function resolveSlot(garment: Garment, archetype: GarmentArchetype): ComplementSlot {
  const name = normalizeText(garment.nombre);
  switch (archetype) {
    case 'WOMENS_HEELS':
      return 'WOMENS_HEELS';
    case 'MENS_SHOES':
      return 'MENS_SHOES';
    case 'DRESS':
      return 'DRESS';
    case 'SUIT':
      return 'SUIT';
    case 'WOMENS_ACCESSORY':
      if (containsAny(name, ['estola', 'chal', 'capa'])) return 'STOLE';
      if (containsAny(name, ['joyer', 'collar', 'arete', 'tiara', 'pulsera'])) return 'JEWELRY';
      if (containsAny(name, ['clutch', 'cartera', 'bolso'])) return 'CLUTCH';
      return 'OTHER';
    case 'MENS_ACCESSORY':
      if (containsAny(name, ['mancuernilla', 'gemelo'])) return 'CUFFLINKS';
      if (containsAny(name, ['chaleco'])) return 'VEST';
      if (containsAny(name, ['corbat', 'panuelo', 'fajin'])) return 'BOWTIE';
      return 'OTHER';
    default:
      return 'OTHER';
  }
}

export function getLookRecommendations(
  selectedGarments: Garment[],
  allGarments: Garment[],
  limit = 4
): GarmentRecommendation[] {
  if (!selectedGarments.length || !allGarments.length) return [];

  const effectiveLimit = Math.max(1, Math.min(limit, 8));
  const selectedIds = new Set(selectedGarments.map((g) => g.id));
  const selectedArchetypes = new Set<GarmentArchetype>();
  const selectedSlots = new Set<ComplementSlot>();

  for (const selected of selectedGarments) {
    const archetype = classifyGarmentArchetype(selected);
    selectedArchetypes.add(archetype);
    selectedSlots.add(resolveSlot(selected, archetype));
  }

  const hasDress = selectedArchetypes.has('DRESS');
  const hasSuit = selectedArchetypes.has('SUIT');
  const hasWomensComplement = selectedArchetypes.has('WOMENS_HEELS') || selectedArchetypes.has('WOMENS_ACCESSORY');
  const hasMensComplement = selectedArchetypes.has('MENS_SHOES') || selectedArchetypes.has('MENS_ACCESSORY');

  const reverseWomensMode = !hasDress && !hasSuit && hasWomensComplement;
  const reverseMensMode = !hasDress && !hasSuit && hasMensComplement;

  const primaryItem =
    selectedGarments.find((g) => {
      const t = classifyGarmentArchetype(g);
      return t === 'DRESS' || t === 'SUIT';
    }) || selectedGarments[0];

  const primaryShortName = shortenName(primaryItem.nombre);

  type Scored = {
    garment: Garment;
    slot: ComplementSlot;
    matchTag: string;
    reason: string;
    score: number;
  };

  const candidates: Scored[] = [];

  for (const candidate of allGarments) {
    if (candidate.estado !== 'DISPONIBLE' || selectedIds.has(candidate.id)) {
      continue;
    }

    const candidateArchetype = classifyGarmentArchetype(candidate);
    const candidateSlot = resolveSlot(candidate, candidateArchetype);

    let baseScore = 0;
    if (hasDress) {
      if (candidateArchetype === 'WOMENS_HEELS') {
        baseScore = Math.max(baseScore, selectedSlots.has('WOMENS_HEELS') ? 45 : 95);
      } else if (candidateArchetype === 'WOMENS_ACCESSORY') {
        baseScore = Math.max(baseScore, selectedSlots.has(candidateSlot) ? 45 : 92);
      }
    }
    if (hasSuit) {
      if (candidateArchetype === 'MENS_SHOES') {
        baseScore = Math.max(baseScore, selectedSlots.has('MENS_SHOES') ? 45 : 95);
      } else if (candidateArchetype === 'MENS_ACCESSORY') {
        baseScore = Math.max(baseScore, selectedSlots.has(candidateSlot) ? 45 : 92);
      }
    }
    if (reverseWomensMode) {
      if (candidateArchetype === 'DRESS') {
        baseScore = Math.max(baseScore, 95);
      } else if (
        (candidateArchetype === 'WOMENS_HEELS' || candidateArchetype === 'WOMENS_ACCESSORY') &&
        !selectedSlots.has(candidateSlot)
      ) {
        baseScore = Math.max(baseScore, 84);
      }
    }
    if (reverseMensMode) {
      if (candidateArchetype === 'SUIT') {
        baseScore = Math.max(baseScore, 95);
      } else if (
        (candidateArchetype === 'MENS_SHOES' || candidateArchetype === 'MENS_ACCESSORY') &&
        !selectedSlots.has(candidateSlot)
      ) {
        baseScore = Math.max(baseScore, 84);
      }
    }

    if (baseScore <= 0) continue;

    const candColor = normalizeText(candidate.color);
    const candText = normalizeText(`${candidate.nombre} ${candidate.descripcion} ${candidate.categoryName || ''}`);

    let exactColor = false;
    let toneHarmony = false;
    let sharedOccasion = false;

    for (const sel of selectedGarments) {
      const selColor = normalizeText(sel.color);
      const selText = normalizeText(`${sel.nombre} ${sel.descripcion} ${sel.categoryName || ''}`);

      if (COLOR_TOKENS.some((tok) => selColor.includes(tok) && candColor.includes(tok))) {
        exactColor = true;
      }
      if (
        (containsAny(selColor, WARM_OR_JEWEL_TONES) && containsAny(candColor, WARM_COMPLEMENT_TONES)) ||
        (containsAny(selColor, COOL_OR_FORMAL_TONES) && containsAny(candColor, COOL_COMPLEMENT_TONES))
      ) {
        toneHarmony = true;
      }
      if (OCCASION_TOKENS.some((occ) => selText.includes(occ) && candText.includes(occ))) {
        sharedOccasion = true;
      }
    }

    let bonus = 0;
    if (exactColor) bonus += 18;
    else if (toneHarmony) bonus += 12;
    if (sharedOccasion) bonus += 6;
    if ((candidate.usosAcumulados ?? 0) <= 5) bonus += 3;

    const matchTag = exactColor
      ? 'Misma paleta'
      : toneHarmony
      ? 'Combina en tono'
      : sharedOccasion
      ? 'Ideal para Gala'
      : candidateSlot === 'DRESS' || candidateSlot === 'SUIT'
      ? 'Sugerencia principal'
      : 'Complemento esencial';

    const slotLabel = SLOT_LABELS[candidateSlot];
    const reason =
      candidateSlot === 'DRESS' || candidateSlot === 'SUIT'
        ? `Prenda ideal para lucir junto a ${primaryShortName}.`
        : exactColor || toneHarmony
        ? `Armoniza en tono y realza ${primaryShortName}.`
        : `Cierra el look con ${slotLabel.toLowerCase()} para ${primaryShortName}.`;

    candidates.push({
      garment: candidate,
      slot: candidateSlot,
      matchTag,
      reason,
      score: baseScore + bonus,
    });
  }

  if (!candidates.length) return [];

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      (a.garment.usosAcumulados ?? 0) - (b.garment.usosAcumulados ?? 0) ||
      a.garment.id - b.garment.id
  );

  const picked: Scored[] = [];
  const pickedIds = new Set<number>();
  const bestBySlot = new Map<ComplementSlot, Scored>();

  for (const cand of candidates) {
    if (!bestBySlot.has(cand.slot)) {
      bestBySlot.set(cand.slot, cand);
    }
  }

  for (const slotBest of bestBySlot.values()) {
    if (picked.length >= effectiveLimit) break;
    picked.push(slotBest);
    pickedIds.add(slotBest.garment.id);
  }

  for (const cand of candidates) {
    if (picked.length >= effectiveLimit) break;
    if (!pickedIds.has(cand.garment.id)) {
      picked.push(cand);
      pickedIds.add(cand.garment.id);
    }
  }

  return picked.map((c) => ({
    ...c.garment,
    complementCategory: SLOT_LABELS[c.slot],
    matchTag: c.matchTag,
    recommendationReason: c.reason,
    compatibilityScore: c.score,
  }));
}

export function getComplementCount(garment: Garment, allGarments: Garment[], excludeIds: number[] = []): number {
  if (garment.estado !== 'DISPONIBLE') return 0;
  const excludeSet = new Set(excludeIds);
  const pool = excludeSet.size > 0 ? allGarments.filter((g) => !excludeSet.has(g.id) || g.id === garment.id) : allGarments;
  return getLookRecommendations([garment], pool, 4).length;
}
