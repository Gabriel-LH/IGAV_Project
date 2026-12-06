'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Shirt, Users, CalendarCheck, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Customer, Order } from '../lib/types';
import { formatSize, formatOrderStatus } from '../lib/formatters';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  garments: Garment[];
  customers: Customer[];
  orders: Order[];
  onSelectGarment: (garment: Garment) => void;
  onSelectCustomer: (customer: Customer) => void;
  onSelectOrder: (order: Order) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  garments,
  customers,
  orders,
  onSelectGarment,
  onSelectCustomer,
  onSelectOrder
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const cleanQuery = query.trim().toLowerCase();

  const matchingGarments = useMemo(() => {
    if (!cleanQuery) return garments.slice(0, 4);
    return garments
      .filter(
        (g) =>
          g.nombre.toLowerCase().includes(cleanQuery) ||
          g.codigoUnico.toLowerCase().includes(cleanQuery) ||
          (g.color && g.color.toLowerCase().includes(cleanQuery)) ||
          (g.categoryName && g.categoryName.toLowerCase().includes(cleanQuery))
      )
      .slice(0, 5);
  }, [garments, cleanQuery]);

  const matchingCustomers = useMemo(() => {
    if (!cleanQuery) return customers.slice(0, 3);
    return customers
      .filter(
        (c) =>
          c.nombreCompleto.toLowerCase().includes(cleanQuery) ||
          c.numeroDocumento.toLowerCase().includes(cleanQuery) ||
          c.telefono.toLowerCase().includes(cleanQuery)
      )
      .slice(0, 4);
  }, [customers, cleanQuery]);

  const matchingOrders = useMemo(() => {
    if (!cleanQuery) return orders.slice(0, 3);
    return orders
      .filter(
        (o) =>
          o.codigoContrato.toLowerCase().includes(cleanQuery) ||
          o.clienteNombreCompleto.toLowerCase().includes(cleanQuery) ||
          (o.grupoEvento && o.grupoEvento.toLowerCase().includes(cleanQuery))
      )
      .slice(0, 4);
  }, [orders, cleanQuery]);

  const totalHits = matchingGarments.length + matchingCustomers.length + matchingOrders.length;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-[max(1rem,6dvh)] bg-black/65 backdrop-blur-md">
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, transform: 'translateY(-10px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            exit={{ opacity: 0, transform: 'translateY(-10px)' }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] overflow-hidden flex flex-col max-h-[82dvh]"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
              <Search className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar prenda, SKU, cliente, DNI, contrato o evento..."
                className="flex-1 bg-transparent text-sm font-sans-editorial text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] hover:text-[var(--text-primary)] px-1.5 py-0.5 border border-[var(--border-subtle)]"
                >
                  Limpiar
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar búsqueda global"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4 space-y-5">
              {totalHits === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <p className="font-serif-editorial text-lg italic text-[var(--text-secondary)]">
                    Sin coincidencias para &ldquo;{query}&rdquo;
                  </p>
                  <p className="text-xs font-mono text-[var(--text-tertiary)]">
                    Intenta con un SKU (`SKU-GAL-006`), número de DNI o código de contrato.
                  </p>
                </div>
              ) : (
                <>
                  {matchingGarments.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-2 text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--accent-gold-text)] flex items-center gap-1.5 font-semibold">
                        <Shirt className="w-3 h-3" />
                        <span>Prendas del Catálogo</span>
                      </p>
                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)]">
                        {matchingGarments.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectGarment(g);
                            }}
                            className="w-full px-3 py-2.5 bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-left flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono font-bold text-[var(--accent-gold-text)]">
                                  {g.codigoUnico}
                                </span>
                                <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                                  Talla {formatSize(g.talla)} · {g.color}
                                </span>
                              </div>
                              <p className="font-serif-editorial text-sm text-[var(--text-primary)] truncate">
                                {g.nombre}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-mono text-[var(--text-primary)] font-semibold">
                                S/ {g.precioAlquiler.toFixed(0)}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchingOrders.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-2 text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--accent-sage)] flex items-center gap-1.5 font-semibold">
                        <CalendarCheck className="w-3 h-3" />
                        <span>Contratos y Eventos</span>
                      </p>
                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)]">
                        {matchingOrders.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectOrder(o);
                            }}
                            className="w-full px-3 py-2.5 bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-left flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-mono font-bold text-[var(--accent-gold-text)]">
                                  {o.codigoContrato}
                                </span>
                                <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                                  {formatOrderStatus(o.estado)}
                                </span>
                                {o.grupoEvento && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                                    {o.grupoEvento}
                                  </span>
                                )}
                              </div>
                              <p className="font-serif-editorial text-sm text-[var(--text-primary)] truncate">
                                {o.clienteNombreCompleto}
                              </p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchingCustomers.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="px-2 text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--text-secondary)] flex items-center gap-1.5 font-semibold">
                        <Users className="w-3 h-3" />
                        <span>Clientes</span>
                      </p>
                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)]">
                        {matchingCustomers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectCustomer(c);
                            }}
                            className="w-full px-3 py-2.5 bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-left flex items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="font-serif-editorial text-sm text-[var(--text-primary)] truncate">
                                {c.nombreCompleto}
                              </p>
                              <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                                {c.tipoDocumento}: {c.numeroDocumento} · {c.telefono}
                              </p>
                            </div>
                            <span className="text-[10px] font-mono uppercase text-[var(--accent-gold-text)] shrink-0">
                              Reservar →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between text-[10px] font-mono text-[var(--text-tertiary)]">
              <span>Toca cualquier resultado para abrir ficha o contrato</span>
              <span className="hidden sm:inline">ESC para cerrar · Ctrl + K para abrir</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
