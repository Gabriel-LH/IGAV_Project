'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { QrCode, Camera, CameraOff, X, ShoppingBag, RotateCcw, CheckCircle2, Eye, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Order, QrLookupResult } from '../lib/types';
import { lookupGarmentByQrApi } from '../lib/api';
import { GarmentImage } from './ui/GarmentImage';
import { formatSize, isActiveRentalOrder } from '../lib/formatters';
import { toast } from 'sonner';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  garments: Garment[];
  orders: Order[];
  onAddToCart: (garment: Garment) => void;
  onOpenReturnForOrder: (orderId?: number) => void;
  onReleaseLaundry: (garmentId: number) => Promise<void>;
  onInspectGarment: (garment: Garment) => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  isOpen,
  onClose,
  garments,
  orders,
  onAddToCart,
  onOpenReturnForOrder,
  onReleaseLaundry,
  onInspectGarment
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<QrLookupResult | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleClose = useCallback(() => {
    stopCamera();
    setLookupResult(null);
    setCameraError(null);
    onClose();
  }, [stopCamera, onClose]);

  const performLookup = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim().replace(/^IGAV:/i, '');
    if (!clean) return;
    setIsLookingUp(true);
    try {
      const apiRes = await lookupGarmentByQrApi(clean);
      setLookupResult(apiRes);
      stopCamera();
    } catch {
      const localGarment = garments.find(
        (g) => g.codigoUnico.toLowerCase() === clean.toLowerCase()
      );
      if (localGarment) {
        const activeOrder = orders.find(
          (o) =>
            isActiveRentalOrder(o.estado) &&
            o.items?.some((it) => it.garmentId === localGarment.id)
        );
        const suggestedAction: QrLookupResult['suggestedAction'] =
          localGarment.estado === 'DISPONIBLE'
            ? 'CHECKOUT'
            : localGarment.estado === 'ALQUILADO' || localGarment.estado === 'RESERVADO'
            ? 'RETURN'
            : localGarment.estado === 'EN_TINTORERIA'
            ? 'RELEASE_LAUNDRY'
            : 'VIEW';
        setLookupResult({ garment: localGarment, activeOrder, suggestedAction });
        stopCamera();
      } else {
        toast.error(`No se encontró ninguna prenda con el código "${clean}".`);
      }
    } finally {
      setIsLookingUp(false);
    }
  }, [garments, orders, stopCamera]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Este navegador no permite acceso directo a la cámara. Usa el campo de código manual o lector USB.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              setManualCode(decoded.data);
              void performLookup(decoded.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('No se pudo abrir la cámara (permiso denegado o cámara ocupada). Ingresa el SKU manualmente.');
      stopCamera();
    }
  }, [performLookup, stopCamera]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      stopCamera();
    };
  }, [isOpen, handleClose, stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(manualCode);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md">
          <div className="fixed inset-0" onClick={handleClose} aria-hidden="true" />
          <motion.div
            initial={{ transform: 'translateY(16px)', opacity: 0 }}
            animate={{ transform: 'translateY(0px)', opacity: 1 }}
            exit={{ transform: 'translateY(16px)', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full sm:max-w-lg bg-[var(--surface-card)] border-t sm:border border-[var(--border-subtle)] rounded-t-2xl sm:rounded-none max-h-[90dvh] flex flex-col shadow-[var(--shadow-lg)] overflow-hidden"
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 border border-[var(--accent-gold)]/50 bg-[var(--surface-card)] flex items-center justify-center text-[var(--accent-gold-text)]">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] block">
                    Escáner Rápido · QR / Lector USB
                  </span>
                  <h3 className="font-serif-editorial text-lg italic text-[var(--text-primary)]">
                    Entrega, Devolución o Lavandería
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar escáner"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              {/* Camera Viewport */}
              <div className="border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                    Cámara del dispositivo
                  </span>
                  {!cameraActive ? (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="min-h-[36px] px-3 py-1.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-[10px] font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Activar Cámara</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="min-h-[36px] px-3 py-1.5 border border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5"
                    >
                      <CameraOff className="w-3.5 h-3.5" />
                      <span>Detener</span>
                    </button>
                  )}
                </div>

                {cameraActive && (
                  <div className="relative aspect-video bg-black overflow-hidden border border-[var(--accent-gold)]/40">
                    <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                    <div className="absolute inset-6 border-2 border-[var(--accent-gold)]/70 pointer-events-none" />
                  </div>
                )}
                <canvas ref={canvasRef} className="hidden" />

                {cameraError && (
                  <p className="text-[11px] text-[var(--accent-burgundy)] font-mono leading-relaxed">
                    {cameraError}
                  </p>
                )}

                <form onSubmit={handleManualSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
                    <input
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder="Escanea con pistola USB o escribe SKU (ej. SKU-GAL-006)"
                      className="w-full pl-9 pr-3 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLookingUp || !manualCode.trim()}
                    className="min-h-[38px] px-3.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] disabled:opacity-50"
                  >
                    {isLookingUp ? '...' : 'Buscar'}
                  </button>
                </form>
              </div>

              {/* Scanned Action Result */}
              {lookupResult && (
                <div className="border border-[var(--accent-gold)] bg-[var(--surface-elevated)] p-4 space-y-4">
                  <div className="flex items-start gap-3.5">
                    <div className="relative w-16 h-20 shrink-0 border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                      <GarmentImage
                        src={lookupResult.garment.imageUrl}
                        alt={lookupResult.garment.nombre}
                        sizes="64px"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/35">
                          {lookupResult.garment.codigoUnico}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]">
                          {lookupResult.garment.estado}
                        </span>
                      </div>
                      <h4 className="font-serif-editorial text-base font-medium text-[var(--text-primary)] mt-1">
                        {lookupResult.garment.nombre}
                      </h4>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)] mt-0.5">
                        Talla {formatSize(lookupResult.garment.talla)} · {lookupResult.garment.color} · S/ {lookupResult.garment.precioAlquiler.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    {lookupResult.suggestedAction === 'CHECKOUT' && (
                      <button
                        type="button"
                        onClick={() => {
                          onAddToCart(lookupResult.garment);
                          handleClose();
                        }}
                        className="min-h-[40px] px-3 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Agregar al Carrito</span>
                      </button>
                    )}

                    {lookupResult.suggestedAction === 'RETURN' && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = lookupResult.activeOrder?.id;
                          handleClose();
                          onOpenReturnForOrder(targetId);
                        }}
                        className="min-h-[40px] px-3 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Procesar Devolución</span>
                      </button>
                    )}

                    {lookupResult.suggestedAction === 'RELEASE_LAUNDRY' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onReleaseLaundry(lookupResult.garment.id);
                          handleClose();
                        }}
                        className="min-h-[40px] px-3 py-2 bg-[var(--accent-sage-solid)] text-[var(--text-on-solid)] text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Liberar de Lavandería</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const garment = lookupResult.garment;
                        handleClose();
                        onInspectGarment(garment);
                      }}
                      className="min-h-[40px] px-3 py-2 border border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] text-[11px] font-mono uppercase tracking-wider flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Ver Ficha Completa</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
