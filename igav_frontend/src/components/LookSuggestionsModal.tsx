'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X, Plus, Check, ShoppingBag, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, GarmentRecommendation } from '../lib/types';
import { fetchGarmentRecommendationsApi } from '../lib/api';
import { getLookRecommendations } from '../lib/recommendations';
import { GarmentImage } from './ui/GarmentImage';
import { formatSize } from '../lib/formatters';

interface LookSuggestionsModalProps {
  baseGarment: Garment | null;
  allGarments: Garment[];
  cartGarmentIds: number[];
  storeId?: number;
  onClose: () => void;
  onAddToCart: (garment: Garment) => void;
  onAddLookToCart: (garments: Garment[]) => void;
  onOpenCart: () => void;
}

export const LookSuggestionsModal: React.FC<LookSuggestionsModalProps> = ({
  baseGarment,
  allGarments,
  cartGarmentIds,
  storeId,
  onClose,
  onAddToCart,
  onAddLookToCart,
  onOpenCart
}) => {
  const [remoteResult, setRemoteResult] = useState<{
    key: string;
    items: GarmentRecommendation[];
  } | null>(null);

  const requestKey = baseGarment ? `${baseGarment.id}:${storeId ?? 'all'}` : '';

  const localRecommendations = useMemo(
    () => (baseGarment ? getLookRecommendations([baseGarment], allGarments, 4) : []),
    [baseGarment, allGarments]
  );

  useEffect(() => {
    if (!baseGarment) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    let active = true;
    void fetchGarmentRecommendationsApi([baseGarment.id], storeId, 4).then((items) => {
      if (active && items.length > 0) {
        setRemoteResult({ key: `${baseGarment.id}:${storeId ?? 'all'}`, items });
      }
    });

    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [baseGarment, storeId, onClose]);

  const recommendations = useMemo(() => {
    if (!baseGarment) return [];
    const availableRemote =
      remoteResult && remoteResult.key === requestKey
        ? remoteResult.items.filter((item) => {
            const live = allGarments.find((g) => g.id === item.id);
            return live ? live.estado === 'DISPONIBLE' : item.estado === 'DISPONIBLE';
          })
        : [];
    return availableRemote.length > 0 ? availableRemote : localRecommendations;
  }, [baseGarment, remoteResult, requestKey, allGarments, localRecommendations]);

  const cartIdSet = useMemo(() => new Set(cartGarmentIds), [cartGarmentIds]);

  const combinedTotal = useMemo(() => {
    if (!baseGarment) return 0;
    const basePrice = Number(baseGarment.precioAlquiler || 0);
    const inCartRecs = recommendations.filter((r) => cartIdSet.has(r.id));
    const extras =
      inCartRecs.length > 0
        ? inCartRecs.reduce((acc, r) => acc + Number(r.precioAlquiler || 0), 0)
        : recommendations.reduce((acc, r) => acc + Number(r.precioAlquiler || 0), 0);
    return basePrice + extras;
  }, [baseGarment, recommendations, cartIdSet]);

  const previewCount = useMemo(() => {
    if (!baseGarment) return 0;
    const inCartRecsCount = recommendations.filter((r) => cartIdSet.has(r.id)).length;
    return 1 + (inCartRecsCount > 0 ? inCartRecsCount : recommendations.length);
  }, [baseGarment, recommendations, cartIdSet]);

  const pendingItemsForLook = useMemo(() => {
    if (!baseGarment) return [];
    const items: Garment[] = [];
    if (!cartIdSet.has(baseGarment.id) && baseGarment.estado === 'DISPONIBLE') {
      items.push(baseGarment);
    }
    for (const rec of recommendations) {
      if (!cartIdSet.has(rec.id)) {
        items.push(rec);
      }
    }
    return items;
  }, [baseGarment, recommendations, cartIdSet]);

  const handleGoToCart = () => {
    if (baseGarment && !cartIdSet.has(baseGarment.id) && baseGarment.estado === 'DISPONIBLE') {
      onAddToCart(baseGarment);
    }
    onClose();
    onOpenCart();
  };

  const handleAddFullLook = () => {
    if (pendingItemsForLook.length > 0) {
      onAddLookToCart(pendingItemsForLook);
    } else {
      onOpenCart();
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {baseGarment && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md">
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

          <motion.div
            initial={{ transform: 'translateY(18px)', opacity: 0 }}
            animate={{ transform: 'translateY(0px)', opacity: 1 }}
            exit={{ transform: 'translateY(18px)', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="look-suggestions-title"
            className="relative z-10 bg-[var(--surface-card)] border-t sm:border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-none w-full sm:max-w-2xl max-h-[88dvh] flex flex-col shadow-[var(--shadow-lg)] overflow-hidden text-[var(--text-primary)]"
          >
            {/* Mobile Sheet Drag Handle */}
            <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto mt-2.5 shrink-0 sm:hidden" />

            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-12 h-16 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                  <GarmentImage
                    src={baseGarment.imageUrl}
                    alt={baseGarment.nombre}
                    sizes="48px"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-[0.22em] font-mono text-[var(--accent-gold-text)] flex items-center gap-1.5 font-medium">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span className="truncate">Asistente de Estilo · Completa el Look</span>
                  </p>
                  <h3
                    id="look-suggestions-title"
                    className="font-serif-editorial text-lg sm:text-xl italic text-[var(--text-primary)] truncate mt-0.5"
                  >
                    {baseGarment.nombre}
                  </h3>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                    {baseGarment.codigoUnico} · Talla {formatSize(baseGarment.talla)} ·{' '}
                    <span className="text-[var(--accent-gold-text)] font-semibold">
                      S/ {baseGarment.precioAlquiler.toFixed(2)}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center border border-transparent hover:border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 active:scale-[0.95] transition-transform"
                aria-label="Cerrar sugerencias"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              <div className="px-3.5 py-2.5 border border-[var(--accent-gold)]/30 bg-[var(--accent-gold-light)]/40 text-[11px] text-[var(--text-secondary)] leading-relaxed flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
                <span>
                  Opciones disponibles que combinan en estilo y paleta con esta prenda para ofrecer al cliente.
                </span>
              </div>

              {recommendations.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-1.5">
                  <p className="font-serif-editorial text-base italic text-[var(--text-primary)]">
                    No hay complementos disponibles en este momento
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] font-mono">
                    Todos los accesorios compatibles se encuentran alquilados o en lavandería.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {recommendations.map((rec) => {
                    const isAdded = cartIdSet.has(rec.id);
                    return (
                      <div
                        key={rec.id}
                        className={`p-3 border flex gap-3 items-start transition-colors ${
                          isAdded
                            ? 'bg-[var(--accent-sage-light)]/40 border-[var(--accent-sage)]/50'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
                        }`}
                      >
                        <div className="relative w-[60px] h-[76px] shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                          <GarmentImage
                            src={rec.imageUrl}
                            alt={rec.nombre}
                            sizes="60px"
                          />
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/35">
                                {rec.complementCategory}
                              </span>
                              <span className="text-[9px] font-mono text-[var(--accent-sage)] font-medium">
                                {rec.matchTag}
                              </span>
                            </div>

                            <h4 className="font-serif-editorial text-sm font-medium text-[var(--text-primary)] line-clamp-1 mt-1">
                              {rec.nombre}
                            </h4>
                            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2 leading-snug mt-0.5">
                              {rec.recommendationReason}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]/70">
                            <div className="text-[11px] font-mono">
                              <span className="text-[var(--accent-gold-text)] font-semibold">
                                S/ {rec.precioAlquiler.toFixed(2)}
                              </span>
                              <span className="text-[9px] text-[var(--text-tertiary)] block">
                                Gar: S/ {rec.depositoGarantia.toFixed(0)}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={isAdded}
                              onClick={() => onAddToCart(rec)}
                              className={`min-h-[38px] px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider font-semibold border flex items-center gap-1 active:scale-[0.97] transition-transform ${
                                isAdded
                                  ? 'bg-[var(--accent-sage-solid)] text-[var(--text-on-solid)] border-[var(--accent-sage-solid)] cursor-default'
                                  : 'bg-[var(--surface-card)] text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold-text)]'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>En Carrito</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Agregar</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sticky Bottom Action Bar */}
            <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-baseline justify-between sm:block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] block">
                  Alquiler combinado ({previewCount} {previewCount === 1 ? 'prenda' : 'prendas'})
                </span>
                <span className="font-serif-editorial text-xl italic font-semibold text-[var(--accent-gold-text)]">
                  S/ {combinedTotal.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGoToCart}
                  className="min-h-[42px] px-3.5 py-2 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] text-[11px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Ir al Carrito</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddFullLook}
                  className="min-h-[42px] px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <span>{pendingItemsForLook.length > 0 ? 'Agregar Look Completo' : 'Abrir Carrito'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
