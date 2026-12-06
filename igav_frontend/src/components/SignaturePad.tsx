'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Eraser, Check, PenTool } from 'lucide-react';

interface SignaturePadProps {
  onSave: (dataUrl: string) => Promise<void> | void;
  onCancel?: () => void;
  isSaving?: boolean;
  compact?: boolean;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  onSave,
  onCancel,
  isSaving = false,
  compact = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const width = Math.max(280, Math.round(rect.width || 440));
    const height = compact ? 130 : 165;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#1A1715';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [compact]);

  useEffect(() => {
    setupCanvas();
  }, [setupCanvas]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!hasStroke) {
      setHasStroke(true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const handleClear = () => {
    setupCanvas();
    setHasStroke(false);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    const dataUrl = canvas.toDataURL('image/png');
    await onSave(dataUrl);
  };

  return (
    <div className="space-y-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 print:hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[var(--accent-gold-text)] flex items-center gap-1.5 font-semibold">
          <PenTool className="w-3.5 h-3.5" />
          <span>Firma con el dedo o mouse dentro del recuadro</span>
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 px-2 py-1 border border-[var(--border-subtle)] bg-[var(--surface-card)]"
        >
          <Eraser className="w-3 h-3" />
          <span>Limpiar</span>
        </button>
      </div>

      <div className="border border-dashed border-[var(--accent-gold)]/55 bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none', height: compact ? '130px' : '165px' }}
          className="w-full block cursor-crosshair select-none"
        />
      </div>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[38px] px-3 py-1.5 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-mono uppercase tracking-wider"
          >
            Cancelar
          </button>
        )}
        <button
          type="button"
          disabled={!hasStroke || isSaving}
          onClick={handleSave}
          className={`min-h-[38px] px-4 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 active:scale-[0.98] transition-transform ${
            hasStroke && !isSaving
              ? 'bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)]'
              : 'bg-[var(--surface-card)] text-[var(--text-tertiary)] border border-[var(--border-subtle)] cursor-not-allowed'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isSaving ? 'Guardando...' : 'Guardar Firma en Contrato'}</span>
        </button>
      </div>
    </div>
  );
};
