'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarCheck,
  Plus,
  Calendar,
  AlertOctagon,
  X,
  FileText,
  Send,
  Scissors,
  Download,
  Sparkles,
  Check,
  Search,
  CheckCircle2,
  Camera,
  PenTool,
  Tag,
  Loader2,
  Pencil,
  XCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Order, Customer } from '../lib/types';
import { downloadRentalsExcelReport } from '../lib/api';
import { getLookRecommendations } from '../lib/recommendations';
import { GarmentImage } from './ui/GarmentImage';
import { formatOrderStatus, formatSize, isActiveRentalOrder } from '../lib/formatters';
import { toast } from 'sonner';

function buildDraftOrderMeta(): { id: number; codigoContrato: string } {
  const ts = Date.now();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return { id: ts, codigoContrato: `ORD-2026-${suffix}` };
}

function addDaysOrderIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

interface OrderManagementProps {
  orders: Order[];
  garments: Garment[];
  customers: Customer[];
  initialCustomerId?: number;
  initialGarmentId?: number;
  initialDeliveryDate?: string;
  initialReturnDate?: string;
  initialEventDate?: string;
  isOpenNewModal: boolean;
  setIsOpenNewModal: (open: boolean) => void;
  canManageOrders?: boolean;
  onAddOrder: (order: Order) => Promise<void>;
  onUpdateOrder?: (orderId: number, data: { fechaEntregaAcordada?: string; fechaDevolucionAcordada?: string; grupoEvento?: string; fechaEvento?: string; observaciones?: string }) => Promise<void>;
  onCancelOrder?: (order: Order) => Promise<void>;
  onSaveOrderPayment?: (orderId: number, payload: { montoPagoAdicional?: number; liquidarSaldo?: boolean }) => Promise<void>;
  onConvertOrderToSale?: (order: Order) => Promise<void>;
  onDownloadPdf?: (order: Order) => void;
  onSendWhatsApp?: (order: Order) => void;
}

export const OrderManagement: React.FC<OrderManagementProps> = ({
  orders,
  garments,
  customers,
  initialCustomerId,
  initialGarmentId,
  initialDeliveryDate,
  initialReturnDate,
  initialEventDate,
  isOpenNewModal,
  setIsOpenNewModal,
  canManageOrders = false,
  onAddOrder,
  onUpdateOrder,
  onCancelOrder,
  onSaveOrderPayment,
  onConvertOrderToSale,
  onDownloadPdf,
  onSendWhatsApp
}) => {
  // List filter state
  const [orderSearch, setOrderSearch] = useState('');
  const [eventGroupFilter, setEventGroupFilter] = useState('ALL');

  // Form State
  const [customerOverride, setCustomerOverride] = useState<{ propId?: number; value: number } | null>(null);
  const selectedCustomerId = customerOverride !== null && customerOverride.propId === initialCustomerId
    ? customerOverride.value
    : (initialCustomerId || customers[0]?.id || 1);

  const [garmentOverride, setGarmentOverride] = useState<{ propId?: number; value: number } | null>(null);
  const selectedGarmentId = garmentOverride !== null && garmentOverride.propId === initialGarmentId
    ? garmentOverride.value
    : (initialGarmentId || garments.find(g => g.estado === 'DISPONIBLE')?.id || garments[0]?.id || 1);

  const [selectedComplementIds, setSelectedComplementIds] = useState<number[]>([]);
  const [eventDateOverride, setEventDateOverride] = useState<{ propVal?: string; value: string } | null>(null);
  const fechaEvento = eventDateOverride !== null && eventDateOverride.propVal === initialEventDate
    ? eventDateOverride.value
    : (initialEventDate || '');
  const [grupoEvento, setGrupoEvento] = useState('');

  const [deliveryOverride, setDeliveryOverride] = useState<{ propVal?: string; value: string } | null>(null);
  const [defaultDelivery] = useState(() => new Date().toISOString().split('T')[0]);
  const fechaEntrega = deliveryOverride !== null && deliveryOverride.propVal === initialDeliveryDate
    ? deliveryOverride.value
    : (initialDeliveryDate || defaultDelivery);

  const [returnOverride, setReturnOverride] = useState<{ propVal?: string; value: string } | null>(null);
  const [defaultReturn] = useState(
    () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const fechaDevolucion = returnOverride !== null && returnOverride.propVal === initialReturnDate
    ? returnOverride.value
    : (initialReturnDate || defaultReturn);

  const [includeDamageWaiver, setIncludeDamageWaiver] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<'FULL' | 'ADVANCE'>('FULL');
  const [customAdvance, setCustomAdvance] = useState<number | null>(null);

  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [convertCandidateOrder, setConvertCandidateOrder] = useState<Order | null>(null);
  const [isConvertingToSale, setIsConvertingToSale] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editEntrega, setEditEntrega] = useState('');
  const [editDevolucion, setEditDevolucion] = useState('');
  const [editEventoDate, setEditEventoDate] = useState('');
  const [editGrupoEvento, setEditGrupoEvento] = useState('');
  const [isSavingEditOrder, setIsSavingEditOrder] = useState(false);
  const [cancelCandidateOrder, setCancelCandidateOrder] = useState<Order | null>(null);
  const [isCancellingOrder, setIsCancellingOrder] = useState(false);

  const openEditOrderModal = (order: Order) => {
    if (!canManageOrders) return;
    setEditingOrder(order);
    setEditEntrega(order.fechaEntregaAcordada ? order.fechaEntregaAcordada.slice(0, 10) : '');
    setEditDevolucion(order.fechaDevolucionAcordada ? order.fechaDevolucionAcordada.slice(0, 10) : '');
    setEditEventoDate(order.fechaEvento ? order.fechaEvento.slice(0, 10) : '');
    setEditGrupoEvento(order.grupoEvento || '');
  };

  const handleConfirmEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !onUpdateOrder) return;
    if (editEntrega && editDevolucion && new Date(editDevolucion).getTime() <= new Date(editEntrega).getTime()) {
      toast.error('La fecha de devolución debe ser posterior a la fecha de entrega.');
      return;
    }
    setIsSavingEditOrder(true);
    try {
      await onUpdateOrder(editingOrder.id, {
        fechaEntregaAcordada: editEntrega || undefined,
        fechaDevolucionAcordada: editDevolucion || undefined,
        fechaEvento: editEventoDate,
        grupoEvento: editGrupoEvento.trim()
      });
      setEditingOrder(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsSavingEditOrder(false);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelCandidateOrder || !onCancelOrder) return;
    setIsCancellingOrder(true);
    try {
      await onCancelOrder(cancelCandidateOrder);
      setCancelCandidateOrder(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsCancellingOrder(false);
    }
  };

  const estimateConversionSummary = (order: Order) => {
    const rawSaleSum = (order.items || []).reduce((acc, it) => {
      if (it.tipoItem === 'VENTA') return acc + it.precioAplicado;
      const g = garments.find((gm) => gm.id === it.garmentId);
      const sellPrice =
        g && typeof g.precioVenta === 'number' && g.precioVenta > 0
          ? g.precioVenta
          : it.precioAplicado * 3;
      return acc + sellPrice;
    }, 0);
    const netSale = Math.max(0, rawSaleSum - (order.descuentoPack || 0));
    const priorPaid =
      order.montoAdelanto != null
        ? order.montoAdelanto
        : Math.max(0, order.subtotal - (order.descuentoPack || 0)) +
          (order.seguroDanos || 0) +
          order.montoGarantiaTotal;
    const difference = Math.max(0, netSale - priorPaid);
    return { netSale, priorPaid, difference };
  };

  const handleConfirmConvertToSale = async () => {
    if (!convertCandidateOrder || !onConvertOrderToSale) return;
    setIsConvertingToSale(true);
    try {
      await onConvertOrderToSale(convertCandidateOrder);
      setConvertCandidateOrder(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsConvertingToSale(false);
    }
  };

  const closeNewModal = () => {
    setSelectedComplementIds([]);
    setIsOpenNewModal(false);
  };

  useEffect(() => {
    if (!isOpenNewModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedComplementIds([]);
        setIsOpenNewModal(false);
      }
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

  const recommendedComplements = useMemo(
    () => (selectedGarment ? getLookRecommendations([selectedGarment], garments, 4) : []),
    [selectedGarment, garments]
  );

  const selectedComplements = useMemo(
    () =>
      garments.filter(
        (g) =>
          selectedComplementIds.includes(g.id) &&
          g.id !== selectedGarment?.id &&
          g.estado === 'DISPONIBLE'
      ),
    [garments, selectedComplementIds, selectedGarment]
  );

  const allSelectedItems = useMemo(
    () => (selectedGarment ? [selectedGarment, ...selectedComplements] : []),
    [selectedGarment, selectedComplements]
  );

  const totalRentalAmount = allSelectedItems.reduce(
    (sum, g) => sum + Number(g.precioAlquiler || 0),
    0
  );
  const complementsSubtotal = selectedComplements.reduce(
    (sum, g) => sum + Number(g.precioAlquiler || 0),
    0
  );
  const descuentoPack = complementsSubtotal > 0 ? Math.round(complementsSubtotal * 0.1 * 100) / 100 : 0;
  const seguroDanosFee = includeDamageWaiver ? 15 : 0;
  const totalDepositAmount = allSelectedItems.reduce(
    (sum, g) => sum + Number(g.depositoGarantia || 0),
    0
  );
  const netPayableTotal =
    Math.max(0, (allSelectedItems.length > 0 ? totalRentalAmount : 280) - descuentoPack) +
    seguroDanosFee +
    (allSelectedItems.length > 0 ? totalDepositAmount : 100);
  const effectiveAdvance =
    paymentPlan === 'FULL'
      ? netPayableTotal
      : Math.min(netPayableTotal, Math.max(0, customAdvance ?? Math.round(netPayableTotal * 0.5)));
  const pendingBalance = Math.max(0, netPayableTotal - effectiveAdvance);

  const selectedCustomerObj = customers.find((c) => c.id === effectiveCustomerId);

  const applySavedCustomerMeasurements = (targetCustomer?: Customer) => {
    const m = targetCustomer?.medidas;
    if (!m) return;
    if (m.bustoCm != null) setBustoCm(m.bustoCm);
    if (m.cinturaCm != null) setCinturaCm(m.cinturaCm);
    if (m.caderaCm != null) setCaderaCm(m.caderaCm);
    if (m.alturaConTaconCm != null) setAlturaConTaconCm(m.alturaConTaconCm);
    toast.success(`Medidas de ${targetCustomer?.nombreCompleto} aplicadas al ajuste.`);
  };

  const handleEventDateChange = (iso: string) => {
    setEventDateOverride({ propVal: initialEventDate, value: iso });
    if (iso) {
      setDeliveryOverride({ propVal: initialDeliveryDate, value: addDaysOrderIso(iso, -2) });
      setReturnOverride({ propVal: initialReturnDate, value: addDaysOrderIso(iso, 2) });
    }
  };

  const toggleComplement = (garmentId: number) => {
    setSelectedComplementIds((prev) =>
      prev.includes(garmentId) ? prev.filter((id) => id !== garmentId) : [...prev, garmentId]
    );
  };

  type RawCustomer = Omit<Customer, 'telefono'> & {
    telefono?: string | { value?: string } | null;
    documentoIdentidad?: { numero?: string } | null;
  };

  const handleCustomerChange = (customerId: number) => {
    setCustomerOverride({ propId: initialCustomerId, value: customerId });
    const target = customers.find((c) => c.id === customerId);
    if (target?.medidas) {
      if (target.medidas.bustoCm != null) setBustoCm(target.medidas.bustoCm);
      if (target.medidas.cinturaCm != null) setCinturaCm(target.medidas.cinturaCm);
      if (target.medidas.caderaCm != null) setCaderaCm(target.medidas.caderaCm);
      if (target.medidas.alturaConTaconCm != null) setAlturaConTaconCm(target.medidas.alturaConTaconCm);
    }
  };

  const eventGroups = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.grupoEvento && o.grupoEvento.trim()) {
        set.add(o.grupoEvento.trim());
      }
    }
    return Array.from(set);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (eventGroupFilter !== 'ALL' && (o.grupoEvento || '').trim() !== eventGroupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.codigoContrato.toLowerCase().includes(q) ||
        o.clienteNombreCompleto.toLowerCase().includes(q) ||
        (o.grupoEvento && o.grupoEvento.toLowerCase().includes(q)) ||
        Boolean(o.items?.some((it) => it.garmentName.toLowerCase().includes(q)))
      );
    });
  }, [orders, orderSearch, eventGroupFilter]);

  const checkDateCollision = (): { isCollision: boolean; reason?: string } => {
    if (!fechaEntrega || !fechaDevolucion) return { isCollision: false };

    const startReq = new Date(fechaEntrega).getTime();
    const endReq = new Date(fechaDevolucion).getTime();

    if (endReq <= startReq) {
      return { isCollision: true, reason: 'La fecha de devolución debe ser posterior a la fecha de entrega.' };
    }

    for (const candidateItem of allSelectedItems) {
      for (const order of orders) {
        if (order.items?.some((i) => i.garmentId === candidateItem.id)) {
          const orderStart = new Date(order.fechaEntregaAcordada).getTime();
          const bufferHours = candidateItem.horasTintoreriaBloqueo || 24;
          const orderEndWithLaundry = new Date(order.fechaDevolucionAcordada).getTime() + (bufferHours * 3600 * 1000);

          if (startReq < orderEndWithLaundry && endReq > orderStart) {
            return {
              isCollision: true,
              reason: `Conflicto de fechas en "${candidateItem.nombre}": ya está reservada (${order.codigoContrato}) o estará en lavandería hasta el ${new Date(orderEndWithLaundry).toLocaleDateString('es-PE')}.`
            };
          }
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

    const orderItems = allSelectedItems.map((g) => ({
      garmentId: g.id,
      garmentName: g.nombre,
      garmentSku: g.codigoUnico,
      tipoItem: 'ALQUILER' as const,
      precioAplicado: Number(g.precioAlquiler),
      garantiaAplicada: Number(g.depositoGarantia)
    }));

    const subtotalFinal = orderItems.length > 0 ? totalRentalAmount : 280;
    const depositFinal = orderItems.length > 0 ? totalDepositAmount : 100;
    const draftMeta = buildDraftOrderMeta();

    const newOrder: Order = {
      id: draftMeta.id,
      codigoContrato: draftMeta.codigoContrato,
      customerId: targetCust ? targetCust.id : selectedCustomerId,
      clienteDocumento: finalDoc,
      clienteNombreCompleto: finalNombre,
      clienteTelefono: finalTel,
      storeId: 1,
      tipo: 'ALQUILER',
      fechaEntregaAcordada: `${fechaEntrega}T10:00:00`,
      fechaDevolucionAcordada: `${fechaDevolucion}T18:00:00`,
      subtotal: subtotalFinal,
      montoGarantiaTotal: depositFinal,
      descuentoGarantia: 0,
      montoPenalizacion: 0,
      montoTotal: netPayableTotal,
      garantiaDevueltaNeta: depositFinal,
      estado: 'CONFIRMADA',
      grupoEvento: grupoEvento.trim() || undefined,
      fechaEvento: fechaEvento || undefined,
      descuentoPack,
      seguroDanos: seguroDanosFee,
      tieneSeguroDanos: includeDamageWaiver,
      montoAdelanto: effectiveAdvance,
      saldoPendiente: pendingBalance,
      items: orderItems
    };

    try {
      await onAddOrder(newOrder);
      setSelectedComplementIds([]);
      setGrupoEvento('');
      setIncludeDamageWaiver(false);
      setPaymentPlan('FULL');
      setCustomAdvance(null);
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
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[var(--accent-gold-text)]" />
              <h3 className="font-serif-editorial text-lg italic text-[var(--text-primary)]">
                Historial de Alquileres y Reservas
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-secondary)] tracking-wider uppercase">
              {filteredOrders.length} Contratos
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 text-xs font-mono">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Buscar contrato, cliente, evento..."
                className="w-full pl-9 pr-3 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
              />
            </div>

            {eventGroups.length > 0 && (
              <div className="flex items-center gap-1 overflow-x-auto touch-pan-x scrollbar-none">
                <button
                  type="button"
                  onClick={() => setEventGroupFilter('ALL')}
                  className={`px-2.5 py-1 text-[10px] border shrink-0 ${
                    eventGroupFilter === 'ALL'
                      ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                      : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  Todos los Eventos
                </button>
                {eventGroups.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setEventGroupFilter(grp)}
                    className={`px-2.5 py-1 text-[10px] border shrink-0 ${
                      eventGroupFilter === grp
                        ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                        : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden divide-y divide-[var(--border-subtle)]">
          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
              No hay alquileres o reservas que coincidan con el filtro.
            </div>
          ) : (
            filteredOrders.map((order) => {
              const item = order.items?.[0];
              return (
                <div key={order.id} className="p-4 space-y-3 bg-[var(--surface-card)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[var(--accent-gold-text)] tracking-wider">
                          {order.codigoContrato}
                        </span>
                        {(order.tipo === 'VENTA' || order.tipo === 'MIXTO') && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--accent-gold)]/40">
                            {order.tipo}
                          </span>
                        )}
                      </div>
                      <p className="font-sans-editorial text-sm font-medium text-[var(--text-primary)] truncate mt-0.5">
                        {order.clienteNombreCompleto}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {order.grupoEvento && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                            {order.grupoEvento}
                          </span>
                        )}
                        {order.firmaClienteDataUrl && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/30 flex items-center gap-0.5">
                            <PenTool className="w-2.5 h-2.5" /> Firmado
                          </span>
                        )}
                        {order.evidenciaFotos && order.evidenciaFotos.length > 0 && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-0.5">
                            <Camera className="w-2.5 h-2.5" /> {order.evidenciaFotos.length}
                          </span>
                        )}
                      </div>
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

                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-serif-editorial italic text-sm text-[var(--text-secondary)] truncate">
                      {item?.garmentName || 'Prenda de Gala'}
                    </p>
                    {order.items && order.items.length > 1 && (
                      <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/35">
                        +{order.items.length - 1} más
                      </span>
                    )}
                  </div>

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
                        {order.tipo === 'VENTA'
                          ? 'No aplica (Compra)'
                          : new Date(order.fechaDevolucionAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">
                        {order.tipo === 'VENTA' ? 'Compra' : 'Alquiler'}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">S/ {order.subtotal.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase text-[var(--text-tertiary)] block">Garantía</span>
                      <span className="font-semibold text-[var(--accent-sage)]">S/ {order.montoGarantiaTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {(order.saldoPendiente || 0) > 0 && (
                    <div className="flex items-center justify-between gap-2 p-2 border border-[var(--accent-burgundy)]/40 bg-[var(--accent-burgundy-light)]/50 text-[11px] font-mono">
                      <span className="text-[var(--accent-burgundy)] font-semibold">
                        Saldo pendiente: S/ {(order.saldoPendiente || 0).toFixed(2)}
                      </span>
                      {onSaveOrderPayment && (
                        <button
                          type="button"
                          onClick={() => void onSaveOrderPayment(order.id, { liquidarSaldo: true })}
                          className="px-2 py-1 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] text-[10px] font-semibold uppercase"
                        >
                          Liquidar Saldo
                        </button>
                      )}
                    </div>
                  )}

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
                  {onConvertOrderToSale &&
                    order.tipo !== 'VENTA' &&
                    (isActiveRentalOrder(order.estado) || order.estado === 'CONFIRMADA') && (
                      <button
                        type="button"
                        onClick={() => setConvertCandidateOrder(order)}
                        className="w-full h-9 px-3 border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-light)]/60 text-[var(--accent-gold-text)] text-[10px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>Convertir Alquiler a Compra</span>
                      </button>
                    )}
                  {canManageOrders && order.estado !== 'CANCELADA' && (
                    <div className="grid grid-cols-2 gap-2">
                      {onUpdateOrder && (
                        <button
                          type="button"
                          onClick={() => openEditOrderModal(order)}
                          className="h-9 px-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] text-[10px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                          <span>Editar</span>
                        </button>
                      )}
                      {onCancelOrder &&
                        order.tipo !== 'VENTA' &&
                        order.estado !== 'COMPLETADA' &&
                        order.estado !== 'DEVUELTO_PENDIENTE_TINTORERIA' && (
                          <button
                            type="button"
                            onClick={() => setCancelCandidateOrder(order)}
                            className="h-9 px-3 border border-[var(--accent-burgundy)]/40 bg-[var(--accent-burgundy-light)]/50 text-[var(--accent-burgundy)] text-[10px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Anular</span>
                          </button>
                        )}
                    </div>
                  )}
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
                <th className="p-3.5 text-right">Alquiler / Saldo</th>
                <th className="p-3.5 text-right">Garantía (S/)</th>
                <th className="p-3.5 text-center">Estado</th>
                <th className="p-3.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-mono text-[11px]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-[var(--text-secondary)] font-serif-editorial text-lg italic">
                    No hay alquileres o reservas que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const item = order.items?.[0];
                  return (
                    <tr key={order.id} className="hover:bg-[var(--surface-elevated)] transition-colors">
                      <td className="p-3.5 font-bold text-[var(--accent-gold-text)] tracking-wider">
                        <div className="flex items-center gap-1.5">
                          <span>{order.codigoContrato}</span>
                          {(order.tipo === 'VENTA' || order.tipo === 'MIXTO') && (
                            <span className="px-1.5 py-0.5 text-[8px] font-mono uppercase bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--accent-gold)]/40">
                              {order.tipo}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-1 font-normal">
                          {order.firmaClienteDataUrl && (
                            <span title="Contrato firmado digitalmente" className="text-[9px] text-[var(--accent-sage)] flex items-center gap-0.5">
                              <CheckCircle2 className="w-3 h-3" /> Firmado
                            </span>
                          )}
                          {order.evidenciaFotos && order.evidenciaFotos.length > 0 && (
                            <span title="Fotos de devolución adjuntas" className="text-[9px] text-[var(--text-tertiary)] flex items-center gap-0.5">
                              <Camera className="w-3 h-3" /> {order.evidenciaFotos.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 font-sans-editorial text-[var(--text-primary)] font-medium">
                        <div>{order.clienteNombreCompleto}</div>
                        {order.grupoEvento ? (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                            {order.grupoEvento}
                          </span>
                        ) : order.clienteDocumento ? (
                          <div className="text-[10px] text-[var(--text-tertiary)] font-mono">Doc: {order.clienteDocumento}</div>
                        ) : null}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)] max-w-xs font-serif-editorial text-sm italic">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{item?.garmentName || 'Prenda de Gala'}</span>
                          {order.items && order.items.length > 1 && (
                            <span className="shrink-0 px-1.5 py-0.5 not-italic text-[9px] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/35">
                              +{order.items.length - 1} más
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        {new Date(order.fechaEntregaAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        {order.tipo === 'VENTA'
                          ? 'No aplica (Compra)'
                          : new Date(order.fechaDevolucionAcordada).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="p-3.5 text-right font-serif-editorial text-sm italic font-medium text-[var(--text-primary)]">
                        <div>S/ {order.subtotal.toFixed(2)}</div>
                        {(order.saldoPendiente || 0) > 0 && (
                          <div className="not-italic font-mono text-[10px] text-[var(--accent-burgundy)] flex items-center justify-end gap-1.5 mt-0.5">
                            <span>Saldo S/ {(order.saldoPendiente || 0).toFixed(2)}</span>
                            {onSaveOrderPayment && (
                              <button
                                type="button"
                                onClick={() => void onSaveOrderPayment(order.id, { liquidarSaldo: true })}
                                className="px-1.5 py-0.5 bg-[var(--accent-gold)] text-[var(--ink-on-gold)] text-[9px] font-bold uppercase"
                              >
                                Liquidar
                              </button>
                            )}
                          </div>
                        )}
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
                        <div className="flex items-center justify-center gap-1.5">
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
                          {onConvertOrderToSale &&
                            order.tipo !== 'VENTA' &&
                            (isActiveRentalOrder(order.estado) || order.estado === 'CONFIRMADA') && (
                              <button
                                type="button"
                                onClick={() => setConvertCandidateOrder(order)}
                                className="p-1.5 border border-[var(--accent-gold)]/45 hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] bg-[var(--accent-gold-light)]/60"
                                title="Convertir Alquiler en Compra Definitiva"
                                aria-label="Convertir Alquiler en Compra"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                            )}
                          {canManageOrders && order.estado !== 'CANCELADA' && onUpdateOrder && (
                            <button
                              type="button"
                              onClick={() => openEditOrderModal(order)}
                              className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-card)]"
                              title="Editar fechas y evento (Solo Admin)"
                              aria-label="Editar contrato"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManageOrders &&
                            onCancelOrder &&
                            order.tipo !== 'VENTA' &&
                            order.estado !== 'CANCELADA' &&
                            order.estado !== 'COMPLETADA' &&
                            order.estado !== 'DEVUELTO_PENDIENTE_TINTORERIA' && (
                              <button
                                type="button"
                                onClick={() => setCancelCandidateOrder(order)}
                                className="p-1.5 border border-[var(--accent-burgundy)]/40 hover:border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/40"
                                title="Anular contrato y liberar prendas (Solo Admin)"
                                aria-label="Anular contrato"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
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
                  onClick={closeNewModal}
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
                    onChange={(e) => {
                      setGarmentOverride({ propId: initialGarmentId, value: Number(e.target.value) });
                      setSelectedComplementIds([]);
                    }}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-xs focus:outline-none focus:border-[var(--accent-gold)]"
                  >
                    {garments.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.codigoUnico} · {g.nombre} (Talla: {formatSize(g.talla)}) · S/ {g.precioAlquiler}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Completa el Look Complements Multi-Select */}
                {recommendedComplements.length > 0 && (
                  <div className="border border-[var(--accent-gold)]/35 bg-[var(--surface-elevated)] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
                        <span className="text-[10px] uppercase tracking-[0.18em] font-mono text-[var(--accent-gold-text)] font-semibold">
                          Complementos Sugeridos para Ofrecer (Opcional)
                        </span>
                      </div>
                      {selectedComplements.length > 0 && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/40">
                          {selectedComplements.length} {selectedComplements.length === 1 ? 'adicional' : 'adicionales'}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory touch-pan-x scrollbar-none pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
                      {recommendedComplements.map((rec) => {
                        const isChecked = selectedComplementIds.includes(rec.id);
                        return (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => toggleComplement(rec.id)}
                            className={`w-[224px] shrink-0 snap-start sm:w-auto p-2.5 border text-left flex items-center gap-2.5 active:scale-[0.98] transition-transform ${
                              isChecked
                                ? 'bg-[var(--accent-gold-light)] border-[var(--accent-gold)] text-[var(--text-primary)]'
                                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]/60 text-[var(--text-secondary)]'
                            }`}
                          >
                            <div className="relative w-10 h-12 shrink-0 border border-[var(--border-subtle)] overflow-hidden">
                              <GarmentImage
                                src={rec.imageUrl}
                                alt={rec.nombre}
                                sizes="40px"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-[8px] uppercase tracking-wider font-mono text-[var(--accent-gold-text)] block truncate">
                                {rec.complementCategory} · {rec.matchTag}
                              </span>
                              <span className="font-serif-editorial text-xs font-medium text-[var(--text-primary)] line-clamp-1 block mt-0.5">
                                {rec.nombre}
                              </span>
                              <span className="text-[10px] font-mono font-semibold text-[var(--text-primary)] block mt-0.5">
                                + S/ {rec.precioAlquiler.toFixed(2)}
                              </span>
                            </div>
                            <span
                              className={`w-5 h-5 shrink-0 border flex items-center justify-center ${
                                isChecked
                                  ? 'bg-[var(--accent-gold)] border-[var(--accent-gold)] text-[var(--ink-on-gold)]'
                                  : 'border-[var(--border-subtle)] text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Calendar Section */}
                <div className="border border-[var(--border-subtle)] p-4 bg-[var(--surface-elevated)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[var(--accent-gold-text)]" />
                      <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--text-primary)] font-medium">
                        Evento, Grupo y Fechas del Alquiler
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--accent-sage)]">
                      Lavandería: 24-48h tras devolución
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--accent-gold-text)] mb-1">
                        ¿Cuándo es tu evento? (Auto-calcula)
                      </label>
                      <input
                        type="date"
                        value={fechaEvento}
                        onChange={(e) => handleEventDateChange(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--text-secondary)] mb-1">
                        Grupo / Evento (Novios / Padrinos)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Boda Quispe & Salas"
                        value={grupoEvento}
                        onChange={(e) => setGrupoEvento(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-sans-editorial focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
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
                        onChange={(e) => setDeliveryOverride({ propVal: initialDeliveryDate, value: e.target.value })}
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
                        onChange={(e) => setReturnOverride({ propVal: initialReturnDate, value: e.target.value })}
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
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Scissors className="w-4 h-4 text-[var(--accent-gold-text)]" />
                      <span className="text-[10px] uppercase tracking-[0.2em] font-mono text-[var(--text-primary)] font-medium">
                        Medidas para Ajuste en Sastrería (Opcional)
                      </span>
                    </div>
                    {selectedCustomerObj?.medidas && (
                      <button
                        type="button"
                        onClick={() => applySavedCustomerMeasurements(selectedCustomerObj)}
                        className="px-2 py-1 text-[10px] font-mono bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/40 hover:opacity-90"
                      >
                        Aplicar medidas guardadas ✓
                      </button>
                    )}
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

                {/* Seguro & Pago Parcial */}
                <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                  <label className="flex items-center justify-between gap-2 p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] cursor-pointer text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeDamageWaiver}
                        onChange={(e) => setIncludeDamageWaiver(e.target.checked)}
                        className="accent-[var(--accent-gold)]"
                      />
                      <span className="font-sans-editorial text-[var(--text-primary)]">
                        Incluir Seguro contra Daños Menores (cubre manchas leves y costuras)
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-[var(--accent-gold-text)] shrink-0">+ S/ 15.00</span>
                  </label>

                  <div className="grid grid-cols-2 p-0.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[10px] font-mono uppercase">
                    <button
                      type="button"
                      onClick={() => setPaymentPlan('FULL')}
                      className={`py-2 ${
                        paymentPlan === 'FULL'
                          ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Pago Completo (100%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentPlan('ADVANCE')}
                      className={`py-2 ${
                        paymentPlan === 'ADVANCE'
                          ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Separar con Adelanto
                    </button>
                  </div>

                  {paymentPlan === 'ADVANCE' && (
                    <div className="p-3 border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-light)]/35 grid grid-cols-2 gap-3 items-center text-xs font-mono">
                      <div>
                        <label className="block text-[10px] uppercase text-[var(--text-secondary)] mb-1">
                          Adelanto Hoy (S/)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={netPayableTotal}
                          step="1"
                          value={effectiveAdvance}
                          onChange={(e) => setCustomAdvance(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                        />
                      </div>
                      <div className="text-right">
                        <span className="block text-[10px] uppercase text-[var(--text-secondary)]">Saldo Pendiente</span>
                        <span className="text-base font-bold text-[var(--accent-burgundy)]">
                          S/ {pendingBalance.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Financial Breakdown */}
                <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase text-[var(--text-secondary)] block">
                        Alquiler {allSelectedItems.length > 1 ? `(${allSelectedItems.length} prendas)` : ''}:
                      </span>
                      <span className="font-serif-editorial text-xl italic font-semibold text-[var(--accent-gold-text)]">
                        S/ {effectiveAdvance.toFixed(2)}
                      </span>
                      {paymentPlan === 'ADVANCE' && (
                        <span className="text-[10px] text-[var(--text-tertiary)] block">
                          (Total contrato: S/ {netPayableTotal.toFixed(2)})
                        </span>
                      )}
                    </div>
                    <div className="text-right space-y-0.5">
                      {descuentoPack > 0 && (
                        <span className="text-[10px] text-[var(--accent-sage)] block">
                          Desc. Pack Look: - S/ {descuentoPack.toFixed(2)}
                        </span>
                      )}
                      <span className="text-[10px] uppercase text-[var(--text-secondary)] block">Garantía Reembolsable:</span>
                      <span className="font-mono text-xs font-semibold text-[var(--accent-sage)]">
                        S/ {(allSelectedItems.length > 0 ? totalDepositAmount : 100).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Submit Actions */}
                <div className="flex justify-end gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={closeNewModal}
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

      {/* Convert Rental to Sale Confirmation Modal */}
      <AnimatePresence>
        {convertCandidateOrder && (() => {
          const summary = estimateConversionSummary(convertCandidateOrder);
          return (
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
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] block">
                      Compra Post-Alquiler
                    </span>
                    <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                      Convertir {convertCandidateOrder.codigoContrato} en Compra
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConvertCandidateOrder(null)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    aria-label="Cerrar confirmación"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  El cliente <strong>{convertCandidateOrder.clienteNombreCompleto}</strong> conservará la(s) prenda(s) en propiedad definitiva. Se descontará automáticamente lo ya pagado entre alquiler y garantía, y el inventario pasará a estado <strong>VENDIDO</strong>.
                </p>

                <div className="p-3.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Valor de Venta Total:</span>
                    <span className="font-semibold text-[var(--text-primary)]">S/ {summary.netSale.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Crédito ya Pagado (Alquiler + Garantía):</span>
                    <span className="font-semibold text-[var(--accent-sage)]">- S/ {summary.priorPaid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold">
                    <span className="text-[var(--text-primary)]">Diferencia a Liquidar:</span>
                    <span className="text-[var(--accent-gold-text)]">S/ {summary.difference.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isConvertingToSale}
                    onClick={() => setConvertCandidateOrder(null)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isConvertingToSale}
                    onClick={() => void handleConfirmConvertToSale()}
                    className="px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isConvertingToSale ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Procesando...</span>
                      </>
                    ) : (
                      <>
                        <Tag className="w-3.5 h-3.5" />
                        <span>Confirmar Compra</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Edit Order Modal (Admin Only) */}
      <AnimatePresence>
        {editingOrder && (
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
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] block">
                    Gestión de Contratos · Admin
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    Editar {editingOrder.codigoContrato}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar edición"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmEditOrder} className="space-y-3 text-xs font-mono">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase text-[var(--text-secondary)] mb-1">
                      Fecha Entrega
                    </label>
                    <input
                      type="date"
                      required
                      value={editEntrega}
                      onChange={(e) => setEditEntrega(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    />
                  </div>
                  {editingOrder.tipo !== 'VENTA' && (
                    <div>
                      <label className="block text-[10px] uppercase text-[var(--text-secondary)] mb-1">
                        Fecha Devolución
                      </label>
                      <input
                        type="date"
                        required
                        value={editDevolucion}
                        onChange={(e) => setEditDevolucion(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-[var(--text-secondary)] mb-1">
                    Fecha del Evento (Opcional)
                  </label>
                  <input
                    type="date"
                    value={editEventoDate}
                    onChange={(e) => setEditEventoDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase text-[var(--text-secondary)] mb-1">
                    Evento / Grupo
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Boda Quispe & Salas"
                    value={editGrupoEvento}
                    onChange={(e) => setEditGrupoEvento(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    disabled={isSavingEditOrder}
                    onClick={() => setEditingOrder(null)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEditOrder}
                    className="px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                  >
                    {isSavingEditOrder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Guardar Cambios</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cancel Order Confirmation Modal (Admin Only) */}
      <AnimatePresence>
        {cancelCandidateOrder && (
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
                    Contratos · Anular
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    ¿Anular {cancelCandidateOrder.codigoContrato}?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelCandidateOrder(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar confirmación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                El contrato de <strong className="text-[var(--text-primary)]">{cancelCandidateOrder.clienteNombreCompleto}</strong> pasará a estado <strong>Cancelado</strong> y todas sus prendas en alquiler volverán a estar <strong>Disponibles</strong> de inmediato.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isCancellingOrder}
                  onClick={() => setCancelCandidateOrder(null)}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                >
                  Volver
                </button>
                <button
                  type="button"
                  disabled={isCancellingOrder}
                  onClick={() => void handleConfirmCancelOrder()}
                  className="px-4 py-2 bg-[var(--accent-burgundy)] text-white text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                >
                  {isCancellingOrder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Confirmar Anulación</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
