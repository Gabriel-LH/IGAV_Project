'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { QrCode, Camera, CameraOff, ImagePlus, X, ShoppingBag, RotateCcw, CheckCircle2, Eye, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment, Order, QrLookupResult } from '../lib/types';
import { lookupGarmentByQrApi } from '../lib/api';
import { GarmentImage } from './ui/GarmentImage';
import { formatSize, isActiveRentalOrder } from '../lib/formatters';
import { toast } from 'sonner';

interface NativeBarcodeResult {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<NativeBarcodeResult[]>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
}

function getBarcodeDetector(): NativeBarcodeDetector | null {
  if (typeof window === 'undefined') return null;
  const ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (!ctor) return null;
  try {
    return new ctor({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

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
  const hitLockRef = useRef<boolean>(false);

  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isDecodingPhoto, setIsDecodingPhoto] = useState(false);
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
    if (videoRef.current) {
      videoRef.current.srcObject = null;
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
    hitLockRef.current = false;

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraError('La cámara en vivo requiere conexión segura HTTPS. Usa "Foto QR" o ingresa el SKU manualmente.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Este navegador no expone getUserMedia para cámara en vivo. Usa "Foto QR" o lector USB.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      } catch (err: unknown) {
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError('Permiso de cámara denegado en el navegador. Habilítalo en el candado de la URL o usa "Foto QR".');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError('No se detectó ninguna cámara disponible en este equipo. Usa "Foto QR" o ingresa el SKU.');
        } else {
          setCameraError('No se pudo iniciar la cámara (puede estar ocupada por otra app). Usa "Foto QR" o lector USB.');
        }
        stopCamera();
        return;
      }
    }

    const video = videoRef.current;
    if (!video) {
      stream.getTracks().forEach((t) => t.stop());
      setCameraError('No se pudo inicializar el visor de video.');
      return;
    }

    streamRef.current = stream;
    video.srcObject = stream;
    video.setAttribute('playsinline', 'true');
    video.muted = true;

    try {
      await video.play();
    } catch {
      setCameraError('Toca nuevamente "Activar Cámara" o usa "Foto QR" para escanear.');
      stopCamera();
      return;
    }

    setCameraActive(true);

    const detector = getBarcodeDetector();
    let busyDetecting = false;

    const handleDetected = (code: string) => {
      if (hitLockRef.current || !code.trim()) return;
      hitLockRef.current = true;
      setManualCode(code);
      void performLookup(code);
    };

    const scanFrame = async () => {
      const vid = videoRef.current;
      const canvas = canvasRef.current;
      if (!vid || !canvas || !streamRef.current || hitLockRef.current) return;

      if (vid.readyState >= 2 && vid.videoWidth > 0 && !busyDetecting) {
        busyDetecting = true;
        try {
          if (detector) {
            const barcodes = await detector.detect(vid);
            const raw = barcodes.find((b) => Boolean(b.rawValue))?.rawValue;
            if (raw) {
              handleDetected(raw);
              return;
            }
          }

          const maxW = 720;
          const scale = vid.videoWidth > maxW ? maxW / vid.videoWidth : 1;
          canvas.width = Math.max(1, Math.round(vid.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(vid.videoHeight * scale));
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'attemptBoth'
            });
            if (decoded?.data) {
              handleDetected(decoded.data);
              return;
            }
          }
        } catch {
          // Ignorar errores transitorios de frame
        } finally {
          busyDetecting = false;
        }
      }

      if (streamRef.current && !hitLockRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          void scanFrame();
        });
      }
    };

    rafRef.current = requestAnimationFrame(() => {
      void scanFrame();
    });
  }, [performLookup, stopCamera]);

  const handlePhotoQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setIsDecodingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Error leyendo imagen'));
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onerror = () => reject(new Error('Imagen inválida'));
        el.onload = () => resolve(el);
        el.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      const maxDim = 1024;
      const scale = Math.max(img.width, img.height) > maxDim ? maxDim / Math.max(img.width, img.height) : 1;
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas no disponible');

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let foundCode: string | undefined;
      const detector = getBarcodeDetector();
      if (detector) {
        try {
          const detected = await detector.detect(canvas);
          foundCode = detected.find((b) => Boolean(b.rawValue))?.rawValue;
        } catch {
          // Continuar con jsQR
        }
      }

      if (!foundCode) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        foundCode = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'attemptBoth'
        })?.data;
      }

      if (foundCode) {
        setManualCode(foundCode);
        await performLookup(foundCode);
      } else {
        toast.warning('No se detectó un código QR claro en la foto. Intenta acercar un poco más o escribe el SKU.');
      }
    } catch {
      toast.error('No se pudo analizar la foto para leer el código QR.');
    } finally {
      setIsDecodingPhoto(false);
    }
  };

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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                    Cámara del dispositivo
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="min-h-[36px] px-3 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 cursor-pointer">
                      <ImagePlus className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                      <span>{isDecodingPhoto ? 'Leyendo...' : 'Foto QR'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        disabled={isDecodingPhoto}
                        onChange={(e) => void handlePhotoQrUpload(e)}
                        className="hidden"
                      />
                    </label>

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
                </div>

                {/* Video siempre montado mientras el modal está abierto para evitar ref nulo al pulsar Activar Cámara */}
                <div className={cameraActive ? 'relative aspect-video bg-black overflow-hidden border border-[var(--accent-gold)]/40' : 'hidden'}>
                  <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" />
                  <div className="absolute inset-6 border-2 border-[var(--accent-gold)]/70 pointer-events-none" />
                </div>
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
