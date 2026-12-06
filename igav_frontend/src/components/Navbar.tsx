'use client';

import React, { useSyncExternalStore } from 'react';
import { Store, RefreshCw, Sun, Moon, ShoppingBag, LogOut, Menu, X, KeyRound, Search, QrCode } from 'lucide-react';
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
  onOpenGlobalSearch?: () => void;
  onOpenQrScanner?: () => void;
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
  onToggleMobileMenu,
  onOpenGlobalSearch,
  onOpenQrScanner
}) => {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--glass-bg)] backdrop-blur-md border-b border-[var(--border-subtle)] pt-[env(safe-area-inset-top)] transition-[background-color,border-color] duration-200">
      <div className="w-full px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand / Logo */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 sm:flex-initial">
          {/* Mobile Navigation Toggle Button */}
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="md:hidden h-10 w-10 shrink-0 flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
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
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-cinzel text-sm sm:text-base font-bold tracking-[0.14em] sm:tracking-[0.16em] text-[var(--text-primary)] truncate">
                I.G.A.V. <span className="font-serif-editorial italic font-normal text-[var(--accent-gold-text)] text-base sm:text-lg">Gala</span>
              </h1>
              <span className="hidden lg:inline-flex px-2 py-0.5 text-[9px] uppercase tracking-[0.2em] font-mono bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/40 shrink-0">
                Gestión de Alquiler
              </span>
            </div>
            <p className="hidden sm:block text-[10px] text-[var(--text-secondary)] font-mono tracking-wider leading-tight truncate">
              Sistema de Alquiler de Trajes, Vestidos y Sastrería
            </p>
          </div>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Global Quick Search (Ctrl+K) */}
          {userSession && onOpenGlobalSearch && (
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="h-9 sm:h-8 px-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 text-[11px] font-mono shrink-0"
              title="Búsqueda Global (Ctrl+K)"
              aria-label="Búsqueda Global"
            >
              <Search className="w-3.5 h-3.5 text-[var(--accent-gold-text)] shrink-0" />
              <span className="hidden lg:inline">Buscar</span>
              <kbd className="hidden lg:inline px-1 py-0.5 text-[9px] border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-tertiary)]">
                ⌘K
              </kbd>
            </button>
          )}

          {/* QR / Barcode Quick Scanner */}
          {userSession && onOpenQrScanner && (
            <button
              type="button"
              onClick={onOpenQrScanner}
              className="w-9 h-9 sm:w-8 sm:h-8 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--accent-gold-text)] flex items-center justify-center shrink-0"
              title="Escanear QR de prenda"
              aria-label="Escanear QR de prenda"
            >
              <QrCode className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Shopping Cart Drawer Trigger Button (Salón Privado) */}
          <button
            type="button"
            onClick={onOpenCart}
            className={`h-9 sm:h-8 px-2.5 sm:px-3 border flex items-center gap-1.5 sm:gap-2 text-[11px] font-mono tracking-wider uppercase shrink-0 ${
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
              type="button"
              onClick={toggleTheme}
              className="h-9 sm:h-8 px-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-primary)] shrink-0"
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
            type="button"
            onClick={onRefresh}
            className="w-9 h-9 sm:w-8 sm:h-8 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0"
            title="Actualizar datos"
            aria-label="Actualizar datos"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[var(--accent-gold-text)]' : ''}`} />
          </button>

          {/* User Session Profile Button (Desktop; mobile uses Drawer footer) */}
          {userSession ? (
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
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
