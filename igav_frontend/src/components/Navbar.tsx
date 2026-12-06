'use client';

import React, { useSyncExternalStore } from 'react';
import { Store, RefreshCw, Sun, Moon, ShoppingBag, LogOut, Menu, X, KeyRound } from 'lucide-react';
import { useTheme } from 'next-themes';
import { formatRole } from '../lib/formatters';

export interface AuthSession {
  token: string;
  email: string;
  nombreCompleto: string;
  rol: string;
  storeId: number;
  storeNombre: string;
}

interface NavbarProps {
  currentStore: string;
  onRefresh: () => void;
  isLoading: boolean;
  cartCount: number;
  onOpenCart: () => void;
  userSession?: AuthSession | null;
  onOpenLogin?: () => void;
  onLogout?: () => void;
  onOpenChangePassword?: () => void;
  isMobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentStore,
  onRefresh,
  isLoading,
  cartCount,
  onOpenCart,
  userSession,
  onOpenLogin,
  onLogout,
  onOpenChangePassword,
  isMobileMenuOpen,
  onToggleMobileMenu
}) => {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--glass-bg)] backdrop-blur-md border-b border-[var(--border-subtle)] transition-[background-color,border-color] duration-200">
      <div className="w-full px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        {/* Left: Brand / Logo */}
        <div className="flex items-center gap-3.5">
          {/* Mobile Navigation Toggle Button */}
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="md:hidden h-9 w-9 flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
              aria-label="Abrir menú"
              title="Abrir menú"
            >
              {isMobileMenuOpen ? (
                <X className="w-4 h-4 text-[var(--accent-gold-text)]" />
              ) : (
                <Menu className="w-4 h-4 text-[var(--accent-gold-text)]" />
              )}
            </button>
          )}
          <div className="w-9 h-9 border border-[var(--accent-gold)] bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--accent-gold-text)] font-cinzel text-base tracking-widest shrink-0 font-bold">
            IG
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-cinzel text-sm sm:text-base font-bold tracking-[0.16em] text-[var(--text-primary)]">
                I.G.A.V. <span className="font-serif-editorial italic font-normal text-[var(--accent-gold-text)] text-lg">Gala</span>
              </h1>
              <span className="hidden sm:inline-flex px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/40">
                Gestión de Alquiler
              </span>
            </div>
            <p className="text-[10px] text-[var(--text-secondary)] font-mono tracking-wider leading-tight">
              Sistema de Alquiler de Trajes, Vestidos y Sastrería
            </p>
          </div>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Shopping Cart Drawer Trigger Button (Salón Privado) */}
          <button
            onClick={onOpenCart}
            className={`h-8 px-3 border flex items-center gap-2 text-[11px] font-mono tracking-wider uppercase ${
              cartCount > 0
                ? 'bg-[var(--accent-gold)] text-[var(--ink-on-gold)] border-[var(--accent-gold)] font-semibold shadow-sm'
                : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-gold)]'
            }`}
            title="Abrir Carrito de Alquiler"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Carrito</span>
            <span className={`px-1.5 py-0.5 text-[10px] font-mono font-bold ${
              cartCount > 0
                ? 'bg-[var(--ink-on-gold)] text-[var(--accent-gold)]'
                : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
            }`}>
              {cartCount}
            </span>
          </button>

          {/* Active Store Indicator */}
          <div className="hidden md:flex items-center gap-2 h-8 px-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono">
            <Store className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
            <div className="flex flex-col">
              <span className="text-[8px] text-[var(--text-secondary)] uppercase tracking-wider leading-none">Sede</span>
              <span className="text-[11px] text-[var(--text-primary)] leading-tight max-w-[150px] truncate font-medium">{currentStore}</span>
            </div>
          </div>

          {/* Theme Switcher Button */}
          {mounted && (
            <button
              onClick={toggleTheme}
              className="h-8 px-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-primary)]"
              title={theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              aria-label={theme === 'dark' ? 'Activar Modo Claro' : 'Activar Modo Oscuro'}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
                  <span className="hidden sm:inline text-[10px]">Modo Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
                  <span className="hidden sm:inline text-[10px]">Modo Oscuro</span>
                </>
              )}
            </button>
          )}

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            className="w-8 h-8 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0"
            title="Actualizar datos"
            aria-label="Actualizar datos"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[var(--accent-gold-text)]' : ''}`} />
          </button>

          {/* User Session Profile Button */}
          {userSession ? (
            <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-serif-editorial italic font-medium text-[var(--text-primary)] leading-tight">{userSession.nombreCompleto}</span>
                <span className="text-[9px] font-mono text-[var(--accent-gold-text)] uppercase tracking-wider">{formatRole(userSession.rol)}</span>
              </div>
              {onOpenChangePassword && (
                <button
                  onClick={onOpenChangePassword}
                  className="w-8 h-8 border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--accent-gold-text)] flex items-center justify-center"
                  title="Cambiar mi contraseña"
                  aria-label="Cambiar mi contraseña"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={onLogout}
                className="w-8 h-8 border border-[var(--border-subtle)] hover:border-[var(--accent-burgundy)] text-[var(--text-secondary)] hover:text-[var(--accent-burgundy)] flex items-center justify-center"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenLogin}
              className="h-8 px-3 border border-[var(--accent-gold)] bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] text-[11px] font-mono uppercase tracking-wider hover:bg-[var(--accent-gold)] hover:text-[var(--ink-on-gold)]"
            >
              Ingresar
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
