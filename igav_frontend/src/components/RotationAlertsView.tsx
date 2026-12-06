'use client';

import React from 'react';
import { RotateCcw, CheckCircle2 } from 'lucide-react';
import { Garment } from '../lib/types';
import { formatSize } from '../lib/formatters';
import { toast } from 'sonner';

interface RotationAlertsViewProps {
  garments: Garment[];
  onResetWear: (garmentId: number) => void;
  onRetireGarment: (garmentId: number) => void;
}

export const RotationAlertsView: React.FC<RotationAlertsViewProps> = ({
  garments,
  onResetWear,
  onRetireGarment
}) => {
  const alertGarments = garments.filter(g => g.usosAcumulados >= g.maxUsosRecomendados);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-burgundy)]" />
            <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[var(--accent-burgundy)] font-medium">
              Control de Uso y Desgaste (RF-12)
            </span>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
            Alertas de Desgaste y Mantenimiento
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-xl">
            Supervisión de prendas que alcanzaron el límite recomendado de alquileres. Permite revisar telas, forros y costuras para mantenerlas en buen estado.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] text-[11px] font-mono text-[var(--text-secondary)]">
            <span className="text-[var(--accent-burgundy)] font-bold">{alertGarments.length}</span> prendas por revisar
          </div>
        </div>
      </div>

      {alertGarments.length === 0 ? (
        <div className="editorial-card p-12 text-center space-y-3 max-w-xl mx-auto">
          <div className="w-12 h-12 border border-[var(--accent-sage)]/40 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
            Todas las prendas están en óptimo estado
          </h3>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial leading-relaxed">
            Ninguna prenda de esta tienda ha superado su límite recomendado de usos. Todas conservan buena presentación y calidad.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {alertGarments.map((garment) => {
            const usagePercent = Math.min(100, Math.round((garment.usosAcumulados / garment.maxUsosRecomendados) * 100));

            return (
              <div
                key={garment.id}
                className="bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:border-[var(--accent-burgundy)] transition-colors p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-20 aspect-[3/4] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] overflow-hidden shrink-0">
                      <img
                        src={garment.imageUrl || 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=400'}
                        alt={garment.nombre}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <span className="text-[9px] font-mono tracking-widest uppercase px-2 py-0.5 border border-[var(--accent-burgundy)]/45 bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] inline-block font-semibold">
                        {garment.codigoUnico}
                      </span>
                      <h4 className="font-serif-editorial text-base text-[var(--text-primary)] font-medium truncate">
                        {garment.nombre}
                      </h4>
                      <p className="text-xs font-sans-editorial text-[var(--text-secondary)]">
                        Talla {formatSize(garment.talla)} • {garment.color}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-2 text-xs">
                    <div className="flex justify-between items-center font-mono text-[11px]">
                      <span className="text-[var(--text-tertiary)] uppercase tracking-wider">Usos Acumulados:</span>
                      <span className="text-[var(--accent-burgundy)] font-bold">
                        {garment.usosAcumulados} / {garment.maxUsosRecomendados} alquileres
                      </span>
                    </div>

                    <div className="w-full bg-[var(--border-subtle)] h-1.5 overflow-hidden">
                      <div
                        className="bg-[var(--accent-burgundy)] h-full transition-[width] duration-300"
                        style={{ width: `${usagePercent}%` }}
                      />
                    </div>

                    <p className="font-sans-editorial text-[11px] text-[var(--text-secondary)] leading-relaxed pt-1">
                      La prenda cumplió el máximo de usos recomendado. Se requiere revisar forros, costuras y planchado antes de volver al catálogo.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    onClick={() => {
                      onResetWear(garment.id);
                      toast.success(`Contador de usos de "${garment.nombre}" reiniciado tras revisión.`);
                    }}
                    className="flex-1 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] font-sans-editorial text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Aprobar Mantenimiento</span>
                  </button>

                  <button
                    onClick={() => {
                      onRetireGarment(garment.id);
                      toast.info(`Prenda "${garment.nombre}" retirada del catálogo.`);
                    }}
                    className="px-3 py-2 border border-[var(--accent-burgundy)]/45 text-[var(--accent-burgundy)] hover:bg-[var(--accent-burgundy-light)] font-mono text-xs uppercase tracking-wider"
                  >
                    Retirar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
