'use client';

import React, { useEffect } from 'react';
import {
  X,
  LayoutDashboard,
  Shirt,
  CalendarCheck,
  Sparkles,
  AlertTriangle,
  Clock,
  Users,
  Building2,
  Shield,
  Scissors,
  Crown,
  MessageSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatRole } from '../lib/formatters';

export type TabType = 'dashboard' | 'garments' | 'customers' | 'orders' | 'tailoring' | 'laundry' | 'alerts' | 'stores' | 'users' | 'whatsapp';

interface SidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  rotationAlertCount: number;
  laundryCount: number;
  customerCount: number;
  userCount: number;
  tailoringCount: number;
  userRole?: string;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const roleAccessMap: Record<string, TabType[]> = {
  SUPER_ADMIN: ['dashboard', 'garments', 'customers', 'orders', 'tailoring', 'laundry', 'alerts', 'stores', 'users', 'whatsapp'],
  ADMIN_SAAS: ['dashboard', 'garments', 'customers', 'orders', 'tailoring', 'laundry', 'alerts', 'stores', 'users', 'whatsapp'],
  ADMIN_TIENDA: ['dashboard', 'garments', 'customers', 'orders', 'tailoring', 'laundry', 'alerts', 'stores', 'whatsapp'],
  VENDEDOR: ['dashboard', 'garments', 'customers', 'orders', 'tailoring'],
  ENCARGADO_ALMACEN_TINTORERIA: ['dashboard', 'garments', 'laundry', 'alerts'],
  ENCARGADO_TINTORERIA: ['dashboard', 'garments', 'laundry', 'alerts']
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  rotationAlertCount,
  laundryCount,
  customerCount,
  userCount,
  tailoringCount,
  userRole = 'SUPER_ADMIN',
  isMobileOpen = false,
  onCloseMobile
}) => {
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const allMenuItems = [
    {
      id: 'dashboard' as TabType,
      label: 'Panel Principal',
      icon: LayoutDashboard,
      badge: null,
      badgeColor: ''
    },
    {
      id: 'garments' as TabType,
      label: 'Catálogo de Prendas',
      icon: Shirt,
      badge: null,
      badgeColor: ''
    },
    {
      id: 'customers' as TabType,
      label: 'Clientes',
      icon: Users,
      badge: customerCount > 0 ? customerCount : null,
      badgeColor: 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/30'
    },
    {
      id: 'orders' as TabType,
      label: 'Alquileres y Reservas',
      icon: CalendarCheck,
      badge: null,
      badgeColor: ''
    },
    {
      id: 'tailoring' as TabType,
      label: 'Sastrería y Ajustes',
      icon: Scissors,
      badge: tailoringCount > 0 ? tailoringCount : null,
      badgeColor: 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/40'
    },
    {
      id: 'laundry' as TabType,
      label: 'Lavandería',
      icon: Clock,
      badge: laundryCount > 0 ? laundryCount : null,
      badgeColor: 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/35'
    },
    {
      id: 'alerts' as TabType,
      label: 'Alertas de Desgaste',
      icon: AlertTriangle,
      badge: rotationAlertCount > 0 ? rotationAlertCount : null,
      badgeColor: 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/35'
    },
    {
      id: 'stores' as TabType,
      label: 'Tiendas y Sedes',
      icon: Building2,
      badge: null,
      badgeColor: ''
    },
    {
      id: 'users' as TabType,
      label: 'Usuarios y Personal',
      icon: Shield,
      badge: userCount > 0 ? userCount : null,
      badgeColor: 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
    },
    {
      id: 'whatsapp' as TabType,
      label: 'WhatsApp y Avisos',
      icon: MessageSquare,
      badge: null,
      badgeColor: ''
    }
  ];

  // RBAC Access Filter
  const normalizedRole = userRole.toUpperCase();
  const allowed = roleAccessMap[normalizedRole] || roleAccessMap.VENDEDOR;
  const menuItems = allMenuItems.filter(item => allowed.includes(item.id));

  return (
    <>
      {/* 1. Desktop Sidebar */}
      <aside className="w-64 shrink-0 bg-[var(--surface-card)] border-r border-[var(--border-subtle)] p-4 flex flex-col justify-between hidden md:flex sticky top-[57px] sm:top-[61px] h-[calc(100vh-57px)] sm:h-[calc(100vh-61px)] self-start overflow-y-auto z-30 transition-[background-color,border-color] duration-200">
        <div className="space-y-6">
          {/* Role Badge Indicator */}
          <div className="px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              {normalizedRole.includes('ADMIN') ? (
                <Crown className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
              ) : normalizedRole.includes('TINTORERIA') ? (
                <Clock className="w-3.5 h-3.5 text-[var(--accent-burgundy)]" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-sage)]" />
              )}
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                {formatRole(normalizedRole)}
              </span>
            </div>
            <span className="text-[9px] font-mono px-1.5 py-0.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              Activo
            </span>
          </div>

          <div>
            <p className="px-3 text-[9px] font-mono font-medium text-[var(--text-tertiary)] uppercase tracking-[0.24em] mb-2.5">
              Menú Principal
            </p>
            <nav className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-mono border ${
                      isActive
                        ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border-[var(--border-subtle)] border-l-2 border-l-[var(--accent-gold)] font-medium shadow-[var(--shadow-sm)]'
                        : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[var(--accent-gold-text)]' : 'text-[var(--text-tertiary)]'}`} />
                      <span className="font-sans-editorial text-xs">{item.label}</span>
                    </div>

                    {item.badge !== null && (
                      <span className={`px-1.5 py-0.5 text-[9px] font-mono border ${item.badgeColor}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer Branding */}
        <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
          <p className="text-[9px] uppercase tracking-[0.2em] font-mono text-[var(--text-tertiary)]">
            I.G.A.V. — Lima, Perú
          </p>
          <p className="font-serif-editorial text-xs italic text-[var(--text-secondary)]">
            Alquiler de Gala y Sastrería
          </p>
        </div>
      </aside>

      {/* 2. Mobile Responsive Navigation Drawer */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
            />

            {/* Sliding Drawer Content */}
            <motion.div
              initial={{ transform: 'translateX(-100%)' }}
              animate={{ transform: 'translateX(0%)' }}
              exit={{ transform: 'translateX(-100%)' }}
              transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
              className="relative w-72 max-w-[85vw] bg-[var(--surface-card)] border-r border-[var(--border-subtle)] p-5 flex flex-col justify-between h-full z-10 shadow-[var(--shadow-lg)] overflow-y-auto"
            >
              <div className="space-y-6">
                {/* Header with Close */}
                <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                  <div>
                    <h2 className="font-cinzel text-sm font-bold tracking-wider text-[var(--text-primary)]">
                      I.G.A.V. <span className="font-serif-editorial italic text-[var(--accent-gold-text)]">Gala</span>
                    </h2>
                    <p className="text-[9px] font-mono text-[var(--text-secondary)]">Alquiler y Sastrería</p>
                  </div>
                  <button
                    onClick={onCloseMobile}
                    className="p-1.5 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                    aria-label="Cerrar Menú"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Role Badge Indicator */}
                <div className="px-3 py-2 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                      {formatRole(normalizedRole)}
                    </span>
                  </div>
                  <span className="text-[9px] font-mono px-1.5 py-0.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    Activo
                  </span>
                </div>

                <div>
                  <p className="px-1 text-[9px] font-mono font-medium text-[var(--text-tertiary)] uppercase tracking-[0.24em] mb-2.5">
                    Menú de Navegación
                  </p>
                  <nav className="space-y-1.5">
                    {menuItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveTab(item.id);
                            onCloseMobile?.();
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-mono border ${
                            isActive
                              ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border-[var(--accent-gold)]/60 border-l-4 border-l-[var(--accent-gold)] font-medium shadow-[var(--shadow-sm)]'
                              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-[var(--accent-gold-text)]' : 'text-[var(--text-tertiary)]'}`} />
                            <span className="font-sans-editorial text-xs tracking-wide">{item.label}</span>
                          </div>

                          {item.badge !== null && (
                            <span className={`px-2 py-0.5 text-[9px] font-mono border ${item.badgeColor}`}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              </div>

              {/* Footer Mobile Branding */}
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-1">
                <p className="text-[9px] uppercase tracking-[0.2em] font-mono text-[var(--text-tertiary)]">
                  I.G.A.V. — Lima, Perú
                </p>
                <p className="font-serif-editorial text-xs italic text-[var(--text-secondary)]">
                  Alquiler de Gala y Sastrería
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
