'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Plus,
  Sparkles,
  X,
  Compass,
  Grid,
  Columns,
  Table2,
  Pencil,
  Trash2,
  QrCode,
  Eye,
  Loader2,
  PackagePlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, GarmentSize, Order, SizeStockEntry } from '../lib/types';
import { fetchNextGarmentCodeApi } from '../lib/api';
import { getComplementCount, isComplementGarment } from '../lib/recommendations';
import { formatSize } from '../lib/formatters';
import { DressRentalCard } from './ui/DressRentalCard';
import { GarmentImage } from './ui/GarmentImage';
import { LookSuggestionsModal } from './LookSuggestionsModal';
import { GarmentDetailModal } from './GarmentDetailModal';
import { QrLabelModal } from './QrLabelModal';
import { toast } from 'sonner';

function computeNextLocalSku(garments: Garment[]): string {
  let maxNum = 0;
  for (const g of garments) {
    const m = /^SKU-GAL-(\d+)$/i.exec((g.codigoUnico || '').trim());
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `SKU-GAL-${String(maxNum + 1).padStart(3, '0')}`;
}

const SIZE_MATRIX_ORDER: { id: GarmentSize; label: string; shortLabel: string }[] = [
  { id: 'XS', label: 'XS (Extra Chica)', shortLabel: 'XS' },
  { id: 'S', label: 'S (Chica)', shortLabel: 'S' },
  { id: 'M', label: 'M (Mediana)', shortLabel: 'M' },
  { id: 'L', label: 'L (Grande)', shortLabel: 'L' },
  { id: 'XL', label: 'XL (Extra Grande)', shortLabel: 'XL' },
  { id: 'XXL', label: 'XXL (2XL)', shortLabel: 'XXL' },
  { id: 'MEDIDA_CUSTOM', label: 'Talla Única / A medida', shortLabel: 'Única' }
];

function createEmptySizeMatrix(defaultMedium = 0): Record<GarmentSize, number> {
  return {
    XS: 0,
    S: 0,
    M: defaultMedium,
    L: 0,
    XL: 0,
    XXL: 0,
    MEDIDA_CUSTOM: 0
  };
}

function computeSkuRangePreview(startCode: string, totalUnits: number): string {
  const clean = (startCode || 'SKU-GAL-001').trim();
  if (totalUnits <= 1) return clean;
  const m = /^([A-Za-z-]+?)(\d+)$/.exec(clean);
  if (!m) return `${clean} (${totalUnits} uds.)`;
  const prefix = m[1];
  const startNum = Number.parseInt(m[2], 10);
  const pad = m[2].length;
  const endNum = startNum + totalUnits - 1;
  return `${clean} → ${prefix}${String(endNum).padStart(pad, '0')}`;
}

function getModelKey(g: Garment): string {
  if (g.productId) return `p:${g.productId}`;
  return `n:${(g.nombre || '').trim().toLowerCase()}|${(g.color || '').trim().toLowerCase()}`;
}

function formatGarmentStatusLabel(estado: Garment['estado']): string {
  switch (estado) {
    case 'DISPONIBLE':
      return 'Disponible';
    case 'ALQUILADO':
      return 'Alquilado';
    case 'RESERVADO':
      return 'Reservado';
    case 'EN_TINTORERIA':
      return 'En Lavandería';
    case 'EN_REPARACION':
      return 'En Reparación';
    case 'VENDIDO':
      return 'Vendido';
    case 'DADO_DE_BAJA':
      return 'Retirado';
    default:
      return estado;
  }
}

interface GarmentCatalogProps {
  garments: Garment[];
  orders?: Order[];
  storeId?: number;
  canManageGarments?: boolean;
  onAddGarment: (garment: Omit<Garment, 'id' | 'usosAcumulados'>) => Promise<void>;
  onAddGarmentBatch?: (payload: {
    nombre: string;
    descripcion: string;
    color: string;
    precioAlquiler: number;
    precioVenta?: number;
    depositoGarantia: number;
    maxUsosRecomendados: number;
    horasTintoreriaBloqueo: number;
    categoryName?: string;
    imageUrl?: string;
    tallasStock: SizeStockEntry[];
  }) => Promise<void>;
  onAddGarmentUnits?: (
    baseGarmentId: number,
    tallasStock: SizeStockEntry[],
    color?: string
  ) => Promise<void>;
  onUpdateGarment?: (garmentId: number, data: Partial<Garment>) => Promise<void>;
  onDeleteGarment?: (garment: Garment) => Promise<void>;
  onBookGarment?: (garment: Garment) => void;
  onBuyGarment?: (garment: Garment) => void;
  onAddToCart?: (garment: Garment) => void;
  onAddLookToCart?: (items: Garment[]) => void;
  onOpenCart?: () => void;
  cartGarmentIds?: number[];
}

export const GarmentCatalog: React.FC<GarmentCatalogProps> = ({
  garments,
  orders = [],
  storeId,
  canManageGarments = false,
  onAddGarment,
  onAddGarmentBatch,
  onAddGarmentUnits,
  onUpdateGarment,
  onDeleteGarment,
  onBookGarment,
  onBuyGarment,
  onAddToCart,
  onAddLookToCart,
  onOpenCart,
  cartGarmentIds
}) => {
  const [search, setSearch] = useState('');
  const [occasionFilter, setOccasionFilter] = useState<string>('TODAS');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sizeFilter, setSizeFilter] = useState<string>('ALL');
  const [colorFilter, setColorFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'ASYMMETRIC' | 'GRID' | 'MASTER'>('ASYMMETRIC');
  const [lookModalGarment, setLookModalGarment] = useState<Garment | null>(null);
  const [detailGarment, setDetailGarment] = useState<Garment | null>(null);
  const [qrLabelGarment, setQrLabelGarment] = useState<Garment | null>(null);
  const [editingGarment, setEditingGarment] = useState<Garment | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Garment | null>(null);
  const [isSavingGarment, setIsSavingGarment] = useState(false);
  const [isDeletingGarment, setIsDeletingGarment] = useState(false);
  const [stockTargetGarment, setStockTargetGarment] = useState<Garment | null>(null);
  const [addUnitsMatrix, setAddUnitsMatrix] = useState<Record<GarmentSize, number>>(() => createEmptySizeMatrix(1));
  const [addUnitsStartCode, setAddUnitsStartCode] = useState('');
  const [isAddingUnits, setIsAddingUnits] = useState(false);
  const modalSessionRef = useRef(0);

  // Form State
  const [nombre, setNombre] = useState('');
  const [codigoUnico, setCodigoUnico] = useState('');
  const [color, setColor] = useState('');
  const [talla, setTalla] = useState<Garment['talla']>('M');
  const [tallasStock, setTallasStock] = useState<Record<GarmentSize, number>>(() => createEmptySizeMatrix(1));
  const [precioAlquiler, setPrecioAlquiler] = useState(280);
  const [precioVenta, setPrecioVenta] = useState(1800);
  const [depositoGarantia, setDepositoGarantia] = useState(120);
  const [maxUsosRecomendados, setMaxUsosRecomendados] = useState(10);
  const [horasTintoreriaBloqueo, setHorasTintoreriaBloqueo] = useState(24);
  const [categoryName, setCategoryName] = useState('Vestidos de Gala');
  const [descripcion, setDescripcion] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [estado, setEstado] = useState<Garment['estado']>('DISPONIBLE');

  useEffect(() => {
    if (!isModalOpen && !stockTargetGarment) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
        setStockTargetGarment(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isModalOpen, stockTargetGarment]);

  const occasions = [
    { id: 'TODAS', label: 'Todas las Prendas', note: 'Todas las prendas disponibles para esta temporada.' },
    { id: 'OPERA', label: 'Gala y Noche', note: 'Vestidos largos, terciopelos y trajes de ceremonia.' },
    { id: 'VANGUARDIA', label: 'Fiesta Moderna', note: 'Cortes modernos, tacones y accesorios de fiesta.' },
    { id: 'BLACK_TIE', label: 'Etiqueta y Novios', note: 'Ternos elegantes y esmóquines de etiqueta.' },
    { id: 'COCKTAIL', label: 'Cóctel', note: 'Vestidos cóctel y sacos versátiles para eventos.' },
    { id: 'COMPLEMENTOS', label: 'Zapatos y Accesorios', note: 'Tacones, calzado formal, joyería, carteras clutch, estolas y detalles de etiqueta.' },
  ];

  const complementCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const g of garments) {
      map.set(g.id, getComplementCount(g, garments, cartGarmentIds || []));
    }
    return map;
  }, [garments, cartGarmentIds]);

  const sizeFilters = [
    { id: 'ALL', label: 'Todas' },
    { id: 'XS', label: 'XS' },
    { id: 'S', label: 'S' },
    { id: 'M', label: 'M' },
    { id: 'L', label: 'L' },
    { id: 'XL', label: 'XL' },
    { id: 'MEDIDA_CUSTOM', label: 'Única' }
  ];

  const colorSwatches = [
    { id: 'ALL', label: 'Todos', hex: 'conic-gradient(#C8A96A, #1A1715, #14532D, #7F1D1D, #C8A96A)' },
    { id: 'NEGRO', label: 'Negro', hex: '#1A1715', match: ['negro', 'onix', 'charol'] },
    { id: 'DORADO', label: 'Dorado', hex: '#D4AF37', match: ['dorado'] },
    { id: 'MARFIL', label: 'Champán / Marfil', hex: '#E8DFC5', match: ['champán', 'champan', 'marfil', 'blanco'] },
    { id: 'ROJO', label: 'Rojo / Borgoña', hex: '#881337', match: ['rojo', 'rubí', 'rubi', 'borgoña', 'borgona', 'vino', 'rosa'] },
    { id: 'ESMERALDA', label: 'Esmeralda', hex: '#065F46', match: ['esmeralda', 'verde'] },
    { id: 'AZUL', label: 'Azul', hex: '#1E3A8A', match: ['azul', 'zafiro', 'medianoche'] },
    { id: 'PLATA', label: 'Gris / Plata', hex: '#71717A', match: ['gris', 'grafito', 'plata'] }
  ];

  const filteredGarments = garments.filter((g) => {
    const matchesSearch = g.nombre.toLowerCase().includes(search.toLowerCase()) ||
                          g.codigoUnico.toLowerCase().includes(search.toLowerCase()) ||
                          (g.color && g.color.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || g.estado === statusFilter;
    const matchesSize = sizeFilter === 'ALL' || g.talla === sizeFilter;

    let matchesColor = true;
    if (colorFilter !== 'ALL') {
      const swatch = colorSwatches.find((s) => s.id === colorFilter);
      const lowerColor = (g.color || '').toLowerCase();
      matchesColor = Boolean(swatch?.match?.some((m) => lowerColor.includes(m)));
    }

    let matchesOccasion = true;
    const lowerName = g.nombre.toLowerCase();
    if (occasionFilter === 'OPERA') {
      matchesOccasion = lowerName.includes('noche') || lowerName.includes('gala') || lowerName.includes('esmeralda') || lowerName.includes('terciopelo');
    } else if (occasionFilter === 'VANGUARDIA') {
      matchesOccasion = lowerName.includes('sirena') || lowerName.includes('joyería') || lowerName.includes('tacones') || lowerName.includes('princesa') || lowerName.includes('zapatos');
    } else if (occasionFilter === 'BLACK_TIE') {
      matchesOccasion = lowerName.includes('terno') || lowerName.includes('esmoquin') || lowerName.includes('novio') || lowerName.includes('clásico');
    } else if (occasionFilter === 'COCKTAIL') {
      matchesOccasion = lowerName.includes('cocktail') || lowerName.includes('cóctel') || lowerName.includes('saco') || lowerName.includes('marfil');
    } else if (occasionFilter === 'COMPLEMENTOS') {
      matchesOccasion = isComplementGarment(g);
    }

    return matchesSearch && matchesStatus && matchesSize && matchesColor && matchesOccasion;
  });

  const groupedModels = useMemo(() => {
    const groups = new Map<string, { key: string; primary: Garment; units: Garment[] }>();
    for (const g of filteredGarments) {
      const key = getModelKey(g);
      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, { key, primary: g, units: [g] });
      } else {
        existing.units.push(g);
        if (existing.primary.estado !== 'DISPONIBLE' && g.estado === 'DISPONIBLE') {
          existing.primary = g;
        }
      }
    }
    return Array.from(groups.values());
  }, [filteredGarments]);

  const detailModelVariants = useMemo(() => {
    if (!detailGarment) return [];
    const targetKey = getModelKey(detailGarment);
    return garments.filter((g) => getModelKey(g) === targetKey);
  }, [detailGarment, garments]);

  const totalSelectedUnits = useMemo(
    () => SIZE_MATRIX_ORDER.reduce((sum, sz) => sum + Math.max(0, Number(tallasStock[sz.id] || 0)), 0),
    [tallasStock]
  );

  const skuPreviewRange = useMemo(
    () => computeSkuRangePreview(codigoUnico, totalSelectedUnits),
    [codigoUnico, totalSelectedUnits]
  );

  const totalAddUnitsCount = useMemo(
    () => SIZE_MATRIX_ORDER.reduce((sum, sz) => sum + Math.max(0, Number(addUnitsMatrix[sz.id] || 0)), 0),
    [addUnitsMatrix]
  );

  const resetAllFilters = () => {
    setSearch('');
    setOccasionFilter('TODAS');
    setStatusFilter('ALL');
    setSizeFilter('ALL');
    setColorFilter('ALL');
  };

  const openCreateModal = () => {
    const token = ++modalSessionRef.current;
    const localNext = computeNextLocalSku(garments);
    setEditingGarment(null);
    setCodigoUnico(localNext);
    setNombre('');
    setColor('');
    setTalla('M');
    setTallasStock(createEmptySizeMatrix(1));
    setPrecioAlquiler(280);
    setPrecioVenta(1800);
    setDepositoGarantia(120);
    setMaxUsosRecomendados(10);
    setHorasTintoreriaBloqueo(24);
    setCategoryName('Vestidos de Gala');
    setDescripcion('');
    setImageUrl('');
    setEstado('DISPONIBLE');
    setIsModalOpen(true);

    void fetchNextGarmentCodeApi()
      .then((serverNext) => {
        if (modalSessionRef.current === token) {
          setCodigoUnico(serverNext);
        }
      })
      .catch(() => {
        // Conserva el correlativo local si el servidor no responde
      });
  };

  const openEditModal = (garment: Garment) => {
    if (!canManageGarments) return;
    ++modalSessionRef.current;
    setEditingGarment(garment);
    setCodigoUnico(garment.codigoUnico || '');
    setNombre(garment.nombre || '');
    setColor(garment.color || '');
    setTalla(garment.talla || 'M');
    setPrecioAlquiler(Number(garment.precioAlquiler || 0));
    setPrecioVenta(Number(garment.precioVenta ?? Math.round((garment.precioAlquiler || 250) * 3)));
    setDepositoGarantia(Number(garment.depositoGarantia || 0));
    setMaxUsosRecomendados(Number(garment.maxUsosRecomendados || 12));
    setHorasTintoreriaBloqueo(Number(garment.horasTintoreriaBloqueo || 24));
    setCategoryName(garment.categoryName || 'Vestidos de Gala');
    setDescripcion(garment.descripcion || '');
    setImageUrl(garment.imageUrl || '');
    setEstado(garment.estado || 'DISPONIBLE');
    setIsModalOpen(true);
  };

  const openAddUnitsModal = (garment: Garment) => {
    if (!canManageGarments) return;
    const token = ++modalSessionRef.current;
    const nextMatrix = createEmptySizeMatrix(0);
    nextMatrix[garment.talla] = 1;
    setAddUnitsMatrix(nextMatrix);
    setAddUnitsStartCode(computeNextLocalSku(garments));
    setStockTargetGarment(garment);

    void fetchNextGarmentCodeApi()
      .then((serverNext) => {
        if (modalSessionRef.current === token) {
          setAddUnitsStartCode(serverNext);
        }
      })
      .catch(() => {
        // Conserva correlativo local
      });
  };

  const handleSubmitGarment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      toast.error('Por favor completa el nombre de la prenda.');
      return;
    }

    const defaultDesc =
      descripcion.trim() ||
      'Prenda de gala confeccionada con telas seleccionadas y acabados de sastrería.';
    const defaultImg =
      imageUrl.trim() ||
      'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800';

    if (editingGarment && onUpdateGarment) {
      if (!codigoUnico.trim()) {
        toast.error('El código SKU es obligatorio.');
        return;
      }
      setIsSavingGarment(true);
      try {
        await onUpdateGarment(editingGarment.id, {
          codigoUnico: codigoUnico.trim(),
          nombre: nombre.trim(),
          descripcion: defaultDesc,
          color: color.trim() || 'Negro',
          talla,
          precioAlquiler: Number(precioAlquiler),
          precioVenta: Number(precioVenta),
          categoryName,
          imageUrl: imageUrl.trim(),
          estado
        });
        setIsModalOpen(false);
        setEditingGarment(null);
        setNombre('');
        setCodigoUnico('');
        setImageUrl('');
      } catch {
        // El error ya es notificado por el componente padre
      } finally {
        setIsSavingGarment(false);
      }
      return;
    }

    const selectedEntries: SizeStockEntry[] = SIZE_MATRIX_ORDER
      .map((sz) => ({ talla: sz.id, cantidad: Math.max(0, Math.floor(Number(tallasStock[sz.id] || 0))) }))
      .filter((entry) => entry.cantidad > 0);

    if (selectedEntries.length === 0) {
      toast.error('Indica al menos 1 unidad en alguna talla para registrar la prenda.');
      return;
    }

    setIsSavingGarment(true);
    try {
      if (onAddGarmentBatch) {
        await onAddGarmentBatch({
          nombre: nombre.trim(),
          descripcion: defaultDesc,
          color: color.trim() || 'Negro',
          precioAlquiler: Number(precioAlquiler),
          precioVenta: Number(precioVenta),
          depositoGarantia: Number(depositoGarantia),
          maxUsosRecomendados: Number(maxUsosRecomendados),
          horasTintoreriaBloqueo: Number(horasTintoreriaBloqueo),
          categoryName,
          imageUrl: defaultImg,
          tallasStock: selectedEntries
        });
      } else {
        await onAddGarment({
          codigoUnico: codigoUnico.trim() || computeNextLocalSku(garments),
          nombre: nombre.trim(),
          descripcion: defaultDesc,
          color: color.trim() || 'Negro',
          talla: selectedEntries[0].talla,
          precioAlquiler: Number(precioAlquiler),
          precioVenta: Number(precioVenta),
          depositoGarantia: Number(depositoGarantia),
          estado: 'DISPONIBLE',
          maxUsosRecomendados: Number(maxUsosRecomendados),
          horasTintoreriaBloqueo: Number(horasTintoreriaBloqueo),
          categoryName,
          imageUrl: defaultImg
        });
      }

      setIsModalOpen(false);
      setEditingGarment(null);
      setNombre('');
      setCodigoUnico('');
      setImageUrl('');
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsSavingGarment(false);
    }
  };

  const handleSubmitAddUnits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTargetGarment || !onAddGarmentUnits) return;

    const entries: SizeStockEntry[] = SIZE_MATRIX_ORDER
      .map((sz) => ({ talla: sz.id, cantidad: Math.max(0, Math.floor(Number(addUnitsMatrix[sz.id] || 0))) }))
      .filter((entry) => entry.cantidad > 0);

    if (entries.length === 0) {
      toast.error('Agrega al menos 1 unidad en alguna talla.');
      return;
    }

    setIsAddingUnits(true);
    try {
      await onAddGarmentUnits(stockTargetGarment.id, entries);
      setStockTargetGarment(null);
    } catch {
      // Notificado por el padre
    } finally {
      setIsAddingUnits(false);
    }
  };

  const handleConfirmDeleteGarment = async () => {
    if (!deleteCandidate || !onDeleteGarment) return;
    setIsDeletingGarment(true);
    try {
      await onDeleteGarment(deleteCandidate);
      setDeleteCandidate(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsDeletingGarment(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Editorial Header / Manifiesto */}
      <div className="relative border-b border-[var(--border-subtle)] pb-6 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
              <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)] font-medium">
                Temporada 2026 / 2027
              </p>
            </div>
            <h2 className="font-serif-editorial text-3xl sm:text-4xl text-[var(--text-primary)] italic font-normal tracking-wide">
              Catálogo de Vestidos y Trajes de Gala
            </h2>
            <p className="text-xs text-[var(--text-secondary)] font-light leading-relaxed">
              Cada prenda cuenta con control de disponibilidad y un periodo de limpieza y planchado de 24 a 48 horas entre alquileres.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* View Switcher */}
            <div className="flex items-center border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => setViewMode('ASYMMETRIC')}
                className={`px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 ${
                  viewMode === 'ASYMMETRIC'
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Vista Destacada"
              >
                <Columns className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Destacada</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 ${
                  viewMode === 'GRID'
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Vista en Cuadrícula"
              >
                <Grid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cuadrícula</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('MASTER')}
                className={`px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 ${
                  viewMode === 'MASTER'
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Maestro de Prendas (Listado y edición)"
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Maestro</span>
              </button>
            </div>

            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 sm:px-5 py-2.5 text-xs tracking-wider uppercase font-sans-editorial font-semibold bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] flex items-center gap-2 shadow-[var(--shadow-sm)]"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Nueva Prenda</span>
            </button>
          </div>
        </div>

        {/* Narrative Filters Bar */}
        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none touch-pan-x">
            <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--text-tertiary)] mr-2 flex items-center gap-1 shrink-0">
              <Compass className="w-3 h-3 text-[var(--accent-gold-text)]" /> Ocasión:
            </span>
            {occasions.map((occ) => (
              <button
                key={occ.id}
                onClick={() => setOccasionFilter(occ.id)}
                className={`px-3 py-1 text-xs whitespace-nowrap font-mono border ${
                  occasionFilter === occ.id
                    ? 'bg-[var(--surface-card)] border-[var(--accent-gold)] text-[var(--text-primary)] font-medium shadow-[var(--shadow-sm)]'
                    : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                }`}
              >
                {occ.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter and Search Subtle Strip */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
          <input
            type="text"
            placeholder="Buscar por código, nombre o color..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono shadow-[var(--shadow-sm)]"
          />
        </div>

        <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto scrollbar-none touch-pan-x pb-1 sm:pb-0">
          <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-tertiary)] mr-1 shrink-0">Disponibilidad:</span>
          {[
            { id: 'ALL', label: 'Todas' },
            { id: 'DISPONIBLE', label: 'Disponibles' },
            { id: 'ALQUILADO', label: 'Alquiladas' },
            { id: 'VENDIDO', label: 'Vendidas' },
            { id: 'EN_TINTORERIA', label: 'En Lavandería' },
            { id: 'DADO_DE_BAJA', label: 'Retiradas' }
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setStatusFilter(btn.id)}
              className={`px-2.5 py-1 text-[11px] font-mono border shrink-0 ${
                statusFilter === btn.id
                  ? 'border-[var(--accent-gold)] bg-[var(--surface-card)] text-[var(--text-primary)] font-medium shadow-[var(--shadow-sm)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-subtle)]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Size Chips & Color Swatches Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-2.5 px-3.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] text-xs font-mono">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none touch-pan-x pb-1 md:pb-0">
          <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-tertiary)] mr-1 shrink-0">Talla:</span>
          {sizeFilters.map((sz) => (
            <button
              key={sz.id}
              type="button"
              onClick={() => setSizeFilter(sz.id)}
              className={`px-2.5 py-1 text-[11px] font-mono border shrink-0 transition-colors ${
                sizeFilter === sz.id
                  ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
              }`}
            >
              {sz.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none touch-pan-x pb-1 md:pb-0">
          <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-tertiary)] shrink-0">Tono:</span>
          {colorSwatches.map((sw) => (
            <button
              key={sw.id}
              type="button"
              onClick={() => setColorFilter(sw.id)}
              title={sw.label}
              aria-label={`Filtrar color ${sw.label}`}
              className={`flex items-center gap-1.5 px-2 py-1 border text-[10px] font-mono shrink-0 transition-colors ${
                colorFilter === sw.id
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-light)] text-[var(--text-primary)] font-semibold'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                style={{ background: sw.hex }}
              />
              <span className="hidden xl:inline">{sw.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Garments Display */}
      {viewMode === 'ASYMMETRIC' ? (
        <div className="space-y-10">
          {groupedModels.length === 0 ? (
            <div className="p-16 text-center editorial-card space-y-3">
              <p className="font-serif-editorial text-xl italic text-[var(--text-secondary)]">
                No se encontraron prendas que coincidan con la búsqueda.
              </p>
              <p className="text-xs font-mono text-[var(--text-tertiary)]">
                Prueba seleccionando otra talla, tono u ocasión.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-2 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase tracking-wider"
              >
                Limpiar todos los filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
              {/* Highlight Hero Card (Span 7 cols) */}
              {groupedModels[0] && (
                <div className="lg:col-span-7">
                  <div className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--accent-gold-text)] mb-2 flex items-center gap-1.5 font-medium">
                    <Sparkles className="w-3 h-3" /> Prenda Destacada de Temporada
                  </div>
                  <DressRentalCard
                    item={groupedModels[0].primary}
                    variants={groupedModels[0].units}
                    cartGarmentIds={cartGarmentIds}
                    onBookNow={onBookGarment}
                    onBuyNow={onBuyGarment}
                    onAddToCart={onAddToCart}
                    onSuggestLook={setLookModalGarment}
                    onInspectGarment={setDetailGarment}
                    onShowQr={setQrLabelGarment}
                    onEditGarment={openEditModal}
                    canEdit={canManageGarments}
                    complementCount={complementCounts.get(groupedModels[0].primary.id) ?? 0}
                    isInCart={groupedModels[0].units.some((u) => cartGarmentIds?.includes(u.id))}
                  />
                </div>
              )}

              {/* Editorial Stylist Note & Companion Card (Span 5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                <div className="border border-[var(--border-subtle)] p-6 bg-[var(--surface-elevated)] space-y-3 shadow-[var(--shadow-sm)]">
                  <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)] font-medium">
                    Consejo de Atención
                  </p>
                  <blockquote className="font-serif-editorial text-lg italic text-[var(--text-primary)] font-light leading-relaxed">
                    &ldquo;El mejor ajuste se logra eligiendo la talla correcta y realizando la prueba en sastrería con anticipación al evento.&rdquo;
                  </blockquote>
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--text-secondary)] pt-2 border-t border-[var(--border-subtle)]">
                    I.G.A.V. · Calidad y Puntualidad Garantizada
                  </p>
                </div>

                {groupedModels[1] && (
                  <div>
                    <DressRentalCard
                      item={groupedModels[1].primary}
                      variants={groupedModels[1].units}
                      cartGarmentIds={cartGarmentIds}
                      onBookNow={onBookGarment}
                      onBuyNow={onBuyGarment}
                      onAddToCart={onAddToCart}
                      onSuggestLook={setLookModalGarment}
                      onInspectGarment={setDetailGarment}
                      onShowQr={setQrLabelGarment}
                      onEditGarment={openEditModal}
                      canEdit={canManageGarments}
                      complementCount={complementCounts.get(groupedModels[1].primary.id) ?? 0}
                      isInCart={groupedModels[1].units.some((u) => cartGarmentIds?.includes(u.id))}
                    />
                  </div>
                )}
              </div>

              {/* Remaining garments in balanced 3-column flow */}
              {groupedModels.slice(2).map((group) => (
                <div key={group.key} className="lg:col-span-4">
                  <DressRentalCard
                    item={group.primary}
                    variants={group.units}
                    cartGarmentIds={cartGarmentIds}
                    onBookNow={onBookGarment}
                    onBuyNow={onBuyGarment}
                    onAddToCart={onAddToCart}
                    onSuggestLook={setLookModalGarment}
                    onInspectGarment={setDetailGarment}
                    onShowQr={setQrLabelGarment}
                    onEditGarment={openEditModal}
                    canEdit={canManageGarments}
                    complementCount={complementCounts.get(group.primary.id) ?? 0}
                    isInCart={group.units.some((u) => cartGarmentIds?.includes(u.id))}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : viewMode === 'GRID' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {groupedModels.map((group) => (
            <DressRentalCard
              key={group.key}
              item={group.primary}
              variants={group.units}
              cartGarmentIds={cartGarmentIds}
              onBookNow={onBookGarment}
              onBuyNow={onBuyGarment}
              onAddToCart={onAddToCart}
              onSuggestLook={setLookModalGarment}
              onInspectGarment={setDetailGarment}
              onShowQr={setQrLabelGarment}
              onEditGarment={openEditModal}
              canEdit={canManageGarments}
              complementCount={complementCounts.get(group.primary.id) ?? 0}
              isInCart={group.units.some((u) => cartGarmentIds?.includes(u.id))}
            />
          ))}
        </div>
      ) : (
        <div className="border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-sm)] overflow-hidden">
          <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-[var(--accent-gold-text)]" />
              <h3 className="font-serif-editorial text-lg italic text-[var(--text-primary)]">
                Maestro de Prendas del Inventario
              </h3>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)]">
              <span>{groupedModels.length} modelos · {filteredGarments.length} unidades</span>
              {!canManageGarments && (
                <span className="px-2 py-0.5 border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[10px]">
                  Solo lectura (edición exclusiva Admin)
                </span>
              )}
            </div>
          </div>

          {/* Mobile Master List (< md) */}
          <div className="md:hidden divide-y divide-[var(--border-subtle)]">
            {filteredGarments.length === 0 ? (
              <div className="p-8 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
                No hay prendas que coincidan con el filtro.
              </div>
            ) : (
              filteredGarments.map((g) => (
                <div key={g.id} className="p-3.5 space-y-2.5 bg-[var(--surface-card)]">
                  <div className="flex items-start gap-3">
                    <div className="relative w-12 h-16 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] overflow-hidden">
                      <GarmentImage src={g.imageUrl} alt={g.nombre} sizes="48px" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold text-[var(--accent-gold-text)]">
                          {g.codigoUnico}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                          {formatGarmentStatusLabel(g.estado)}
                        </span>
                      </div>
                      <p className="font-serif-editorial text-sm italic text-[var(--text-primary)] truncate mt-0.5">
                        {g.nombre}
                      </p>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                        {formatSize(g.talla)} · {g.color} · Alquiler S/ {g.precioAlquiler.toFixed(0)}
                        {typeof g.precioVenta === 'number' && g.precioVenta > 0 ? ` · Compra S/ ${g.precioVenta.toFixed(0)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailGarment(g)}
                      className="px-2.5 py-1.5 border border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-secondary)] flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Ficha</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrLabelGarment(g)}
                      className="px-2.5 py-1.5 border border-[var(--border-subtle)] text-[10px] font-mono uppercase text-[var(--text-secondary)] flex items-center gap-1"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                    {canManageGarments && (
                      <>
                        {onAddGarmentUnits && (
                          <button
                            type="button"
                            onClick={() => openAddUnitsModal(g)}
                            className="px-2.5 py-1.5 border border-[var(--accent-sage)]/50 bg-[var(--accent-sage-light)]/60 text-[var(--accent-sage)] text-[10px] font-mono font-semibold uppercase flex items-center gap-1"
                            title="Agregar más tallas o unidades al modelo"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>+ Stock</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(g)}
                          className="px-2.5 py-1.5 border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-light)]/60 text-[var(--accent-gold-text)] text-[10px] font-mono font-semibold uppercase flex items-center gap-1"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteCandidate(g)}
                          className="px-2.5 py-1.5 border border-[var(--accent-burgundy)]/45 text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/50 text-[10px] font-mono uppercase flex items-center gap-1"
                          aria-label={`Eliminar ${g.nombre}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Master Table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] uppercase font-mono text-[9px] tracking-[0.18em]">
                  <th className="p-3.5">Código</th>
                  <th className="p-3.5">Prenda</th>
                  <th className="p-3.5">Talla / Color</th>
                  <th className="p-3.5 text-right">Alquiler</th>
                  <th className="p-3.5 text-right">Compra</th>
                  <th className="p-3.5 text-center">Usos</th>
                  <th className="p-3.5 text-center">Estado</th>
                  <th className="p-3.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
                {filteredGarments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-12 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
                      No hay prendas que coincidan con el filtro.
                    </td>
                  </tr>
                ) : (
                  filteredGarments.map((g) => (
                    <tr key={g.id} className="hover:bg-[var(--surface-elevated)] transition-colors">
                      <td className="p-3.5 font-bold text-[var(--accent-gold-text)] whitespace-nowrap">
                        {g.codigoUnico}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-12 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] overflow-hidden">
                            <GarmentImage src={g.imageUrl} alt={g.nombre} sizes="40px" />
                          </div>
                          <div className="min-w-0 max-w-xs">
                            <div className="font-serif-editorial text-sm italic text-[var(--text-primary)] truncate">
                              {g.nombre}
                            </div>
                            <div className="text-[10px] font-mono text-[var(--text-tertiary)] truncate">
                              {g.categoryName || 'Colección de Gala'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        <span>{formatSize(g.talla)}</span> · <span>{g.color}</span>
                      </td>
                      <td className="p-3.5 text-right font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        S/ {g.precioAlquiler.toFixed(2)}
                      </td>
                      <td className="p-3.5 text-right text-[var(--text-secondary)] whitespace-nowrap">
                        {typeof g.precioVenta === 'number' && g.precioVenta > 0
                          ? `S/ ${g.precioVenta.toFixed(2)}`
                          : '—'}
                      </td>
                      <td className="p-3.5 text-center text-[var(--text-secondary)]">
                        {g.usosAcumulados}/{g.maxUsosRecomendados}
                      </td>
                      <td className="p-3.5 text-center">
                        <span className={`px-2 py-0.5 text-[9px] uppercase tracking-wider font-mono border inline-block ${
                          g.estado === 'DISPONIBLE'
                            ? 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/40'
                            : g.estado === 'VENDIDO'
                            ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/45'
                            : g.estado === 'DADO_DE_BAJA' || g.estado === 'EN_TINTORERIA'
                            ? 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/40'
                            : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}>
                          {formatGarmentStatusLabel(g.estado)}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailGarment(g)}
                            className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-card)]"
                            title="Ver ficha completa"
                            aria-label={`Ver ficha de ${g.nombre}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrLabelGarment(g)}
                            className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-card)]"
                            title="Etiqueta QR"
                            aria-label={`Etiqueta QR de ${g.nombre}`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          {canManageGarments && (
                            <>
                              {onAddGarmentUnits && (
                                <button
                                  type="button"
                                  onClick={() => openAddUnitsModal(g)}
                                  className="p-1.5 border border-[var(--accent-sage)]/45 hover:border-[var(--accent-sage)] text-[var(--accent-sage)] bg-[var(--accent-sage-light)]/50"
                                  title="Agregar tallas o más unidades a este modelo"
                                  aria-label={`Agregar stock a ${g.nombre}`}
                                >
                                  <PackagePlus className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(g)}
                                className="p-1.5 border border-[var(--accent-gold)]/45 hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] bg-[var(--accent-gold-light)]/50"
                                title="Editar prenda (Solo Admin)"
                                aria-label={`Editar ${g.nombre}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteCandidate(g)}
                                className="p-1.5 border border-[var(--accent-burgundy)]/40 hover:border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/40"
                                title="Eliminar o retirar prenda (Solo Admin)"
                                aria-label={`Eliminar ${g.nombre}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Garment Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ transform: 'scale(0.96)', opacity: 0 }}
              animate={{ transform: 'scale(1)', opacity: 1 }}
              exit={{ transform: 'scale(0.96)', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-xl p-4 sm:p-6 relative max-h-[90dvh] overflow-y-auto overscroll-contain space-y-6 shadow-[var(--shadow-lg)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--accent-gold-text)]">
                    {editingGarment ? 'Maestro de Prendas · Edición Admin' : 'Registro de Prenda'}
                  </p>
                  <h3 className="font-serif-editorial text-2xl italic text-[var(--text-primary)]">
                    {editingGarment ? `Editar ${editingGarment.codigoUnico}` : 'Agregar Prenda al Catálogo'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingGarment(null);
                  }}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitGarment} className="space-y-4 text-xs font-mono">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      {editingGarment ? 'Código SKU *' : 'Códigos SKU (Correlativo automático)'}
                    </label>
                    <input
                      type="text"
                      required={Boolean(editingGarment)}
                      readOnly={!editingGarment}
                      placeholder="SKU-GAL-027"
                      value={editingGarment ? codigoUnico : skuPreviewRange}
                      onChange={(e) => setCodigoUnico(e.target.value)}
                      className={`w-full px-3 py-2 border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono ${
                        editingGarment ? 'bg-[var(--surface-elevated)]' : 'bg-[var(--surface-elevated)]/70 opacity-90 cursor-default'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Categoría
                    </label>
                    <select
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="Vestidos de Gala">Vestidos de Gala</option>
                      <option value="Ternos de Gala">Ternos de Gala</option>
                      <option value="Sacos y Trajes">Sacos y Trajes</option>
                      <option value="Accesorios de Gala">Accesorios de Gala</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                    Nombre de la Prenda *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Vestido Largo de Seda Azul"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-sans-editorial"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className={editingGarment ? '' : 'sm:col-span-2'}>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Color
                    </label>
                    <input
                      type="text"
                      placeholder="Verde Esmeralda / Negro"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  {editingGarment && (
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                        Talla
                      </label>
                      <select
                        value={talla}
                        onChange={(e) => setTalla(e.target.value as Garment['talla'])}
                        className="w-full px-3 py-2 bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-gold)]"
                      >
                        <option value="XS">XS (Extra Chica)</option>
                        <option value="S">S (Chica)</option>
                        <option value="M">M (Mediana)</option>
                        <option value="L">L (Grande)</option>
                        <option value="XL">XL (Extra Grande)</option>
                        <option value="XXL">XXL (2XL)</option>
                        <option value="MEDIDA_CUSTOM">A medida / Talla Única</option>
                      </select>
                    </div>
                  )}
                </div>

                {!editingGarment && (
                  <div className="border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="block text-[10px] uppercase tracking-[0.16em] text-[var(--accent-gold-text)] font-semibold">
                          Curva de Tallas y Stock Inicial *
                        </span>
                        <span className="text-[10px] text-[var(--text-tertiary)]">
                          Crea el modelo una vez y genera cada unidad con su código QR único.
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setTallasStock({
                              ...createEmptySizeMatrix(0),
                              S: 1,
                              M: 1,
                              L: 1
                            })
                          }
                          className="px-2 py-1 text-[9px] uppercase tracking-wider border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)]"
                        >
                          Curva S-M-L
                        </button>
                        <span className="px-2 py-1 text-[10px] font-bold bg-[var(--accent-gold-light)] border border-[var(--accent-gold)]/45 text-[var(--accent-gold-text)]">
                          {totalSelectedUnits} {totalSelectedUnits === 1 ? 'unidad' : 'unidades'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {SIZE_MATRIX_ORDER.map((sz) => {
                        const qty = tallasStock[sz.id] || 0;
                        return (
                          <div
                            key={sz.id}
                            className={`flex items-center justify-between px-2.5 py-1.5 border ${
                              qty > 0
                                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-light)]/55 text-[var(--text-primary)]'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <span className="text-[11px] font-bold">{sz.shortLabel}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setTallasStock((prev) => ({
                                    ...prev,
                                    [sz.id]: Math.max(0, (prev[sz.id] || 0) - 1)
                                  }))
                                }
                                className="w-5 h-5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-center leading-none"
                                aria-label={`Disminuir cantidad talla ${sz.shortLabel}`}
                              >
                                -
                              </button>
                              <span className="w-5 text-center text-[11px] font-bold">{qty}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTallasStock((prev) => ({
                                    ...prev,
                                    [sz.id]: Math.min(25, (prev[sz.id] || 0) + 1)
                                  }))
                                }
                                className="w-5 h-5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-center leading-none"
                                aria-label={`Aumentar cantidad talla ${sz.shortLabel}`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Precio Alquiler (S/)
                    </label>
                    <input
                      type="number"
                      value={precioAlquiler}
                      onChange={(e) => setPrecioAlquiler(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Garantía (S/)
                    </label>
                    <input
                      type="number"
                      value={depositoGarantia}
                      onChange={(e) => setDepositoGarantia(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Precio Venta (S/)
                    </label>
                    <input
                      type="number"
                      value={precioVenta}
                      onChange={(e) => setPrecioVenta(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Horas en Lavandería
                    </label>
                    <input
                      type="number"
                      value={horasTintoreriaBloqueo}
                      onChange={(e) => setHorasTintoreriaBloqueo(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Límite de Usos
                    </label>
                    <input
                      type="number"
                      value={maxUsosRecomendados}
                      onChange={(e) => setMaxUsosRecomendados(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                    Foto de la Prenda (URL)
                  </label>
                  <input
                    type="url"
                    placeholder="https://images.unsplash.com/..."
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono text-[11px]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                    Descripción y Detalles de Tela
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Seda con forro suave, bordados en pedrería y corte favorecedor."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-sans-editorial"
                  />
                </div>

                {editingGarment && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Estado en Inventario
                    </label>
                    <select
                      value={estado}
                      onChange={(e) => setEstado(e.target.value as Garment['estado'])}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="DISPONIBLE">Disponible</option>
                      <option value="ALQUILADO">Alquilado</option>
                      <option value="RESERVADO">Reservado</option>
                      <option value="EN_TINTORERIA">En Lavandería</option>
                      <option value="EN_REPARACION">En Reparación</option>
                      <option value="VENDIDO">Vendido</option>
                      <option value="DADO_DE_BAJA">Retirado (Baja)</option>
                    </select>
                  </div>
                )}

                <div className="pt-3 flex justify-end gap-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    disabled={isSavingGarment}
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingGarment(null);
                    }}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-mono uppercase tracking-wider"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingGarment}
                    className="px-5 py-2 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] hover:bg-[var(--accent-gold-hover)] text-xs font-mono font-semibold tracking-wider uppercase flex items-center gap-1.5 disabled:opacity-55"
                  >
                    {isSavingGarment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {editingGarment
                        ? 'Guardar Cambios'
                        : totalSelectedUnits > 1
                        ? `Guardar ${totalSelectedUnits} Unidades`
                        : 'Guardar Prenda'}
                    </span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <LookSuggestionsModal
        baseGarment={lookModalGarment}
        allGarments={garments}
        cartGarmentIds={cartGarmentIds || []}
        storeId={storeId}
        onClose={() => setLookModalGarment(null)}
        onAddToCart={(g) => onAddToCart?.(g)}
        onAddLookToCart={(items) => {
          if (onAddLookToCart) {
            onAddLookToCart(items);
          } else {
            items.forEach((it) => onAddToCart?.(it));
            onOpenCart?.();
          }
        }}
        onOpenCart={() => onOpenCart?.()}
      />

      <GarmentDetailModal
        garment={detailGarment}
        modelVariants={detailModelVariants}
        orders={orders}
        isInCart={detailGarment ? cartGarmentIds?.includes(detailGarment.id) : false}
        canEdit={canManageGarments}
        onClose={() => setDetailGarment(null)}
        onBookNow={(g) => onBookGarment?.(g)}
        onBuyNow={(g) => onBuyGarment?.(g)}
        onEditGarment={openEditModal}
        onAddMoreUnits={canManageGarments && onAddGarmentUnits ? openAddUnitsModal : undefined}
        onAddToCart={(g) => onAddToCart?.(g)}
        onSuggestLook={(g) => setLookModalGarment(g)}
        onShowQr={(g) => setQrLabelGarment(g)}
      />

      {/* Add Size / Stock Units to Existing Model Modal (Admin Only) */}
      <AnimatePresence>
        {stockTargetGarment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ transform: 'scale(0.96)', opacity: 0 }}
              animate={{ transform: 'scale(1)', opacity: 1 }}
              exit={{ transform: 'scale(0.96)', opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg p-5 sm:p-6 shadow-[var(--shadow-lg)] space-y-4"
            >
              <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-sage)] block">
                    Modelo Existente · Ampliar Tallas / Stock
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    {stockTargetGarment.nombre}
                  </h3>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                    Color {stockTargetGarment.color} · Próximos SKU: {computeSkuRangePreview(addUnitsStartCode, totalAddUnitsCount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStockTargetGarment(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal de stock"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitAddUnits} className="space-y-4 text-xs font-mono">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SIZE_MATRIX_ORDER.map((sz) => {
                    const qty = addUnitsMatrix[sz.id] || 0;
                    return (
                      <div
                        key={sz.id}
                        className={`flex items-center justify-between px-2.5 py-2 border ${
                          qty > 0
                            ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-light)]/55 text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span className="text-[11px] font-bold">{sz.shortLabel}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setAddUnitsMatrix((prev) => ({
                                ...prev,
                                [sz.id]: Math.max(0, (prev[sz.id] || 0) - 1)
                              }))
                            }
                            className="w-5 h-5 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-center leading-none"
                          >
                            -
                          </button>
                          <span className="w-5 text-center text-[11px] font-bold">{qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setAddUnitsMatrix((prev) => ({
                                ...prev,
                                [sz.id]: Math.min(25, (prev[sz.id] || 0) + 1)
                              }))
                            }
                            className="w-5 h-5 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-center leading-none"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Total a generar: <strong className="text-[var(--text-primary)]">{totalAddUnitsCount}</strong> {totalAddUnitsCount === 1 ? 'unidad' : 'unidades'}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isAddingUnits}
                      onClick={() => setStockTargetGarment(null)}
                      className="px-4 py-2 border border-[var(--border-subtle)] text-[var(--text-secondary)] uppercase"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isAddingUnits || totalAddUnitsCount === 0}
                      className="px-4 py-2 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                    >
                      {isAddingUnits && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>Generar Unidades</span>
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <QrLabelModal
        garment={qrLabelGarment}
        onClose={() => setQrLabelGarment(null)}
      />

      {/* Delete / Retire Garment Confirmation Modal (Admin Only) */}
      <AnimatePresence>
        {deleteCandidate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ transform: 'scale(0.96)', opacity: 0 }}
              animate={{ transform: 'scale(1)', opacity: 1 }}
              exit={{ transform: 'scale(0.96)', opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-md p-5 sm:p-6 shadow-[var(--shadow-lg)] space-y-4"
            >
              <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-burgundy)] block">
                    Maestro de Prendas · Eliminar
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    ¿Eliminar {deleteCandidate.codigoUnico}?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteCandidate(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar confirmación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Prenda: <strong className="text-[var(--text-primary)]">{deleteCandidate.nombre}</strong>.
                Si no tiene alquileres ni ventas registradas se eliminará de la base de datos; si ya figura en algún contrato se marcará como <strong>Retirada</strong> para preservar el historial.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeletingGarment}
                  onClick={() => setDeleteCandidate(null)}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingGarment}
                  onClick={() => void handleConfirmDeleteGarment()}
                  className="px-4 py-2 bg-[var(--accent-burgundy)] text-white text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                >
                  {isDeletingGarment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirmar</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
