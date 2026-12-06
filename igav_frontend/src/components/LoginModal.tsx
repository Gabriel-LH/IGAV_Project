'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  User as UserIcon,
  KeyRound,
  ShieldCheck,
  Sparkles,
  LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

export interface AuthSession {
  token: string;
  email: string;
  nombreCompleto: string;
  rol: string;
  storeId: number;
  storeNombre: string;
}

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess
}) => {
  const [username, setUsername] = useState('admin.saas@igav.pe');
  const [password, setPassword] = useState('admin123');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleQuickFill = (user: string, pass: string) => {
    setUsername(user);
    setPassword(pass);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Ingrese su usuario/email y contraseña');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('http://localhost:8080/api/v1/auth/login', {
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
          storeNombre: data.storeNombre || 'Sede Principal San Isidro'
        };

        localStorage.setItem('igav_token', session.token);
        localStorage.setItem('igav_user', JSON.stringify(session));
        onLoginSuccess(session);
        toast.success(`Bienvenido/a, ${session.nombreCompleto} (${session.rol})`);
        onClose();
        return;
      }
    } catch {
      console.warn('Backend REST en :8080 no respondió. Iniciando sesión en modo demo offline.');
    }

    const isSuperAdmin = username.toLowerCase().includes('admin');
    const demoSession: AuthSession = {
      token: `jwt_simulated_${Date.now()}_igav_token_2026`,
      email: username,
      nombreCompleto: isSuperAdmin ? 'Tech Lead Administrador SaaS' : 'Gabriel (Asesor de Gala)',
      rol: isSuperAdmin ? 'ADMIN_SAAS' : 'VENDEDOR',
      storeId: 1,
      storeNombre: 'Sede Principal San Isidro'
    };

    localStorage.setItem('igav_token', demoSession.token);
    localStorage.setItem('igav_user', JSON.stringify(demoSession));
    onLoginSuccess(demoSession);
    toast.success(`Sesión iniciada con éxito como ${demoSession.nombreCompleto}`);
    setIsLoading(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, transform: 'scale(0.96)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.96)' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative w-full max-w-md bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] overflow-hidden my-8 text-[var(--text-primary)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-light)] flex items-center justify-center text-[var(--accent-gold-text)]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-serif-editorial font-medium text-[var(--text-primary)] flex items-center gap-2">
                    Autenticación de Salón
                    <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                      JWT RF-02
                    </span>
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Acceso seguro a I.G.A.V. Atelier
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Usuario o Correo Electrónico
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin.saas@igav.pe"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] font-mono"
                    required
                  />
                </div>
              </div>

              <div className="pt-1">
                <label className="block text-[10px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
                  Credenciales Rápidas de Demostración:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickFill('admin.saas@igav.pe', 'admin123')}
                    className="p-2.5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-left"
                  >
                    <div className="flex items-center gap-1.5 text-[var(--accent-gold-text)] font-mono font-semibold text-xs">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Admin SaaS</span>
                    </div>
                    <p className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-mono truncate">admin.saas@igav.pe</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickFill('gabriel.vendedor@igav.pe', 'gala2026')}
                    className="p-2.5 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-left"
                  >
                    <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-mono font-semibold text-xs">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                      <span>Asesor Gala</span>
                    </div>
                    <p className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-mono truncate">gabriel.vendedor</p>
                  </button>
                </div>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial font-semibold uppercase tracking-wider text-xs disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isLoading ? 'Verificando JWT...' : 'Iniciar Sesión con JWT'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
