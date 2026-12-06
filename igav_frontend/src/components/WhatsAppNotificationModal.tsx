'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  MessageSquare,
  Calendar,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  Bot
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order, Customer } from '@/lib/types';
import { toast } from 'sonner';

interface WhatsAppNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  customer?: Customer | null;
  storeName?: string;
}

export type NotificationType = 'EVENT_REMINDER' | 'RETURN_ALERT' | 'CONTRACT_CONFIRMATION';

export const WhatsAppNotificationModal: React.FC<WhatsAppNotificationModalProps> = ({
  isOpen,
  onClose,
  order,
  customer,
  storeName = 'Sede Principal San Isidro'
}) => {
  const [selectedType, setSelectedType] = useState<NotificationType>('RETURN_ALERT');
  const [isSendingBot, setIsSendingBot] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const clientName = order?.clienteNombreCompleto || customer?.nombreCompleto || 'Cliente Distinguido';
  const clientPhone = order?.clienteTelefono || customer?.telefono || '+51 987 654 321';
  const garmentName = (order?.items || []).map(i => i.garmentName).join(', ') || 'Vestuario de Gala';
  const depositAmount = order?.montoGarantiaTotal || 200.0;
  const eventDate = order?.fechaEntregaAcordada || '2026-09-28';
  const returnDate = order?.fechaDevolucionAcordada || '2026-10-01';

  const getMessageContent = (): string => {
    if (!order) return '';
    switch (selectedType) {
      case 'EVENT_REMINDER':
        return `✨ *I.G.A.V. Atelier — Recordatorio de Retiro en Salón* ✨\n\n` +
               `Estimada/o *${clientName}*,\n\n` +
               `Le recordamos cordialmente que su creación de alta costura (*${garmentName}*) ` +
               `bajo el contrato *${order.codigoContrato}* se encuentra vaporizada, entallada y lista para retiro ` +
               `este *${eventDate}*.\n\n` +
               `📍 *Salón:* ${storeName}\n` +
               `📄 *Requisito:* Presentar documento de identidad en recepción.\n\n` +
               `_Será un honor acompañarle en su velada._\n` +
               `*Maison I.G.A.V. Haute Couture*`;

      case 'RETURN_ALERT':
        return `⚠️ *I.G.A.V. Atelier — Recordatorio de Retorno de Custodia* ⚠️\n\n` +
               `Estimada/o *${clientName}*,\n\n` +
               `Esperamos que haya disfrutado de una velada inolvidable. Le recordamos que la fecha pactada ` +
               `para el retorno de (*${garmentName}*) correspondiente al contrato *${order.codigoContrato}* ` +
               `es *${returnDate}*.\n\n` +
               `💰 *Fianza en Custodia:* S/. ${depositAmount.toFixed(2)}\n` +
               `🔒 *Reintegro Inmediato:* Tras la recepción en nuestro salón, se procederá a la liberación íntegra de su fianza.\n\n` +
               `⏰ *Nota:* Entregas posteriores generan un cargo de S/. 50.00 por día calendario (Cláusula 2).\n\n` +
               `📍 *Punto de Recepción:* ${storeName}\n` +
               `*Maison I.G.A.V. Concierge*`;

      case 'CONTRACT_CONFIRMATION':
        return `🎩 *I.G.A.V. Atelier — Confirmación de Contrato de Custodia* 📜\n\n` +
               `Estimada/o *${clientName}*,\n\n` +
               `Su contrato oficial *${order.codigoContrato}* ha sido registrado satisfactoriamente.\n\n` +
               `👗 *Selección:* ${garmentName}\n` +
               `📅 *Entrega:* ${eventDate}\n` +
               `📅 *Retorno:* ${returnDate}\n` +
               `🛡️ *Fianza en Resguardo:* S/. ${depositAmount.toFixed(2)}\n\n` +
               `_Gracias por confiar en la distinción textil de Maison I.G.A.V._`;
    }
  };

  const messageText = getMessageContent();

  const handleCopy = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    toast.success('Comunicado copiado al portapapeles');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDirectWhatsApp = () => {
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.length === 9 ? `51${cleanPhone}` : cleanPhone;
    const url = `https://api.whatsapp.com/send?phone=${phoneWithCountry}&text=${encodeURIComponent(messageText)}`;
    window.open(url, '_blank');
    toast.success('Abriendo WhatsApp Web / App...');
  };

  const handleSendViaBot = async () => {
    if (!order) return;
    setIsSendingBot(true);
    try {
      const wspBase = (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_WSP_URL) || 'http://localhost:5001';
      const response = await fetch(`${wspBase}/api/wsp/send-alert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: clientPhone,
          type: selectedType,
          clientName,
          contractCode: order.codigoContrato,
          date: selectedType === 'RETURN_ALERT' ? returnDate : eventDate,
          garmentName,
          depositAmount,
          storeName
        })
      });

      const data = await response.json();

      if (data.mode === 'WHATSAPP_WEB_JS') {
        toast.success(`Comunicado enviado por whatsapp-web.js a ${clientPhone}`);
        onClose();
      } else if (data.mode === 'FALLBACK_URL') {
        toast.info('Redirigiendo a WhatsApp Web directo para entrega inmediata.');
        window.open(data.directWhatsAppUrl, '_blank');
        onClose();
      } else {
        toast.success('Comunicado despachado');
        onClose();
      }
    } catch {
      toast.warning('Servicio wsp-js en puerto 5001 no detectado. Despachando vía enlace directo Web.');
      handleDirectWhatsApp();
      onClose();
    } finally {
      setIsSendingBot(false);
    }
  };

  const templates: { id: NotificationType; title: string; subtitle: string; icon: React.ElementType; accentClass: string }[] = [
    {
      id: 'RETURN_ALERT',
      title: 'Retorno (24h)',
      subtitle: 'Prevenir cargo por mora',
      icon: AlertTriangle,
      accentClass: 'text-[var(--accent-burgundy)]'
    },
    {
      id: 'EVENT_REMINDER',
      title: 'Retiro de Gala',
      subtitle: 'Pieza entallada y lista',
      icon: Calendar,
      accentClass: 'text-[var(--accent-gold-text)]'
    },
    {
      id: 'CONTRACT_CONFIRMATION',
      title: 'Emisión Oficial',
      subtitle: 'Constancia de fianza',
      icon: ShieldCheck,
      accentClass: 'text-[var(--accent-sage)]'
    }
  ];

  return (
    <AnimatePresence>
      {isOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, transform: 'scale(0.96)' }}
            animate={{ opacity: 1, transform: 'scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.96)' }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative w-full max-w-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] overflow-hidden my-8 text-[var(--text-primary)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 border border-[var(--accent-sage)]/40 bg-[var(--accent-sage-light)] flex items-center justify-center text-[var(--accent-sage)]">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">
                      Concierge Digital (wsp-js)
                    </span>
                    <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/30">
                      Auto Bot + Direct
                    </span>
                  </div>
                  <h3 className="text-lg font-serif-editorial font-medium text-[var(--text-primary)] leading-tight mt-0.5">
                    Comunicación con <span className="italic text-[var(--accent-gold-text)]">{clientName}</span>{' '}
                    <span className="text-xs font-mono text-[var(--text-secondary)]">({clientPhone})</span>
                  </h3>
                </div>
              </div>

              <button
                onClick={onClose}
                className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--border-subtle)]"
                aria-label="Cerrar modal de WhatsApp"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Selector de Plantilla */}
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-[0.18em] mb-2.5">
                  Seleccione el Protocolo de Comunicación
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {templates.map((tpl) => {
                    const Icon = tpl.icon;
                    const isSelected = selectedType === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedType(tpl.id)}
                        className={`p-3.5 border text-left ${
                          isSelected
                            ? 'bg-[var(--accent-gold-light)] border-[var(--accent-gold)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold)]/50'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mb-1.5 ${tpl.accentClass}`} />
                        <p className="text-xs font-mono font-semibold text-[var(--text-primary)]">{tpl.title}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">{tpl.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vista Previa del Mensaje (Adaptada a Modo Día y Modo Noche) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-[0.18em]">
                    Vista Previa del Comunicado
                  </label>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-sage)]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar Texto'}</span>
                  </button>
                </div>

                <div className="bg-[var(--surface-elevated)] p-4 border border-[var(--border-subtle)] text-xs font-sans whitespace-pre-wrap relative leading-relaxed max-h-60 overflow-y-auto">
                  <div className="bg-[var(--surface-card)] text-[var(--text-primary)] p-4 border-l-2 border-l-[var(--accent-sage)] border border-[var(--border-subtle)] shadow-[var(--shadow-sm)] max-w-lg">
                    {messageText}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-tertiary)] mt-2.5 text-right">
                    Destinatario verificado: <span className="text-[var(--text-secondary)]">{clientPhone}</span>
                  </div>
                </div>
              </div>

              {/* Microservicio Bot Info */}
              <div className="bg-[var(--surface-elevated)] p-3.5 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <Bot className="w-4 h-4 text-[var(--accent-sage)] shrink-0" />
                  <div>
                    <span className="font-mono font-semibold text-[11px] text-[var(--text-primary)]">
                      Microservicio Concierge wsp-js (whatsapp-web.js)
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Endpoint: <code className="font-mono text-[var(--accent-gold-text)]">http://localhost:5001</code> | Script: <code className="font-mono text-[var(--text-primary)]">start_wsp.bat</code>
                    </p>
                  </div>
                </div>
                <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/30">
                  Canal Operativo
                </span>
              </div>

              {/* Acciones */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-mono uppercase tracking-wider border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cerrar
                </button>

                <button
                  type="button"
                  onClick={handleDirectWhatsApp}
                  className="flex items-center gap-2 px-4 py-2 bg-[var(--surface-elevated)] hover:border-[var(--accent-gold)] text-[var(--text-primary)] text-xs font-mono uppercase tracking-wider border border-[var(--border-subtle)]"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span>WhatsApp Web</span>
                </button>

                <button
                  type="button"
                  disabled={isSendingBot}
                  onClick={handleSendViaBot}
                  className="flex items-center gap-2 px-5 py-2 bg-[var(--accent-sage-solid)] hover:opacity-95 text-[var(--text-on-solid)] text-xs font-mono uppercase tracking-wider font-semibold shadow-[var(--shadow-sm)] disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingBot ? 'Despachando...' : 'Despachar con Bot'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
