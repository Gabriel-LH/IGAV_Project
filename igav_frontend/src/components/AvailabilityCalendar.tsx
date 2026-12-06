'use client';

import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Sparkles, Search, PlusCircle } from 'lucide-react';
import { Garment, Order } from '../lib/types';
import { classifyGarmentArchetype, isComplementGarment } from '../lib/recommendations';
import { formatSize } from '../lib/formatters';

interface AvailabilityCalendarProps {
  garments: Garment[];
  orders: Order[];
  onQuickBookDate: (garmentId: number, deliveryDateIso: string, returnDateIso?: string, eventDateIso?: string) => void;
  onSelectOrder?: (order: Order) => void;
  onInspectGarment?: (garment: Garment) => void;
}

function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getTodayIso(): string {
  const now = new Date();
  const yy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export const AvailabilityCalendar: React.FC<AvailabilityCalendarProps> = ({
  garments,
  orders,
  onQuickBookDate,
  onSelectOrder,
  onInspectGarment
}) => {
  const [startDate, setStartDate] = useState<string>(() => getTodayIso());
  const [eventDate, setEventDate] = useState<string>('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'DRESS' | 'SUIT' | 'COMPLEMENT'>('ALL');
  const [onlyAvailableForEvent, setOnlyAvailableForEvent] = useState(false);

  const days = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const iso = addDaysIso(startDate, idx);
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const weekday = dt.toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', '');
      const dayNum = String(d).padStart(2, '0');
      const monthLabel = dt.toLocaleDateString('es-PE', { month: 'short' }).replace('.', '');
      return { iso, weekday, dayNum, monthLabel };
    });
  }, [startDate]);

  const eventWindow = useMemo(() => {
    if (!eventDate) return null;
    return {
      delivery: addDaysIso(eventDate, -2),
      event: eventDate,
      returnDate: addDaysIso(eventDate, 2),
      laundryEnd: addDaysIso(eventDate, 4)
    };
  }, [eventDate]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.estado !== 'CANCELADA' && o.estado !== 'COMPLETADA'),
    [orders]
  );

  const filteredGarments = useMemo(() => {
    const checkConflict = (garment: Garment, reqStart: string, reqEndWithBuffer: string): boolean => {
      if (garment.estado === 'EN_REPARACION' || garment.estado === 'DADO_DE_BAJA') return true;
      for (const order of activeOrders) {
        if (!order.items?.some((it) => it.garmentId === garment.id)) continue;
        const orderStart = order.fechaEntregaAcordada.slice(0, 10);
        const orderRet = order.fechaDevolucionAcordada.slice(0, 10);
        const bufferDays = Math.max(1, Math.ceil((garment.horasTintoreriaBloqueo || 24) / 24));
        const orderBufferEnd = addDaysIso(orderRet, bufferDays);
        if (reqStart <= orderBufferEnd && reqEndWithBuffer >= orderStart) {
          return true;
        }
      }
      return false;
    };

    const q = search.trim().toLowerCase();
    return garments.filter((g) => {
      if (
        q &&
        !g.nombre.toLowerCase().includes(q) &&
        !g.codigoUnico.toLowerCase().includes(q) &&
        !(g.color && g.color.toLowerCase().includes(q))
      ) {
        return false;
      }
      const archetype = classifyGarmentArchetype(g);
      if (typeFilter === 'DRESS' && archetype !== 'DRESS') return false;
      if (typeFilter === 'SUIT' && archetype !== 'SUIT') return false;
      if (typeFilter === 'COMPLEMENT' && !isComplementGarment(g)) return false;

      if (onlyAvailableForEvent && eventWindow) {
        if (checkConflict(g, eventWindow.delivery, eventWindow.laundryEnd)) {
          return false;
        }
      }
      return true;
    });
  }, [garments, search, typeFilter, onlyAvailableForEvent, eventWindow, activeOrders]);

  const getCellState = (
    garment: Garment,
    dayIso: string
  ): { kind: 'FREE' | 'RENTED' | 'LAUNDRY'; order?: Order } => {
    if (garment.estado === 'EN_TINTORERIA' && dayIso <= addDaysIso(getTodayIso(), 1)) {
      return { kind: 'LAUNDRY' };
    }
    for (const order of activeOrders) {
      if (!order.items?.some((it) => it.garmentId === garment.id)) continue;
      const start = order.fechaEntregaAcordada.slice(0, 10);
      const end = order.fechaDevolucionAcordada.slice(0, 10);
      const bufferDays = Math.max(1, Math.ceil((garment.horasTintoreriaBloqueo || 24) / 24));
      const laundryEnd = addDaysIso(end, bufferDays);

      if (dayIso >= start && dayIso <= end) {
        return { kind: 'RENTED', order };
      }
      if (dayIso > end && dayIso <= laundryEnd) {
        return { kind: 'LAUNDRY', order };
      }
    }
    return { kind: 'FREE' };
  };

  const handleApplyEventDate = (iso: string) => {
    setEventDate(iso);
    if (iso) {
      setStartDate(addDaysIso(iso, -3));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="border-b border-[var(--border-subtle)] pb-5 pt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
            <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)] font-medium">
              Planificación Visual de Inventario
            </p>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] italic font-normal">
            Calendario de Disponibilidad y Lavandería
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-2xl leading-relaxed">
            Visualiza reservas activas y los bloqueos automáticos de tintorería (24–48h) antes de confirmar un alquiler. Toca cualquier día libre para iniciar una reserva.
          </p>
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setStartDate(addDaysIso(startDate, -7))}
            className="min-h-[38px] px-3 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-xs font-mono flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>-7 días</span>
          </button>
          <button
            type="button"
            onClick={() => setStartDate(getTodayIso())}
            className="min-h-[38px] px-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-xs font-mono uppercase tracking-wider"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setStartDate(addDaysIso(startDate, 7))}
            className="min-h-[38px] px-3 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-xs font-mono flex items-center gap-1"
          >
            <span>+7 días</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Event Date First Planner */}
      <div className="bg-[var(--surface-elevated)] border border-[var(--accent-gold)]/40 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] flex items-center gap-1.5 font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>¿Cuándo es el evento del cliente?</span>
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {eventWindow
              ? `Ventana sugerida: Entrega ${eventWindow.delivery} · Evento ${eventWindow.event} · Devolución ${eventWindow.returnDate}`
              : 'Selecciona la fecha de la gala o boda para calcular entrega, devolución y filtrar prendas sin cruces.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={eventDate}
            onChange={(e) => handleApplyEventDate(e.target.value)}
            className="px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
          />
          {eventDate && (
            <label className="flex items-center gap-2 px-3 py-2 border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[11px] font-mono cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyAvailableForEvent}
                onChange={(e) => setOnlyAvailableForEvent(e.target.checked)}
                className="accent-[var(--accent-gold)]"
              />
              <span>Solo disponibles sin cruce</span>
            </label>
          )}
        </div>
      </div>

      {/* Filters & Legend */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar prenda o SKU..."
              className="w-full pl-9 pr-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto touch-pan-x scrollbar-none">
            {[
              { id: 'ALL', label: 'Todas' },
              { id: 'DRESS', label: 'Vestidos' },
              { id: 'SUIT', label: 'Ternos' },
              { id: 'COMPLEMENT', label: 'Complementos' }
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setTypeFilter(btn.id as typeof typeFilter)}
                className={`px-2.5 py-1.5 text-[11px] font-mono border shrink-0 ${
                  typeFilter === btn.id
                    ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                    : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-[var(--text-secondary)]">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 border border-[var(--border-subtle)] bg-[var(--surface-card)] inline-block" />
            Disponible
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-[var(--accent-gold)] inline-block" />
            Alquilado / Reservado
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-3 h-3 border border-[var(--accent-burgundy)]/50 inline-block"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(161,56,74,0.35) 0 3px, transparent 3px 6px)'
              }}
            />
            Buffer Lavandería (24–48h)
          </span>
        </div>
      </div>

      {/* Resource Timeline Matrix */}
      <div className="border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-sm)] overflow-hidden">
        <div className="overflow-x-auto touch-pan-x">
          <table className="w-full border-collapse text-xs min-w-[820px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                <th className="sticky left-0 z-20 bg-[var(--surface-elevated)] border-r border-[var(--border-subtle)] p-3 text-left w-52 sm:w-64 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                    <span>Prenda ({filteredGarments.length})</span>
                  </div>
                </th>
                {days.map((day) => {
                  const isEventDay = eventWindow?.event === day.iso;
                  const isToday = day.iso === getTodayIso();
                  return (
                    <th
                      key={day.iso}
                      className={`p-2 text-center font-mono min-w-[48px] border-r border-[var(--border-subtle)]/60 ${
                        isEventDay
                          ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)]'
                          : isToday
                          ? 'bg-[var(--accent-sage-light)]/60 text-[var(--accent-sage)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <span className="text-[9px] uppercase block">{day.weekday}</span>
                      <span className="text-xs font-bold block">{day.dayNum}</span>
                      <span className="text-[8px] uppercase text-[var(--text-tertiary)] block">
                        {day.monthLabel}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredGarments.length === 0 ? (
                <tr>
                  <td colSpan={15} className="p-10 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
                    No hay prendas que coincidan con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredGarments.map((garment) => (
                  <tr key={garment.id} className="hover:bg-[var(--surface-elevated)]/50">
                    <td className="sticky left-0 z-10 bg-[var(--surface-card)] border-r border-[var(--border-subtle)] p-2.5 align-middle">
                      <button
                        type="button"
                        onClick={() => onInspectGarment?.(garment)}
                        className="text-left w-full group"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[9px] font-mono text-[var(--accent-gold-text)] font-bold">
                            {garment.codigoUnico}
                          </span>
                          <span className="text-[9px] font-mono text-[var(--text-tertiary)]">
                            {formatSize(garment.talla)}
                          </span>
                        </div>
                        <p className="font-serif-editorial text-xs text-[var(--text-primary)] truncate group-hover:text-[var(--accent-gold-text)]">
                          {garment.nombre}
                        </p>
                      </button>
                    </td>

                    {days.map((day) => {
                      const state = getCellState(garment, day.iso);
                      const isEventCell = eventWindow?.event === day.iso;

                      if (state.kind === 'RENTED') {
                        return (
                          <td
                            key={day.iso}
                            className="p-1 border-r border-[var(--border-subtle)]/50 text-center align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => state.order && onSelectOrder?.(state.order)}
                              title={
                                state.order
                                  ? `${state.order.codigoContrato} · ${state.order.clienteNombreCompleto}`
                                  : 'Reservado'
                              }
                              className="w-full h-7 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] text-[9px] font-mono font-bold truncate px-1"
                            >
                              ALQ
                            </button>
                          </td>
                        );
                      }

                      if (state.kind === 'LAUNDRY') {
                        return (
                          <td
                            key={day.iso}
                            className="p-1 border-r border-[var(--border-subtle)]/50 text-center align-middle"
                            title="Bloqueo de lavandería y planchado (24-48h)"
                          >
                            <div
                              className="w-full h-7 border border-[var(--accent-burgundy)]/40 flex items-center justify-center text-[8px] font-mono text-[var(--accent-burgundy)]"
                              style={{
                                backgroundImage:
                                  'repeating-linear-gradient(45deg, rgba(161,56,74,0.25) 0 4px, transparent 4px 8px)'
                              }}
                            >
                              LAV
                            </div>
                          </td>
                        );
                      }

                      return (
                        <td
                          key={day.iso}
                          className={`p-1 border-r border-[var(--border-subtle)]/50 text-center align-middle ${
                            isEventCell ? 'bg-[var(--accent-gold-light)]/35' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onQuickBookDate(
                                garment.id,
                                eventWindow?.delivery || day.iso,
                                eventWindow?.returnDate || addDaysIso(day.iso, 3),
                                eventWindow?.event
                              )
                            }
                            title={`Reservar ${garment.nombre} desde ${eventWindow?.delivery || day.iso}`}
                            className="w-full h-7 hover:bg-[var(--accent-sage-light)] hover:border hover:border-[var(--accent-sage)]/50 text-transparent hover:text-[var(--accent-sage)] flex items-center justify-center transition-colors"
                          >
                            <PlusCircle className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
