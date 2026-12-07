'use client';

import React, { useState, useEffect } from 'react';
import { MapPin, Phone, CheckCircle2, Plus, X, Pencil, Trash2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Store } from '../lib/types';
import { toast } from 'sonner';

interface StoreManagementProps {
  stores: Store[];
  activeStoreId: number;
  canManageStores?: boolean;
  onSelectActiveStore: (storeId: number) => void;
  onAddStore: (store: Omit<Store, 'id'>) => Promise<void>;
  onUpdateStore?: (storeId: number, data: Partial<Store>) => Promise<void>;
  onDeleteStore?: (store: Store) => Promise<void>;
}

export const StoreManagement: React.FC<StoreManagementProps> = ({
  stores,
  activeStoreId,
  canManageStores = false,
  onSelectActiveStore,
  onAddStore,
  onUpdateStore,
  onDeleteStore
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Store | null>(null);
  const [isSavingStore, setIsSavingStore] = useState(false);
  const [isDeletingStore, setIsDeletingStore] = useState(false);
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [ciudad, setCiudad] = useState('Lima');
  const [activo, setActivo] = useState(true);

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
    setEditingStore(null);
    setNombre('');
    setDireccion('');
    setTelefono('');
    setCiudad('Lima');
    setActivo(true);
    setIsModalOpen(true);
  };

  const openEditModal = (store: Store) => {
    if (!canManageStores) return;
    setEditingStore(store);
    setNombre(store.nombre || '');
    setDireccion(store.direccion || '');
    setTelefono(store.telefono || '');
    setCiudad(store.ciudad || 'Lima');
    setActivo(store.activo !== false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !direccion.trim()) {
      toast.error('Ingrese el nombre y la dirección de la tienda.');
      return;
    }

    setIsSavingStore(true);
    try {
      if (editingStore && onUpdateStore) {
        await onUpdateStore(editingStore.id, {
          nombre: nombre.trim(),
          direccion: direccion.trim(),
          telefono: telefono.trim() || '+5114200000',
          ciudad: ciudad.trim() || 'Lima',
          activo
        });
      } else {
        const tenantCode = `TENANT-00${stores.length + 1}-${nombre.trim().toUpperCase().replace(/\s+/g, '-').slice(0, 10)}`;
        await onAddStore({
          codigoTenant: tenantCode,
          nombre: nombre.trim(),
          direccion: direccion.trim(),
          telefono: telefono.trim() || '+51 1 420 0000',
          ciudad: ciudad.trim() || 'Lima',
          esSedePrincipal: false
        });
      }

      setIsModalOpen(false);
      setEditingStore(null);
      setNombre('');
      setDireccion('');
      setTelefono('');
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsSavingStore(false);
    }
  };

  const handleConfirmDeleteStore = async () => {
    if (!deleteCandidate || !onDeleteStore) return;
    setIsDeletingStore(true);
    try {
      await onDeleteStore(deleteCandidate);
      setDeleteCandidate(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsDeletingStore(false);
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
              Red de Tiendas y Sedes
            </span>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
            Tiendas y Sedes
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-xl">
            Control independiente de inventarios y alquileres por tienda. Gestión de sedes en San Isidro, Miraflores y nuevas sucursales.
          </p>
        </div>

        {canManageStores && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Nueva Sede</span>
          </button>
        )}
      </div>

      {/* Stores Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {stores.map((store) => {
          const isActive = store.id === activeStoreId;

          return (
            <div
              key={store.id}
              className={`bg-[var(--surface-card)] border p-6 transition-[border-color,box-shadow] duration-200 space-y-4 flex flex-col justify-between ${
                isActive
                  ? 'border-[var(--accent-gold)] shadow-[var(--shadow-md)]'
                  : 'border-[var(--border-subtle)] shadow-[var(--shadow-sm)] hover:border-[var(--accent-gold)]/70'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-tertiary)]">
                        {store.codigoTenant}
                      </span>
                      {store.esSedePrincipal && (
                        <span className="text-[9px] font-mono uppercase tracking-widest px-2 py-0.5 border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] font-medium">
                          Sede Principal
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif-editorial text-xl text-[var(--text-primary)] font-medium mt-1">
                      {store.nombre}
                    </h3>
                  </div>

                  {isActive ? (
                    <span className="text-[10px] font-mono tracking-wider uppercase px-2.5 py-1 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/45 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Sede Activa</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        onSelectActiveStore(store.id);
                        toast.info(`Cambiaste a la sede: ${store.nombre}`);
                      }}
                      className="text-xs font-mono tracking-wider uppercase px-3 py-1 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                    >
                      Seleccionar
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs font-sans-editorial text-[var(--text-secondary)]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span>{store.direccion}, {store.ciudad}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span>{store.telefono}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-tertiary)]">
                <div className="flex items-center gap-2">
                  <span>{store.ciudad}</span>
                  {store.activo === false && (
                    <span className="px-1.5 py-0.5 text-[9px] uppercase border border-[var(--accent-burgundy)]/45 bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)]">
                      Inactiva
                    </span>
                  )}
                </div>
                {canManageStores ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(store)}
                      className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-elevated)]"
                      title="Editar sede"
                      aria-label={`Editar ${store.nombre}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {!store.esSedePrincipal && (
                      <button
                        type="button"
                        onClick={() => setDeleteCandidate(store)}
                        className="p-1.5 border border-[var(--accent-burgundy)]/35 hover:border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/40"
                        title="Eliminar o desactivar sede"
                        aria-label={`Eliminar ${store.nombre}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  <span>Catálogo aislado</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* New Store Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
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
                    {editingStore ? 'Administración de Sedes' : 'Expansión de Red'}
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    {editingStore ? `Editar ${editingStore.nombre}` : 'Registro de Nueva Sede'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingStore(null);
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
                    Nombre de la Tienda o Sede
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Tienda Chacarilla"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Dirección
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Calle Monterrey 320, Surco"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Teléfono
                    </label>
                    <input
                      type="text"
                      placeholder="+51 1 450 9900"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Ciudad
                    </label>
                    <input
                      type="text"
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                {editingStore && !editingStore.esSedePrincipal && (
                  <label className="flex items-center gap-2 text-xs font-mono text-[var(--text-primary)] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={activo}
                      onChange={(e) => setActivo(e.target.checked)}
                      className="accent-[var(--accent-gold)]"
                    />
                    <span>Sede operativa (activa)</span>
                  </label>
                )}

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={isSavingStore}
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingStore(null);
                    }}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingStore}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-55"
                  >
                    {isSavingStore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingStore ? 'Guardar Cambios' : 'Guardar Sede'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete / Deactivate Store Confirmation Modal */}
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
                    Red de Sedes · Eliminar
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    ¿Eliminar {deleteCandidate.nombre}?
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
                Si la sede no tiene inventario, usuarios ni contratos registrados se eliminará definitivamente; si tiene registros operativos, se marcará como <strong>Inactiva</strong>.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeletingStore}
                  onClick={() => setDeleteCandidate(null)}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingStore}
                  onClick={() => void handleConfirmDeleteStore()}
                  className="px-4 py-2 bg-[var(--accent-burgundy)] text-white text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                >
                  {isDeletingStore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirmar</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
