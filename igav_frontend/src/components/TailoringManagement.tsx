'use client';

import React, { useState, useEffect } from 'react';
import { Ruler, Plus, X, ArrowRight, Pencil, Trash2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { TailoringRecord, TailoringStatus, Order } from '../lib/types';

interface TailoringManagementProps {
  records: TailoringRecord[];
  orders: Order[];
  canManageTailoring?: boolean;
  onAddRecord: (record: Omit<TailoringRecord, 'id'>) => Promise<void>;
  onUpdateStatus: (recordId: number, status: TailoringStatus) => Promise<void>;
  onUpdateRecord?: (recordId: number, data: Partial<TailoringRecord>) => Promise<void>;
  onDeleteRecord?: (record: TailoringRecord) => Promise<void>;
}

export const TailoringManagement: React.FC<TailoringManagementProps> = ({
  records,
  orders,
  canManageTailoring = false,
  onAddRecord,
  onUpdateStatus,
  onUpdateRecord,
  onDeleteRecord
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TailoringRecord | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<TailoringRecord | null>(null);
  const [isSavingRecord, setIsSavingRecord] = useState(false);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);
  const [selectedOrderCodigo, setSelectedOrderCodigo] = useState(orders[0]?.codigoContrato || 'ORD-2026-9812');
  const [sastreAsignado, setSastreAsignado] = useState('Maestro Sastre Don Carlos');
  const [bastaPantalonCm, setBastaPantalonCm] = useState(76);
  const [cinturaCm, setCinturaCm] = useState(84);
  const [talleSacoCm, setTalleSacoCm] = useState(72);
  const [largoMangaCm, setLargoMangaCm] = useState(64);
  const [hombroCm, setHombroCm] = useState(44);
  const [instruccionesSastre, setInstruccionesSastre] = useState('Ajuste de basta invisible y entalle sutil en pinzas de cintura.');
  const [estado, setEstado] = useState<TailoringStatus>('EN_TALLER_COSTURA');

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  const openCreateModal = () => {
    setEditingRecord(null);
    setSelectedOrderCodigo(orders[0]?.codigoContrato || 'ORD-2026-9812');
    setSastreAsignado('Maestro Sastre Don Carlos');
    setBastaPantalonCm(76);
    setCinturaCm(84);
    setTalleSacoCm(72);
    setLargoMangaCm(64);
    setHombroCm(44);
    setInstruccionesSastre('Ajuste de basta invisible y entalle sutil en pinzas de cintura.');
    setEstado('EN_TALLER_COSTURA');
    setIsModalOpen(true);
  };

  const openEditModal = (rec: TailoringRecord) => {
    if (!canManageTailoring) return;
    setEditingRecord(rec);
    setSelectedOrderCodigo(rec.orderCodigo);
    setSastreAsignado(rec.sastreAsignado);
    setBastaPantalonCm(rec.bastaPantalonCm);
    setCinturaCm(rec.cinturaCm);
    setTalleSacoCm(rec.talleSacoCm);
    setLargoMangaCm(rec.largoMangaCm);
    setHombroCm(rec.hombroCm);
    setInstruccionesSastre(rec.instruccionesSastre);
    setEstado(rec.estado);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = orders.find(o => o.codigoContrato === selectedOrderCodigo) || orders[0];

    setIsSavingRecord(true);
    try {
      if (editingRecord && onUpdateRecord) {
        await onUpdateRecord(editingRecord.id, {
          orderCodigo: selectedOrderCodigo,
          sastreAsignado,
          bastaPantalonCm: Number(bastaPantalonCm),
          cinturaCm: Number(cinturaCm),
          talleSacoCm: Number(talleSacoCm),
          largoMangaCm: Number(largoMangaCm),
          hombroCm: Number(hombroCm),
          instruccionesSastre,
          estado
        });
      } else {
        await onAddRecord({
          orderCodigo: selectedOrderCodigo,
          clienteNombre: order?.clienteNombreCompleto || 'Cliente',
          prendaNombre: order?.items?.[0]?.garmentName || 'Prenda de Gala',
          prendaSku: order?.items?.[0]?.garmentSku || 'SKU-GAL-001',
          sastreAsignado,
          bastaPantalonCm: Number(bastaPantalonCm),
          cinturaCm: Number(cinturaCm),
          talleSacoCm: Number(talleSacoCm),
          largoMangaCm: Number(largoMangaCm),
          hombroCm: Number(hombroCm),
          instruccionesSastre,
          fechaPrueba: new Date().toISOString(),
          estado: 'EN_TALLER_COSTURA'
        });
      }

      setIsModalOpen(false);
      setEditingRecord(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsSavingRecord(false);
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!deleteCandidate || !onDeleteRecord) return;
    setIsDeletingRecord(true);
    try {
      await onDeleteRecord(deleteCandidate);
      setDeleteCandidate(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsDeletingRecord(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
            <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[var(--accent-gold-text)] font-medium">
              Sastrería y Entallado
            </span>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
            Sastrería y Ajustes a Medida
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-xl">
            Ajustes precisos de bastas, silueta, talle y mangas realizados por nuestros sastres antes de cada evento.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Ficha de Ajuste</span>
        </button>
      </div>

      {/* Tailoring Fiche Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {records.map((rec) => (
          <div
            key={rec.id}
            className="editorial-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--accent-gold-text)] px-2 py-0.5 border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-light)] inline-block font-semibold">
                  {rec.orderCodigo}
                </span>
                <h3 className="font-serif-editorial text-xl text-[var(--text-primary)] font-medium mt-2">
                  {rec.clienteNombre}
                </h3>
                <p className="text-xs font-sans-editorial text-[var(--text-secondary)] mt-0.5">
                  {rec.prendaNombre} <span className="font-mono text-[10px] text-[var(--text-tertiary)]">({rec.prendaSku})</span>
                </p>
              </div>

              <span className={`text-[9px] font-mono tracking-widest uppercase px-2.5 py-1 border ${
                rec.estado === 'PENDIENTE_MEDICION'
                  ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/45'
                  : rec.estado === 'EN_TALLER_COSTURA'
                  ? 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/45'
                  : 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/45'
              }`}>
                {rec.estado === 'PENDIENTE_MEDICION' ? 'Por Medir' : rec.estado === 'EN_TALLER_COSTURA' ? 'En Costura' : 'Entalle Listo'}
              </span>
            </div>

            {/* Measurement Grid */}
            <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono tracking-wider uppercase text-[var(--text-secondary)] border-b border-[var(--border-subtle)] pb-2">
                <Ruler className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <span>Especificaciones de Medida (cm)</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                <div className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <span className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block">Basta</span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{rec.bastaPantalonCm || '—'}</span>
                </div>
                <div className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <span className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block">Cintura</span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{rec.cinturaCm || '—'}</span>
                </div>
                <div className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <span className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block">Talle</span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{rec.talleSacoCm || '—'}</span>
                </div>
                <div className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <span className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block">Manga</span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{rec.largoMangaCm || '—'}</span>
                </div>
                <div className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                  <span className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block">Hombro</span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{rec.hombroCm || '—'}</span>
                </div>
              </div>
            </div>

            {/* Master Tailor Notes */}
            <div className="space-y-1.5">
              <span className="text-[9px] font-mono tracking-wider uppercase text-[var(--text-tertiary)]">
                Instrucciones del Maestro Sastre:
              </span>
              <p className="font-serif-editorial italic text-xs text-[var(--text-secondary)] leading-relaxed p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                «{rec.instruccionesSastre}»
              </p>
            </div>

            {/* Action Progression */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] font-sans-editorial text-[var(--text-tertiary)]">
                Responsable: <span className="text-[var(--text-primary)] font-medium">{rec.sastreAsignado}</span>
              </span>

              <div className="flex items-center gap-2">
                {canManageTailoring && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-elevated)]"
                      title="Editar ficha de sastrería (Solo Admin)"
                      aria-label={`Editar ficha ${rec.orderCodigo}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCandidate(rec)}
                      className="p-1.5 border border-[var(--accent-burgundy)]/35 hover:border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/40"
                      title="Eliminar ficha (Solo Admin)"
                      aria-label={`Eliminar ficha ${rec.orderCodigo}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {rec.estado !== 'ENTALLADO_LISTO_ENTREGA' && (
                  <button
                    onClick={async () => {
                      const next = rec.estado === 'PENDIENTE_MEDICION' ? 'EN_TALLER_COSTURA' : 'ENTALLADO_LISTO_ENTREGA';
                      await onUpdateStatus(rec.id, next);
                    }}
                    className="px-3 py-1.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] text-xs font-mono font-medium uppercase tracking-wider flex items-center gap-1.5"
                  >
                    <span>{rec.estado === 'PENDIENTE_MEDICION' ? 'Enviar a Costura' : 'Finalizar Entalle'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* New Tailoring Ticket Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg p-5 sm:p-8 space-y-6 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)]">
                    {editingRecord ? 'Sastrería · Edición Admin' : 'Ficha Técnica de Sastrería'}
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    {editingRecord ? `Editar Ficha ${editingRecord.orderCodigo}` : 'Nueva Ficha de Sastrería'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingRecord(null);
                  }}
                  className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Reserva o Contrato Asociado
                  </label>
                  <select
                    value={selectedOrderCodigo}
                    onChange={(e) => setSelectedOrderCodigo(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.codigoContrato}>
                        {o.codigoContrato} — {o.clienteNombreCompleto} ({o.items?.[0]?.garmentName || 'Prenda'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Maestro Sastre Asignado
                  </label>
                  <input
                    type="text"
                    required
                    value={sastreAsignado}
                    onChange={(e) => setSastreAsignado(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block text-center">Basta (cm)</label>
                    <input
                      type="number"
                      value={bastaPantalonCm}
                      onChange={(e) => setBastaPantalonCm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-center bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block text-center">Cintura</label>
                    <input
                      type="number"
                      value={cinturaCm}
                      onChange={(e) => setCinturaCm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-center bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block text-center">Talle</label>
                    <input
                      type="number"
                      value={talleSacoCm}
                      onChange={(e) => setTalleSacoCm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-center bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block text-center">Manga</label>
                    <input
                      type="number"
                      value={largoMangaCm}
                      onChange={(e) => setLargoMangaCm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-center bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-mono uppercase text-[var(--text-tertiary)] block text-center">Hombro</label>
                    <input
                      type="number"
                      value={hombroCm}
                      onChange={(e) => setHombroCm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 text-center bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Instrucciones Especiales de Entalle
                  </label>
                  <textarea
                    rows={3}
                    value={instruccionesSastre}
                    onChange={(e) => setInstruccionesSastre(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                {editingRecord && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Estado de Ajuste
                    </label>
                    <select
                      value={estado}
                      onChange={(e) => setEstado(e.target.value as TailoringStatus)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="PENDIENTE_MEDICION">Por Medir</option>
                      <option value="EN_TALLER_COSTURA">En Costura</option>
                      <option value="ENTALLADO_LISTO_ENTREGA">Entalle Listo</option>
                    </select>
                  </div>
                )}

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={isSavingRecord}
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingRecord(null);
                    }}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingRecord}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-55"
                  >
                    {isSavingRecord && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingRecord ? 'Guardar Cambios' : 'Emitir Ficha de Entallado'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Tailoring Confirmation Modal */}
      <AnimatePresence>
        {deleteCandidate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-md p-5 sm:p-6 shadow-[var(--shadow-lg)] space-y-4"
            >
              <div className="flex items-start justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-burgundy)] block">
                    Sastrería · Eliminar Ficha
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    ¿Eliminar ficha {deleteCandidate.orderCodigo}?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteCandidate(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar confirmación"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Se eliminará la ficha de medidas de <strong className="text-[var(--text-primary)]">{deleteCandidate.clienteNombre}</strong> ({deleteCandidate.prendaNombre}). Esta acción no afecta el contrato ni el inventario.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeletingRecord}
                  onClick={() => setDeleteCandidate(null)}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingRecord}
                  onClick={() => void handleConfirmDeleteRecord()}
                  className="px-4 py-2 bg-[var(--accent-burgundy)] text-white text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                >
                  {isDeletingRecord && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar Ficha</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
