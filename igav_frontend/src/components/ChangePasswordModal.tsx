'use client';

import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { activatePasswordApi } from '../lib/api';
import { AuthSession } from './Navbar';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: AuthSession | null;
  onSessionUpdated: (updated: AuthSession) => void;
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

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  session,
  onSessionUpdated
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (!currentPassword) {
      toast.error('Ingresa tu contraseña actual.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('La nueva contraseña y su confirmación no coinciden.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await activatePasswordApi(session.token, currentPassword, newPassword);
      const updatedSession: AuthSession = {
        token: data.token,
        email: data.email,
        nombreCompleto: data.nombreCompleto,
        rol: data.rol,
        storeId: data.storeId || session.storeId,
        storeNombre: data.storeNombre || session.storeNombre
      };
      localStorage.setItem('igav_token', updatedSession.token);
      localStorage.setItem('igav_user', JSON.stringify(updatedSession));
      onSessionUpdated(updatedSession);
      toast.success('Tu contraseña se actualizó correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && session && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, transform: 'scale(0.96)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.96)' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="bg-[var(--surface-card)] border border-[var(--border-subtle)] w-full max-w-md p-5 sm:p-7 space-y-5 shadow-[var(--shadow-lg)] relative max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-light)] flex items-center justify-center text-[var(--accent-gold-text)]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-[var(--accent-gold-text)] block">
                    Seguridad de Cuenta
                  </span>
                  <h3 className="font-serif-editorial text-lg text-[var(--text-primary)]">
                    Cambiar Mi Contraseña
                  </h3>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                  Contraseña Actual
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-9 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    aria-label={showPasswords ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
                  >
                    {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                  Nueva Contraseña (mín. 6 caracteres)
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                />
                {newPassword && (
                  <div className="space-y-1 pt-1">
                    <div className="w-full h-1 bg-[var(--border-subtle)] overflow-hidden">
                      <div className={`h-full transition-all duration-300 ${strength.colorClass}`} style={{ width: `${strength.percent}%` }} />
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">
                      Seguridad: {strength.label}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)]">
                  Confirmar Nueva Contraseña
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent-gold)]"
                />
              </div>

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
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-sans-editorial font-semibold uppercase tracking-wider disabled:opacity-50"
                >
                  {isSubmitting ? 'Guardando...' : 'Actualizar Contraseña'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
