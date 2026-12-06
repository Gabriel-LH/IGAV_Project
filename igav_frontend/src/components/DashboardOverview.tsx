'use client';

import React from 'react';
import {
  Shirt,
  CalendarCheck,
  Clock,
  AlertTriangle,
  PlusCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Feather,
  Coins,
  Send,
  CalendarDays,
  AlertOctagon
} from 'lucide-react';
import { Garment, Order } from '../lib/types';
import { GarmentImage } from './ui/GarmentImage';
import { formatOrderStatus, formatSize, isActiveRentalOrder } from '../lib/formatters';
import { TabType } from './Sidebar';

interface DashboardOverviewProps {
  garments: Garment[];
  orders: Order[];
  onNavigate: (tab: TabType) => void;
  onOpenNewOrder: () => void;
  onOpenReturnModal: (orderId?: number) => void;
  onSendWhatsApp?: (order: Order) => void;
  onInspectGarment?: (garment: Garment) => void;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  garments,
  orders,
  onNavigate,
  onOpenNewOrder,
  onOpenReturnModal,
  onSendWhatsApp,
  onInspectGarment
}) => {
  const totalGarments = garments.length;
  const activeRentals = garments.filter(g => g.estado === 'ALQUILADO').length;
  const inLaundry = garments.filter(g => g.estado === 'EN_TINTORERIA').length;
  const rotationAlerts = garments.filter(g => g.usosAcumulados >= g.maxUsosRecomendados).length;
  const utilizationRate = totalGarments > 0 ? Math.round((activeRentals / totalGarments) * 100) : 0;
  const totalDepositHeld = orders
    .filter(o => isActiveRentalOrder(o.estado))
    .reduce((acc, curr) => acc + (curr.montoGarantiaTotal || 0), 0);

  const todayIso = getTodayIsoLocal();
  const activeOrderList = orders.filter((o) => isActiveRentalOrder(o.estado) || o.estado === 'CONFIRMADA');
  const dueOutToday = activeOrderList.filter((o) => o.fechaEntregaAcordada.slice(0, 10) === todayIso);
  const dueBackToday = activeOrderList.filter((o) => o.fechaDevolucionAcordada.slice(0, 10) === todayIso);
  const overdueOrders = activeOrderList.filter((o) => o.fechaDevolucionAcordada.slice(0, 10) < todayIso);
  const totalPendingBalance = activeOrderList.reduce((acc, o) => acc + Number(o.saldoPendiente || 0), 0);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Editorial Welcome Header */}
      <section className="relative overflow-hidden bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-[var(--shadow-sm)] transition-[background-color,border-color] duration-200">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[var(--accent-gold)]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
              <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[var(--accent-gold-text)] font-medium">
                Panel de Control Principal
              </span>
            </div>

            <h1 className="font-serif-editorial text-2xl sm:text-3xl lg:text-4xl text-[var(--text-primary)] font-light tracking-tight">
              Casa I.G.A.V. — <span className="italic font-serif-editorial text-[var(--accent-gold-text)]">Alquiler de Gala</span>
            </h1>

            <p className="text-xs sm:text-sm text-[var(--text-secondary)] font-sans-editorial max-w-2xl leading-relaxed">
              Administra tu catálogo de prendas, reservas sin cruce de fechas, entregas, devoluciones y garantías desde un solo lugar.
            </p>
          </div>

          {/* Action Triggers */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenNewOrder}
              className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nueva Reserva</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenReturnModal()}
              className="px-5 py-2.5 bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-sans-editorial text-xs font-medium tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[var(--accent-gold-text)]" />
              <span>Registrar Devolución</span>
            </button>
          </div>
        </div>
      </section>

      {/* Haute Couture Metrics Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Garments */}
        <div className="editorial-card p-3.5 sm:p-5 relative overflow-hidden group">
          <div className="flex justify-between items-start gap-2">
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-mono tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
                Catálogo Total
              </span>
              <h3 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
                {totalGarments}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial flex items-center gap-1.5 pt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-sage)] inline-block shrink-0" />
                <span className="truncate">Prendas registradas</span>
              </p>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--accent-gold-text)] group-hover:border-[var(--accent-gold)] transition-colors shrink-0">
              <Shirt className="w-4 h-4 stroke-[1.5]" />
            </div>
          </div>
        </div>

        {/* Active Rentals */}
        <div className="editorial-card p-3.5 sm:p-5 relative overflow-hidden group">
          <div className="flex justify-between items-start gap-2">
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-mono tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
                Prendas Alquiladas
              </span>
              <h3 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--accent-gold-text)] font-light">
                {activeRentals}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial flex items-center gap-1.5 pt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] inline-block shrink-0" />
                <span className="truncate">Con clientes</span>
              </p>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--accent-gold-text)] group-hover:border-[var(--accent-gold)] transition-colors shrink-0">
              <CalendarCheck className="w-4 h-4 stroke-[1.5]" />
            </div>
          </div>
        </div>

        {/* Regenerating in Laundry */}
        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] p-3.5 sm:p-5 relative overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent-burgundy)] group">
          <div className="flex justify-between items-start gap-2">
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-mono tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
                En Lavandería
              </span>
              <h3 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
                {inLaundry}
              </h3>
              <p className="text-[11px] text-[var(--accent-burgundy)] font-sans-editorial flex items-center gap-1.5 pt-1">
                <Clock className="w-3 h-3 stroke-[1.5] shrink-0" />
                <span className="truncate">24 a 48 horas</span>
              </p>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--accent-burgundy)] group-hover:border-[var(--accent-burgundy)] transition-colors shrink-0">
              <Feather className="w-4 h-4 stroke-[1.5]" />
            </div>
          </div>
        </div>

        {/* Custody Guarantee Held */}
        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] p-3.5 sm:p-5 relative overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent-sage)] group">
          <div className="flex justify-between items-start gap-2">
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-mono tracking-[0.14em] sm:tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
                Garantías Retenidas
              </span>
              <h3 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--accent-sage)] font-light truncate">
                S/ {totalDepositHeld.toFixed(2)}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-3 h-3 stroke-[1.5] text-[var(--accent-sage)] shrink-0" />
                <span className="truncate">Depósitos vigentes</span>
              </p>
            </div>
            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-[var(--accent-sage)] group-hover:border-[var(--accent-sage)] transition-colors shrink-0">
              <Coins className="w-4 h-4 stroke-[1.5]" />
            </div>
          </div>
        </div>
      </section>

      {/* Hoy en Tienda · Operación Diaria */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 shadow-[var(--shadow-sm)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] font-semibold">
              Hoy · Entregas Programadas
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/35 font-bold">
              {dueOutToday.length}
            </span>
          </div>
          {dueOutToday.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Sin entregas programadas para hoy. Ocupación actual: <strong className="font-mono text-[var(--text-primary)]">{utilizationRate}%</strong>.
            </p>
          ) : (
            <div className="space-y-1.5">
              {dueOutToday.slice(0, 2).map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 text-xs font-mono bg-[var(--surface-elevated)] p-2 border border-[var(--border-subtle)]">
                  <span className="truncate text-[var(--text-primary)]">{o.codigoContrato} · {o.clienteNombreCompleto}</span>
                  {onSendWhatsApp && (
                    <button
                      type="button"
                      onClick={() => onSendWhatsApp(o)}
                      className="text-[10px] text-[var(--accent-sage)] hover:underline shrink-0 flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>Avisar</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 shadow-[var(--shadow-sm)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-sage)] font-semibold">
              Hoy · Devoluciones Esperadas
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/35 font-bold">
              {dueBackToday.length}
            </span>
          </div>
          {dueBackToday.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Sin devoluciones pendientes para hoy. Revisa la agenda semanal en el calendario visual.
            </p>
          ) : (
            <div className="space-y-1.5">
              {dueBackToday.slice(0, 2).map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 text-xs font-mono bg-[var(--surface-elevated)] p-2 border border-[var(--border-subtle)]">
                  <span className="truncate text-[var(--text-primary)]">{o.codigoContrato} · {o.clienteNombreCompleto}</span>
                  <button
                    type="button"
                    onClick={() => onOpenReturnModal(o.id)}
                    className="text-[10px] text-[var(--accent-gold-text)] hover:underline shrink-0"
                  >
                    Recibir →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`bg-[var(--surface-card)] border p-4 shadow-[var(--shadow-sm)] space-y-2.5 ${overdueOrders.length > 0 ? 'border-[var(--accent-burgundy)]/55' : 'border-[var(--border-subtle)]'}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-burgundy)] font-semibold flex items-center gap-1">
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>Vencidos y Saldos</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="text-[10px] font-mono text-[var(--accent-gold-text)] hover:underline flex items-center gap-1"
            >
              <CalendarDays className="w-3 h-3" />
              <span>Calendario</span>
            </button>
          </div>
          {overdueOrders.length > 0 ? (
            <div className="flex items-center justify-between gap-2 text-xs font-mono bg-[var(--accent-burgundy-light)]/50 p-2 border border-[var(--accent-burgundy)]/35">
              <span className="text-[var(--text-primary)] truncate">
                {overdueOrders.length} contrato(s) vencido(s)
              </span>
              {onSendWhatsApp && (
                <button
                  type="button"
                  onClick={() => onSendWhatsApp(overdueOrders[0])}
                  className="text-[10px] text-[var(--accent-burgundy)] font-semibold hover:underline shrink-0"
                >
                  Cobrar / Recordar
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Sin retrasos activos. Saldo pendiente por cobrar en reservas:{' '}
              <strong className="font-mono text-[var(--text-primary)]">S/ {totalPendingBalance.toFixed(2)}</strong>
            </p>
          )}
        </div>
      </section>

      {/* Rotation & Inspection Alert if threshold met */}
      {rotationAlerts > 0 && (
        <section className="bg-[var(--surface-card)] border border-[var(--accent-burgundy)]/45 shadow-[var(--shadow-sm)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 border border-[var(--accent-burgundy)]/40 bg-[var(--accent-burgundy-light)] flex items-center justify-center text-[var(--accent-burgundy)] shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4 stroke-[1.5]" />
            </div>
            <div className="space-y-1">
              <h4 className="font-serif-editorial text-base text-[var(--text-primary)] font-medium">
                Control de Desgaste de Prendas
              </h4>
              <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-2xl leading-relaxed">
                {rotationAlerts} prenda(s) han alcanzado el límite recomendado de alquileres. Se sugiere revisar costuras, pedrería o planchado antes de su siguiente entrega.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('alerts')}
            className="px-4 py-2 border border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] hover:bg-[var(--accent-burgundy-solid)] hover:text-[var(--text-on-solid)] text-xs font-mono tracking-wider uppercase shrink-0 self-start sm:self-auto"
          >
            Revisar Prendas
          </button>
        </section>
      )}

      {/* Main Dual Editorial Panel: Featured Garments & Recent Contracts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Featured Garments Curatorial View */}
        <section className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--accent-gold-text)] stroke-[1.5]" />
              <h3 className="font-serif-editorial text-lg text-[var(--text-primary)]">
                Prendas Destacadas
              </h3>
            </div>

            <button
              onClick={() => onNavigate('garments')}
              className="text-xs font-mono text-[var(--accent-gold-text)] hover:underline tracking-wider uppercase flex items-center gap-1.5"
            >
              <span>Ver Catálogo Completo ({garments.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {garments.slice(0, 6).map((garment) => (
              <div
                key={garment.id}
                onClick={() => onInspectGarment?.(garment)}
                className="editorial-card flex flex-col group overflow-hidden cursor-pointer"
              >
                {/* 3:4 Vertical Image Frame */}
                <div className="relative aspect-[3/4] bg-[var(--surface-elevated)] overflow-hidden">
                  <GarmentImage
                    src={garment.imageUrl}
                    alt={garment.nombre}
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />

                  {/* Status Badge */}
                  <div className="absolute top-2.5 left-2.5">
                    <span className={`text-[9px] font-mono tracking-widest uppercase px-2 py-0.5 border backdrop-blur-md ${
                      garment.estado === 'DISPONIBLE'
                        ? 'bg-[var(--surface-card)]/90 text-[var(--accent-sage)] border-[var(--accent-sage)]/45'
                        : garment.estado === 'ALQUILADO'
                        ? 'bg-[var(--surface-card)]/90 text-[var(--accent-gold-text)] border-[var(--accent-gold)]/50'
                        : 'bg-[var(--surface-card)]/90 text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/45'
                    }`}>
                      {garment.estado === 'DISPONIBLE' ? 'Disponible' : garment.estado === 'ALQUILADO' ? 'Alquilado' : 'En Lavandería'}
                    </span>
                  </div>

                  {/* Size & Code Overlay */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-[var(--photo-overlay-text)]">
                    <span>Talla {formatSize(garment.talla)}</span>
                    <span>{garment.codigoUnico}</span>
                  </div>
                </div>

                {/* Details */}
                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <span className="text-[9px] font-mono tracking-widest uppercase text-[var(--text-tertiary)] block">
                      {garment.categoryName || 'Alta Costura'}
                    </span>
                    <h4 className="font-serif-editorial text-sm text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--accent-gold-text)] transition-colors">
                      {garment.nombre}
                    </h4>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span className="font-serif-editorial text-sm font-medium text-[var(--text-primary)]">
                      S/ {garment.precioAlquiler.toFixed(2)}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                      {garment.usosAcumulados}/{garment.maxUsosRecomendados} usos
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Upcoming Gala Contracts & Returns */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[var(--accent-gold-text)] stroke-[1.5]" />
              <h3 className="font-serif-editorial text-lg text-[var(--text-primary)]">
                Alquileres Recientes
              </h3>
            </div>

            <button
              onClick={() => onNavigate('orders')}
              className="text-xs font-mono text-[var(--accent-gold-text)] hover:underline tracking-wider uppercase flex items-center gap-1.5"
            >
              <span>Ver Todos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {orders.length === 0 ? (
              <div className="editorial-card p-8 text-center space-y-2">
                <CalendarCheck className="w-6 h-6 text-[var(--text-tertiary)] mx-auto stroke-[1.5]" />
                <p className="font-serif-editorial text-base text-[var(--text-primary)]">Sin alquileres activos</p>
                <p className="text-xs text-[var(--text-secondary)] font-sans-editorial">Inicia una nueva reserva para registrar un alquiler.</p>
              </div>
            ) : (
              orders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className="editorial-card p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] font-semibold text-[var(--accent-gold-text)] tracking-wider">
                      {order.codigoContrato}
                    </span>
                    <span className={`text-[9px] font-mono tracking-widest uppercase px-2 py-0.5 border ${
                      isActiveRentalOrder(order.estado)
                        ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/40'
                        : order.estado === 'DEVUELTO_PENDIENTE_TINTORERIA'
                        ? 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/40'
                        : 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/40'
                    }`}>
                      {formatOrderStatus(order.estado)}
                    </span>
                  </div>

                  <div>
                    <h5 className="font-serif-editorial text-sm font-medium text-[var(--text-primary)]">
                      {order.clienteNombreCompleto}
                    </h5>
                    <p className="text-[11px] font-sans-editorial text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3 text-[var(--text-tertiary)] stroke-[1.5]" />
                      <span>Devolución: {order.fechaDevolucionAcordada ? new Date(order.fechaDevolucionAcordada).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : 'Por definir'}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      Garantía: S/ {order.montoGarantiaTotal?.toFixed(2)}
                    </span>

                    {isActiveRentalOrder(order.estado) && (
                      <button
                        onClick={() => onOpenReturnModal(order.id)}
                        className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] hover:underline flex items-center gap-1 font-medium"
                      >
                        <span>Devolución</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="pt-8 border-t border-[var(--border-subtle)] text-center space-y-1">
        <p className="font-serif-editorial italic text-sm text-[var(--text-secondary)] max-w-lg mx-auto">
          «Elegancia, puntualidad y cuidado en cada prenda para tus eventos más importantes.»
        </p>
        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-tertiary)]">
          I.G.A.V. — Alquiler de Vestidos, Ternos y Sastrería · Lima, Perú
        </p>
      </footer>
    </div>
  );
};
