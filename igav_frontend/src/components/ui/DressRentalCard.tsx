'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, ShoppingBag, Check, Sparkles, QrCode, Tag, Pencil } from 'lucide-react';
import { Garment } from '../../lib/types';
import { GarmentImage } from './GarmentImage';
import { formatSize } from '../../lib/formatters';

const SIZE_ORDER: Garment['talla'][] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'MEDIDA_CUSTOM'];

interface DressRentalCardProps {
  item: Garment;
  variants?: Garment[];
  cartGarmentIds?: number[];
  onBookNow?: (item: Garment) => void;
  onBuyNow?: (item: Garment) => void;
  onAddToCart?: (item: Garment) => void;
  onSuggestLook?: (item: Garment) => void;
  onInspectGarment?: (item: Garment) => void;
  onShowQr?: (item: Garment) => void;
  onEditGarment?: (item: Garment) => void;
  canEdit?: boolean;
  complementCount?: number;
  isInCart?: boolean;
}

export const DressRentalCard: React.FC<DressRentalCardProps> = ({
  item,
  variants,
  cartGarmentIds,
  onBookNow,
  onBuyNow,
  onAddToCart,
  onSuggestLook,
  onInspectGarment,
  onShowQr,
  onEditGarment,
  canEdit = false,
  complementCount = 0,
  isInCart
}) => {
  const [selectedSizeOverride, setSelectedSizeOverride] = useState<Garment['talla'] | null>(null);

  const units = useMemo(
    () => (variants && variants.length > 0 ? variants : [item]),
    [variants, item]
  );

  const sizeBuckets = useMemo(() => {
    const map = new Map<Garment['talla'], { talla: Garment['talla']; units: Garment[]; availableUnits: Garment[] }>();
    for (const u of units) {
      const existing = map.get(u.talla) ?? { talla: u.talla, units: [], availableUnits: [] };
      existing.units.push(u);
      if (u.estado === 'DISPONIBLE') {
        existing.availableUnits.push(u);
      }
      map.set(u.talla, existing);
    }
    return Array.from(map.values()).sort(
      (a, b) => SIZE_ORDER.indexOf(a.talla) - SIZE_ORDER.indexOf(b.talla)
    );
  }, [units]);

  const effectiveSize =
    selectedSizeOverride && sizeBuckets.some((b) => b.talla === selectedSizeOverride)
      ? selectedSizeOverride
      : (sizeBuckets.find((b) => b.availableUnits.length > 0)?.talla ?? item.talla);

  const activeBucket = sizeBuckets.find((b) => b.talla === effectiveSize) ?? sizeBuckets[0];
  const activeUnit =
    activeBucket?.availableUnits.find((u) => !cartGarmentIds?.includes(u.id)) ??
    activeBucket?.availableUnits[0] ??
    activeBucket?.units[0] ??
    item;

  const totalUnitsCount = units.length;
  const totalAvailableCount = units.filter((u) => u.estado === 'DISPONIBLE').length;
  const isAvailable = activeUnit.estado === 'DISPONIBLE';
  const activeIsInCart = Boolean(
    isInCart || (cartGarmentIds ? cartGarmentIds.includes(activeUnit.id) : false)
  );
  const hasSalePrice = typeof activeUnit.precioVenta === 'number' && activeUnit.precioVenta > 0;
  const collectionLabel = activeUnit.categoryName || 'Colección de Gala';

  return (
    <div className="editorial-card group relative flex flex-col justify-between p-3.5">
      {/* Editorial Image Stage with 3:4 aspect ratio */}
      <div
        onClick={() => onInspectGarment?.(activeUnit)}
        className={`relative aspect-[3/4] w-full overflow-hidden bg-[var(--surface-elevated)] mb-3.5 ${onInspectGarment ? 'cursor-pointer' : ''}`}
      >
        <GarmentImage
          src={activeUnit.imageUrl}
          alt={activeUnit.nombre}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03]"
        />

        {/* Ambient Vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent pointer-events-none" />

        {/* Top Minimalist Archive Tag + Quick QR */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] font-mono bg-[var(--photo-overlay-dark)] backdrop-blur-md text-[var(--photo-overlay-text)] border border-white/15">
            {activeUnit.codigoUnico}
          </span>
          {onShowQr && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onShowQr(activeUnit);
              }}
              className="w-6 h-6 bg-[var(--photo-overlay-dark)] backdrop-blur-md text-[var(--photo-overlay-text)] border border-white/15 hover:border-[var(--accent-gold)] flex items-center justify-center"
              title="Ver etiqueta QR"
              aria-label={`Ver etiqueta QR de ${activeUnit.nombre}`}
            >
              <QrCode className="w-3 h-3" />
            </button>
          )}
          {canEdit && onEditGarment && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditGarment(activeUnit);
              }}
              className="w-6 h-6 bg-[var(--photo-overlay-dark)] backdrop-blur-md text-[var(--photo-overlay-text)] border border-white/15 hover:border-[var(--accent-gold)] flex items-center justify-center"
              title="Editar prenda (Solo Admin)"
              aria-label={`Editar ${activeUnit.nombre}`}
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Status Indicator */}
        <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
          <span className={`px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] font-mono border backdrop-blur-md ${
            isAvailable
              ? 'bg-[var(--photo-badge-sage)] text-[var(--photo-overlay-text)] border-white/20'
              : activeUnit.estado === 'EN_TINTORERIA'
              ? 'bg-[var(--photo-badge-burgundy)] text-[var(--photo-overlay-text)] border-white/20'
              : activeUnit.estado === 'VENDIDO'
              ? 'bg-[#2C2520]/90 text-[#F6E5C6] border-[#E5C9A4]/50'
              : 'bg-[var(--photo-overlay-dark)] text-[var(--photo-badge-gold-text)] border-[var(--photo-badge-gold-text)]/40'
          }`}>
            {isAvailable
              ? 'Disponible'
              : activeUnit.estado === 'EN_TINTORERIA'
              ? 'En Lavandería'
              : activeUnit.estado === 'VENDIDO'
              ? 'Vendido'
              : activeUnit.estado === 'DADO_DE_BAJA'
              ? 'Retirado'
              : 'Alquilado'}
          </span>
          {totalUnitsCount > 1 && (
            <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--photo-overlay-dark)] text-[var(--photo-overlay-text)] border border-white/15 backdrop-blur-md">
              {totalAvailableCount}/{totalUnitsCount} uds.
            </span>
          )}
        </div>

        {/* Specs on Bottom Left */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex justify-between items-center text-[10px] text-[var(--photo-overlay-text)] font-mono tracking-wider">
          <span className="bg-[var(--photo-overlay-dark)] backdrop-blur-md px-2 py-0.5 border border-white/15">
            Talla: {formatSize(activeUnit.talla)} · {activeUnit.color || 'Clásico'}
          </span>
          {activeUnit.horasTintoreriaBloqueo && (
            <span className="bg-[var(--photo-overlay-dark)] backdrop-blur-md px-1.5 py-0.5 border border-white/15 text-[9px]">
              Lavandería: {activeUnit.horasTintoreriaBloqueo}h
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="space-y-2.5">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--text-secondary)] font-mono">
            {collectionLabel}
          </p>
          <h3 className="font-serif-editorial text-lg text-[var(--text-primary)] italic font-normal line-clamp-1 mt-0.5">
            {activeUnit.nombre}
          </h3>
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1 font-light leading-relaxed">
            {activeUnit.descripcion || 'Prenda confeccionada a medida con telas seleccionadas para eventos formales.'}
          </p>
        </div>

        {/* Multi-size Selector when grouped model has multiple units/sizes */}
        {totalUnitsCount > 1 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {sizeBuckets.map((bucket) => {
              const selected = bucket.talla === effectiveSize;
              const avail = bucket.availableUnits.length;
              return (
                <button
                  key={bucket.talla}
                  type="button"
                  onClick={() => setSelectedSizeOverride(bucket.talla)}
                  title={`${avail} disponible(s) de ${bucket.units.length} en talla ${formatSize(bucket.talla)}`}
                  className={`px-2 py-0.5 text-[10px] font-mono border transition-colors ${
                    selected
                      ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                      : avail > 0
                      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
                      : 'bg-transparent text-[var(--text-tertiary)] border-[var(--border-subtle)]/60 opacity-60'
                  }`}
                >
                  {formatSize(bucket.talla)}
                  {bucket.units.length > 1 ? ` (${avail})` : ''}
                </button>
              );
            })}
          </div>
        )}

        {/* Pricing */}
        <div className="pt-2.5 border-t border-[var(--border-subtle)] text-xs space-y-1.5">
          <div className="flex items-end justify-between">
            <div>
              <span className="text-[9px] text-[var(--text-secondary)] block uppercase tracking-[0.16em] font-mono">
                Alquiler
              </span>
              <span className="font-serif-editorial text-xl italic font-semibold text-[var(--accent-gold-text)]">
                S/ {activeUnit.precioAlquiler.toFixed(2)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[9px] text-[var(--text-secondary)] block uppercase tracking-[0.16em] font-mono">
                Garantía
              </span>
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                S/ {activeUnit.depositoGarantia.toFixed(2)}
              </span>
            </div>
          </div>

          {hasSalePrice && (
            <div className="flex items-center justify-between pt-1 border-t border-dashed border-[var(--border-subtle)]/80 font-mono text-[11px]">
              <span className="text-[9px] uppercase tracking-[0.14em] text-[var(--text-secondary)] flex items-center gap-1">
                <Tag className="w-3 h-3 text-[var(--accent-gold-text)]" />
                <span>Precio Compra</span>
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                S/ {activeUnit.precioVenta!.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1.5">
          <div className="grid grid-cols-5 gap-2">
            <button
              onClick={() => onBookNow?.(activeUnit)}
              disabled={!isAvailable}
              className={`col-span-3 py-2 px-3 text-xs tracking-wider uppercase font-mono font-semibold flex items-center justify-center gap-1.5 border active:scale-[0.98] transition-transform ${
                isAvailable
                  ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] hover:bg-[var(--accent-gold-hover)] border-[var(--accent-gold)]'
                  : 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border-[var(--border-subtle)] cursor-not-allowed'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{isAvailable ? 'Alquilar Ahora' : 'No Disponible'}</span>
            </button>

            <button
              onClick={() => onAddToCart?.(activeUnit)}
              disabled={!isAvailable}
              className={`col-span-2 py-2 px-2 text-xs tracking-wider uppercase font-mono font-medium flex items-center justify-center gap-1 border active:scale-[0.98] transition-transform ${
                !isAvailable
                  ? 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border-[var(--border-subtle)] cursor-not-allowed'
                  : activeIsInCart
                  ? 'bg-[var(--accent-sage-solid)] text-[var(--text-on-solid)] border-[var(--accent-sage-solid)]'
                  : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold-text)]'
              }`}
              title={activeIsInCart ? 'Agregada al carrito' : 'Agregar al carrito'}
            >
              {activeIsInCart ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span className="text-[10px]">En Carrito</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="text-[10px]">+ Carrito</span>
                </>
              )}
            </button>
          </div>

          {isAvailable && hasSalePrice && onBuyNow && (
            <button
              type="button"
              onClick={() => onBuyNow(activeUnit)}
              className="w-full min-h-[34px] px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.15em] text-[var(--text-primary)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold-text)] border border-[var(--border-subtle)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            >
              <Tag className="w-3 h-3 shrink-0 text-[var(--accent-gold-text)]" />
              <span>Comprar (S/ {activeUnit.precioVenta!.toFixed(2)})</span>
            </button>
          )}

          {isAvailable && onSuggestLook && complementCount > 0 && (
            <button
              type="button"
              onClick={() => onSuggestLook(activeUnit)}
              className="w-full min-h-[36px] px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--accent-gold-text)] bg-[var(--accent-gold-light)]/55 hover:bg-[var(--accent-gold-light)] border border-[var(--accent-gold)]/35 hover:border-[var(--accent-gold)] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Completa el Look ({complementCount})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
