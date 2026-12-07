'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  X,
  CheckCircle2,
  Camera,
  Trash2,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order, ReturnOrderRequest } from '../lib/types';
import { processReturn } from '../lib/api';
import { isActiveRentalOrder } from '../lib/formatters';
import { toast } from 'sonner';

async function compressEvidenceFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        const maxW = 720;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas no disponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface ReturnInspectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  selectedOrderId?: number;
  onReturnProcessed: (
    updatedOrderId: number,
    deductedDeposit: number,
    horasBloqueo: number,
    evidenciaFotos?: string[]
  ) => void;
}

export const ReturnInspectionModal: React.FC<ReturnInspectionModalProps> = ({
  isOpen,
  onClose,
  orders,
  selectedOrderId,
  onReturnProcessed
}) => {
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

  const activeOrders = orders.filter(
    (o) => o.tipo !== 'VENTA' && (isActiveRentalOrder(o.estado) || o.estado === 'BORRADOR')
  );

  const [selectedOverride, setSelectedOverride] = useState<{ propId?: number; value: number } | null>(null);
  const orderId = selectedOverride !== null && selectedOverride.propId === selectedOrderId
    ? selectedOverride.value
    : (selectedOrderId || activeOrders[0]?.id || orders[0]?.id || 101);

  // Incidents state
  const [hasStain, setHasStain] = useState(false);
  const [stainDeduction] = useState(30);

  const [hasDamage, setHasDamage] = useState(false);
  const [damageDeduction] = useState(50);

  const [hasDelay, setHasDelay] = useState(false);
  const [delayPenalty] = useState(40);
  const [evidencePhotos, setEvidencePhotos] = useState<string[]>([]);

  const currentOrder = orders.find(o => o.id === Number(orderId)) || orders[0];
  const initialDeposit = currentOrder?.montoGarantiaTotal || 150;
  const hasWaiver = Boolean(currentOrder?.tieneSeguroDanos || (currentOrder?.seguroDanos && currentOrder.seguroDanos > 0));
  const effectiveStainDeduction = hasWaiver ? 0 : stainDeduction;

  const totalDeductions = (hasStain ? effectiveStainDeduction : 0) +
                          (hasDamage ? damageDeduction : 0) +
                          (hasDelay ? delayPenalty : 0);

  const netRefund = Math.max(0, initialDeposit - totalDeductions);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const remainingSlots = Math.max(0, 3 - evidencePhotos.length);
    const toProcess = files.slice(0, remainingSlots);
    try {
      const compressed = await Promise.all(toProcess.map(compressEvidenceFile));
      setEvidencePhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch {
      toast.error('No se pudo procesar una de las fotografías.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOrder) return;

    const incidencias = [];
    if (hasStain) {
      incidencias.push({
        garmentId: currentOrder?.items?.[0]?.garmentId || 1,
        tipoIncidencia: 'MANCHA' as const,
        montoDescuentoGarantia: effectiveStainDeduction,
        descripcion: hasWaiver
          ? 'Limpieza especializada cubierta por Seguro de Daños Menores.'
          : 'Limpieza especializada de seda por mancha.'
      });
    }
    if (hasDamage) {
      incidencias.push({
        garmentId: currentOrder?.items?.[0]?.garmentId || 1,
        tipoIncidencia: 'ROTURA_DANIO' as const,
        montoDescuentoGarantia: damageDeduction,
        descripcion: 'Ajuste de costura o pedrería por restauración artesanal.'
      });
    }

    const payload: ReturnOrderRequest = {
      orderId: currentOrder.id,
      montoPenalizacionMora: hasDelay ? delayPenalty : 0,
      incidencias,
      evidenciaFotos: evidencePhotos,
      updatedBy: 'Recepción'
    };

    try {
      await processReturn(payload);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo procesar la devolución en el servidor.';
      toast.error(message);
      return;
    }

    const laundryHours = (hasStain || hasDamage) ? 48 : 24;

    onReturnProcessed(currentOrder.id, totalDeductions, laundryHours, evidencePhotos);

    toast.success(`Devolución de ${currentOrder.codigoContrato} registrada.`, {
      description: `Garantía a devolver: S/ ${netRefund.toFixed(2)}. Prenda en lavandería (${laundryHours}h).`
    });
    setEvidencePhotos([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <motion.div
            initial={{ transform: 'scale(0.96)', opacity: 0 }}
            animate={{ transform: 'scale(1)', opacity: 1 }}
            exit={{ transform: 'scale(0.96)', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-xl p-5 sm:p-8 space-y-6 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div className="space-y-1">
                <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)]">
                  Devolución de Prendas
                </span>
                <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                  Registrar Devolución y Revisión
                </h3>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReturn} className="space-y-5 text-xs">
              {/* Order Selection */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                  Contrato de Alquiler
                </label>
                <select
                  value={orderId}
                  onChange={(e) => setSelectedOverride({ propId: selectedOrderId, value: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                >
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.codigoContrato} — {o.clienteNombreCompleto} (Garantía: S/ {o.montoGarantiaTotal?.toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              {currentOrder && (
                <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-serif-editorial text-base text-[var(--text-primary)] font-medium">
                      {currentOrder.clienteNombreCompleto}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--accent-gold-text)] font-semibold tracking-wider">
                      Garantía Inicial: S/ {initialDeposit.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-[11px] font-sans-editorial text-[var(--text-secondary)]">
                    Prenda: {(currentOrder.items || []).map(i => i.garmentName).join(', ') || 'Prenda de Gala'}
                  </p>
                </div>
              )}

              {/* Inspection Checkpoints */}
              <div className="space-y-3">
                <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-tertiary)] block">
                  Revisión del Estado de la Prenda
                </span>

                {/* Stain Treatment */}
                <div className={`p-3.5 border transition-colors ${hasStain ? 'border-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]' : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'}`}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasStain}
                      onChange={(e) => setHasStain(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent-burgundy-solid)]"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-sans-editorial font-medium text-[var(--text-primary)]">
                          Mancha que requiere lavado especial
                        </span>
                        <span className={`font-mono font-semibold shrink-0 ${hasWaiver ? 'text-[var(--accent-sage)]' : 'text-[var(--accent-burgundy)]'}`}>
                          {hasWaiver ? 'S/ 0.00 (Seguro)' : `- S/ ${stainDeduction.toFixed(2)}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        {hasWaiver
                          ? 'El contrato cuenta con Seguro de Daños Menores: desmanchado sin cobro al cliente.'
                          : 'Requiere desmanchado especial y planchado en tintorería.'}
                      </p>
                    </div>
                  </label>
                </div>

                {/* Fabric / Tailoring Restoration */}
                <div className={`p-3.5 border transition-colors ${hasDamage ? 'border-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]' : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'}`}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDamage}
                      onChange={(e) => setHasDamage(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent-burgundy-solid)]"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-sans-editorial font-medium text-[var(--text-primary)]">
                          Daño en costura o pedrería
                        </span>
                        <span className="font-mono text-[var(--accent-burgundy)] font-semibold shrink-0">- S/ {damageDeduction.toFixed(2)}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        Se envía al taller de sastrería para reparación de costuras o bordados.
                      </p>
                    </div>
                  </label>
                </div>

                {/* Delayed Return */}
                <div className={`p-3.5 border transition-colors ${hasDelay ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-light)]' : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'}`}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDelay}
                      onChange={(e) => setHasDelay(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent-gold)]"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-sans-editorial font-medium text-[var(--text-primary)]">
                          Entrega con retraso
                        </span>
                        <span className="font-mono text-[var(--accent-gold-text)] font-semibold shrink-0">- S/ {delayPenalty.toFixed(2)}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                        Penalidad por devolver la prenda fuera de la fecha acordada.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {hasWaiver && (
                <div className="p-3 border border-[var(--accent-sage)]/45 bg-[var(--accent-sage-light)]/45 flex items-center gap-2 text-[11px] font-mono text-[var(--accent-sage)]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Este contrato incluye Seguro de Daños Menores (+S/ 15): manchas leves exentas de descuento.</span>
                </div>
              )}

              {/* Evidencia Fotográfica (hasta 3 fotos comprimidas) */}
              <div className="space-y-2.5 p-3.5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                    <span>Evidencia Fotográfica de Estado ({evidencePhotos.length}/3)</span>
                  </span>
                  {evidencePhotos.length < 3 && (
                    <label className="cursor-pointer px-2.5 py-1 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[10px] font-mono uppercase text-[var(--accent-gold-text)]">
                      <span>+ Tomar / Subir Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        multiple
                        onChange={(e) => void handlePhotoUpload(e)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {evidencePhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {evidencePhotos.map((photo, idx) => (
                      <div key={idx} className="relative aspect-square border border-[var(--border-subtle)] overflow-hidden bg-[var(--surface-card)]">
                        <Image
                          src={photo}
                          alt={`Evidencia ${idx + 1}`}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setEvidencePhotos((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 w-6 h-6 bg-black/70 text-white flex items-center justify-center"
                          aria-label="Eliminar foto"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Liquidación de Garantía */}
              <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2">
                <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-tertiary)] block">
                  Resumen de Devolución de Garantía
                </span>
                <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                  <span>Garantía inicial recibida:</span>
                  <span className="font-mono">S/ {initialDeposit.toFixed(2)}</span>
                </div>
                {totalDeductions > 0 && (
                  <div className="flex justify-between text-xs text-[var(--accent-burgundy)] font-medium">
                    <span>Total descuentos por reparación o retraso:</span>
                    <span className="font-mono">- S/ {totalDeductions.toFixed(2)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center">
                  <span className="font-serif-editorial text-base text-[var(--text-primary)] font-medium">
                    Monto a Devolver al Cliente:
                  </span>
                  <span className="font-serif-editorial text-xl font-semibold text-[var(--accent-sage)]">
                    S/ {netRefund.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Devolución</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
