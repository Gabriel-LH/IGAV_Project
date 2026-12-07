'use client';

import React, { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import Image from 'next/image';
import {
  User as UserIcon,
  KeyRound,
  LogIn,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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

interface EditorialSlide {
  image: string;
  seasonLabel: string;
  titleLine1: string;
  titleAccent: string;
  description: string;
  alt: string;
}

const EDITORIAL_SLIDES: EditorialSlide[] = [
  {
    image:
      'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=1400&auto=format&fit=crop',
    seasonLabel: 'Alta Costura · 2026',
    titleLine1: 'Alta costura y etiqueta,',
    titleAccent: 'bajo control preciso.',
    description:
      'Plataforma operativa para alquiler de vestidos de gala y ternos, contratos con garantía, lavandería trazable y sastrería a medida.',
    alt: 'Colección de vestidos de gala alta costura IGAV'
  },
  {
    image:
      'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=1400&auto=format&fit=crop',
    seasonLabel: 'Sastrería Italiana',
    titleLine1: 'Ternos y esmoquin,',
    titleAccent: 'entalle a medida.',
    description:
      'Registro histórico de medidas, reservas por fecha de evento y seguimiento completo de ajustes por sede.',
    alt: 'Terno de etiqueta y sastrería a medida IGAV'
  },
  {
    image:
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1400&auto=format&fit=crop',
    seasonLabel: 'Colección Gala',
    titleLine1: 'Cada detalle del look,',
    titleAccent: 'sincronizado al instante.',
    description:
      'Sugerencias inteligentes para completar el atuendo, verificación con código QR y contratos con firma digital.',
    alt: 'Vestido de noche colección gala IGAV'
  },
  {
    image:
      'https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1400&auto=format&fit=crop',
    seasonLabel: 'Eventos & Bodas',
    titleLine1: 'Operación multisede,',
    titleAccent: 'sin contratiempos.',
    description:
      'Calendario de disponibilidad en tiempo real, inspección de devoluciones con evidencia fotográfica y control financiero.',
    alt: 'Colección bodas y celebraciones IGAV'
  }
];

const CAROUSEL_INTERVAL_MS = 5500;

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const prefersReducedMotion = useReducedMotion();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isCarouselPaused, setIsCarouselPaused] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showActivationPassword, setShowActivationPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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

  const handlePasswordKeyState = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!username.trim() || !password) {
      const msg = 'Ingrese su usuario o correo y contraseña.';
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password })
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
          setErrorMessage(null);
          toast.info('Primer ingreso detectado. Crea una nueva contraseña para activar tu cuenta.');
          return;
        }

        localStorage.setItem('igav_token', session.token);
        localStorage.setItem('igav_user', JSON.stringify(session));
        onLoginSuccess(session);
        toast.success(`Bienvenido/a, ${session.nombreCompleto}`, {
          description: 'Sesión iniciada correctamente'
        });
        return;
      } else {
        const errData = await response.json().catch(() => ({}));
        const msg = errData.message || 'Usuario o contraseña incorrectos.';
        setErrorMessage(msg);
        toast.error(msg);
      }
    } catch {
      const msg = 'No se pudo conectar con el servidor de autenticación.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleActivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingActivation) return;
    setErrorMessage(null);

    if (newPassword.length < 6) {
      const msg = 'La nueva contraseña debe tener al menos 6 caracteres.';
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      const msg = 'Las contraseñas no coinciden.';
      setErrorMessage(msg);
      toast.error(msg);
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
      setShowActivationPassword(false);
      onLoginSuccess(session);
      toast.success('Cuenta activada correctamente. ¡Bienvenido/a!');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo activar la cuenta.';
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrevSlide = useCallback(() => {
    setActiveSlide((prev) => (prev - 1 + EDITORIAL_SLIDES.length) % EDITORIAL_SLIDES.length);
  }, []);

  const handleNextSlide = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % EDITORIAL_SLIDES.length);
  }, []);

  useEffect(() => {
    if (isCarouselPaused || prefersReducedMotion) return;
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const mq = window.matchMedia('(min-width: 1024px)');
    let timerId: number | null = null;

    const startTimer = () => {
      if (timerId !== null || !mq.matches) return;
      timerId = window.setInterval(() => {
        setActiveSlide((prev) => (prev + 1) % EDITORIAL_SLIDES.length);
      }, CAROUSEL_INTERVAL_MS);
    };

    const stopTimer = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        startTimer();
      } else {
        stopTimer();
      }
    };

    startTimer();
    mq.addEventListener('change', handleMediaChange);

    return () => {
      stopTimer();
      mq.removeEventListener('change', handleMediaChange);
    };
  }, [isCarouselPaused, prefersReducedMotion]);

  const currentSlide = EDITORIAL_SLIDES[activeSlide] ?? EDITORIAL_SLIDES[0];
  const hasMinLength = newPassword.length >= 6;
  const passwordsMatch = confirmNewPassword.length > 0 && newPassword === confirmNewPassword;

  return (
    <div className="min-h-dvh w-full lg:grid lg:grid-cols-12 bg-[var(--bg-main)] text-[var(--text-primary)] transition-[background-color,color] duration-200">
      {/* Left Editorial Showcase Column (Desktop) */}
      <aside
        aria-roledescription="carousel"
        aria-label="Galería editorial IGAV"
        onMouseEnter={() => setIsCarouselPaused(true)}
        onMouseLeave={() => setIsCarouselPaused(false)}
        className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#141312] text-[#F6F4EE] flex-col justify-between p-12 xl:p-16"
      >
        {/* Full-bleed gala photograph carousel */}
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={currentSlide.image}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.25 : 0.85,
              ease: [0.23, 1, 0.32, 1]
            }}
            className="absolute inset-0"
          >
            <Image
              src={currentSlide.image}
              alt={currentSlide.alt}
              fill
              sizes="60vw"
              priority={activeSlide === 0}
              className="object-cover object-center select-none pointer-events-none"
            />
          </motion.div>
        </AnimatePresence>

        {/* Layered gradient overlays for crisp legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#121110]/95 via-[#121110]/45 to-[#121110]/70 pointer-events-none" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 22% 25%, rgba(196, 164, 124, 0.16), transparent 55%)'
          }}
        />

        {/* Architectural hairline inner frame */}
        <div className="pointer-events-none absolute inset-6 border border-[#F6F4EE]/15" />

        {/* Top Bar inside Stage */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 border border-[#E5C9A4]/70 bg-[#121110]/65 backdrop-blur-sm flex items-center justify-center font-cinzel text-base font-bold tracking-widest text-[#E5C9A4]">
              IG
            </div>
            <div>
              <span className="block text-[11px] font-mono tracking-[0.26em] uppercase text-[#E5C9A4]">
                I.G.A.V. Atelier
              </span>
              <span className="block text-xs text-[#EDE9E1]/75 font-sans-editorial">
                Lima, Perú
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#F6F4EE]/20 bg-[#121110]/60 backdrop-blur-sm text-[10px] font-mono tracking-[0.2em] uppercase text-[#F6F4EE]/90 min-w-[180px] justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C4A47C] shrink-0" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={currentSlide.seasonLabel}
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -4 }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
              >
                {currentSlide.seasonLabel}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Editorial Manifesto */}
        <div className="relative z-10 max-w-xl space-y-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentSlide.image}
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -6 }}
              transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-3"
            >
              <h2 className="font-serif-editorial text-4xl xl:text-[46px] font-light leading-[1.08] tracking-tight text-[#F6F4EE]">
                {currentSlide.titleLine1}
                <br />
                <span className="italic text-[#E5C9A4]">{currentSlide.titleAccent}</span>
              </h2>
              <p className="text-sm text-[#EDE9E1]/80 font-light leading-relaxed max-w-lg min-h-[46px]">
                {currentSlide.description}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Editorial Carousel Controls */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono tracking-[0.18em] text-[#E5C9A4] tabular-nums">
                {String(activeSlide + 1).padStart(2, '0')} / {String(EDITORIAL_SLIDES.length).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-2" role="tablist" aria-label="Seleccionar diapositiva">
                {EDITORIAL_SLIDES.map((slide, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <button
                      key={slide.image}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Ver diapositiva ${idx + 1}: ${slide.seasonLabel}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${
                        isActive
                          ? 'w-10 bg-[#E5C9A4]'
                          : 'w-5 bg-[#F6F4EE]/30 hover:bg-[#F6F4EE]/55'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Imagen anterior"
                className="w-8 h-8 flex items-center justify-center border border-[#F6F4EE]/20 bg-[#121110]/55 text-[#F6F4EE]/85 hover:border-[#E5C9A4]/70 hover:text-[#E5C9A4] active:scale-[0.95] transition-[border-color,color,transform] duration-150"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Siguiente imagen"
                className="w-8 h-8 flex items-center justify-center border border-[#F6F4EE]/20 bg-[#121110]/55 text-[#F6F4EE]/85 hover:border-[#E5C9A4]/70 hover:text-[#E5C9A4] active:scale-[0.95] transition-[border-color,color,transform] duration-150"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-5 pt-6 border-t border-white/15">
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#E5C9A4]">
                01 · Catálogo
              </span>
              <span className="block text-xs text-[#EDE9E1]/85 mt-1 font-light">
                Vestidos de gala y ternos
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#E5C9A4]">
                02 · Operación
              </span>
              <span className="block text-xs text-[#EDE9E1]/85 mt-1 font-light">
                Lavandería y sastrería
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#E5C9A4]">
                03 · Seguridad
              </span>
              <span className="block text-xs text-[#EDE9E1]/85 mt-1 font-light">
                Acceso JWT por roles
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <main className="lg:col-span-5 min-h-dvh flex flex-col justify-between bg-[var(--bg-main)] text-[var(--text-primary)] px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10 sm:py-8 lg:px-12 xl:px-16 relative">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between lg:justify-end gap-4">
          <div className="flex lg:hidden items-center gap-3">
            <div className="w-9 h-9 border border-[var(--accent-gold)] bg-[var(--surface-card)] text-[var(--accent-gold-text)] font-cinzel text-sm font-bold tracking-widest flex items-center justify-center shadow-[var(--shadow-sm)]">
              IG
            </div>
            <div>
              <span className="block text-[10px] font-mono tracking-[0.24em] uppercase text-[var(--accent-gold-text)]">
                I.G.A.V.
              </span>
              <span className="block text-[11px] text-[var(--text-secondary)]">
                Lima, Perú
              </span>
            </div>
          </div>

          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="h-9 px-3 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] shadow-[var(--shadow-sm)] flex items-center gap-2 text-[11px] font-mono text-[var(--text-primary)] active:scale-[0.97] transition-[border-color,transform] duration-150"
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
          )}
        </div>

        {/* Centered Form Container */}
        <div className="w-full max-w-[400px] mx-auto my-auto py-8">
          <AnimatePresence mode="wait">
            {pendingActivation ? (
              <motion.div
                key="activation-view"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
                    <span className="text-[10px] font-mono tracking-[0.22em] uppercase text-[var(--accent-gold-text)]">
                      Activación obligatoria · Primer ingreso
                    </span>
                  </div>
                  <h1 className="font-serif-editorial text-3xl sm:text-[34px] font-light tracking-tight text-[var(--text-primary)] leading-tight">
                    Activa tu <span className="italic text-[var(--accent-gold-text)]">Cuenta</span>
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Por seguridad, reemplaza tu contraseña temporal por una clave personal para iniciar sesión.
                  </p>
                </div>

                {/* User Identity Pill */}
                <div className="px-3.5 py-2.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 shadow-[var(--shadow-sm)]">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {pendingActivation.nombreCompleto}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                      {pendingActivation.email}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                    {pendingActivation.rol}
                  </span>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 bg-[var(--accent-burgundy-light)] border border-[var(--accent-burgundy)]/40 text-[var(--accent-burgundy)] text-xs flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleActivateAccount} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="activate-new-password"
                      className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block"
                    >
                      Nueva Contraseña
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="activate-new-password"
                        type={showActivationPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        autoFocus
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Mínimo 6 caracteres"
                        className="w-full h-11 pl-10 pr-11 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20 transition-[border-color,box-shadow] duration-150 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowActivationPassword(!showActivationPassword)}
                        className="w-9 h-9 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors duration-150"
                        aria-label={showActivationPassword ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
                      >
                        {showActivationPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="activate-confirm-password"
                      className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block"
                    >
                      Confirmar Nueva Contraseña
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="activate-confirm-password"
                        type={showActivationPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => {
                          setConfirmNewPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Repite tu contraseña"
                        className="w-full h-11 pl-10 pr-4 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20 transition-[border-color,box-shadow] duration-150 font-mono"
                      />
                    </div>
                  </div>

                  {/* Live Password Validation Checklist */}
                  <div className="space-y-1.5 pt-1 text-[11px] font-mono">
                    <div
                      className={`flex items-center gap-2 transition-colors duration-150 ${
                        hasMinLength ? 'text-[var(--accent-sage)]' : 'text-[var(--text-tertiary)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Mínimo 6 caracteres</span>
                    </div>
                    <div
                      className={`flex items-center gap-2 transition-colors duration-150 ${
                        passwordsMatch ? 'text-[var(--accent-sage)]' : 'text-[var(--text-tertiary)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Las contraseñas coinciden</span>
                    </div>
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingActivation(null);
                        setNewPassword('');
                        setConfirmNewPassword('');
                        setShowActivationPassword(false);
                        setErrorMessage(null);
                      }}
                      className="h-11 px-4 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 active:scale-[0.97] transition-[border-color,color,transform] duration-150"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Volver</span>
                    </button>
                    <button
                      disabled={isLoading}
                      type="submit"
                      className="flex-1 h-11 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-[0.16em] uppercase flex items-center justify-center gap-2 shadow-[var(--shadow-sm)] active:scale-[0.985] transition-[background-color,transform,opacity] duration-150 disabled:opacity-55"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Activando...</span>
                        </>
                      ) : (
                        <span>Activar Cuenta e Ingresar</span>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="login-view"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
                    <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[var(--accent-gold-text)]">
                      Acceso al Sistema
                    </span>
                  </div>
                  <h1 className="font-serif-editorial text-3xl sm:text-[34px] font-light tracking-tight text-[var(--text-primary)] leading-tight">
                    Bienvenido al <span className="italic text-[var(--accent-gold-text)]">Atelier</span>
                  </h1>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Ingresa con tu usuario o correo corporativo para gestionar tu sede.
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 bg-[var(--accent-burgundy-light)] border border-[var(--accent-burgundy)]/40 text-[var(--accent-burgundy)] text-xs flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-username"
                      className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block"
                    >
                      Usuario o Correo Electrónico
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        enterKeyHint="next"
                        autoFocus
                        required
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="usuario@igav.pe"
                        className="w-full h-11 pl-10 pr-4 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20 transition-[border-color,box-shadow] duration-150 font-mono shadow-[var(--shadow-sm)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-password"
                      className="text-[10px] font-mono tracking-wider uppercase text-[var(--text-secondary)] block"
                    >
                      Contraseña
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[var(--text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        enterKeyHint="done"
                        required
                        value={password}
                        onKeyUp={handlePasswordKeyState}
                        onKeyDown={handlePasswordKeyState}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="••••••••"
                        className="w-full h-11 pl-10 pr-11 bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-gold)] focus:ring-2 focus:ring-[var(--accent-gold)]/20 transition-[border-color,box-shadow] duration-150 font-mono shadow-[var(--shadow-sm)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="w-9 h-9 flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors duration-150"
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {capsLockOn && (
                      <p className="text-[11px] font-mono text-[var(--accent-gold-text)] flex items-center gap-1.5 pt-0.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Bloq Mayús activado</span>
                      </p>
                    )}
                  </div>

                  <button
                    disabled={isLoading}
                    type="submit"
                    className="w-full h-12 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-sans-editorial text-xs font-semibold tracking-[0.18em] uppercase flex items-center justify-center gap-2 mt-2 shadow-[var(--shadow-sm)] active:scale-[0.985] transition-[background-color,transform,opacity] duration-150 disabled:opacity-55"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verificando credenciales...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        <span>Iniciar Sesión</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Security Assurance Strip */}
                <div className="pt-5 border-t border-[var(--border-subtle)] flex items-center gap-2.5 text-[11px] text-[var(--text-secondary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-sage)] shrink-0" />
                  <span>Sesión protegida con cifrado JWT y control de intentos fallidos.</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Footer */}
        <footer className="pt-4 border-t border-[var(--border-subtle)]/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] font-mono tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
          <span>© 2026 I.G.A.V. · San Isidro · Surco · Arequipa</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-sage)]" />
            <span>Sistema operativo</span>
          </span>
        </footer>
      </main>
    </div>
  );
};
