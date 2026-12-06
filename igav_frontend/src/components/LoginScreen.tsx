'use client';

import React, { useState, useSyncExternalStore } from 'react';
import {
  User as UserIcon,
  KeyRound,
  LogIn,
  Eye,
  EyeOff,
  Sun,
  Moon
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';
import { API_BASE, activatePasswordApi } from '../lib/api';

export interface AuthSession {
  token: string;
  email: string;
  nombreCompleto: string;
  rol: string;
  storeId: number;
  storeNombre: string;
}

interface LoginScreenProps {
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [username, setUsername] = useState('admin.saas@igav.pe');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingActivation, setPendingActivation] = useState<{
    token: string;
    email: string;
    nombreCompleto: string;
    rol: string;
    storeId: number;
    storeNombre: string;
    currentPassword: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleQuickFill = (user: string, pass: string, roleName: string) => {
    setUsername(user);
    setPassword(pass);
    toast.info(`Credenciales cargadas: ${roleName}`);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Ingrese su usuario o correo y contraseña.');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        const data = await response.json();
        const session: AuthSession = {
          token: data.token,
          email: data.email,
          nombreCompleto: data.nombreCompleto,
          rol: data.rol,
          storeId: data.storeId || 1,
          storeNombre: data.storeNombre || 'Sede Central San Isidro'
        };

        if (data.mustChangePassword) {
          setPendingActivation({ ...session, currentPassword: password });
          toast.info('Primer ingreso detectado. Crea una nueva contraseña para activar tu cuenta.');
          return;
        }

        localStorage.setItem('igav_token', session.token);
        localStorage.setItem('igav_user', JSON.stringify(session));
        onLoginSuccess(session);
        toast.success(`Bienvenido/a, ${session.nombreCompleto}`, {
          description: `Sesión iniciada correctamente`
        });
        return;
      } else {
        const errData = await response.json().catch(() => ({}));
        toast.error(errData.message || 'Usuario o contraseña incorrectos.');
      }
    } catch {
      toast.error('No se pudo conectar con el servidor de autenticación.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingActivation) return;
    if (newPassword.length < 6) {
      toast.error('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await activatePasswordApi(
        pendingActivation.token,
        pendingActivation.currentPassword,
        newPassword
      );
      const session: AuthSession = {
        token: data.token,
        email: data.email,
        nombreCompleto: data.nombreCompleto,
        rol: data.rol,
        storeId: data.storeId || 1,
        storeNombre: data.storeNombre || 'Sede Central San Isidro'
      };
      localStorage.setItem('igav_token', session.token);
      localStorage.setItem('igav_user', JSON.stringify(session));
      setPendingActivation(null);
      setNewPassword('');
      setConfirmNewPassword('');
      onLoginSuccess(session);
      toast.success('Cuenta activada correctamente. ¡Bienvenido/a!');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo activar la cuenta.';
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-main)] text-[var(--text-primary)] relative overflow-hidden px-4 py-12 transition-[background-color,color] duration-200">
      {/* Selector de Atmósfera Día / Noche en Esquina Superior */}
      {mounted && (
        <div className="absolute top-5 right-5 z-20">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="h-9 px-3 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] shadow-[var(--shadow-sm)] flex items-center gap-2 text-[11px] font-mono text-[var(--text-primary)]"
            title={theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <span>Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                <span>Modo Oscuro</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Subtle Warm Atmospheric Glow */}
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-[var(--accent-gold)]/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-[var(--accent-burgundy-solid)]/10 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, transform: 'translateY(12px)' }}
        animate={{ opacity: 1, transform: 'translateY(0px)' }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="w-full max-w-md relative z-10 space-y-8"
      >
        {/* Brand Emblem */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 border border-[var(--accent-gold)] bg-[var(--surface-card)] text-[var(--accent-gold-text)] font-cinzel text-xl font-bold tracking-widest shadow-[var(--shadow-sm)]">
            IG
          </div>

          <div className="space-y-1">
            <span className="text-[9px] font-mono tracking-[0.28em] uppercase text-[var(--accent-gold-text)] block">
              I.G.A.V. — Lima, Perú
            </span>
            <h1 className="font-serif-editorial text-3xl sm:text-4xl text-[var(--text-primary)] font-light tracking-tight">
              Sistema de <span className="italic text-[var(--accent-gold-text)]">Alquiler</span>
            </h1>
            <p className="text-xs text-[var(--text-secondary)] font-sans-editorial">
              Gestión integral de vestidos de gala, ternos, sastrería y lavandería
            </p>
          </div>
        </div>

        {/* Login Box */}
        <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 space-y-6 shadow-[var(--shadow-lg)]">
          {pendingActivation ? (
            <form onSubmit={handleActivateAccount} className="space-y-4">
              <div className="space-y-1 pb-2 border-b border-[var(--border-subtle)]">
                <span className="text-[9px] font-mono tracking-widest uppercase text-[var(--accent-gold-text)] block">
                  Activación de Cuenta — Primer Ingreso
                </span>
                <h2 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                  Hola, {pendingActivation.nombreCompleto}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Por seguridad, cambia tu contraseña temporal por una contraseña personal para activar tu acceso.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block">
                  Nueva Contraseña (mínimo 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block">
                  Confirmar Nueva Contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingActivation(null);
                    setNewPassword('');
                    setConfirmNewPassword('');
                  }}
                  className="px-4 py-2.5 border border-[var(--border-subtle)] text-xs font-mono uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Volver
                </button>
                <button
                  disabled={isLoading}
                  type="submit"
                  className="flex-1 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase disabled:opacity-50"
                >
                  {isLoading ? 'Activando...' : 'Activar Cuenta e Ingresar'}
                </button>
              </div>
            </form>
          ) : (
            <>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block">
                    Usuario o Correo Electrónico
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="usuario@igav.pe"
                      className="w-full pl-9 pr-4 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] transition-colors font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block">
                    Contraseña
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] transition-colors font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  disabled={isLoading}
                  type="submit"
                  className="w-full py-3 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-wider uppercase flex items-center justify-center gap-2 mt-2 shadow-[var(--shadow-sm)] disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isLoading ? 'Verificando...' : 'Iniciar Sesión'}</span>
                </button>
              </form>

              {/* Quick Demo Access Bar */}
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
                <span className="text-[9px] font-mono tracking-wider uppercase text-[var(--text-tertiary)] block text-center">
                  Acceso Rápido de Demostración
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickFill('admin.saas@igav.pe', 'admin123', 'Administrador')}
                    className="p-2 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] bg-[var(--surface-elevated)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-center"
                  >
                    Administrador
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickFill('gabriel.vendedor@igav.pe', 'admin123', 'Asesor')}
                    className="p-2 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] bg-[var(--surface-elevated)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-center"
                  >
                    Asesor
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickFill('patricia.tintoreria@igav.pe', 'admin123', 'Lavandería')}
                    className="p-2 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] bg-[var(--surface-elevated)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-center"
                  >
                    Lavandería
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-[10px] font-mono tracking-[0.2em] uppercase text-[var(--text-tertiary)]">
          Control Seguro de Alquileres — I.G.A.V.
        </p>
      </motion.div>
    </div>
  );
};
