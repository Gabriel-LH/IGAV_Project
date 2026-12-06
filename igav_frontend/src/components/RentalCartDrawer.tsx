'use client';

import React, { useState, useEffect } from 'react';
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
  ArrowRight,
  AlertOctagon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Customer, Order, OrderItem } from '../lib/types';
import { toast } from 'sonner';

interface RentalCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: Garment[];
  onRemoveFromCart: (garmentId: number) => void;
  onClearCart: () => void;
  customers: Customer[];
  onCheckoutComplete: (newOrder: Order, newCustomer?: Customer) => void;
}

export type PaymentMethodType = 'TARJETA_CREDITO_DEBITO' | 'BILLETERA_DIGITAL_YAPE_PLIN' | 'EFECTIVO' | 'TRANSFERENCIA';

export const RentalCartDrawer: React.FC<RentalCartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onRemoveFromCart,
  onClearCart,
  customers,
  onCheckoutComplete
}) => {
  const [customerMode, setCustomerMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(customers[0]?.id || 0);

  useEffect(() => {
    if ((!selectedCustomerId || selectedCustomerId === 0) && customers.length > 0) {
      setSelectedCustomerId(customers[0].id);
    }
  }, [customers, selectedCustomerId]);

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
  const [newEmail, setNewEmail] = useState('');

  // Dates
  const todayStr = new Date().toISOString().split('T')[0];
  const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const [fechaEntrega, setFechaEntrega] = useState(todayStr);
  const [fechaDevolucion, setFechaDevolucion] = useState(threeDaysLater);

  // Payment Method
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('BILLETERA_DIGITAL_YAPE_PLIN');

  // Summary totals
  const subtotalAlquiler = cart.reduce((acc, item) => acc + item.precioAlquiler, 0);
  const totalGarantia = cart.reduce((acc, item) => acc + item.depositoGarantia, 0);
  const montoTotal = subtotalAlquiler + totalGarantia;

  const isInvalidDates = Boolean(
    fechaEntrega && fechaDevolucion && new Date(fechaDevolucion).getTime() <= new Date(fechaEntrega).getTime()
  );

  const handleCompleteOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('El Salón Privado no contiene piezas seleccionadas.');
      return;
    }
    if (isInvalidDates) {
      toast.error('La fecha de devolución debe ser posterior a la fecha de entrega.');
      return;
    }

    let customerObj: Partial<Customer> = {};
    let createdCustomer: Customer | undefined = undefined;

    if (customerMode === 'EXISTING') {
      const existing = customers.find(c => c.id === Number(selectedCustomerId)) || customers[0];
      if (!existing) {
        toast.error('Por favor seleccione un huésped del directorio');
        return;
      }
      const existingTel = typeof existing.telefono === 'object' && existing.telefono !== null
        ? ((existing.telefono as any).value || '')
        : (typeof existing.telefono === 'string' ? existing.telefono : '');
      const existingDoc = typeof (existing as any).documentoIdentidad === 'object' && (existing as any).documentoIdentidad !== null
        ? ((existing as any).documentoIdentidad.numero || '')
        : (typeof existing.numeroDocumento === 'string' ? existing.numeroDocumento : '');
      const existingNombre = existing.nombreCompleto || `${existing.nombres || ''} ${existing.apellidos || ''}`.trim() || 'Huésped Distinguido';

      customerObj = {
        id: existing.id,
        nombreCompleto: existingNombre,
        numeroDocumento: existingDoc,
        telefono: existingTel
      };
    } else {
      if (!newNombre || !newNumDoc) {
        toast.error('Ingrese el nombre completo y documento del nuevo huésped');
        return;
      }
      createdCustomer = {
        id: Date.now(),
        tipoDocumento: newTipoDoc,
        numeroDocumento: newNumDoc,
        nombres: newNombre.split(' ')[0] || newNombre,
        apellidos: newNombre.split(' ').slice(1).join(' ') || '',
        nombreCompleto: newNombre,
        email: newEmail || 'huesped@maison-igav.pe',
        telefono: newTelefono || '+51 900 000 000',
        direccion: 'Sede Gala Presencial',
        categoriaCliente: 'REGULAR',
        totalAlquileres: 1,
        calificacion: 5.0,
        fechaRegistro: todayStr
      };
      customerObj = {
        id: createdCustomer.id,
        nombreCompleto: createdCustomer.nombreCompleto,
        numeroDocumento: createdCustomer.numeroDocumento,
        telefono: createdCustomer.telefono
      };
    }

    const orderItems: OrderItem[] = cart.map(g => ({
      garmentId: g.id,
      garmentName: g.nombre,
      garmentSku: g.codigoUnico,
      tipoItem: 'ALQUILAR',
      precioAplicado: g.precioAlquiler,
      garantiaAplicada: g.depositoGarantia
    }));

    const contractCode = 'CTR-2026-' + Math.floor(1000 + Math.random() * 9000);

    const newOrder: Order = {
      id: Date.now(),
      codigoContrato: contractCode,
      customerId: customerObj.id,
      clienteDocumento: customerObj.numeroDocumento,
      clienteNombreCompleto: customerObj.nombreCompleto || 'Huésped Gala',
      clienteTelefono: customerObj.telefono,
      storeId: 1,
      tipo: 'ALQUILAR',
      fechaEntregaAcordada: fechaEntrega,
      fechaDevolucionAcordada: fechaDevolucion,
      subtotal: subtotalAlquiler,
      montoGarantiaTotal: totalGarantia,
      descuentoGarantia: 0,
      montoPenalizacion: 0,
      montoTotal: montoTotal,
      garantiaDevueltaNeta: totalGarantia,
      estado: 'EN_ALQUILAR',
      metodoPago: paymentMethod,
      items: orderItems
    };

    onCheckoutComplete(newOrder, createdCustomer);
    toast.success(`Contrato ${contractCode} formalizado para ${customerObj.nombreCompleto}`, {
      description: `Total liquidado: S/ ${montoTotal.toFixed(2)} (Incluye fianza retornable S/ ${totalGarantia.toFixed(2)})`
    });
    onClearCart();
    onClose();
  };

  const paymentOptions: { id: PaymentMethodType; title: string; subtitle: string; icon: React.ElementType }[] = [
    {
      id: 'BILLETERA_DIGITAL_YAPE_PLIN',
      title: 'Yape / Plin',
      subtitle: 'Billetera Digital QR',
      icon: QrCode
    },
    {
      id: 'TARJETA_CREDITO_DEBITO',
      title: 'Tarjeta Créd/Déb',
      subtitle: 'POS Visa / Mastercard',
      icon: CreditCard
    },
    {
      id: 'EFECTIVO',
      title: 'Efectivo en Salón',
      subtitle: 'Liquidación Presencial',
      icon: Banknote
    },
    {
      id: 'TRANSFERENCIA',
      title: 'Transferencia',
      subtitle: 'Banca Privada / CCI',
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
            className="relative w-full max-w-lg bg-[var(--surface-card)] border-l border-[var(--border-subtle)] shadow-[var(--shadow-lg)] flex flex-col h-full z-10 text-[var(--text-primary)]"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 border border-[var(--accent-gold)]/50 bg-[var(--surface-card)] text-[var(--accent-gold-text)] flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[var(--accent-gold-text)]">
                      Custodia Express
                    </span>
                    <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/40">
                      {cart.length} {cart.length === 1 ? 'pieza' : 'piezas'}
                    </span>
                  </div>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] leading-tight mt-0.5">
                    Salón Privado de Selección
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 border border-transparent hover:border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar Salón Privado"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleCompleteOrder} className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* STEP 1: Garment List */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                    <span>1. Creaciones en Custodia</span>
                  </h4>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-burgundy)] hover:underline flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Vaciar Salón</span>
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)] space-y-2">
                    <ShoppingBag className="w-7 h-7 text-[var(--text-tertiary)] mx-auto stroke-[1.5]" />
                    <p className="font-serif-editorial text-base italic text-[var(--text-primary)]">
                      Su Salón Privado aguarda selección
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
                      Explore el Archivo de Vestuario y pulse «Agendar Gala» o «+ Salón» para reservar piezas.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {cart.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex items-center gap-3.5 transition-colors"
                      >
                        <img
                          src={item.imageUrl || 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800'}
                          alt={item.nombre}
                          className="w-12 h-16 object-cover shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] bg-[var(--accent-gold-light)] border border-[var(--accent-gold)]/30 px-1.5 py-0.5">
                              {item.codigoUnico}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                              Talla {item.talla}
                            </span>
                          </div>
                          <h5 className="font-serif-editorial text-sm font-medium truncate text-[var(--text-primary)] mt-1">
                            {item.nombre}
                          </h5>
                          <div className="flex items-center gap-3 text-[11px] font-mono mt-1">
                            <span className="text-[var(--accent-gold-text)] font-semibold">
                              Gala: S/ {item.precioAlquiler.toFixed(2)}
                            </span>
                            <span className="text-[var(--accent-sage)] text-[10px]">
                              Fianza: S/ {item.depositoGarantia.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveFromCart(item.id)}
                          className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--accent-burgundy)] border border-transparent hover:border-[var(--accent-burgundy)]/30"
                          title="Retirar del Salón Privado"
                          aria-label={`Retirar ${item.nombre}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* STEP 2: Customer Selection */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>2. Titular de la Custodia</span>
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
                    <span>En Directorio</span>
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
                    <span>Alta Express</span>
                  </button>
                </div>

                {customerMode === 'EXISTING' ? (
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Seleccionar Huésped Registrado *
                    </label>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => setSelectedCustomerId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      {customers.map((c: any) => {
                        const telStr = typeof c.telefono === 'object' && c.telefono !== null
                          ? (c.telefono.value || c.telefono.numeroFormateado || '')
                          : (typeof c.telefono === 'string' ? c.telefono : '');
                        const docTipoStr = typeof c.documentoIdentidad === 'object' && c.documentoIdentidad !== null
                          ? (c.documentoIdentidad.tipo || 'DNI')
                          : (typeof c.tipoDocumento === 'string' ? c.tipoDocumento : 'DNI');
                        const docNumStr = typeof c.documentoIdentidad === 'object' && c.documentoIdentidad !== null
                          ? (c.documentoIdentidad.numero || '')
                          : (typeof c.numeroDocumento === 'string' ? c.numeroDocumento : '');
                        const nameStr = c.nombreCompleto || `${c.nombres || ''} ${c.apellidos || ''}`.trim() || 'Huésped';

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
                        Nombre Completo *
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Lucía Alarcón Medina"
                        value={newNombre}
                        onChange={(e) => setNewNombre(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                          Documento *
                        </label>
                        <div className="flex gap-1">
                          <select
                            value={newTipoDoc}
                            onChange={(e: any) => setNewTipoDoc(e.target.value)}
                            className="px-2 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                          >
                            <option value="DNI">DNI</option>
                            <option value="RUC">RUC</option>
                            <option value="PASAPORTE">PAS</option>
                          </select>
                          <input
                            type="text"
                            placeholder="71234567"
                            value={newNumDoc}
                            onChange={(e) => setNewNumDoc(e.target.value)}
                            className="w-full px-2 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                          />
                        </div>
                      </div>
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
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 3: Dates */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>3. Calendario de Velada</span>
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Entrega & Entalle
                    </label>
                    <input
                      type="date"
                      value={fechaEntrega}
                      onChange={(e) => setFechaEntrega(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Retorno Acordado
                    </label>
                    <input
                      type="date"
                      value={fechaDevolucion}
                      onChange={(e) => setFechaDevolucion(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                {isInvalidDates && (
                  <div className="p-2.5 border border-[var(--accent-burgundy)]/50 bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] flex items-center gap-2 text-[11px] font-mono">
                    <AlertOctagon className="w-4 h-4 shrink-0" />
                    <span>La fecha de retorno debe ser posterior a la entrega.</span>
                  </div>
                )}
              </div>

              {/* STEP 4: Payment Method Selection */}
              <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                <h4 className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--text-secondary)] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>4. Modalidad de Liquidación</span>
                </h4>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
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

              {/* STEP 5: Financial Breakdown */}
              <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2.5 text-xs">
                <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                  <span>Custodia por Gala ({cart.length} {cart.length === 1 ? 'pieza' : 'piezas'}):</span>
                  <span className="font-semibold text-[var(--text-primary)]">S/ {subtotalAlquiler.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[var(--text-secondary)] font-mono text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
                    <span>Fianza en Custodia (Reembolsable):</span>
                  </span>
                  <span className="font-semibold text-[var(--accent-sage)]">S/ {totalGarantia.toFixed(2)}</span>
                </div>
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex justify-between items-baseline">
                  <span className="font-serif-editorial text-base font-medium text-[var(--text-primary)]">
                    Total a Liquidar en Salón:
                  </span>
                  <span className="font-serif-editorial text-2xl italic font-semibold text-[var(--accent-gold-text)]">
                    S/ {montoTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Submit Checkout Button */}
              <div className="pt-1 pb-2">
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
                  <span>Formalizar Custodia & Emitir Contrato</span>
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
