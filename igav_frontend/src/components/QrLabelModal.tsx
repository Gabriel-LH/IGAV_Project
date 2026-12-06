'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import { X, Printer, QrCode } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Garment } from '../lib/types';
import { formatSize } from '../lib/formatters';

interface QrLabelModalProps {
  garment: Garment | null;
  onClose: () => void;
}

export const QrLabelModal: React.FC<QrLabelModalProps> = ({ garment, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!garment) return;
    let active = true;
    const payload = `IGAV:${garment.codigoUnico}`;
    void QRCode.toDataURL(payload, {
      width: 280,
      margin: 1,
      color: { dark: '#1A1715', light: '#FFFFFF' }
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [garment, onClose]);

  const handlePrintTag = () => {
    if (!garment || !qrDataUrl) return;
    const printWin = window.open('', '_blank', 'width=420,height=620');
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(`
      <!doctype html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Etiqueta ${garment.codigoUnico} — I.G.A.V.</title>
        <style>
          body { font-family: Georgia, serif; margin: 24px; color: #1A1715; }
          .tag { border: 2px solid #1A1715; padding: 20px; width: 280px; margin: 0 auto; text-align: center; }
          .brand { font-size: 11px; letter-spacing: 0.25em; text-transform: uppercase; color: #8A6A2F; font-family: monospace; margin-bottom: 6px; }
          .name { font-size: 16px; font-style: italic; margin: 6px 0; }
          .meta { font-family: monospace; font-size: 11px; color: #555; margin-bottom: 12px; }
          .price { font-family: monospace; font-size: 14px; font-weight: bold; margin-top: 10px; border-top: 1px dashed #ccc; padding-top: 8px; }
          img { width: 170px; height: 170px; }
        </style>
      </head>
      <body>
        <div class="tag">
          <div class="brand">I.G.A.V. GALA</div>
          <div class="name">${garment.nombre}</div>
          <div class="meta">${garment.codigoUnico} · Talla ${formatSize(garment.talla)} · ${garment.color}</div>
          <img src="${qrDataUrl}" alt="${garment.codigoUnico}" />
          <div class="price">Alquiler: S/ ${garment.precioAlquiler.toFixed(2)}</div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <AnimatePresence>
      {garment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
          <motion.div
            initial={{ opacity: 0, transform: 'scale(0.96)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.96)' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-sm bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-5 shadow-[var(--shadow-lg)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[var(--accent-gold-text)]" />
                <h3 className="font-serif-editorial text-lg italic text-[var(--text-primary)]">
                  Etiqueta QR de Prenda
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar etiqueta"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="border-2 border-[var(--text-primary)] bg-white text-[#1A1715] p-5 text-center space-y-2.5">
              <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#8A6A2F] font-semibold">
                I.G.A.V. Gala · Control QR
              </p>
              <h4 className="font-serif-editorial text-base italic font-medium leading-snug">
                {garment.nombre}
              </h4>
              <p className="text-[11px] font-mono text-[#524B42]">
                {garment.codigoUnico} · Talla {formatSize(garment.talla)} · {garment.color}
              </p>

              <div className="flex justify-center py-2">
                {qrDataUrl ? (
                  <Image
                    src={qrDataUrl}
                    alt={`QR ${garment.codigoUnico}`}
                    width={176}
                    height={176}
                    unoptimized
                    className="border border-black/10"
                  />
                ) : (
                  <div className="w-[176px] h-[176px] bg-neutral-100 animate-pulse" />
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-black/20 flex items-center justify-between text-[11px] font-mono">
                <span>Alquiler: <strong>S/ {garment.precioAlquiler.toFixed(2)}</strong></span>
                <span>Gar: S/ {garment.depositoGarantia.toFixed(0)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handlePrintTag}
                className="min-h-[40px] px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Etiqueta</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
