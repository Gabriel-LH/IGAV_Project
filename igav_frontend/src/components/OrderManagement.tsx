'use client';

import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Plus,
  Calendar,
  AlertOctagon,
  X,
  FileText,
  Send,
  Scissors,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Order, Customer } from '../lib/types';
import { downloadRentalsExcelReport } from '../lib/api';
import { formatOrderStatus, formatSize, isActiveRentalOrder } from '../lib/formatters';
import { toast } from 'sonner';

interface OrderManagementProps {
  orders: Order[];
  garments: Garment[];
  customers: Customer[];
  initialCustomerId?: number;
  isOpenNewModal: boolean;
  setIsOpenNewModal: (open: boolean) => void;
  onAddOrder: (order: Order) => Promise<void>;
  onDownloadPdf?: (order: Order) => void;
  onSendWhatsApp?: (order: Order) => void;
}

export const OrderManagement: React.FC<OrderManagementProps> = ({
  orders,
  garments,
  customers,
  initialCustomerId,
  isOpenNewModal,
  setIsOpenNewModal,
  onAddOrder,
  onDownloadPdf,
  onSendWhatsApp
}) => {
  // Form State
  const [customerOverride, setCustomerOverride] = useState<{ propId?: number; value: number } | null>(null);
  const selectedCustomerId = customerOverride !== null && customerOverride.propId === initialCustomerId
    ? customerOverride.value
    : (initialCustomerId || customers[0]?.id || 1);

  const [selectedGarmentId, setSelectedGarmentId] = useState<number>(
    garments.find(g => g.estado === 'DISPONIBLE')?.id || garments[0]?.id || 1
  );
  const [fechaEntrega, setFechaEntrega] = useState(() => new Date().toISOString().split('T')[0]);
  const [fechaDevolucion, setFechaDevolucion] = useState(
    () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );

  const [isExportingExcel, setIsExportingExcel] = useState(false);

  useEffect(() => {
    if (!isOpenNewModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpenNewModal(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpenNewModal, setIsOpenNewModal]);

  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      toast.info('Generando reporte en Excel...');
      await downloadRentalsExcelReport();
      toast.success('Reporte Excel descargado correctamente.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error';
      toast.error('Error al exportar a Excel: ' + message);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Medidas para ajustes en sastrería
  const [bustoCm, setBustoCm] = useState(88);
  const [cinturaCm, setCinturaCm] = useState(68);
  const [caderaCm, setCaderaCm] = useState(94);
  const [alturaConTaconCm, setAlturaConTaconCm] = useState(172);
  const [solicitarPlanchadoFinal, setSolicitarPlanchadoFinal] = useState(false);

  const effectiveCustomerId = customers.some((c) => c.id === selectedCustomerId)
    ? selectedCustomerId
    : (customers[0]?.id || 1);

  const effectiveGarmentId = garments.some((g) => g.id === Number(selectedGarmentId))
    ? selectedGarmentId
    : (garments[0]?.id || 1);

  const selectedGarment = garments.find((g) => g.id === Number(effectiveGarmentId)) || garments[0];

  type RawCustomer = Omit<Customer, 'telefono'> & {
    telefono?: string | { value?: string } | null;
    documentoIdentidad?: { numero?: string } | null;
  };

  const handleCustomerChange = (customerId: number) => {
    setCustomerOverride({ propId: initialCustomerId, value: customerId });
  };

  const checkDateCollision = (): { isCollision: boolean; reason?: string } => {
    if (!fechaEntrega || !fechaDevolucion) return { isCollision: false };

    const startReq = new Date(fechaEntrega).getTime();
    const endReq = new Date(fechaDevolucion).getTime();

    if (endReq <= startReq) {
      return { isCollision: true, reason: 'La fecha de devolución debe ser posterior a la fecha de entrega.' };
    }

    for (const order of orders) {
      if (order.items?.some((i) => i.garmentId === selectedGarment?.id)) {
        const orderStart = new Date(order.fechaEntregaAcordada).getTime();
        const bufferHours = selectedGarment?.horasTintoreriaBloqueo || 24;
        const orderEndWithLaundry = new Date(order.fechaDevolucionAcordada).getTime() + (bufferHours * 3600 * 1000);

        if (startReq < orderEndWithLaundry && endReq > orderStart) {
          return {
            isCollision: true,
            reason: `Conflicto de fechas: la prenda ya está reservada (${order.codigoContrato}) o estará en lavandería hasta el ${new Date(orderEndWithLaundry).toLocaleDateString('es-PE')}.`
          };
        }
      }
    }

    return { isCollision: false };
  };

  const collisionResult = checkDateCollision();

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (collisionResult.isCollision) {
      toast.error(collisionResult.reason);
      return;
    }
    const targetCust = (customers.find((c) => c.id === effectiveCustomerId) || customers[0]) as RawCustomer | undefined;
    const finalNombre = targetCust ? (targetCust.nombreCompleto || `${targetCust.nombres || ''} ${targetCust.apellidos || ''}`.trim() || 'Cliente Registrado') : 'Cliente Registrado';
    const finalDoc = targetCust
      ? (typeof targetCust.documentoIdentidad === 'object' && targetCust.documentoIdentidad !== null ? (targetCust.documentoIdentidad.numero || '71029384') : (targetCust.numeroDocumento || '71029384'))
      : '71029384';
    const finalTel = targetCust
      ? (typeof targetCust.telefono === 'object' && targetCust.telefono !== null ? (targetCust.telefono.value || '+51 987 654 321') : (targetCust.telefono || '+51 987 654 321'))
      : '+51 987 654 321';

    const newOrder: Order = {
      id: Date.now(),
      codigoContrato: `ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: targetCust ? targetCust.id : selectedCustomerId,
      clienteDocumento: finalDoc,
      clienteNombreCompleto: finalNombre,
      clienteTelefono: finalTel,
      storeId: 1,
      tipo: 'ALQUILER',
      fechaEntregaAcordada: `${fechaEntrega}T10:00:00`,
      fechaDevolucionAcordada: `${fechaDevolucion}T18:00:00`,
      subtotal: selectedGarment ? Number(selectedGarment.precioAlquiler) : 280,
      montoGarantiaTotal: selectedGarment ? Number(selectedGarment.depositoGarantia) : 100,
      descuentoGarantia: 0,
      montoPenalizacion: 0,
      montoTotal: selectedGarment ? Number(selectedGarment.precioAlquiler) : 280,
      garantiaDevueltaNeta: selectedGarment ? Number(selectedGarment.depositoGarantia) : 100,
      estado: 'CONFIRMADA',
      items: selectedGarment ? [
        {
          garmentId: selectedGarment.id,
          garmentName: selectedGarment.nombre,
          garmentSku: selectedGarment.codigoUnico,
          tipoItem: 'ALQUILER',
          precioAplicado: Number(selectedGarment.precioAlquiler),
          garantiaAplicada: Number(selectedGarment.depositoGarantia)
        }
      ] : []
    };

    try {
      await onAddOrder(newOrder);
      setIsOpenNewModal(false);
    } catch {
      // El error ya es notificado por el componente padre
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <div className="border-b border-[var(--border-subtle)] pb-6 pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
            <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)] font-medium">
              Gestión de Alquileres
            </p>
          </div>
          <h2 className="font-serif-editorial text-3xl sm:text-4xl text-[var(--text-primary)] italic font-normal tracking-wide">
            Alquileres y Reservas
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-light max-w-xl leading-relaxed">
            Control de disponibilidad sin cruce de fechas, registro de garantías reembolsables y medidas de ajuste para sastrería.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={isExportingExcel}
            onClick={handleExportExcel}
            className="px-4 py-2.5 text-xs font-mono tracking-wider uppercase bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] flex items-center gap-2 disabled:opacity-50"
            title="Descargar reporte de alquileres en Excel"
          >
            <Download className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
            <span>{isExportingExcel ? 'Exportando...' : 'Exportar Excel'}</span>
          </button>

          <button
            onClick={() => setIsOpenNewModal(true)}
            className="px-5 py-2.5 text-xs font-sans-editorial font-semibold tracking-wider uppercase bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] flex items-center gap-2 shadow-[var(--shadow-sm)]"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Reserva</span>
          </button>
        </div>
      </div>

      {/* Orders List Table */}
      <div className="border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-sm)] overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck className="w-4 h-4 text-[var(--accent-gold-text)]" />
            <h3 className="font-serif-editorial text-lg italic text-[var(--text-primary)]">
              Historial de Alquileres y Reservas
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[var(--text-secondary)] tracking-wider uppercase">
            {orders.length} Contratos Registrados
          </span>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-[var(--border-subtle)]">
          {orders.length === 0 ? (
            <div className="p-8 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
              No hay alquileres o reservas registrados en este momento.
            </div>
          ) : (
            orders.map((order) => {
              const item = order.items?.[0];
              return (
                <div key={order.id} className="p-4 space-y-3 bg-[var(--surface-card)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-[var(--accent-gold-text)] tracking-wider block">
                        {order.codigoContrato}
                      </span>
                      <p className="font-sans-editorial text-sm font-medium text-[var(--text-primary)] truncate mt-0.5">
                        {order.clienteNombreCompleto}
                      </p>
                      {order.clienteDocumento && (
                        <span className="text-[10px] text-[var(--text-tertiary)] font-mono">
                          Doc: {order.clienteDocumento}
                        </span>
                      )}
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 text-[9px] uppercase tracking-wider font-mono border ${
                      order.estado === 'CONFIRMADA'
                        ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/45'
                        : isActiveRentalOrder(order.estado)
                        ? 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/45'
                        : order.estado === 'DEVUELTO_PENDIENTE_TINTORERIA'
                        ? 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/45'
                        : 'bg-transparent text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}>
                      {formatOrderStatus(order.estado)}
                    </span>
                  </div>

                  <p className="font-serif-editorial italic text-sm text-[var(--text-secondary)] truncate">
                    {item?.garmentName || 'Prenda de Gala'}
                  </p>

                  <div className="grid grid-cols-2 gap-2 p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[11px] font-mono">
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">Entrega</span>
                      <span className="text-[var(--text-primary)]">
                        {new Date(order.fechaEntregaAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">Devolución</span>
                      <span className="text-[var(--text-primary)]">
                        {new Date(order.fechaDevolucionAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">Alquiler</span>
                      <span className="font-semibold text-[var(--text-primary)]">S/ {order.subtotal.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">Garantía</span>
                      <span className="font-semibold text-[var(--accent-sage)]">S/ {order.montoGarantiaTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onDownloadPdf?.(order)}
                      className="h-10 px-3 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] bg-[var(--surface-elevated)] text-[11px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                      <span>Contrato PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendWhatsApp?.(order)}
                      className="h-10 px-3 border border-[var(--accent-sage)]/40 text-[var(--accent-sage)] bg-[var(--accent-sage-light)] text-[11px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] uppercase font-mono text-[9px] tracking-[0.18em]">
                <th className="p-3.5">Código</th>
                <th className="p-3.5">Cliente</th>
                <th className="p-3.5">Prenda</th>
                <th className="p-3.5">Entrega</th>
                <th className="p-3.5">Devolución</th>
                <th className="p-3.5 text-right">Alquiler (S/)</th>
                <th className="p-3.5 text-right">Garantía (S/)</th>
                <th className="p-3.5 text-center">Estado</th>
                <th className="p-3.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
                    No hay alquileres o reservas registrados en este momento.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const item = order.items?.[0];
                  return (
                    <tr key={order.id} className="hover:bg-[var(--surface-elevated)] transition-colors">
                      <td className="p-3.5 font-bold text-[var(--accent-gold-text)] tracking-wider">
                        {order.codigoContrato}
                      </td>
                      <td className="p-3.5 font-sans-editorial text-[var(--text-primary)] font-medium">
                        <div>{order.clienteNombreCompleto}</div>
                        {order.clienteDocumento && (
                          <div className="text-[10px] text-[var(--text-tertiary)] font-mono">Doc: {order.clienteDocumento}</div>
                        )}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)] max-w-xs truncate font-serif-editorial text-sm italic">
                        {item?.garmentName || 'Prenda de Gala'}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        {new Date(order.fechaEntregaAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        {new Date(order.fechaDevolucionAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-3.5 text-right font-serif-editorial text-sm italic font-medium text-[var(--text-primary)]">
                        S/ {order.subtotal.toFixed(2)}
                      </td>
                      <td className="p-3.5 text-right text-[var(--accent-sage)] font-semibold">
                        S/ {order.montoGarantiaTotal.toFixed(2)}
                      </td>
                      <td className="p-3.5 text-center">
                        <span className={`px-2 py-0.5 text-[9px] uppercase tracking-wider font-mono border inline-block ${
                          order.estado === 'CONFIRMADA'
                            ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/45'
                            : isActiveRentalOrder(order.estado)
                            ? 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/45'
                            : order.estado === 'DEVUELTO_PENDIENTE_TINTORERIA'
                            ? 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/45'
                            : 'bg-transparent text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}>
                          {formatOrderStatus(order.estado)}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => onDownloadPdf?.(order)}
                            className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-card)]"
                            title="Ver y Descargar Contrato PDF"
                            aria-label="Descargar Contrato PDF"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onSendWhatsApp?.(order)}
                            className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-sage)] text-[var(--text-secondary)] hover:text-[var(--accent-sage)] bg-[var(--surface-card)]"
                            title="Enviar Recordatorio por WhatsApp"
                            aria-label="Enviar por WhatsApp"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Order Modal */}
      <AnimatePresence>
        {isOpenNewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ transform: 'scale(0.96)', opacity: 0 }}
              animate={{ transform: 'scale(1)', opacity: 1 }}
              exit={{ transform: 'scale(0.96)', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-2xl p-4 sm:p-6 relative max-h-[90dvh] overflow-y-auto overscroll-contain space-y-6 shadow-[var(--shadow-lg)]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)]">
                    Nuevo Alquiler
                  </p>
                  <h3 className="font-serif-editorial text-2xl italic text-[var(--text-primary)]">
                    Registrar Reserva de Alquiler
                  </h3>
                </div>
                <button
                  onClick={() => setIsOpenNewModal(false)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateOrder} className="space-y-6 text-xs font-mono">
                {/* Cliente Selector */}
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                    Cliente *
                  </label>
                  <select
                    value={effectiveCustomerId}
                    onChange={(e) => handleCustomerChange(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-xs focus:outline-none focus:border-[var(--accent-gold)]"
                  >
                    {customers.map((c) => {
                      const rawC = c as RawCustomer;
                      const docNumStr = typeof rawC.documentoIdentidad === 'object' && rawC.documentoIdentidad !== null
                        ? (rawC.documentoIdentidad.numero || '')
                        : (typeof rawC.numeroDocumento === 'string' ? rawC.numeroDocumento : '');
                      const nameStr = c.nombreCompleto || `${c.nombres || ''} ${c.apellidos || ''}`.trim() || 'Cliente';
                      return (
                        <option key={c.id} value={c.id}>
                          {nameStr} (Doc: {docNumStr})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Prenda Selector */}
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1">
                    Prenda a Alquilar *
                  </label>
                  <select
                    value={effectiveGarmentId}
                    onChange={(e) => setSelectedGarmentId(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-xs focus:outline-none focus:border-[var(--accent-gold)]"
                  >
                    {garments.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.codigoUnico} · {g.nombre} (Talla: {formatSize(g.talla)}) · S/ {g.precioAlquiler}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Calendar Section */}
                <div className="border border-[var(--border-subtle)] p-4 bg-[var(--surface-elevated)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[var(--accent-gold-text)]" />
                      <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--text-primary)] font-medium">
                        Fechas del Alquiler
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--accent-sage)]">
                      Lavandería: 24-48h tras devolución
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--text-secondary)] mb-1">
                        Fecha de Entrega *
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaEntrega}
                        onChange={(e) => setFechaEntrega(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--text-secondary)] mb-1">
                        Fecha de Devolución *
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaDevolucion}
                        onChange={(e) => setFechaDevolucion(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                  </div>

                  {/* Collision Notice */}
                  {collisionResult.isCollision && (
                    <div className="p-3 border border-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)] text-[var(--text-primary)] flex items-start gap-2 text-[11px] leading-relaxed">
                      <AlertOctagon className="w-4 h-4 text-[var(--accent-burgundy)] shrink-0 mt-0.5" />
                      <span>{collisionResult.reason}</span>
                    </div>
                  )}
                </div>

                {/* Tailoring Section */}
                <div className="border border-[var(--border-subtle)] p-4 bg-[var(--surface-elevated)] space-y-3">
                  <div className="flex items-center gap-2">
                    <Scissors className="w-4 h-4 text-[var(--accent-gold-text)]" />
                    <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--text-primary)] font-medium">
                      Medidas para Ajuste en Sastrería (Opcional)
                    </span>
                  </div>

                  <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial leading-relaxed">
                    Nuestro equipo de sastrería realizará un ajuste temporal sin dañar la prenda original.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                    <div>
                      <label className="block text-[9px] uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">Busto (cm)</label>
                      <input
                        type="number"
                        value={bustoCm}
                        onChange={(e) => setBustoCm(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-center font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">Cintura (cm)</label>
                      <input
                        type="number"
                        value={cinturaCm}
                        onChange={(e) => setCinturaCm(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-center font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">Cadera (cm)</label>
                      <input
                        type="number"
                        value={caderaCm}
                        onChange={(e) => setCaderaCm(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-center font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">Alt.+Tacón (cm)</label>
                      <input
                        type="number"
                        value={alturaConTaconCm}
                        onChange={(e) => setAlturaConTaconCm(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-center font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 pt-2 cursor-pointer text-[11px] font-sans-editorial text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={solicitarPlanchadoFinal}
                      onChange={(e) => setSolicitarPlanchadoFinal(e.target.checked)}
                      className="accent-[var(--accent-gold)]"
                    />
                    <span>Solicitar planchado a vapor y revisión final antes de la entrega.</span>
                  </label>
                </div>

                {/* Financial Breakdown */}
                <div className="border-t border-[var(--border-subtle)] pt-3 flex items-center justify-between text-xs font-mono">
                  <div>
                    <span className="text-[10px] uppercase text-[var(--text-secondary)] block">Precio de Alquiler:</span>
                    <span className="font-serif-editorial text-xl italic font-semibold text-[var(--accent-gold-text)]">
                      S/ {selectedGarment ? Number(selectedGarment.precioAlquiler).toFixed(2) : '280.00'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase text-[var(--text-secondary)] block">Garantía Reembolsable:</span>
                    <span className="font-mono text-xs font-semibold text-[var(--accent-sage)]">
                      S/ {selectedGarment ? Number(selectedGarment.depositoGarantia).toFixed(2) : '100.00'}
                    </span>
                  </div>
                </div>

                {/* Submit Actions */}
                <div className="flex justify-end gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setIsOpenNewModal(false)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-mono uppercase tracking-wider"
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    disabled={collisionResult.isCollision}
                    className={`px-5 py-2 text-xs font-mono font-semibold tracking-wider uppercase ${
                      collisionResult.isCollision
                        ? 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border border-[var(--border-subtle)] cursor-not-allowed'
                        : 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] hover:bg-[var(--accent-gold-hover)]'
                    }`}
                  >
                    Confirmar Reserva
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
