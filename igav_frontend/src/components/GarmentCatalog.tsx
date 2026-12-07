'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Plus,
  Sparkles,
  X,
  Compass,
  Grid,
  Columns
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment } from '../lib/types';
import { getComplementCount, isComplementGarment } from '../lib/recommendations';
import { DressRentalCard } from './ui/DressRentalCard';
import { LookSuggestionsModal } from './LookSuggestionsModal';
import { GarmentDetailModal } from './GarmentDetailModal';
import { QrLabelModal } from './QrLabelModal';
import { Order } from '../lib/types';
import { toast } from 'sonner';

interface GarmentCatalogProps {
  garments: Garment[];
  orders?: Order[];
  storeId?: number;
  onAddGarment: (garment: Omit<Garment, 'id' | 'usosAcumulados'>) => Promise<void>;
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
  onAddGarment,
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
  const [viewMode, setViewMode] = useState<'ASYMMETRIC' | 'GRID'>('ASYMMETRIC');
  const [lookModalGarment, setLookModalGarment] = useState<Garment | null>(null);
  const [detailGarment, setDetailGarment] = useState<Garment | null>(null);
  const [qrLabelGarment, setQrLabelGarment] = useState<Garment | null>(null);

  // Form State
  const [nombre, setNombre] = useState('');
  const [codigoUnico, setCodigoUnico] = useState('');
  const [color, setColor] = useState('');
  const [talla, setTalla] = useState<Garment['talla']>('M');
  const [precioAlquiler, setPrecioAlquiler] = useState(280);
  const [precioVenta, setPrecioVenta] = useState(1800);
  const [depositoGarantia, setDepositoGarantia] = useState(120);
  const [maxUsosRecomendados, setMaxUsosRecomendados] = useState(10);
  const [horasTintoreriaBloqueo, setHorasTintoreriaBloqueo] = useState(24);
  const [categoryName, setCategoryName] = useState('Vestidos de Gala');
  const [descripcion, setDescripcion] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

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

  const resetAllFilters = () => {
    setSearch('');
    setOccasionFilter('TODAS');
    setStatusFilter('ALL');
    setSizeFilter('ALL');
    setColorFilter('ALL');
  };

  const handleSubmitNewGarment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre || !codigoUnico) {
      toast.error('Por favor completa el nombre y el código de la prenda.');
      return;
    }

    try {
      await onAddGarment({
        codigoUnico,
        nombre,
        descripcion: descripcion || 'Prenda de gala confeccionada con telas seleccionadas y acabados de sastrería.',
        color: color || 'Negro',
        talla,
        precioAlquiler: Number(precioAlquiler),
        precioVenta: Number(precioVenta),
        depositoGarantia: Number(depositoGarantia),
        estado: 'DISPONIBLE',
        maxUsosRecomendados: Number(maxUsosRecomendados),
        horasTintoreriaBloqueo: Number(horasTintoreriaBloqueo),
        categoryName,
        imageUrl: imageUrl || 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800'
      });

      setIsModalOpen(false);
      setNombre('');
      setCodigoUnico('');
      setImageUrl('');
    } catch {
      // El error ya es notificado por el componente padre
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

          <div className="flex items-center gap-3">
            {/* View Switcher */}
            <div className="hidden sm:flex items-center border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 text-xs font-mono">
              <button
                onClick={() => setViewMode('ASYMMETRIC')}
                className={`px-3 py-1.5 flex items-center gap-1.5 ${
                  viewMode === 'ASYMMETRIC'
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Vista Destacada"
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Destacada</span>
              </button>
              <button
                onClick={() => setViewMode('GRID')}
                className={`px-3 py-1.5 flex items-center gap-1.5 ${
                  viewMode === 'GRID'
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Vista en Cuadrícula"
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Cuadrícula</span>
              </button>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-5 py-2.5 text-xs tracking-wider uppercase font-sans-editorial font-semibold bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] flex items-center gap-2 shadow-[var(--shadow-sm)]"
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
            { id: 'EN_TINTORERIA', label: 'En Lavandería' }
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
          {filteredGarments.length === 0 ? (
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
              {filteredGarments[0] && (
                <div className="lg:col-span-7">
                  <div className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--accent-gold-text)] mb-2 flex items-center gap-1.5 font-medium">
                    <Sparkles className="w-3 h-3" /> Prenda Destacada de Temporada
                  </div>
                  <DressRentalCard
                    item={filteredGarments[0]}
                    onBookNow={onBookGarment}
                    onBuyNow={onBuyGarment}
                    onAddToCart={onAddToCart}
                    onSuggestLook={setLookModalGarment}
                    onInspectGarment={setDetailGarment}
                    onShowQr={setQrLabelGarment}
                    complementCount={complementCounts.get(filteredGarments[0].id) ?? 0}
                    isInCart={cartGarmentIds?.includes(filteredGarments[0].id)}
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

                {filteredGarments[1] && (
                  <div>
                    <DressRentalCard
                      item={filteredGarments[1]}
                      onBookNow={onBookGarment}
                      onBuyNow={onBuyGarment}
                      onAddToCart={onAddToCart}
                      onSuggestLook={setLookModalGarment}
                      onInspectGarment={setDetailGarment}
                      onShowQr={setQrLabelGarment}
                      complementCount={complementCounts.get(filteredGarments[1].id) ?? 0}
                      isInCart={cartGarmentIds?.includes(filteredGarments[1].id)}
                    />
                  </div>
                )}
              </div>

              {/* Remaining garments in balanced 3-column flow */}
              {filteredGarments.slice(2).map((garment) => (
                <div key={garment.id} className="lg:col-span-4">
                  <DressRentalCard
                    item={garment}
                    onBookNow={onBookGarment}
                    onBuyNow={onBuyGarment}
                    onAddToCart={onAddToCart}
                    onSuggestLook={setLookModalGarment}
                    onInspectGarment={setDetailGarment}
                    onShowQr={setQrLabelGarment}
                    complementCount={complementCounts.get(garment.id) ?? 0}
                    isInCart={cartGarmentIds?.includes(garment.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredGarments.map((garment) => (
            <DressRentalCard
              key={garment.id}
              item={garment}
              onBookNow={onBookGarment}
              onBuyNow={onBuyGarment}
              onAddToCart={onAddToCart}
              onSuggestLook={setLookModalGarment}
              onInspectGarment={setDetailGarment}
              onShowQr={setQrLabelGarment}
              complementCount={complementCounts.get(garment.id) ?? 0}
              isInCart={cartGarmentIds?.includes(garment.id)}
            />
          ))}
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
                    Registro de Prenda
                  </p>
                  <h3 className="font-serif-editorial text-2xl italic text-[var(--text-primary)]">
                    Agregar Prenda al Catálogo
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitNewGarment} className="space-y-4 text-xs font-mono">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                      Código *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="SKU-GAL-008"
                      value={codigoUnico}
                      onChange={(e) => setCodigoUnico(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono"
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
                  <div>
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
                      <option value="MEDIDA_CUSTOM">A medida</option>
                    </select>
                  </div>
                </div>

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

                <div className="pt-3 flex justify-end gap-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-mono uppercase tracking-wider"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] hover:bg-[var(--accent-gold-hover)] text-xs font-mono font-semibold tracking-wider uppercase"
                  >
                    Guardar Prenda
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
        orders={orders}
        isInCart={detailGarment ? cartGarmentIds?.includes(detailGarment.id) : false}
        onClose={() => setDetailGarment(null)}
        onBookNow={(g) => onBookGarment?.(g)}
        onBuyNow={(g) => onBuyGarment?.(g)}
        onAddToCart={(g) => onAddToCart?.(g)}
        onSuggestLook={(g) => setLookModalGarment(g)}
        onShowQr={(g) => setQrLabelGarment(g)}
      />

      <QrLabelModal
        garment={qrLabelGarment}
        onClose={() => setQrLabelGarment(null)}
      />
    </div>
  );
};
