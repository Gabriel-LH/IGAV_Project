'use client';

import React, { useRef, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  X,
  Printer,
  Sparkles,
  Send,
  PenTool,
  CheckCircle2,
  Camera
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order, Customer, Store } from '@/lib/types';
import { saveOrderSignatureApi } from '@/lib/api';
import { SignaturePad } from './SignaturePad';
import { formatOrderStatus } from '@/lib/formatters';
import { toast } from 'sonner';

interface ContractPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  customer?: Customer | null;
  store?: Store | null;
  onSendWhatsApp?: (order: Order) => void;
  onOrderUpdated?: (updatedOrder: Order) => void;
}

export const ContractPdfModal: React.FC<ContractPdfModalProps> = ({
  isOpen,
  onClose,
  order,
  customer,
  store,
  onSendWhatsApp,
  onOrderUpdated
}) => {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [showSignPad, setShowSignPad] = useState(false);
  const [isSavingSignature, setIsSavingSignature] = useState(false);

  const handleSaveSignature = async (dataUrl: string) => {
    if (!order) return;
    setIsSavingSignature(true);
    try {
      const updated = await saveOrderSignatureApi(order.id, dataUrl);
      onOrderUpdated?.({ ...order, ...updated, firmaClienteDataUrl: updated.firmaClienteDataUrl || dataUrl });
      setShowSignPad(false);
      toast.success('Firma digital guardada e integrada al contrato PDF.');
    } catch {
      // Respaldo optimista local si es orden de demostración sin persistencia backend
      onOrderUpdated?.({ ...order, firmaClienteDataUrl: dataUrl });
      setShowSignPad(false);
      toast.success('Firma aplicada al documento.');
    } finally {
      setIsSavingSignature(false);
    }
  };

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

  const handlePrint = () => {
    window.print();
    toast.success('Abriendo diálogo de impresión y exportación a PDF');
  };

  const storeName = store?.nombre || 'Sede Principal San Isidro';
  const storeAddress = store?.direccion || 'Av. Conquistadores 890, San Isidro, Lima';
  const storePhone = store?.telefono || '+51 1 421-9988';
  const storeRuc = '20608912345';

  const isSaleOrder = order?.tipo === 'VENTA';
  const isMixedOrder = order?.tipo === 'MIXTO';

  const clientName = order?.clienteNombreCompleto || customer?.nombreCompleto || 'Cliente Distinguido';
  const clientDoc = order?.clienteDocumento || customer?.numeroDocumento || 'DNI/RUC Pendiente';
  const clientPhone = order?.clienteTelefono || customer?.telefono || '+51 900 000 000';
  const clientAddress = customer?.direccion || 'Av. Principal San Isidro';

  return (
    <AnimatePresence>
      {isOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, transform: 'scale(0.96)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.96)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative w-full max-w-4xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] overflow-hidden my-8"
          >
            {/* Barra de Acciones Superior (Adaptativa Día / Noche, Oculta al imprimir) */}
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] print:hidden">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 border border-[var(--accent-gold)]/40 bg-[var(--surface-card)] flex items-center justify-center text-[var(--accent-gold-text)]">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] block">
                    {isSaleOrder
                      ? 'Comprobante Oficial de Compraventa'
                      : isMixedOrder
                      ? 'Comprobante Oficial de Alquiler y Venta'
                      : 'Comprobante Oficial de Alquiler'}
                  </span>
                  <h3 className="text-lg font-serif-editorial font-medium text-[var(--text-primary)] leading-tight">
                    {isSaleOrder
                      ? 'Contrato de Compraventa — '
                      : isMixedOrder
                      ? 'Contrato Mixto de Gala — '
                      : 'Contrato y Recibo de Garantía — '}
                    <span className="font-mono text-xs text-[var(--accent-gold-text)] not-italic">{order.codigoContrato}</span>
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {onSendWhatsApp && (
                  <button
                    onClick={() => onSendWhatsApp(order)}
                    className="flex items-center gap-2 px-3.5 py-2 bg-[var(--accent-sage-light)] hover:opacity-90 text-[var(--accent-sage)] border border-[var(--accent-sage)]/40 text-xs font-mono uppercase tracking-wider"
                    title="Enviar por WhatsApp"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar por WhatsApp</span>
                  </button>
                )}

                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-mono uppercase tracking-wider font-semibold text-xs shadow-[var(--shadow-sm)]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir / PDF</span>
                </button>

                <button
                  onClick={onClose}
                  className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--border-subtle)]"
                  aria-label="Cerrar vista de contrato"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* DOCUMENTO IMPRIMIBLE (Formato A4 Oficial Papel Editorial) */}
            <div
              ref={printAreaRef}
              className="p-4 sm:p-8 md:p-12 bg-[var(--paper-bg)] text-[var(--paper-ink)] font-sans print:p-0 print:m-0 printable-contract-stage max-h-[80dvh] overflow-y-auto overscroll-contain print:max-h-none print:overflow-visible"
              id="printable-contract"
            >
              {/* Encabezado Membretado */}
              <div className="border-b-2 border-[var(--paper-ink)] pb-6 mb-8 flex flex-col sm:flex-row justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-[var(--paper-ink)] text-[var(--accent-gold)] flex items-center justify-center font-cinzel font-bold text-base tracking-widest">
                      IG
                    </div>
                    <span className="font-cinzel text-xl font-bold tracking-[0.14em] text-[var(--paper-ink)]">
                      I.G.A.V. GALA & SASTRE
                    </span>
                  </div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[var(--paper-muted)] font-semibold mt-1.5">
                    {isSaleOrder
                      ? 'Alta Costura, Compraventa de Gala y Sastrería a Medida'
                      : 'Alquiler y Venta de Trajes, Vestidos de Gala y Sastrería'}
                  </p>
                  <div className="text-xs text-[var(--paper-muted)] mt-2.5 space-y-0.5">
                    <p><strong>Razón Social:</strong> IGAV Gala S.A.C. | RUC: {storeRuc}</p>
                    <p><strong>Sede Emisora:</strong> {storeName} — {storeAddress}</p>
                    <p><strong>Central Telefónica:</strong> {storePhone} | contacto@igav.pe</p>
                  </div>
                </div>

                <div className="text-right border border-[var(--paper-ink)] p-4 bg-[var(--paper-surface)] shrink-0">
                  <span className="text-[10px] font-mono font-bold tracking-[0.18em] uppercase text-[var(--paper-muted)] block">
                    {isSaleOrder
                      ? 'CONTRATO DE COMPRAVENTA'
                      : isMixedOrder
                      ? 'CONTRATO DE ALQUILER Y VENTA'
                      : 'CONTRATO DE ALQUILER'}
                  </span>
                  <span className="font-mono text-xl font-bold text-[var(--paper-ink)] block mt-1">
                    {order.codigoContrato}
                  </span>
                  <span className="text-xs text-[var(--paper-muted)] mt-1 block">
                    Emisión: {new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </span>
                </div>
              </div>

              {/* Datos del Cliente & Fechas del Servicio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 bg-[var(--paper-surface)] mb-8 border border-[var(--paper-border)] text-xs">
                <div>
                  <h4 className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[10px] mb-2 border-b border-[var(--paper-border)] pb-1">
                    1. Datos del Cliente
                  </h4>
                  <div className="space-y-1 text-[var(--paper-ink)]">
                    <p><strong>Nombre Completo:</strong> {clientName}</p>
                    <p><strong>Doc. Identidad:</strong> {clientDoc}</p>
                    <p><strong>Teléfono Contacto:</strong> {clientPhone}</p>
                    <p><strong>Dirección:</strong> {clientAddress}</p>
                  </div>
                </div>

                <div>
                  <h4 className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[10px] mb-2 border-b border-[var(--paper-border)] pb-1">
                    {isSaleOrder ? '2. Datos de la Compraventa' : '2. Fechas Acordadas del Servicio'}
                  </h4>
                  <div className="space-y-1 text-[var(--paper-ink)]">
                    <p><strong>Fecha de Entrega/Retiro:</strong> {order.fechaEntregaAcordada || '2026-09-28'}</p>
                    {!isSaleOrder ? (
                      <p><strong>Fecha Límite Devolución:</strong> <span className="font-bold underline">{order.fechaDevolucionAcordada || '2026-10-01'}</span></p>
                    ) : (
                      <p><strong>Devolución:</strong> <span className="font-semibold">No aplica (Propiedad definitiva)</span></p>
                    )}
                    <p><strong>Estado del Contrato:</strong> {formatOrderStatus(order.estado)}</p>
                    <p><strong>Modalidad:</strong> {order.tipo === 'VENTA' ? 'Venta Definitiva' : order.tipo === 'MIXTO' ? 'Alquiler y Venta' : 'Alquiler'}</p>
                  </div>
                </div>
              </div>

              {/* Resumen de Condiciones Clave */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 border-2 border-[var(--paper-ink)] bg-[var(--paper-surface)] mb-6 text-xs">
                <div>
                  <span className="text-[9px] font-mono uppercase text-[var(--paper-muted)] block">
                    {isSaleOrder ? 'Propiedad' : 'Vigencia de Uso'}
                  </span>
                  <strong className="font-mono text-[var(--paper-ink)]">
                    {isSaleOrder
                      ? 'Definitiva (Sin devolución)'
                      : `${order.fechaEntregaAcordada?.slice(0, 10)} → ${order.fechaDevolucionAcordada?.slice(0, 10)}`}
                  </strong>
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase text-[var(--paper-muted)] block">Evento / Grupo</span>
                  <strong className="text-[var(--paper-ink)]">
                    {order.grupoEvento || (isSaleOrder ? 'Compra Directa' : 'Alquiler Individual')}
                  </strong>
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase text-[var(--paper-muted)] block">Protección / Pack</span>
                  <strong className="text-[var(--paper-ink)]">
                    {isSaleOrder
                      ? 'Garantía: No aplica'
                      : order.tieneSeguroDanos
                      ? 'Seguro Daños Activo'
                      : 'Garantía Estándar'}
                  </strong>
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase text-[var(--paper-muted)] block">Saldo Pendiente</span>
                  <strong className={`font-mono ${(order.saldoPendiente || 0) > 0 ? 'text-[#8A2020]' : 'text-[#1F6B43]'}`}>
                    {(order.saldoPendiente || 0) > 0 ? `S/. ${(order.saldoPendiente || 0).toFixed(2)}` : 'Pagado 100%'}
                  </strong>
                </div>
              </div>

              {/* Tabla Detallada de Prendas */}
              <div className="mb-8">
                <h4 className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[11px] mb-3">
                  {isSaleOrder ? '3. Prendas Adquiridas en Compraventa' : '3. Prendas de Gala Incluidas'}
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-xs text-left border-collapse border border-[var(--paper-border)]">
                    <thead>
                      <tr className="bg-[var(--paper-ink)] text-[var(--paper-bg)] font-mono uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3">Código</th>
                        <th className="py-2.5 px-3">Nombre de la Prenda</th>
                        <th className="py-2.5 px-3">Modalidad</th>
                        <th className="py-2.5 px-3 text-right">{isSaleOrder ? 'Precio Venta' : 'Importe'}</th>
                        <th className="py-2.5 px-3 text-right">Garantía</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--paper-border)]">
                      {(order.items || []).map((item, idx) => {
                        const isItemSale = item.tipoItem === 'VENTA';
                        return (
                        <tr key={idx}>
                          <td className="py-3 px-3 font-mono font-bold text-[var(--paper-ink)]">{item.garmentSku}</td>
                          <td className="py-3 px-3">
                            <span className="font-semibold text-[var(--paper-ink)] block">{item.garmentName}</span>
                            <span className="text-[11px] text-[var(--paper-muted)]">
                              {isItemSale
                                ? 'Propiedad definitiva — entrega con revisión de calidad y vaporizado'
                                : 'Ajuste temporal de bastas y lavado a vapor incluidos'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px]">{isItemSale ? 'VENTA' : 'ALQUILER'}</td>
                          <td className="py-3 px-3 text-right font-mono font-semibold">S/. {item.precioAplicado.toFixed(2)}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold">
                            S/. {(isItemSale ? 0 : item.garantiaAplicada).toFixed(2)}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Resumen Financiero y Depósito en Garantía */}
              <div className="flex justify-end mb-8">
                <div className="w-80 bg-[var(--paper-surface)] border border-[var(--paper-border)] p-4 text-xs space-y-2">
                  <div className="flex justify-between text-[var(--paper-ink)]">
                    <span>{isSaleOrder ? 'Subtotal Compraventa:' : isMixedOrder ? 'Subtotal Alquiler + Venta:' : 'Subtotal Alquiler:'}</span>
                    <span className="font-mono font-semibold">S/. {order.subtotal.toFixed(2)}</span>
                  </div>
                  {(order.descuentoPack || 0) > 0 && (
                    <div className="flex justify-between text-[#1F6B43]">
                      <span>Descuento Pack Look:</span>
                      <span className="font-mono font-semibold">- S/. {(order.descuentoPack || 0).toFixed(2)}</span>
                    </div>
                  )}
                  {!isSaleOrder && (order.seguroDanos || 0) > 0 && (
                    <div className="flex justify-between text-[var(--paper-ink)]">
                      <span>Seguro Daños Menores:</span>
                      <span className="font-mono font-semibold">+ S/. {(order.seguroDanos || 0).toFixed(2)}</span>
                    </div>
                  )}
                  {!isSaleOrder && (
                    <div className="flex justify-between text-[var(--paper-ink)] font-semibold border-t border-[var(--paper-border)] pt-2">
                      <span>Garantía Reembolsable:</span>
                      <span className="font-mono">S/. {order.montoGarantiaTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--paper-ink)] font-bold text-sm border-t-2 border-[var(--paper-ink)] pt-2">
                    <span>Total Contrato:</span>
                    <span className="font-mono">S/. {order.montoTotal.toFixed(2)}</span>
                  </div>
                  {order.montoAdelanto != null && (
                    <div className="flex justify-between text-[var(--paper-ink)] pt-1 border-t border-dashed border-[var(--paper-border)]">
                      <span>Adelanto Pagado / Saldo:</span>
                      <span className="font-mono font-semibold">
                        S/. {order.montoAdelanto.toFixed(2)} / S/. {(order.saldoPendiente || 0).toFixed(2)}
                      </span>
                    </div>
                  )}
                  <p className="text-[10px] text-[var(--paper-muted)] italic text-right mt-1">
                    {isSaleOrder
                      ? '* Operación de compraventa definitiva sin depósito ni devolución posterior.'
                      : '* La garantía aplica únicamente sobre las prendas en alquiler y se liquida al retorno.'}
                  </p>
                </div>
              </div>

              {/* Cláusulas Legales */}
              {isSaleOrder ? (
                <div className="border border-[var(--paper-border)] p-4 bg-[var(--paper-surface)] text-[10px] text-[var(--paper-muted)] mb-10 space-y-1.5 leading-relaxed">
                  <p className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[10px]">
                    Términos y Condiciones de la Compraventa:
                  </p>
                  <p>
                    <strong>1. Transferencia de Propiedad:</strong> Con la emisión y cancelación del presente comprobante, I.G.A.V. Gala S.A.C. transfiere de manera definitiva la propiedad de las prendas detalladas al comprador.
                  </p>
                  <p>
                    <strong>2. Conformidad a la Entrega:</strong> El cliente verifica telas, costuras, cierres, pedrería y tallaje en tienda o al momento de la recepción, declarando su entera conformidad sin depósito de garantía.
                  </p>
                  <p>
                    <strong>3. Ajustes y Entalle a Medida:</strong> Los entalles definitivos o modificaciones solicitadas por el cliente quedan registrados en sastrería y no admiten reversión una vez intervenida la prenda.
                  </p>
                  <p>
                    <strong>4. Política de Cambios:</strong> Cambios únicamente por talla o defecto de fábrica dentro de los primeros 7 días con etiqueta intacta y sin señales de uso.
                  </p>
                </div>
              ) : (
                <div className="border border-[var(--paper-border)] p-4 bg-[var(--paper-surface)] text-[10px] text-[var(--paper-muted)] mb-10 space-y-1.5 leading-relaxed">
                  <p className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[10px]">
                    {isMixedOrder
                      ? 'Términos y Condiciones (Alquiler y Venta Mixta):'
                      : 'Términos y Condiciones del Alquiler:'}
                  </p>
                  <p>
                    <strong>1. Devolución y Horario:</strong> Las piezas en alquiler deben ser restituidas en la sede emisora a más tardar el <strong>{order.fechaDevolucionAcordada || 'la fecha acordada'}</strong> antes de las 19:00 hrs.{isMixedOrder ? ' Las prendas marcadas como VENTA pasan a propiedad definitiva del cliente.' : ''}
                  </p>
                  <p>
                    <strong>2. Compensación por Mora:</strong> Todo retraso en la devolución de piezas alquiladas devengará una compensación automática de <strong>S/. 50.00 por día calendario</strong>, descontada del depósito en garantía (RF-08).
                  </p>
                  <p>
                    <strong>3. Revisión de Prendas y Reparación:</strong> Al devolver la prenda en alquiler, el personal revisará telas, forros y pedrería. En caso de manchas difíciles o daños se aplicará el tarifario de reparación o lavado especial (RF-13).
                  </p>
                  <p>
                    <strong>4. Lavado y Cuidado Especializado:</strong> El cliente no debe lavar las prendas alquiladas por su cuenta. Toda prenda devuelta pasa por lavado y vaporizado profesional durante 24 a 48 horas (RF-05).
                  </p>
                </div>
              )}

              {/* Evidencia Fotográfica si existe */}
              {order.evidenciaFotos && order.evidenciaFotos.length > 0 && (
                <div className="border border-[var(--paper-border)] p-4 bg-[var(--paper-surface)] mb-8 space-y-2.5">
                  <p className="font-mono font-bold text-[var(--paper-ink)] uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Evidencia Fotográfica de Devolución ({order.evidenciaFotos.length})</span>
                  </p>
                  <div className="grid grid-cols-3 gap-3">
                    {order.evidenciaFotos.map((photo, idx) => (
                      <div key={idx} className="relative aspect-[4/3] border border-[var(--paper-border)] overflow-hidden bg-white">
                        <Image
                          src={photo}
                          alt={`Evidencia devolución ${idx + 1}`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Firma Digital Interactiva (solo en pantalla) */}
              {showSignPad && (
                <div className="mb-6 print:hidden">
                  <SignaturePad
                    onSave={handleSaveSignature}
                    onCancel={() => setShowSignPad(false)}
                    isSaving={isSavingSignature}
                  />
                </div>
              )}

              {/* Firmas de Conformidad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-12 pt-8 border-t border-[var(--paper-border)] text-center text-xs">
                <div>
                  <div className="border-b border-[var(--paper-ink)] h-20 flex items-end justify-center pb-2 mb-2">
                    <span className="font-cinzel italic text-sm text-[var(--paper-muted)]">
                      I.G.A.V. Autorizado
                    </span>
                  </div>
                  <p className="font-bold text-[var(--paper-ink)]">I.G.A.V. GALA S.A.C.</p>
                  <p className="text-[var(--paper-muted)] text-[11px]">Firma Autorizada y Sello de Tienda</p>
                </div>

                <div>
                  <div className="border-b border-[var(--paper-ink)] h-20 flex items-center justify-center mb-2 relative">
                    {order.firmaClienteDataUrl ? (
                      <Image
                        src={order.firmaClienteDataUrl}
                        alt={`Firma de ${clientName}`}
                        width={220}
                        height={72}
                        unoptimized
                        className="object-contain max-h-16"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowSignPad(true)}
                        className="print:hidden px-3 py-1.5 border border-dashed border-[var(--paper-ink)] text-[10px] font-mono uppercase tracking-wider text-[var(--paper-ink)] hover:bg-black/5 flex items-center gap-1.5"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Firmar en Pantalla</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-center gap-1.5">
                    <p className="font-bold text-[var(--paper-ink)]">{clientName}</p>
                    {order.firmaClienteDataUrl && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#1F6B43]" />
                    )}
                  </div>
                  <p className="text-[var(--paper-muted)] text-[11px]">Cliente Titular — Doc: {clientDoc}</p>
                  {order.firmaClienteDataUrl && (
                    <button
                      type="button"
                      onClick={() => setShowSignPad(true)}
                      className="print:hidden text-[10px] font-mono underline text-[var(--paper-muted)] mt-1"
                    >
                      Volver a firmar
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
