'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, Calendar, ShoppingBag, Sparkles, QrCode, Ruler, CheckCircle2, Clock, Tag, Pencil, PackagePlus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Order } from '../lib/types';
import { GarmentImage } from './ui/GarmentImage';
import { classifyGarmentArchetype } from '../lib/recommendations';
import { formatSize, isActiveRentalOrder } from '../lib/formatters';

interface GarmentDetailModalProps {
  garment: Garment | null;
  modelVariants?: Garment[];
  orders: Order[];
  isInCart?: boolean;
  canEdit?: boolean;
  onClose: () => void;
  onBookNow: (garment: Garment) => void;
  onBuyNow?: (garment: Garment) => void;
  onEditGarment?: (garment: Garment) => void;
  onAddMoreUnits?: (garment: Garment) => void;
  onAddToCart: (garment: Garment) => void;
  onSuggestLook: (garment: Garment) => void;
  onShowQr: (garment: Garment) => void;
}

export const GarmentDetailModal: React.FC<GarmentDetailModalProps> = ({
  garment,
  modelVariants,
  orders,
  isInCart = false,
  canEdit = false,
  onClose,
  onBookNow,
  onBuyNow,
  onEditGarment,
  onAddMoreUnits,
  onAddToCart,
  onSuggestLook,
  onShowQr
}) => {
  const [unitOverride, setUnitOverride] = useState<{ baseId: number; unitId: number } | null>(null);

  const displayedGarment = useMemo(() => {
    if (!garment) return null;
    if (modelVariants && unitOverride && unitOverride.baseId === garment.id) {
      return modelVariants.find((u) => u.id === unitOverride.unitId) ?? garment;
    }
    return garment;
  }, [garment, modelVariants, unitOverride]);
  useEffect(() => {
    if (!garment) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [garment, onClose]);

  const activeGarment = displayedGarment ?? garment;

  const fitGuidance = useMemo(() => {
    if (!activeGarment) return '';
    const archetype = classifyGarmentArchetype(activeGarment);
    switch (archetype) {
      case 'DRESS':
        return `Corte estilizado talla ${formatSize(activeGarment.talla)}. Permite ajuste temporal de bastas y busto en sastrería IGAV sin alterar costuras originales.`;
      case 'SUIT':
        return `Sastrería de etiqueta talla ${formatSize(activeGarment.talla)}. Incluye entalle temporal de cintura, mangas y largo de pantalón según altura del cliente.`;
      case 'WOMENS_HEELS':
      case 'MENS_SHOES':
        return 'Calzado acondicionado con plantillas higiénicas y suela verificada antes de cada entrega.';
      default:
        return 'Accesorio verificado e higienizado bajo protocolo de gala IGAV antes de cada evento.';
    }
  }, [activeGarment]);

  const upcomingBookings = useMemo(() => {
    if (!activeGarment) return [];
    return orders.filter(
      (o) =>
        isActiveRentalOrder(o.estado) &&
        o.items?.some((it) => it.garmentId === activeGarment.id)
    );
  }, [activeGarment, orders]);
  const isAvailable = activeGarment?.estado === 'DISPONIBLE';

  return (
    <AnimatePresence>
      {activeGarment && garment && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md">
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ transform: 'translateY(16px)', opacity: 0 }}
            animate={{ transform: 'translateY(0px)', opacity: 1 }}
            exit={{ transform: 'translateY(16px)', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full sm:max-w-3xl bg-[var(--surface-card)] border-t sm:border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-none max-h-[90dvh] flex flex-col shadow-[var(--shadow-lg)] overflow-hidden text-[var(--text-primary)]"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto mt-2.5 sm:hidden shrink-0" />

            <div className="flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 md:grid-cols-12">
              {/* Photo Stage */}
              <div className="md:col-span-5 relative aspect-[4/3] md:aspect-auto md:min-h-[380px] bg-[var(--surface-elevated)] border-b md:border-b-0 md:border-r border-[var(--border-subtle)]">
                <GarmentImage
                  src={activeGarment.imageUrl}
                  alt={activeGarment.nombre}
                  sizes="(max-width: 768px) 100vw, 320px"
                  priority
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.18em] bg-[var(--photo-overlay-dark)] text-[var(--photo-overlay-text)] border border-white/15 backdrop-blur-md">
                    {activeGarment.codigoUnico}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="md:hidden absolute top-3 right-3 w-9 h-9 bg-black/60 text-white flex items-center justify-center backdrop-blur-md border border-white/20"
                  aria-label="Cerrar ficha"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Details & Availability */}
              <div className="md:col-span-7 p-4 sm:p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[var(--accent-gold-text)] block">
                        {garment.categoryName || 'Colección de Gala'}
                      </span>
                      <h3 className="font-serif-editorial text-2xl italic text-[var(--text-primary)] leading-snug mt-0.5">
                        {garment.nombre}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      className="hidden md:flex p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
                      aria-label="Cerrar ficha"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {garment.descripcion}
                  </p>

                  {/* Spec Chips */}
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                    <span className="px-2.5 py-1 border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                      Talla: <strong>{formatSize(activeGarment.talla)}</strong>
                    </span>
                    <span className="px-2.5 py-1 border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                      Color: <strong>{activeGarment.color}</strong>
                    </span>
                    <span className="px-2.5 py-1 border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                      Usos: <strong>{activeGarment.usosAcumulados}/{activeGarment.maxUsosRecomendados}</strong>
                    </span>
                  </div>

                  {/* Variants selector if model has multiple units */}
                  {modelVariants && modelVariants.length > 1 && (
                    <div className="p-2.5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-1.5">
                      <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--text-secondary)] block">
                        Unidades disponibles de este modelo ({modelVariants.length}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {modelVariants.map((unit) => {
                          const selected = unit.id === activeGarment.id;
                          return (
                            <button
                              key={unit.id}
                              type="button"
                              onClick={() => setUnitOverride({ baseId: garment.id, unitId: unit.id })}
                              className={`px-2 py-1 text-[10px] font-mono border ${
                                selected
                                  ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                                  : unit.estado === 'DISPONIBLE'
                                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
                                  : 'bg-transparent text-[var(--text-tertiary)] border-[var(--border-subtle)] opacity-60'
                              }`}
                            >
                              {formatSize(unit.talla)} · {unit.codigoUnico}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Stylist Fit Note */}
                  <div className="p-3 border border-[var(--accent-gold)]/35 bg-[var(--accent-gold-light)]/40 space-y-1">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] flex items-center gap-1.5 font-semibold">
                      <Ruler className="w-3.5 h-3.5" />
                      <span>Nota de Calce y Sastrería</span>
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {fitGuidance}
                    </p>
                  </div>

                  {/* Upcoming Booked Windows */}
                  <div className="p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-1.5">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                      <span>Disponibilidad y Próximas Reservas</span>
                    </p>
                    {upcomingBookings.length === 0 ? (
                      <p className="text-xs text-[var(--accent-sage)] flex items-center gap-1.5 font-mono">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Libre de reservas conflictivas ({garment.horasTintoreriaBloqueo || 24}h lavado entre eventos)</span>
                      </p>
                    ) : (
                      <div className="space-y-1 text-[11px] font-mono">
                        {upcomingBookings.map((o) => (
                          <div key={o.id} className="flex justify-between text-[var(--accent-burgundy)]">
                            <span>{o.codigoContrato} ({o.clienteNombreCompleto})</span>
                            <span>{o.fechaEntregaAcordada} → {o.fechaDevolucionAcordada}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pricing + Actions */}
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[var(--text-secondary)] block">Alquiler (4 días)</span>
                      <span className="font-serif-editorial text-2xl italic font-semibold text-[var(--accent-gold-text)]">
                        S/ {garment.precioAlquiler.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[var(--text-secondary)] block">Garantía</span>
                      <span className="font-mono text-sm font-semibold text-[var(--accent-sage)]">
                        S/ {garment.depositoGarantia.toFixed(2)}
                      </span>
                    </div>
                    {typeof garment.precioVenta === 'number' && garment.precioVenta > 0 && (
                      <div className="col-span-2 sm:col-span-1 sm:text-right">
                        <span className="text-[10px] font-mono uppercase text-[var(--text-secondary)] block">Compra Directa</span>
                        <span className="font-mono text-base font-bold text-[var(--text-primary)]">
                          S/ {garment.precioVenta.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => {
                        onClose();
                        onBookNow(activeGarment);
                      }}
                      className="sm:col-span-2 min-h-[40px] px-3 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-45"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{isAvailable ? 'Alquilar Ahora' : activeGarment.estado === 'VENDIDO' ? 'Vendido' : 'No Disponible'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!isAvailable || isInCart}
                      onClick={() => onAddToCart(activeGarment)}
                      className="min-h-[40px] px-2.5 py-2 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] text-[10px] font-mono uppercase tracking-wider flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{isInCart ? 'En Carrito' : '+ Carrito'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onShowQr(activeGarment)}
                      className="min-h-[40px] px-2.5 py-2 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] text-[10px] font-mono uppercase tracking-wider flex items-center justify-center gap-1"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                  </div>

                  {isAvailable && onBuyNow && typeof activeGarment.precioVenta === 'number' && activeGarment.precioVenta > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onBuyNow(activeGarment);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] hover:text-[var(--accent-gold-text)] text-[10px] font-mono uppercase tracking-[0.16em] flex items-center justify-center gap-1.5"
                    >
                      <Tag className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                      <span>Comprar Prenda (S/ {activeGarment.precioVenta.toFixed(2)} — Sin garantía)</span>
                    </button>
                  )}

                  {canEdit && (onEditGarment || onAddMoreUnits) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onEditGarment && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditGarment(activeGarment);
                          }}
                          className="min-h-[36px] px-3 py-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] text-[10px] font-mono uppercase tracking-[0.14em] flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar Prenda</span>
                        </button>
                      )}
                      {onAddMoreUnits && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onAddMoreUnits(activeGarment);
                          }}
                          className="min-h-[36px] px-3 py-1.5 border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-light)]/50 hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] text-[10px] font-mono font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>+ Talla / Stock</span>
                        </button>
                      )}
                    </div>
                  )}

                  {isAvailable && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSuggestLook(activeGarment);
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-light)]/50 text-[var(--accent-gold-text)] text-[10px] font-mono uppercase tracking-[0.16em] flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ver Recomendaciones «Completa el Look»</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
