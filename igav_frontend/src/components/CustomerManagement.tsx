'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  Phone,
  Mail,
  MapPin,
  X,
  ArrowRight,
  Loader2,
  Ruler,
  CheckCircle2,
  Pencil,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Customer, CustomerMeasurements } from '../lib/types';
import { lookupDocumentApi } from '../lib/api';
import { toast } from 'sonner';

interface CustomerManagementProps {
  customers: Customer[];
  canManageCustomers?: boolean;
  onAddCustomer: (customer: Omit<Customer, 'id' | 'totalAlquileres' | 'calificacion' | 'fechaRegistro'>) => Promise<void>;
  onUpdateCustomer?: (customerId: number, data: Partial<Customer>) => Promise<void>;
  onDeleteCustomer?: (customer: Customer) => Promise<void>;
  onSelectCustomerForOrder?: (customer: Customer) => void;
  onSaveMeasurements?: (customerId: number, measurements: CustomerMeasurements) => Promise<void>;
}

export const CustomerManagement: React.FC<CustomerManagementProps> = ({
  customers,
  canManageCustomers = false,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onSelectCustomerForOrder,
  onSaveMeasurements
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Customer | null>(null);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);
  const [activo, setActivo] = useState(true);
  const [editingMeasuresCustomer, setEditingMeasuresCustomer] = useState<Customer | null>(null);
  const [measuresForm, setMeasuresForm] = useState<CustomerMeasurements>({});
  const [isSavingMeasures, setIsSavingMeasures] = useState(false);

  const openMeasurementsModal = (customer: Customer) => {
    setEditingMeasuresCustomer(customer);
    setMeasuresForm({
      bustoCm: customer.medidas?.bustoCm ?? 88,
      cinturaCm: customer.medidas?.cinturaCm ?? 68,
      caderaCm: customer.medidas?.caderaCm ?? 94,
      alturaConTaconCm: customer.medidas?.alturaConTaconCm ?? 170,
      hombroCm: customer.medidas?.hombroCm ?? 42,
      largoMangaCm: customer.medidas?.largoMangaCm ?? 60,
      bastaPantalonCm: customer.medidas?.bastaPantalonCm ?? 102,
      talleSacoCm: customer.medidas?.talleSacoCm ?? 40,
      notasCalce: customer.medidas?.notasCalce ?? ''
    });
  };

  const handleSubmitMeasurements = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeasuresCustomer || !onSaveMeasurements) return;
    setIsSavingMeasures(true);
    try {
      await onSaveMeasurements(editingMeasuresCustomer.id, measuresForm);
      setEditingMeasuresCustomer(null);
    } finally {
      setIsSavingMeasures(false);
    }
  };

  // Form State
  const [tipoDocumento, setTipoDocumento] = useState<'DNI' | 'RUC' | 'PASAPORTE' | 'CARNET_EXTRANJERIA'>('DNI');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [categoriaCliente, setCategoriaCliente] = useState<'VIP' | 'FRECUENTE' | 'REGULAR'>('REGULAR');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupBadge, setLookupBadge] = useState<string | null>(null);
  const lastLookedUpRef = useRef<string>('');

  const handleLookupDocument = async (docType: Customer['tipoDocumento'], docNumber: string) => {
    if (docType !== 'DNI' && docType !== 'RUC') {
      toast.info('La búsqueda automática está disponible para DNI (8 dígitos) y RUC (11 dígitos).');
      return;
    }
    const cleanNum = docNumber.replace(/\D/g, '');
    const requiredLen = docType === 'DNI' ? 8 : 11;
    if (cleanNum.length !== requiredLen) {
      toast.error(`El ${docType} debe tener exactamente ${requiredLen} dígitos.`);
      return;
    }

    lastLookedUpRef.current = `${docType}:${cleanNum}`;
    setIsLookingUp(true);
    setLookupBadge(null);

    try {
      const result = await lookupDocumentApi(docType, cleanNum);
      if (result.nombres) setNombres(result.nombres);
      if (result.apellidos) setApellidos(result.apellidos);
      if (result.direccion) setDireccion(result.direccion);
      if (result.email) setEmail(result.email);
      if (result.telefono) setTelefono(result.telefono);

      if (result.alreadyRegistered) {
        setLookupBadge('Ya registrado');
        toast.warning(`El cliente ${result.nombreCompleto} ya existe en el directorio.`);
      } else {
        const label = docType === 'DNI' ? 'RENIEC' : 'SUNAT';
        setLookupBadge(label);
        toast.success(`Datos encontrados automáticamente (${label}).`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo consultar el documento.';
      toast.info(msg);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleDocumentNumberChange = (value: string) => {
    setNumeroDocumento(value);
    setLookupBadge(null);
    if (tipoDocumento !== 'DNI' && tipoDocumento !== 'RUC') return;
    const digits = value.replace(/\D/g, '');
    const requiredLen = tipoDocumento === 'DNI' ? 8 : 11;
    if (digits.length === requiredLen && lastLookedUpRef.current !== `${tipoDocumento}:${digits}`) {
      void handleLookupDocument(tipoDocumento, digits);
    }
  };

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

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch = c.nombreCompleto.toLowerCase().includes(search.toLowerCase()) ||
                          c.numeroDocumento.includes(search) ||
                          c.email.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === 'ALL' || c.categoriaCliente === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const openCreateModal = () => {
    setEditingCustomer(null);
    setTipoDocumento('DNI');
    setNumeroDocumento('');
    setNombres('');
    setApellidos('');
    setEmail('');
    setTelefono('');
    setDireccion('');
    setCategoriaCliente('REGULAR');
    setActivo(true);
    setLookupBadge(null);
    lastLookedUpRef.current = '';
    setIsModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    if (!canManageCustomers) return;
    setEditingCustomer(customer);
    setTipoDocumento(customer.tipoDocumento || 'DNI');
    setNumeroDocumento(customer.numeroDocumento || '');
    setNombres(customer.nombres || customer.nombreCompleto.split(' ')[0] || '');
    setApellidos(customer.apellidos || customer.nombreCompleto.split(' ').slice(1).join(' ') || '');
    setEmail(customer.email || '');
    setTelefono(customer.telefono || '');
    setDireccion(customer.direccion || '');
    setCategoriaCliente(customer.categoriaCliente || 'REGULAR');
    setActivo(customer.activo !== false);
    setLookupBadge(null);
    setIsModalOpen(true);
  };

  const handleSubmitCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numeroDocumento.trim() || !nombres.trim() || !apellidos.trim()) {
      toast.error('Complete el número de documento y nombres del cliente.');
      return;
    }

    setIsSavingCustomer(true);
    try {
      if (editingCustomer && onUpdateCustomer) {
        await onUpdateCustomer(editingCustomer.id, {
          tipoDocumento,
          numeroDocumento: numeroDocumento.trim(),
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          nombreCompleto: `${nombres.trim()} ${apellidos.trim()}`,
          email: email.trim() || `${nombres.trim().toLowerCase().replace(/\s+/g, '')}@igav.pe`,
          telefono: telefono.trim() || '+51900000000',
          direccion: direccion.trim() || 'Lima, Perú',
          categoriaCliente,
          activo
        });
      } else {
        await onAddCustomer({
          tipoDocumento,
          numeroDocumento: numeroDocumento.trim(),
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          nombreCompleto: `${nombres.trim()} ${apellidos.trim()}`,
          email: email.trim() || `${nombres.trim().toLowerCase().replace(/\s+/g, '')}@igav.pe`,
          telefono: telefono.trim() || '+51 900 000 000',
          direccion: direccion.trim() || 'Lima, Perú',
          categoriaCliente
        });
      }

      setIsModalOpen(false);
      setEditingCustomer(null);
      setNumeroDocumento('');
      setNombres('');
      setApellidos('');
      setEmail('');
      setTelefono('');
      setDireccion('');
      setLookupBadge(null);
      lastLookedUpRef.current = '';
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!deleteCandidate || !onDeleteCustomer) return;
    setIsDeletingCustomer(true);
    try {
      await onDeleteCustomer(deleteCandidate);
      setDeleteCandidate(null);
    } catch {
      // El error ya es notificado por el componente padre
    } finally {
      setIsDeletingCustomer(false);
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
              Directorio de Clientes
            </span>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
            Clientes y Categorías
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-xl">
            Registro de clientes, historial de alquileres, categorización de atención y fichas de medidas.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Nuevo Cliente</span>
        </button>
      </div>

      {/* Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="editorial-card p-5">
          <span className="text-[10px] font-mono tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
            Clientes en Registro
          </span>
          <h3 className="font-serif-editorial text-3xl text-[var(--text-primary)] font-light mt-1">
            {customers.length}
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial mt-1">
            Directorio activo de la tienda
          </p>
        </div>

        <div className="editorial-card p-5">
          <span className="text-[10px] font-mono tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
            Clientes VIP y Frecuentes
          </span>
          <h3 className="font-serif-editorial text-3xl text-[var(--accent-gold-text)] font-light mt-1">
            {customers.filter(c => c.categoriaCliente === 'VIP' || c.categoriaCliente === 'FRECUENTE').length}
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial mt-1">
            Atención prioritaria y ajustes incluidos
          </p>
        </div>

        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] p-5 hover:border-[var(--accent-sage)] transition-colors">
          <span className="text-[10px] font-mono tracking-[0.18em] uppercase text-[var(--text-tertiary)] block">
            Con Alquileres Realizados
          </span>
          <h3 className="font-serif-editorial text-3xl text-[var(--accent-sage)] font-light mt-1">
            {customers.filter(c => c.totalAlquileres > 0).length}
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)] font-sans-editorial mt-1">
            Historial de alquileres verificado
          </p>
        </div>
      </div>

      {/* Search and Category Filter */}
      <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nombre, documento o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] transition-colors"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: 'Todos' },
            { id: 'VIP', label: 'Clientes VIP' },
            { id: 'FRECUENTE', label: 'Frecuentes' },
            { id: 'REGULAR', label: 'Regulares' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-mono tracking-wider uppercase shrink-0 border ${
                categoryFilter === tab.id
                  ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-transparent hover:border-[var(--border-subtle)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCustomers.map((customer) => {
          const initials = customer.nombreCompleto
            .split(' ')
            .map(n => n[0])
            .slice(0, 2)
            .join('');

          return (
            <div
              key={customer.id}
              className="editorial-card p-5 flex flex-col justify-between group space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-light)] flex items-center justify-center font-serif-editorial text-sm font-semibold text-[var(--accent-gold-text)] tracking-wider">
                      {initials}
                    </div>
                    <div>
                      <h4 className="font-serif-editorial text-base text-[var(--text-primary)] font-medium group-hover:text-[var(--accent-gold-text)] transition-colors">
                        {customer.nombreCompleto}
                      </h4>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider">
                        {customer.tipoDocumento}: {customer.numeroDocumento}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-[9px] font-mono tracking-widest uppercase px-2 py-0.5 border ${
                      customer.categoriaCliente === 'VIP'
                        ? 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/45'
                        : customer.categoriaCliente === 'FRECUENTE'
                        ? 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/40'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}>
                      {customer.categoriaCliente === 'VIP' ? 'Cliente VIP' : customer.categoriaCliente === 'FRECUENTE' ? 'Frecuente' : 'Regular'}
                    </span>
                    {customer.activo === false && (
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 border border-[var(--accent-burgundy)]/45 bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)]">
                        Inactivo
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs font-sans-editorial text-[var(--text-secondary)]">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span className="truncate">{customer.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span>{customer.telefono}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span className="truncate">{customer.direccion || 'Lima, Perú'}</span>
                  </div>
                </div>
              </div>

              {/* Bottom Meta & Actions */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                {customer.medidas && (
                  <div className="px-2 py-1 bg-[var(--accent-sage-light)]/50 border border-[var(--accent-sage)]/35 text-[10px] font-mono text-[var(--accent-sage)] flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Medidas guardadas</span>
                    </span>
                    <span>
                      B:{customer.medidas.bustoCm || '-'} · C:{customer.medidas.cinturaCm || '-'} · Cad:{customer.medidas.caderaCm || '-'}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                    {customer.totalAlquileres} alquileres
                  </span>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {canManageCustomers && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          className="p-1.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] bg-[var(--surface-elevated)]"
                          title="Editar cliente (Solo Admin)"
                          aria-label={`Editar ${customer.nombreCompleto}`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteCandidate(customer)}
                          className="p-1.5 border border-[var(--accent-burgundy)]/35 hover:border-[var(--accent-burgundy)] text-[var(--accent-burgundy)] bg-[var(--accent-burgundy-light)]/40"
                          title="Eliminar o inactivar cliente (Solo Admin)"
                          aria-label={`Eliminar ${customer.nombreCompleto}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}

                    {onSaveMeasurements && (
                      <button
                        type="button"
                        onClick={() => openMeasurementsModal(customer)}
                        className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] flex items-center gap-1"
                      >
                        <Ruler className="w-3 h-3" />
                        <span>Medidas</span>
                      </button>
                    )}

                    {onSelectCustomerForOrder && (
                      <button
                        onClick={() => onSelectCustomerForOrder(customer)}
                        className="text-xs font-mono uppercase tracking-wider text-[var(--accent-gold-text)] hover:underline font-medium flex items-center gap-1"
                      >
                        <span>Reservar</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* New Customer Modal */}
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
                    {editingCustomer ? 'Edición de Cliente · Admin' : 'Registro en Directorio'}
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    {editingCustomer ? `Editar ${editingCustomer.nombreCompleto}` : 'Ficha de Nuevo Cliente'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingCustomer(null);
                  }}
                  className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitCustomer} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Tipo Documento
                    </label>
                    <select
                      value={tipoDocumento}
                      onChange={(e) => setTipoDocumento(e.target.value as Customer['tipoDocumento'])}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="DNI">DNI (Perú)</option>
                      <option value="PASAPORTE">Pasaporte</option>
                      <option value="CARNET_EXTRANJERIA">Carnet de Extranjería</option>
                      <option value="RUC">RUC</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                        Número Documento
                      </label>
                      {lookupBadge && (
                        <span className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/40">
                          {lookupBadge}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        inputMode={tipoDocumento === 'DNI' || tipoDocumento === 'RUC' ? 'numeric' : 'text'}
                        required
                        placeholder={tipoDocumento === 'RUC' ? '20601234567' : '78901234'}
                        value={numeroDocumento}
                        onChange={(e) => handleDocumentNumberChange(e.target.value)}
                        className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                      {(tipoDocumento === 'DNI' || tipoDocumento === 'RUC') && (
                        <button
                          type="button"
                          disabled={isLookingUp}
                          onClick={() => void handleLookupDocument(tipoDocumento, numeroDocumento)}
                          className="px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[10px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] flex items-center gap-1 shrink-0 disabled:opacity-50"
                          title={`Buscar en ${tipoDocumento === 'DNI' ? 'RENIEC' : 'SUNAT'}`}
                        >
                          {isLookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                          <span>Buscar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Nombres {tipoDocumento === 'RUC' ? '/ Razón Social' : ''}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Constanza"
                      value={nombres}
                      onChange={(e) => setNombres(e.target.value)}
                      className={`w-full px-3 py-2 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] ${isLookingUp ? 'skeleton-shimmer' : 'bg-[var(--surface-elevated)]'}`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Apellidos
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="De Almenara"
                      value={apellidos}
                      onChange={(e) => setApellidos(e.target.value)}
                      className={`w-full px-3 py-2 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] ${isLookingUp ? 'skeleton-shimmer' : 'bg-[var(--surface-elevated)]'}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Teléfono Móvil
                    </label>
                    <input
                      type="text"
                      placeholder="+51 987 654 321"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Categoría de Cliente
                    </label>
                    <select
                      value={categoriaCliente}
                      onChange={(e) => setCategoriaCliente(e.target.value as Customer['categoriaCliente'])}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="REGULAR">Cliente Regular</option>
                      <option value="FRECUENTE">Cliente Frecuente</option>
                      <option value="VIP">Cliente VIP</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    placeholder="cliente@igav.pe"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Dirección Residencial
                  </label>
                  <input
                    type="text"
                    placeholder="Av. Los Eucaliptos 450, San Isidro"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                {editingCustomer && (
                  <label className="flex items-center gap-2 text-xs font-mono text-[var(--text-primary)] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={activo}
                      onChange={(e) => setActivo(e.target.checked)}
                      className="accent-[var(--accent-gold)]"
                    />
                    <span>Cliente activo en el directorio</span>
                  </label>
                )}

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={isSavingCustomer}
                    onClick={() => {
                      setIsModalOpen(false);
                      setEditingCustomer(null);
                    }}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingCustomer}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider flex items-center gap-1.5 disabled:opacity-55"
                  >
                    {isSavingCustomer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingCustomer ? 'Guardar Cambios' : 'Guardar Cliente'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Customer Historical Measurements Modal */}
      <AnimatePresence>
        {editingMeasuresCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg p-5 sm:p-6 space-y-5 shadow-[var(--shadow-lg)] max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div>
                  <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Perfil Histórico de Medidas</span>
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    {editingMeasuresCustomer.nombreCompleto}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMeasuresCustomer(null)}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitMeasurements} className="space-y-4 text-xs font-mono">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Busto (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.bustoCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, bustoCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Cintura (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.cinturaCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, cinturaCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Cadera (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.caderaCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, caderaCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Alt.+Tacón</label>
                    <input
                      type="number"
                      value={measuresForm.alturaConTaconCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, alturaConTaconCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Hombro (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.hombroCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, hombroCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Manga (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.largoMangaCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, largoMangaCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Basta (cm)</label>
                    <input
                      type="number"
                      value={measuresForm.bastaPantalonCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, bastaPantalonCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">Talle Saco</label>
                    <input
                      type="number"
                      value={measuresForm.talleSacoCm ?? ''}
                      onChange={(e) => setMeasuresForm((p) => ({ ...p, talleSacoCm: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-center"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] uppercase text-[var(--text-secondary)] mb-1">
                    Notas de calce y sastrería
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Prefiere bastas holgadas, ajuste en cintura..."
                    value={measuresForm.notasCalce ?? ''}
                    onChange={(e) => setMeasuresForm((p) => ({ ...p, notasCalce: e.target.value }))}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-sans-editorial"
                  />
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMeasuresCustomer(null)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-[var(--text-secondary)] text-xs uppercase"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingMeasures}
                    className="px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-semibold uppercase"
                  >
                    {isSavingMeasures ? 'Guardando...' : 'Guardar Ficha'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete / Deactivate Customer Confirmation Modal */}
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
                    Directorio · Eliminar Cliente
                  </span>
                  <h3 className="font-serif-editorial text-xl italic text-[var(--text-primary)] mt-0.5">
                    ¿Eliminar a {deleteCandidate.nombreCompleto}?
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
                Si el cliente no tiene contratos ni reservas asociadas se eliminará del directorio; si ya registra historial, pasará a estado <strong>Inactivo</strong> para preservar los contratos emitidos.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeletingCustomer}
                  onClick={() => setDeleteCandidate(null)}
                  className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeletingCustomer}
                  onClick={() => void handleConfirmDeleteCustomer()}
                  className="px-4 py-2 bg-[var(--accent-burgundy)] text-white text-xs font-mono font-semibold uppercase flex items-center gap-1.5 disabled:opacity-55"
                >
                  {isDeletingCustomer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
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
