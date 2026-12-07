'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  X,
  Trash2,
  User,
  UserPlus,
  Calendar,
  CreditCard,
  QrCode,
  Banknote,
  Building2,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Plus,
  ArrowRight,
  AlertOctagon,
  Search,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, GarmentRecommendation, Customer, Order, OrderItem, CartItemMode } from '../lib/types';
import { lookupDocumentApi, fetchGarmentRecommendationsApi } from '../lib/api';
import { getLookRecommendations, classifyGarmentArchetype, isComplementGarment } from '../lib/recommendations';
import { GarmentImage } from './ui/GarmentImage';
import { formatSize } from '../lib/formatters';
import { toast } from 'sonner';

function addDaysToIso(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

interface RentalCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: Garment[];
  cartModes: Record<number, CartItemMode>;
  onToggleItemMode: (garmentId: number, mode: CartItemMode) => void;
  allGarments: Garment[];
  storeId?: number;
  onAddToCart: (garment: Garment) => void;
  onRemoveFromCart: (garmentId: number) => void;
  onClearCart: () => void;
  customers: Customer[];
  onCheckoutComplete: (newOrder: Order, newCustomer?: Customer) => Promise<void>;
}

export type PaymentMethodType = 'TARJETA_CREDITO_DEBITO' | 'BILLETERA_DIGITAL_YAPE_PLIN' | 'EFECTIVO' | 'TRANSFERENCIA';

export const RentalCartDrawer: React.FC<RentalCartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  cartModes,
  onToggleItemMode,
  allGarments,
  storeId,
  onAddToCart,
  onRemoveFromCart,
  onClearCart,
  customers,
  onCheckoutComplete
}) => {
  const [customerMode, setCustomerMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(customers[0]?.id || 0);
  const effectiveCustomerId =
    selectedCustomerId && customers.some((c) => c.id === selectedCustomerId)
      ? selectedCustomerId
      : (customers[0]?.id || 0);

  const cartIdsKey = useMemo(() => cart.map((g) => g.id).sort((a, b) => a - b).join(','), [cart]);
  const [remoteRecsState, setRemoteRecsState] = useState<{
    key: string;
    items: GarmentRecommendation[];
  } | null>(null);

  const localCartRecommendations = useMemo(
    () => getLookRecommendations(cart, allGarments, 4),
    [cart, allGarments]
  );

  useEffect(() => {
    if (!isOpen || cart.length === 0) return;
    let active = true;
    const ids = cart.map((g) => g.id);
    const reqKey = `${ids.slice().sort((a, b) => a - b).join(',')}:${storeId ?? 'all'}`;
    void fetchGarmentRecommendationsApi(ids, storeId, 4).then((items) => {
      if (active && items.length > 0) {
        setRemoteRecsState({ key: reqKey, items });
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, cart, storeId]);

  const cartRecommendations = useMemo(() => {
    if (cart.length === 0) return [];
    const cartIdSet = new Set(cart.map((g) => g.id));
    const currentKey = `${cartIdsKey}:${storeId ?? 'all'}`;
    const validRemote =
      remoteRecsState && remoteRecsState.key === currentKey
        ? remoteRecsState.items.filter((item) => {
            if (cartIdSet.has(item.id)) return false;
            const live = allGarments.find((g) => g.id === item.id);
            return live ? live.estado === 'DISPONIBLE' : item.estado === 'DISPONIBLE';
          })
        : [];
    return validRemote.length > 0 ? validRemote : localCartRecommendations;
  }, [cart, cartIdsKey, storeId, remoteRecsState, allGarments, localCartRecommendations]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // New customer inputs
  const [newNombre, setNewNombre] = useState('');
  const [newTipoDoc, setNewTipoDoc] = useState<'DNI' | 'RUC' | 'PASAPORTE'>('DNI');
  const [newNumDoc, setNewNumDoc] = useState('');
  const [newTelefono, setNewTelefono] = useState('');
  const [newDireccion, setNewDireccion] = useState('');
  const [isLookingUpDoc, setIsLookingUpDoc] = useState(false);
  const lastLookedUpRef = useRef<string>('');

  const handleQuickLookup = async (docType: 'DNI' | 'RUC' | 'PASAPORTE', docNum: string) => {
    if (docType !== 'DNI' && docType !== 'RUC') {
      toast.info('La búsqueda rápida funciona con DNI (8 dígitos) y RUC (11 dígitos).');
      return;
    }
    const cleanNum = docNum.replace(/\D/g, '');
    const requiredLen = docType === 'DNI' ? 8 : 11;
    if (cleanNum.length !== requiredLen) {
      toast.error(`El ${docType} debe tener exactamente ${requiredLen} dígitos.`);
      return;
    }

    lastLookedUpRef.current = `${docType}:${cleanNum}`;
    setIsLookingUpDoc(true);
    try {
      const result = await lookupDocumentApi(docType, cleanNum);
      if (result.alreadyRegistered && result.existingCustomerId) {
        const existsInList = customers.some((c) => c.id === result.existingCustomerId);
        if (existsInList) {
          setSelectedCustomerId(result.existingCustomerId);
          setCustomerMode('EXISTING');
          toast.info(`Cliente "${result.nombreCompleto}" ya estaba registrado y fue seleccionado automáticamente.`);
          return;
        }
      }
      if (result.nombreCompleto) setNewNombre(result.nombreCompleto);
      if (result.direccion) setNewDireccion(result.direccion);
      if (result.telefono) setNewTelefono(result.telefono);
      toast.success(`Datos cargados (${docType === 'DNI' ? 'RENIEC' : 'SUNAT'}): ${result.nombreCompleto}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo consultar el documento.';
      toast.info(msg);
    } finally {
      setIsLookingUpDoc(false);
    }
  };

  const handleQuickDocChange = (value: string) => {
    setNewNumDoc(value);
    if (newTipoDoc !== 'DNI' && newTipoDoc !== 'RUC') return;
    const digits = value.replace(/\D/g, '');
    const requiredLen = newTipoDoc === 'DNI' ? 8 : 11;
    if (digits.length === requiredLen && lastLookedUpRef.current !== `${newTipoDoc}:${digits}`) {
      void handleQuickLookup(newTipoDoc, digits);
    }
  };

  // Dates & Event group (lazy initializers keep render pure)
  const [fechaEvento, setFechaEvento] = useState('');
  const [grupoEvento, setGrupoEvento] = useState('');
  const [fechaEntrega, setFechaEntrega] = useState(() => new Date().toISOString().split('T')[0]);
  const [fechaDevolucion, setFechaDevolucion] = useState(
    () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );

  // Payment, Damage Waiver & Partial Advance
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('BILLETERA_DIGITAL_YAPE_PLIN');
  const [includeDamageWaiver, setIncludeDamageWaiver] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<'FULL' | 'ADVANCE'>('FULL');
  const [customAdvance, setCustomAdvance] = useState<number | null>(null);

  const getItemMode = (item: Garment): CartItemMode =>
    cartModes[item.id] === 'VENTA' && typeof item.precioVenta === 'number' && item.precioVenta > 0
      ? 'VENTA'
      : 'ALQUILAR';

  const getItemSalePrice = (item: Garment): number =>
    typeof item.precioVenta === 'number' && item.precioVenta > 0
      ? item.precioVenta
      : item.precioAlquiler * 3;

  const hasRentalItems = cart.some((g) => getItemMode(g) === 'ALQUILAR');
  const hasSaleItems = cart.some((g) => getItemMode(g) === 'VENTA');
  const orderType: Order['tipo'] =
    hasSaleItems && !hasRentalItems ? 'VENTA' : hasSaleItems && hasRentalItems ? 'MIXTO' : 'ALQUILAR';
  const isPureSale = orderType === 'VENTA';

  const hasPrimaryOutfit = cart.some((g) => {
    const t = classifyGarmentArchetype(g);
    return t === 'DRESS' || t === 'SUIT';
  });
  const complementSubtotal = cart
    .filter((g) => isComplementGarment(g))
    .reduce((acc, g) => acc + (getItemMode(g) === 'VENTA' ? getItemSalePrice(g) : g.precioAlquiler), 0);
  const descuentoPack = hasPrimaryOutfit && complementSubtotal > 0
    ? Math.round(complementSubtotal * 0.1 * 100) / 100
    : 0;
  const seguroDanosFee = hasRentalItems && includeDamageWaiver ? 15 : 0;

  // Summary totals
  const subtotalAlquiler = cart
    .filter((item) => getItemMode(item) === 'ALQUILAR')
    .reduce((acc, item) => acc + item.precioAlquiler, 0);
  const subtotalVenta = cart
    .filter((item) => getItemMode(item) === 'VENTA')
    .reduce((acc, item) => acc + getItemSalePrice(item), 0);
  const subtotalTotal = subtotalAlquiler + subtotalVenta;
  const totalGarantia = cart.reduce(
    (acc, item) => acc + (getItemMode(item) === 'VENTA' ? 0 : item.depositoGarantia),
    0
  );
  const montoTotal = Math.max(0, subtotalTotal - descuentoPack) + seguroDanosFee + totalGarantia;
  const effectiveAdvance = paymentPlan === 'FULL'
    ? montoTotal
    : Math.min(montoTotal, Math.max(0, customAdvance ?? Math.round(montoTotal * 0.5)));
  const saldoPendiente = Math.max(0, montoTotal - effectiveAdvance);

  const handleEventDateChange = (iso: string) => {
    setFechaEvento(iso);
    if (iso) {
      setFechaEntrega(addDaysToIso(iso, -2));
      setFechaDevolucion(addDaysToIso(iso, 2));
    }
  };

  const isInvalidDates = Boolean(
    !isPureSale && fechaEntrega && fechaDevolucion && new Date(fechaDevolucion).getTime() <= new Date(fechaEntrega).getTime()
  );

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('El carrito de alquiler está vacío.');
      return;
    }
    if (isInvalidDates) {
      toast.error('La fecha de devolución debe ser posterior a la fecha de entrega.');
      return;
    }

    let customerObj: Partial<Customer> = {};
    let createdCustomer: Customer | undefined = undefined;

    if (customerMode === 'EXISTING') {
      const existing = customers.find(c => c.id === Number(effectiveCustomerId)) || customers[0];
      if (!existing) {
        toast.error('Por favor selecciona un cliente registrado.');
        return;
      }
      type RawCustomer = Omit<Customer, 'telefono'> & {
        telefono?: string | { value?: string; numeroFormateado?: string } | null;
        documentoIdentidad?: { tipo?: string; numero?: string } | null;
      };
      const rawExisting = existing as unknown as RawCustomer;
      const existingTel = typeof rawExisting.telefono === 'object' && rawExisting.telefono !== null
        ? (rawExisting.telefono.value || rawExisting.telefono.numeroFormateado || '')
        : (typeof rawExisting.telefono === 'string' ? rawExisting.telefono : '');
      const existingDoc = typeof rawExisting.documentoIdentidad === 'object' && rawExisting.documentoIdentidad !== null
        ? (rawExisting.documentoIdentidad.numero || '')
        : (typeof rawExisting.numeroDocumento === 'string' ? rawExisting.numeroDocumento : '');
      const existingNombre = existing.nombreCompleto || `${existing.nombres || ''} ${existing.apellidos || ''}`.trim() || 'Cliente Registrado';

      customerObj = {
        id: existing.id,
        nombreCompleto: existingNombre,
        numeroDocumento: existingDoc,
        telefono: existingTel
      };
    } else {
      if (!newNombre || !newNumDoc) {
        toast.error('Ingresa el nombre completo y el documento del nuevo cliente.');
        return;
      }
      const nowMs = new Date().getTime();
      const todayIso = new Date(nowMs).toISOString().split('T')[0];
      createdCustomer = {
        id: nowMs,
        tipoDocumento: newTipoDoc,
        numeroDocumento: newNumDoc,
        nombres: newNombre.split(' ')[0] || newNombre,
        apellidos: newNombre.split(' ').slice(1).join(' ') || '',
        nombreCompleto: newNombre,
        email: 'cliente@igav.pe',
        telefono: newTelefono || '+51 900 000 000',
        direccion: newDireccion || 'Sede Principal',
        categoriaCliente: 'REGULAR',
        totalAlquileres: 1,
        calificacion: 5.0,
        fechaRegistro: todayIso
      };
      customerObj = {
        id: createdCustomer.id,
        nombreCompleto: createdCustomer.nombreCompleto,
        numeroDocumento: createdCustomer.numeroDocumento,
        telefono: createdCustomer.telefono
      };
    }

    const orderItems: OrderItem[] = cart.map((g) => {
      const mode = getItemMode(g);
      return {
        garmentId: g.id,
        garmentName: g.nombre,
        garmentSku: g.codigoUnico,
        tipoItem: mode,
        precioAplicado: mode === 'VENTA' ? getItemSalePrice(g) : g.precioAlquiler,
        garantiaAplicada: mode === 'VENTA' ? 0 : g.depositoGarantia
      };
    });

    const orderTs = new Date().getTime();
    const contractCode = (isPureSale ? 'VTA-2026-' : 'CTR-2026-') + String((orderTs % 9000) + 1000);

    const newOrder: Order = {
      id: orderTs,
      codigoContrato: contractCode,
      customerId: customerObj.id,
      clienteDocumento: customerObj.numeroDocumento,
      clienteNombreCompleto: customerObj.nombreCompleto || 'Cliente',
      clienteTelefono: customerObj.telefono,
      storeId: 1,
      tipo: orderType,
      fechaEntregaAcordada: fechaEntrega,
      fechaDevolucionAcordada: isPureSale ? addDaysToIso(fechaEntrega, 1) : fechaDevolucion,
      subtotal: subtotalTotal,
      montoGarantiaTotal: totalGarantia,
      descuentoGarantia: 0,
      montoPenalizacion: 0,
      montoTotal: montoTotal,
      garantiaDevueltaNeta: totalGarantia,
      estado: isPureSale ? 'COMPLETADA' : 'EN_ALQUILAR',
      metodoPago: paymentMethod,
      grupoEvento: grupoEvento.trim() || undefined,
      fechaEvento: fechaEvento || undefined,
      descuentoPack,
      seguroDanos: seguroDanosFee,
      tieneSeguroDanos: hasRentalItems && includeDamageWaiver,
      montoAdelanto: effectiveAdvance,
      saldoPendiente,
      items: orderItems
    };

    try {
      await onCheckoutComplete(newOrder, createdCustomer);
      setGrupoEvento('');
      setFechaEvento('');
      setIncludeDamageWaiver(false);
      setPaymentPlan('FULL');
      setCustomAdvance(null);
      onClearCart();
      onClose();
    } catch {
      // El error ya es notificado por el componente padre
    }
  };

  const paymentOptions: { id: PaymentMethodType; title: string; subtitle: string; icon: React.ElementType }[] = [
    {
      id: 'BILLETERA_DIGITAL_YAPE_PLIN',
      title: 'Yape / Plin',
      subtitle: 'Pago con código QR',
      icon: QrCode
    },
    {
      id: 'TARJETA_CREDITO_DEBITO',
      title: 'Tarjeta Crédito / Débito',
      subtitle: 'Visa / Mastercard',
      icon: CreditCard
    },
    {
      id: 'EFECTIVO',
      title: 'Efectivo en Tienda',
      subtitle: 'Pago presencial',
      icon: Banknote
    },
    {
      id: 'TRANSFERENCIA',
      title: 'Transferencia Bancaria',
      subtitle: 'Cuenta / CCI',
      icon: Building2
    }
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-md"
          />

          {/* Drawer Slide Panel */}
          <motion.div
            initial={{ transform: 'translateX(100%)' }}
            animate={{ transform: 'translateX(0%)' }}
            exit={{ transform: 'translateX(100%)' }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            className="relative w-full max-w-lg bg-[var(--surface-card)] border-l border-[var(--border-subtle)] shadow-[var(--shadow-lg)] flex flex-col h-dvh z-10 text-[var(--text-primary)]"
          >
            {/* Drawer Header */}
            <div className="px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 border border-[var(--accent-gold)]/50 bg-[var(--surface-card)] text-[var(--accent-gold-text)] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
                      {isPureSale ? 'Venta Directa' : orderType === 'MIXTO' ? 'Alquiler y Venta' : 'Alquiler Rápido'}
                    </span>
                    <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/40">
                      {cart.length} {cart.length === 1 ? 'prenda' : 'prendas'}
                    </span>
                  </div>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] leading-tight mt-0.5">
                    {isPureSale ? 'Carrito de Compra' : orderType === 'MIXTO' ? 'Carrito Mixto' : 'Carrito de Alquiler'}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 border border-transparent hover:border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar carrito"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleCompleteOrder} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-6">
              {/* STEP 1: Garment List */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                    <span>1. Prendas Seleccionadas</span>
                  </h4>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-burgundy)] hover:underline flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Vaciar Carrito</span>
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-2">
                    <ShoppingBag className="w-7 h-7 text-[var(--text-tertiary)] mx-auto stroke-[1.5]" />
                    <p className="font-serif-editorial text-base italic text-[var(--text-primary)]">
                      Tu carrito está vacío
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
                      Explora el Catálogo de Prendas y haz clic en «Alquilar Ahora» o «+ Carrito» para agregar prendas.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {cart.map((item) => {
                      const mode = getItemMode(item);
                      const hasSaleOption = typeof item.precioVenta === 'number' && item.precioVenta > 0;
                      const salePrice = getItemSalePrice(item);
                      return (
                      <div
                        key={item.id}
                        className="p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex items-center gap-3.5 transition-colors"
                      >
                        <div className="relative w-12 h-16 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                          <GarmentImage
                            src={item.imageUrl}
                            alt={item.nombre}
                            sizes="48px"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] bg-[var(--accent-gold-light)] border border-[var(--accent-gold)]/30 px-1.5 py-0.5 shrink-0">
                                {item.codigoUnico}
                              </span>
                              <span className="text-[10px] font-mono text-[var(--text-secondary)] truncate">
                                Talla {formatSize(item.talla)}
                              </span>
                            </div>

                            {hasSaleOption && (
                              <div className="inline-flex border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 text-[9px] font-mono uppercase shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleItemMode(item.id, 'ALQUILAR')}
                                  className={`px-1.5 py-0.5 ${
                                    mode === 'ALQUILAR'
                                      ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  Alquilar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleItemMode(item.id, 'VENTA')}
                                  className={`px-1.5 py-0.5 ${
                                    mode === 'VENTA'
                                      ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  Comprar
                                </button>
                              </div>
                            )}
                          </div>
                          <h5 className="font-serif-editorial text-sm font-medium truncate text-[var(--text-primary)] mt-1">
                            {item.nombre}
                          </h5>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono mt-1">
                            {mode === 'VENTA' ? (
                              <>
                                <span className="text-[var(--accent-gold-text)] font-semibold">
                                  Compra: S/ {salePrice.toFixed(2)}
                                </span>
                                <span className="text-[var(--accent-sage)] text-[10px]">
                                  Sin devolución (Garantía S/ 0.00)
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-[var(--accent-gold-text)] font-semibold">
                                  Alquiler: S/ {item.precioAlquiler.toFixed(2)}
                                </span>
                                <span className="text-[var(--accent-sage)] text-[10px]">
                                  Garantía: S/ {item.depositoGarantia.toFixed(2)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveFromCart(item.id)}
                          className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--accent-burgundy)] border border-transparent hover:border-[var(--accent-burgundy)]/30"
                          title="Quitar del carrito"
                          aria-label={`Quitar ${item.nombre}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Completa el Look Cross-Sell Strip */}
              {cart.length > 0 && cartRecommendations.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] flex items-center gap-1.5 font-semibold">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Completa el Look · Sugerencias</span>
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                        Para combinar con {cart[0].nombre}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory touch-pan-x scrollbar-none -mx-1 px-1 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0">
                    {cartRecommendations.map((rec) => (
                      <div
                        key={rec.id}
                        className="w-[232px] shrink-0 snap-start sm:w-auto p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex flex-col justify-between gap-2 transition-colors"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="relative w-11 h-14 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                            <GarmentImage
                              src={rec.imageUrl}
                              alt={rec.nombre}
                              sizes="44px"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="inline-block px-1.5 py-0.5 text-[8px] font-mono uppercase tracking-wider bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                              {rec.complementCategory}
                            </span>
                            <h5 className="font-serif-editorial text-xs font-medium text-[var(--text-primary)] line-clamp-2 leading-snug mt-1">
                              {rec.nombre}
                            </h5>
                            <span className="text-[9px] font-mono text-[var(--accent-sage)] block mt-0.5">
                              {rec.matchTag}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]/70">
                          <span className="text-xs font-mono font-semibold text-[var(--accent-gold-text)]">
                            S/ {rec.precioAlquiler.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddToCart(rec)}
                            className="min-h-[34px] px-2.5 py-1 bg-[var(--surface-card)] hover:bg-[var(--accent-gold)] hover:text-[var(--ink-on-gold)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[10px] font-mono uppercase tracking-wider font-semibold flex items-center gap-1 active:scale-[0.97] transition-transform"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Agregar</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 2: Customer Selection */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>2. Datos del Cliente</span>
                </h4>

                <div className="grid grid-cols-2 p-0.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setCustomerMode('EXISTING')}
                    className={`py-2 flex items-center justify-center gap-1.5 uppercase tracking-wider text-[10px] ${
                      customerMode === 'EXISTING'
                        ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Cliente Registrado</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomerMode('NEW')}
                    className={`py-2 flex items-center justify-center gap-1.5 uppercase tracking-wider text-[10px] ${
                      customerMode === 'NEW'
                        ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Cliente Nuevo</span>
                  </button>
                </div>

                {customerMode === 'EXISTING' ? (
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Seleccionar Cliente *
                    </label>
                    <select
                      value={effectiveCustomerId}
                      onChange={(e) => setSelectedCustomerId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      {customers.map((c) => {
                        const rawC = c as unknown as Omit<Customer, 'telefono'> & {
                          telefono?: string | { value?: string; numeroFormateado?: string } | null;
                          documentoIdentidad?: { tipo?: string; numero?: string } | null;
                        };
                        const telStr = typeof rawC.telefono === 'object' && rawC.telefono !== null
                          ? (rawC.telefono.value || rawC.telefono.numeroFormateado || '')
                          : (typeof rawC.telefono === 'string' ? rawC.telefono : '');
                        const docTipoStr = typeof rawC.documentoIdentidad === 'object' && rawC.documentoIdentidad !== null
                          ? (rawC.documentoIdentidad.tipo || 'DNI')
                          : (typeof rawC.tipoDocumento === 'string' ? rawC.tipoDocumento : 'DNI');
                        const docNumStr = typeof rawC.documentoIdentidad === 'object' && rawC.documentoIdentidad !== null
                          ? (rawC.documentoIdentidad.numero || '')
                          : (typeof rawC.numeroDocumento === 'string' ? rawC.numeroDocumento : '');
                        const nameStr = c.nombreCompleto || `${c.nombres || ''} ${c.apellidos || ''}`.trim() || 'Cliente';

                        return (
                          <option key={c.id} value={c.id}>
                            {nameStr} ({docTipoStr}: {docNumStr}) {telStr ? `• ${telStr}` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs bg-[var(--surface-elevated)] p-3.5 border border-[var(--border-subtle)]">
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                        Documento (Búsqueda automática DNI / RUC) *
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={newTipoDoc}
                          onChange={(e) => setNewTipoDoc(e.target.value as 'DNI' | 'RUC' | 'PASAPORTE')}
                          className="px-2 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                        >
                          <option value="DNI">DNI</option>
                          <option value="RUC">RUC</option>
                          <option value="PASAPORTE">PAS</option>
                        </select>
                        <input
                          type="text"
                          inputMode={newTipoDoc === 'DNI' || newTipoDoc === 'RUC' ? 'numeric' : 'text'}
                          placeholder={newTipoDoc === 'RUC' ? '20601234567' : '71234567'}
                          value={newNumDoc}
                          onChange={(e) => handleQuickDocChange(e.target.value)}
                          className="w-full px-2.5 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                        />
                        {(newTipoDoc === 'DNI' || newTipoDoc === 'RUC') && (
                          <button
                            type="button"
                            disabled={isLookingUpDoc}
                            onClick={() => void handleQuickLookup(newTipoDoc, newNumDoc)}
                            className="px-2.5 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] flex items-center gap-1 shrink-0 disabled:opacity-50"
                            title="Buscar automáticamente"
                          >
                            {isLookingUpDoc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                            <span className="text-[10px] font-mono uppercase">Buscar</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                        Nombre Completo / Razón Social *
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Lucía Alarcón Medina"
                        value={newNombre}
                        onChange={(e) => setNewNombre(e.target.value)}
                        className={`w-full px-3 py-2 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] ${isLookingUpDoc ? 'skeleton-shimmer' : 'bg-[var(--surface-card)]'}`}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                          Teléfono Móvil
                        </label>
                        <input
                          type="text"
                          placeholder="+51 987654321"
                          value={newTelefono}
                          onChange={(e) => setNewTelefono(e.target.value)}
                          className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                          Dirección
                        </label>
                        <input
                          type="text"
                          placeholder="Lima, Perú"
                          value={newDireccion}
                          onChange={(e) => setNewDireccion(e.target.value)}
                          className={`w-full px-3 py-2 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] ${isLookingUpDoc ? 'skeleton-shimmer' : 'bg-[var(--surface-card)]'}`}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 3: Dates & Event */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>{isPureSale ? '3. Entrega y Evento' : '3. Fecha del Evento y Alquiler'}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[var(--surface-elevated)] p-3 border border-[var(--border-subtle)]">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] mb-1">
                      ¿Cuándo es tu evento? (Opcional)
                    </label>
                    <input
                      type="date"
                      value={fechaEvento}
                      onChange={(e) => handleEventDateChange(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Evento / Grupo (Bodas/Padrinos)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Boda Quispe & Salas"
                      value={grupoEvento}
                      onChange={(e) => setGrupoEvento(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>
                <div className={`grid grid-cols-1 ${isPureSale ? '' : 'sm:grid-cols-2'} gap-3 text-xs`}>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      {isPureSale ? 'Fecha de Entrega / Retiro' : 'Fecha de Entrega'}
                    </label>
                    <input
                      type="date"
                      value={fechaEntrega}
                      onChange={(e) => setFechaEntrega(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  {!isPureSale && (
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                        Fecha de Devolución
                      </label>
                      <input
                        type="date"
                        value={fechaDevolucion}
                        onChange={(e) => setFechaDevolucion(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                  )}
                </div>

                {isPureSale && (
                  <p className="text-[11px] font-mono text-[var(--accent-sage)] bg-[var(--accent-sage-light)]/50 border border-[var(--accent-sage)]/30 px-3 py-2">
                    Compra definitiva: la prenda pasa a propiedad del cliente sin fecha de devolución ni depósito de garantía.
                  </p>
                )}

                {isInvalidDates && (
                  <div className="p-2.5 border border-[var(--accent-burgundy)]/50 bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] flex items-center gap-2 text-[11px] font-mono">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>La fecha de devolución debe ser posterior a la entrega.</span>
                  </div>
                )}
              </div>

              {/* STEP 4: Payment Method Selection */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>4. Método de Pago</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {paymentOptions.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`p-3 border text-left flex items-center gap-2.5 ${
                          isSelected
                            ? 'bg-[var(--accent-gold-light)] border-[var(--accent-gold)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]/60'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[var(--accent-gold-text)]' : 'text-[var(--text-tertiary)]'}`} />
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-[11px] text-[var(--text-primary)] truncate">
                            {opt.title}
                          </div>
                          <div className="text-[10px] text-[var(--text-secondary)] truncate">
                            {opt.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Protection & Payment Schedule */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                {hasRentalItems && (
                  <label className="flex items-start gap-2.5 p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={includeDamageWaiver}
                      onChange={(e) => setIncludeDamageWaiver(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent-gold)]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between font-mono font-semibold text-[var(--text-primary)]">
                        <span>Seguro contra daños menores y manchas</span>
                        <span className="text-[var(--accent-gold-text)]">+ S/ 15.00</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        Cubre lavado especial de manchas leves o botones sueltos sin descuento en garantía.
                      </p>
                    </div>
                  </label>
                )}

                <div className="grid grid-cols-2 p-0.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[10px] font-mono uppercase">
                  <button
                    type="button"
                    onClick={() => setPaymentPlan('FULL')}
                    className={`py-2 tracking-wider ${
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
                    className={`py-2 tracking-wider ${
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
                        max={montoTotal}
                        step="1"
                        value={effectiveAdvance}
                        onChange={(e) => setCustomAdvance(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] uppercase text-[var(--text-secondary)]">Saldo al Recoger</span>
                      <span className="text-base font-bold text-[var(--accent-burgundy)]">
                        S/ {saldoPendiente.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 5: Financial Breakdown */}
              <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2.5 text-xs">
                {subtotalAlquiler > 0 && (
                  <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                    <span>Subtotal de Alquiler:</span>
                    <span className="font-semibold text-[var(--text-primary)]">S/ {subtotalAlquiler.toFixed(2)}</span>
                  </div>
                )}
                {subtotalVenta > 0 && (
                  <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                    <span>Subtotal de Compra:</span>
                    <span className="font-semibold text-[var(--text-primary)]">S/ {subtotalVenta.toFixed(2)}</span>
                  </div>
                )}
                {descuentoPack > 0 && (
                  <div className="flex justify-between text-[var(--accent-sage)] font-mono text-[11px] font-semibold">
                    <span>Descuento Pack «Completa el Look» (10%):</span>
                    <span>- S/ {descuentoPack.toFixed(2)}</span>
                  </div>
                )}
                {seguroDanosFee > 0 && (
                  <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                    <span>Seguro Daños Menores:</span>
                    <span className="font-semibold text-[var(--text-primary)]">+ S/ {seguroDanosFee.toFixed(2)}</span>
                  </div>
                )}
                {!isPureSale && (
                  <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
                      <span>Garantía Reembolsable:</span>
                    </span>
                    <span className="font-semibold text-[var(--accent-sage)]">S/ {totalGarantia.toFixed(2)}</span>
                  </div>
                )}
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex justify-between items-baseline">
                  <span className="font-serif-editorial text-base font-medium text-[var(--text-primary)]">
                    {paymentPlan === 'ADVANCE' ? 'Adelanto a Pagar Hoy:' : 'Total a Pagar:'}
                  </span>
                  <span className="font-serif-editorial text-2xl italic font-semibold text-[var(--accent-gold-text)]">
                    S/ {effectiveAdvance.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Submit Checkout Button */}
              <div className="pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <button
                  type="submit"
                  disabled={cart.length === 0 || isInvalidDates}
                  className={`w-full py-3.5 font-mono uppercase tracking-wider text-xs font-semibold flex items-center justify-center gap-2 border ${
                    cart.length > 0 && !isInvalidDates
                      ? 'bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] shadow-[var(--shadow-sm)] cursor-pointer'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-tertiary)] border-[var(--border-subtle)] cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isPureSale
                      ? 'Confirmar Compra y Emitir Comprobante'
                      : orderType === 'MIXTO'
                      ? 'Confirmar Alquiler y Compra'
                      : 'Confirmar Alquiler y Emitir Contrato'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
