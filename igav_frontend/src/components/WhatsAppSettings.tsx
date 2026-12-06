'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  QrCode,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  Unplug,
  Send,
  BellRing,
  FileText,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Smartphone,
  WifiOff
} from 'lucide-react';
import { toast } from 'sonner';
import {
  WhatsAppStatus,
  getWhatsAppStatusApi,
  connectWhatsAppQrApi,
  requestWhatsAppPairingCodeApi,
  disconnectWhatsAppApi,
  sendWhatsAppTestApi,
  runWhatsAppRemindersApi
} from '@/lib/api';

export const WhatsAppSettings: React.FC = () => {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [linkMode, setLinkMode] = useState<'QR' | 'PAIRING_CODE'>('QR');
  const [pairingPhone, setPairingPhone] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [isRunningReminders, setIsRunningReminders] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadStatus = useCallback(async (silent: boolean = true) => {
    try {
      const data = await getWhatsAppStatusApi();
      setStatus(data);
    } catch (err: unknown) {
      if (!silent) {
        toast.error(err instanceof Error ? err.message : 'No se pudo consultar el estado de WhatsApp');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadStatus(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadStatus]);

  useEffect(() => {
    if (!status) return;
    const isPending =
      status.status === 'WAITING_QR' ||
      status.status === 'PAIRING_CODE' ||
      status.status === 'CONNECTING';
    if (!isPending) return;

    const timer = window.setInterval(() => {
      void loadStatus(true);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [status, loadStatus]);

  const handleGenerateQr = async (forceReset: boolean = false) => {
    setIsActionLoading(true);
    try {
      const next = await connectWhatsAppQrApi(forceReset);
      setStatus(next);
      if (next.status === 'CONNECTED') {
        toast.success('WhatsApp conectado correctamente');
      } else if (next.qrDataUrl) {
        toast.info('Código QR generado. Escanéalo desde Dispositivos vinculados en WhatsApp.');
      } else {
        toast.info('Iniciando sesión Baileys, espera unos segundos...');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al generar código QR');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairingPhone.trim()) {
      toast.error('Ingresa el número de WhatsApp de la tienda.');
      return;
    }
    setIsActionLoading(true);
    try {
      const next = await requestWhatsAppPairingCodeApi(pairingPhone);
      setStatus(next);
      if (next.pairingCode) {
        toast.success(`Código generado: ${next.pairingCode}`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se pudo generar el código de 8 dígitos');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setIsActionLoading(true);
    try {
      const next = await disconnectWhatsAppApi();
      setStatus(next);
      toast.info('Número de WhatsApp desvinculado.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se pudo cerrar la sesión');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) {
      toast.error('Ingresa un número destino para la prueba.');
      return;
    }
    setIsTesting(true);
    try {
      const res = await sendWhatsAppTestApi(testPhone, testMessage || undefined);
      toast.success(`Mensaje de prueba enviado a ${res.phone}`);
      setTestMessage('');
      await loadStatus(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Error al enviar mensaje de prueba');
    } finally {
      setIsTesting(false);
    }
  };

  const handleRunReminders = async () => {
    setIsRunningReminders(true);
    try {
      const res = await runWhatsAppRemindersApi();
      if (res.sent > 0) {
        toast.success(res.message);
      } else if (!res.connected && res.eligible > 0) {
        toast.warning(res.message);
      } else {
        toast.info(res.message);
      }
      await loadStatus(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'No se pudieron ejecutar los recordatorios');
    } finally {
      setIsRunningReminders(false);
    }
  };

  const handleCopyPairingCode = () => {
    if (!status?.pairingCode) return;
    navigator.clipboard.writeText(status.pairingCode);
    setCopiedCode(true);
    toast.success('Código copiado');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const statusBadge = (() => {
    switch (status?.status) {
      case 'CONNECTED':
        return {
          label: 'Conectado',
          cls: 'bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border-[var(--accent-sage)]/40'
        };
      case 'WAITING_QR':
        return {
          label: 'Esperando QR',
          cls: 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/40'
        };
      case 'PAIRING_CODE':
        return {
          label: 'Código listo',
          cls: 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/40'
        };
      case 'CONNECTING':
        return {
          label: 'Conectando...',
          cls: 'bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border-[var(--accent-gold)]/40'
        };
      case 'OFFLINE':
        return {
          label: 'Microservicio Offline',
          cls: 'bg-[var(--accent-burgundy-light)] text-[var(--accent-burgundy)] border-[var(--accent-burgundy)]/40'
        };
      default:
        return {
          label: 'Desconectado',
          cls: 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
        };
    }
  })();

  const isConnected = status?.status === 'CONNECTED';
  const isOffline = status?.status === 'OFFLINE' || status?.reachable === false;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header Editorial */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6 pt-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)]" />
            <p className="text-[10px] uppercase tracking-[0.24em] font-mono text-[var(--accent-gold-text)] font-medium">
              Motor Liviano Baileys · Sin Navegador
            </p>
          </div>
          <h2 className="font-serif-editorial text-3xl text-[var(--text-primary)] italic font-normal">
            Mensajería WhatsApp y Boletas PDF
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
            Vincula el número de tu tienda mediante código QR o código de 8 dígitos para enviar boletas PDF automáticas, confirmaciones de reserva y alertas antes del vencimiento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadStatus(false)}
          className="h-9 px-3.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[var(--accent-gold-text)] ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualizar Estado</span>
        </button>
      </div>

      {isOffline && (
        <div className="p-4 bg-[var(--accent-burgundy-light)] border border-[var(--accent-burgundy)]/40 text-xs text-[var(--accent-burgundy)] flex items-start gap-3">
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">El microservicio `wsp_service` (puerto 5001) no responde.</p>
            <p className="text-[11px] opacity-90">
              Inícialo en Docker (<code className="font-mono">docker compose up -d igav-wsp</code>) o localmente en <code className="font-mono">wsp_service</code> (<code className="font-mono">npm start</code>). Mientras tanto, las ventas y envíos manuales seguirán usando el enlace directo de WhatsApp Web.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna Izquierda: Vinculación de Número */}
        <section className="lg:col-span-6 bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-6 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-gold-text)]">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                  Dispositivo de la Tienda
                </h3>
                <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                  {isConnected
                    ? `+${status?.connectedPhone || 'Número conectado'} (${status?.connectedName || 'IGAV'})`
                    : 'Sin número vinculado actualmente'}
                </p>
              </div>
            </div>

            <span className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider border ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>

          {status?.lastError && !isConnected && !isOffline && (
            <div className="p-3 bg-[var(--surface-elevated)] border border-[var(--accent-gold)]/40 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0 mt-0.5" />
              <span>{status.lastError}</span>
            </div>
          )}

          {isConnected ? (
            <div className="space-y-5">
              <div className="p-4 bg-[var(--accent-sage-light)] border border-[var(--accent-sage)]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent-sage)] shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      WhatsApp activo y listo para despachar boletas PDF
                    </p>
                    <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                      Sesión persistente conectada vía WebSockets (Baileys).
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => void handleDisconnect()}
                  className="px-3 py-1.5 bg-[var(--surface-card)] border border-[var(--accent-burgundy)]/40 text-[var(--accent-burgundy)] hover:bg-[var(--accent-burgundy-light)] text-[11px] font-mono uppercase tracking-wider flex items-center gap-1.5 shrink-0"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>Desvincular</span>
                </button>
              </div>

              {/* Formulario de Prueba Rápida */}
              <form onSubmit={handleSendTest} className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                  Enviar Mensaje de Prueba
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="tel"
                    required
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="987654321"
                    className="h-10 px-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                  <input
                    type="text"
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    placeholder="Mensaje opcional..."
                    className="sm:col-span-2 h-10 px-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isTesting}
                  className="px-4 py-2 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
                >
                  {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{isTesting ? 'Enviando...' : 'Enviar Prueba'}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Tabs QR vs Código */}
              <div className="grid grid-cols-2 border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1">
                <button
                  type="button"
                  onClick={() => setLinkMode('QR')}
                  className={`py-2 text-xs font-mono flex items-center justify-center gap-2 ${
                    linkMode === 'QR'
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] font-semibold border border-[var(--accent-gold)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>Código QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLinkMode('PAIRING_CODE')}
                  className={`py-2 text-xs font-mono flex items-center justify-center gap-2 ${
                    linkMode === 'PAIRING_CODE'
                      ? 'bg-[var(--surface-card)] text-[var(--text-primary)] font-semibold border border-[var(--accent-gold)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>Código de 8 dígitos</span>
                </button>
              </div>

              {linkMode === 'QR' ? (
                <div className="space-y-4 text-center">
                  {status?.qrDataUrl ? (
                    <div className="inline-flex flex-col items-center p-4 bg-white border border-[var(--border-subtle)] shadow-[var(--shadow-sm)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={status.qrDataUrl}
                        alt="Código QR para vincular WhatsApp IGAV"
                        className="w-48 h-48 sm:w-56 sm:h-56 max-w-full object-contain"
                      />
                      <span className="mt-2 text-[10px] font-mono text-[#5C564F]">
                        WhatsApp → Dispositivos vinculados → Vincular dispositivo
                      </span>
                    </div>
                  ) : (
                    <div className="p-8 border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-xs text-[var(--text-secondary)] space-y-2">
                      <QrCode className="w-8 h-8 mx-auto text-[var(--accent-gold-text)] opacity-80" />
                      <p>Pulsa el botón para generar un código QR y escanearlo desde el celular de la tienda.</p>
                    </div>
                  )}

                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      disabled={isActionLoading || isOffline}
                      onClick={() => void handleGenerateQr(Boolean(status?.qrDataUrl))}
                      className="px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
                    >
                      {isActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                      <span>{status?.qrDataUrl ? 'Regenerar QR' : 'Generar Código QR'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestPairingCode} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--text-secondary)] mb-1.5">
                      Número WhatsApp de la Tienda (Perú: 9 dígitos o +51...)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="tel"
                        required
                        value={pairingPhone}
                        onChange={(e) => setPairingPhone(e.target.value)}
                        placeholder="987654321"
                        className="flex-1 h-10 px-3 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-gold)]"
                      />
                      <button
                        type="submit"
                        disabled={isActionLoading || isOffline}
                        className="px-4 h-10 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
                      >
                        {isActionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                        <span>Obtener Código</span>
                      </button>
                    </div>
                  </div>

                  {status?.pairingCode && (
                    <div className="p-4 bg-[var(--surface-elevated)] border border-[var(--accent-gold)]/50 text-center space-y-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)] block">
                        Ingresa este código en tu celular
                      </span>
                      <div className="flex items-center justify-center gap-3">
                        <span className="font-mono text-2xl sm:text-3xl font-bold tracking-[0.22em] text-[var(--text-primary)]">
                          {status.pairingCode}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyPairingCode}
                          className="p-2 border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title="Copiar código"
                        >
                          {copiedCode ? <Check className="w-4 h-4 text-[var(--accent-sage)]" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        En WhatsApp: Ajustes → Dispositivos vinculados → Vincular con número de teléfono.
                      </p>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </section>

        {/* Columna Derecha: Automatizaciones y Registro */}
        <section className="lg:col-span-6 space-y-6">
          <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4 shadow-[var(--shadow-sm)]">
            <h3 className="font-serif-editorial text-xl text-[var(--text-primary)] border-b border-[var(--border-subtle)] pb-3">
              Envíos Automáticos Activos
            </h3>

            <div className="space-y-3">
              <div className="p-3.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-start gap-3">
                <FileText className="w-4 h-4 text-[var(--accent-gold-text)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Boleta PDF automática al registrar alquiler o reserva
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Cuando el vendedor registra un nuevo contrato y el número está vinculado, el cliente recibe su constancia y boleta PDF automáticamente.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <BellRing className="w-4 h-4 text-[var(--accent-sage)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Recordatorio diario de devolución (próximas 36h)
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      Se ejecuta todos los días a las 09:00 AM y evita reenvíos duplicados por 24 horas.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isRunningReminders}
                  onClick={() => void handleRunReminders()}
                  className="px-3.5 py-2 bg-[var(--surface-card)] border border-[var(--accent-gold)]/60 hover:border-[var(--accent-gold)] text-[11px] font-mono uppercase tracking-wider text-[var(--text-primary)] shrink-0 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isRunningReminders ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />}
                  <span>Ejecutar Avisos Ahora</span>
                </button>
              </div>
            </div>
          </div>

          {/* Actividad reciente */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-serif-editorial text-xl text-[var(--text-primary)]">
                Últimos Envíos por Baileys
              </h3>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                {status?.recentMessages?.length || 0} registros
              </span>
            </div>

            {!status?.recentMessages || status.recentMessages.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center font-mono">
                Aún no se han despachado mensajes en esta sesión del servicio.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {status.recentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="p-2.5 bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[var(--text-primary)] truncate">
                        {msg.phone} · <span className="text-[var(--accent-gold-text)]">{msg.contractCode}</span>
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        {msg.type} · {new Date(msg.timestamp).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    {msg.pdfAttached && (
                      <span className="shrink-0 px-2 py-0.5 text-[9px] font-mono uppercase bg-[var(--accent-gold-light)] text-[var(--accent-gold-text)] border border-[var(--accent-gold)]/30">
                        Boleta PDF
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
