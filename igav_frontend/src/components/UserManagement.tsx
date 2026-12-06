'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Mail, Building2, Plus, X, Crown, Clock, Eye, EyeOff, KeyRound, Search, Pencil } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, UserRole, Store, CreateUserInput } from '../lib/types';
import { formatRole } from '../lib/formatters';
import { toast } from 'sonner';

interface UserManagementProps {
  users: User[];
  stores: Store[];
  onAddUser: (user: CreateUserInput) => Promise<void>;
  onUpdateUser: (userId: number, data: { username: string; nombreCompleto: string; email: string; rol: UserRole; storeId: number }) => Promise<void>;
  onResetUserPassword: (userId: number, newPassword: string, requirePasswordChange: boolean) => Promise<void>;
  onToggleUserStatus: (userId: number) => Promise<void>;
}

function getPasswordStrength(pwd: string): { label: string; percent: number; colorClass: string } {
  if (!pwd) return { label: 'Sin contraseña', percent: 0, colorClass: 'bg-[var(--border-subtle)]' };
  let score = 0;
  if (pwd.length >= 6) score += 1;
  if (pwd.length >= 10) score += 1;
  if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { label: 'Débil', percent: 30, colorClass: 'bg-[var(--accent-burgundy)]' };
  if (score <= 2) return { label: 'Media', percent: 65, colorClass: 'bg-[var(--accent-gold)]' };
  return { label: 'Fuerte', percent: 100, colorClass: 'bg-[var(--accent-sage)]' };
}

export const UserManagement: React.FC<UserManagementProps> = ({
  users,
  stores,
  onAddUser,
  onUpdateUser,
  onResetUserPassword,
  onToggleUserStatus
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ADMIN' | 'SALES' | 'LAUNDRY' | 'PENDING'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState('');
  const [rol, setRol] = useState<UserRole>('VENDEDOR');
  const [storeId, setStoreId] = useState<number>(stores[0]?.id || 1);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [requirePasswordChange, setRequirePasswordChange] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit User modal state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRol, setEditRol] = useState<UserRole>('VENDEDOR');
  const [editStoreId, setEditStoreId] = useState<number>(1);

  // Reset Password modal state
  const [resetUserTarget, setResetUserTarget] = useState<User | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetRequireChange, setResetRequireChange] = useState(true);

  const anyModalOpen = isModalOpen || !!editingUser || !!resetUserTarget;

  useEffect(() => {
    if (!anyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
        setEditingUser(null);
        setResetUserTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [anyModalOpen]);

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q
      || u.nombreCompleto.toLowerCase().includes(q)
      || u.username.toLowerCase().includes(q)
      || u.email.toLowerCase().includes(q);
    const matchesFilter =
      roleFilter === 'ALL'
      || (roleFilter === 'ADMIN' && u.rol.includes('ADMIN'))
      || (roleFilter === 'SALES' && u.rol === 'VENDEDOR')
      || (roleFilter === 'LAUNDRY' && u.rol.includes('TINTORERIA'))
      || (roleFilter === 'PENDING' && Boolean(u.mustChangePassword));
    return matchesSearch && matchesFilter;
  });

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setEditNombre(u.nombreCompleto);
    setEditUsername(u.username);
    setEditEmail(u.email);
    setEditRol(u.rol);
    setEditStoreId(u.storeId || stores[0]?.id || 1);
  };

  const openResetModal = (u: User) => {
    setResetUserTarget(u);
    setResetPassword('');
    setResetConfirmPassword('');
    setShowResetPassword(false);
    setResetRequireChange(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editNombre.trim() || !editUsername.trim() || !editEmail.trim()) {
      toast.error('Complete el nombre, usuario y correo electrónico.');
      return;
    }
    setIsSubmitting(true);
    try {
      await onUpdateUser(editingUser.id, {
        username: editUsername.trim(),
        nombreCompleto: editNombre.trim(),
        email: editEmail.trim(),
        rol: editRol,
        storeId: Number(editStoreId)
      });
      setEditingUser(null);
    } catch {
      // El toast de error ya es mostrado por el controlador padre
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUserTarget) return;
    if (resetPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }
    setIsSubmitting(true);
    try {
      await onResetUserPassword(resetUserTarget.id, resetPassword, resetRequireChange);
      setResetUserTarget(null);
      setResetPassword('');
      setResetConfirmPassword('');
    } catch {
      // El toast de error ya es mostrado por el controlador padre
    } finally {
      setIsSubmitting(false);
    }
  };

  const createStrength = getPasswordStrength(password);
  const resetStrength = getPasswordStrength(resetPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !nombreCompleto || !email) {
      toast.error('Complete el usuario, nombre completo y correo.');
      return;
    }
    if (password.length < 6) {
      toast.error('La contraseña inicial debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }

    const assignedStore = stores.find((s) => s.id === Number(storeId));

    setIsSubmitting(true);
    try {
      await onAddUser({
        username,
        nombreCompleto,
        email,
        rol,
        storeId: Number(storeId),
        storeNombre: assignedStore?.nombre || 'Sede Principal',
        activo: true,
        mustChangePassword: requirePasswordChange,
        password,
        requirePasswordChange
      });

      setIsModalOpen(false);
      setUsername('');
      setNombreCompleto('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setRequirePasswordChange(true);
    } catch {
      // El toast de error ya es mostrado por el controlador padre
    } finally {
      setIsSubmitting(false);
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
              Equipo de Tienda y Administración
            </span>
          </div>
          <h2 className="font-serif-editorial text-2xl sm:text-3xl text-[var(--text-primary)] font-light">
            Usuarios, Personal y Roles
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-sans-editorial max-w-xl">
            Control de accesos y cuentas del sistema. Asignación de administradores, asesores de tienda, sastres y encargados de lavandería.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase shadow-[var(--shadow-sm)] flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Nuevo Usuario</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, @usuario o correo..."
            className="w-full pl-9 pr-4 py-2 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL', label: 'Todos' },
            { id: 'ADMIN', label: 'Administración' },
            { id: 'SALES', label: 'Ventas' },
            { id: 'LAUNDRY', label: 'Lavandería' },
            { id: 'PENDING', label: 'Pendiente activación' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id as typeof roleFilter)}
              className={`px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider border transition-colors ${
                roleFilter === tab.id
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] font-semibold'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Staff Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.map((user) => {
          const isDirector = user.rol.includes('ADMIN');
          const isCraft = user.rol.includes('TINTORERIA');

          return (
            <div
              key={user.id}
              className="editorial-card p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--accent-gold-text)]">
                      {isDirector ? <Crown className="w-4 h-4" /> : isCraft ? <Clock className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="font-serif-editorial text-base text-[var(--text-primary)] font-medium">
                        {user.nombreCompleto}
                      </h4>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        @{user.username}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className={`text-[9px] font-mono tracking-widest uppercase px-2 py-0.5 border ${
                      user.activo
                        ? 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/45'
                        : 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/45'
                    }`}>
                      {user.activo ? 'Activo' : 'Pausado'}
                    </span>
                    {user.mustChangePassword && (
                      <span className="text-[8px] font-mono tracking-wider uppercase px-1.5 py-0.5 bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/40">
                        Pendiente activación
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs font-sans-editorial text-[var(--text-secondary)]">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                    <span className="truncate">{user.storeNombre || 'Sede Principal'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono tracking-wider uppercase text-[var(--accent-gold-text)] font-medium truncate">
                  {formatRole(user.rol)}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(user)}
                    className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-0.5 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex items-center gap-1"
                    title="Editar usuario y rol"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openResetModal(user)}
                    className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-gold-text)] hover:bg-[var(--accent-gold-light)] px-2 py-0.5 border border-[var(--accent-gold)]/40 flex items-center gap-1"
                    title="Cambiar o restablecer contraseña"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>Clave</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleUserStatus(user.id)}
                    className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-0.5 border border-transparent hover:border-[var(--border-subtle)]"
                  >
                    {user.activo ? 'Suspender' : 'Activar'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* New User Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg p-5 sm:p-7 space-y-6 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)]">
                    Registro de Personal
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    Nuevo Usuario del Sistema
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Sofía Mendoza"
                    value={nombreCompleto}
                    onChange={(e) => setNombreCompleto(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Nombre de Usuario
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="sofia.mendoza"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Rol en el Sistema
                    </label>
                    <select
                      value={rol}
                      onChange={(e) => setRol(e.target.value as User['rol'])}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="SUPER_ADMIN">Administrador General</option>
                      <option value="ADMIN_SAAS">Administración Central</option>
                      <option value="ADMIN_TIENDA">Administrador de Tienda</option>
                      <option value="VENDEDOR">Asesor de Ventas</option>
                      <option value="ENCARGADO_TINTORERIA">Encargado de Lavandería</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="sofia@igav.pe"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Sede Asignada
                    </label>
                    <select
                      value={storeId}
                      onChange={(e) => setStoreId(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>{s.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] flex items-center gap-1">
                      <KeyRound className="w-3 h-3" />
                      <span>Contraseña Inicial</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Mín. 6 caracteres"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-3 pr-8 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                        aria-label={showPassword ? 'Ocultar' : 'Mostrar'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Confirmar Contraseña
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Repetir contraseña"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>
                </div>

                {password && (
                  <div className="space-y-1">
                    <div className="w-full h-1 bg-[var(--border-subtle)] overflow-hidden">
                      <div className={`h-full transition-all duration-300 ${createStrength.colorClass}`} style={{ width: `${createStrength.percent}%` }} />
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">
                      Seguridad de clave: {createStrength.label}
                    </span>
                  </div>
                )}

                <label className="flex items-start gap-2.5 p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requirePasswordChange}
                    onChange={(e) => setRequirePasswordChange(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-gold)]"
                  />
                  <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Exigir cambio de contraseña en el primer ingreso (activación de cuenta).
                  </span>
                </label>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider disabled:opacity-50"
                  >
                    {isSubmitting ? 'Guardando...' : 'Crear Usuario'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit User Modal */}
      <AnimatePresence>
        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-lg p-5 sm:p-7 space-y-6 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)]">
                    Maestro de Usuarios
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    Editar Perfil de Usuario
                  </h3>
                </div>
                <button
                  onClick={() => setEditingUser(null)}
                  className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Nombre de Usuario
                    </label>
                    <input
                      type="text"
                      required
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Rol en el Sistema
                    </label>
                    <select
                      value={editRol}
                      onChange={(e) => setEditRol(e.target.value as UserRole)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      <option value="SUPER_ADMIN">Administrador General</option>
                      <option value="ADMIN_SAAS">Administración Central</option>
                      <option value="ADMIN_TIENDA">Administrador de Tienda</option>
                      <option value="VENDEDOR">Asesor de Ventas</option>
                      <option value="ENCARGADO_TINTORERIA">Encargado de Lavandería</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                      Sede Asignada
                    </label>
                    <select
                      value={editStoreId}
                      onChange={(e) => setEditStoreId(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                    >
                      {stores.map((s) => (
                        <option key={s.id} value={s.id}>{s.nombre}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider disabled:opacity-50"
                  >
                    {isSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset User Password Modal */}
      <AnimatePresence>
        {resetUserTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, transform: 'scale(0.96)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.96)' }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-md p-5 sm:p-7 space-y-5 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
                <div className="space-y-1">
                  <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)]">
                    Restablecer Contraseña
                  </span>
                  <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                    {resetUserTarget.nombreCompleto}
                  </h3>
                </div>
                <button
                  onClick={() => setResetUserTarget(null)}
                  className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Nueva Contraseña (mín. 6 caracteres)
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 pr-8 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                      aria-label={showResetPassword ? 'Ocultar' : 'Mostrar'}
                    >
                      {showResetPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {resetPassword && (
                    <div className="space-y-1 pt-1">
                      <div className="w-full h-1 bg-[var(--border-subtle)] overflow-hidden">
                        <div className={`h-full transition-all duration-300 ${resetStrength.colorClass}`} style={{ width: `${resetStrength.percent}%` }} />
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">
                        Seguridad: {resetStrength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                    Confirmar Nueva Contraseña
                  </label>
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetRequireChange}
                    onChange={(e) => setResetRequireChange(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent-gold)]"
                  />
                  <span className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Exigir cambio de contraseña en el próximo ingreso.
                  </span>
                </label>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setResetUserTarget(null)}
                    className="px-4 py-2 border border-[var(--border-subtle)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider disabled:opacity-50"
                  >
                    {isSubmitting ? 'Actualizando...' : 'Actualizar Contraseña'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
