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
  Bot,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Order, Customer } from '@/lib/types';
import { sendWhatsAppAlertApi } from '@/lib/api';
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
  const [attachPdf, setAttachPdf] = useState<boolean>(true);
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
        return `✨ *I.G.A.V. Gala — Recordatorio de Retiro en Tienda* ✨\n\n` +
               `Estimado/a *${clientName}*,\n\n` +
               `Le recordamos cordialmente que su prenda de gala (*${garmentName}*) ` +
               `correspondiente al contrato *${order.codigoContrato}* se encuentra lavada, planchada y lista para recoger ` +
               `este *${eventDate}*.\n\n` +
               `📍 *Sede:* ${storeName}\n` +
               `📄 *Requisito:* Presentar documento de identidad en recepción.\n\n` +
               `_Será un gusto atenderle para su evento._\n` +
               `*I.G.A.V. Gala — Alquiler de Trajes y Vestidos*`;

      case 'RETURN_ALERT':
        return `⚠️ *I.G.A.V. Gala — Recordatorio de Devolución* ⚠️\n\n` +
               `Estimado/a *${clientName}*,\n\n` +
               `Esperamos que haya disfrutado de su evento. Le recordamos que la fecha acordada ` +
               `para devolver (*${garmentName}*) del contrato *${order.codigoContrato}* ` +
               `es *${returnDate}*.\n\n` +
               `💰 *Garantía Retenida:* S/. ${depositAmount.toFixed(2)}\n` +
               `🔒 *Devolución Inmediata:* Tras revisar la prenda en tienda, le devolveremos su garantía completa.\n\n` +
               `⏰ *Nota:* Las entregas con retraso generan un cargo de S/. 50.00 por día calendario (Cláusula 2).\n\n` +
               `📍 *Punto de Entrega:* ${storeName}\n` +
               `*Atención al Cliente — I.G.A.V. Gala*`;

      case 'CONTRACT_CONFIRMATION':
        return `🎩 *I.G.A.V. Gala — Confirmación de Contrato de Alquiler* 📜\n\n` +
               `Estimado/a *${clientName}*,\n\n` +
               `Su contrato *${order.codigoContrato}* ha sido registrado correctamente.\n\n` +
               `👗 *Prenda:* ${garmentName}\n` +
               `📅 *Entrega:* ${eventDate}\n` +
               `📅 *Devolución:* ${returnDate}\n` +
               `🛡️ *Garantía en Resguardo:* S/. ${depositAmount.toFixed(2)}\n\n` +
               `_Gracias por elegir I.G.A.V. Gala._`;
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
      const data = await sendWhatsAppAlertApi({
        phone: clientPhone,
        type: selectedType,
        clientName,
        clientDocument: order.clienteDocumento || customer?.numeroDocumento,
        contractCode: order.codigoContrato,
        date: selectedType === 'RETURN_ALERT' ? returnDate : eventDate,
        eventDate,
        returnDate,
        garmentName,
        depositAmount,
        subtotal: order.subtotal,
        totalAmount: order.montoTotal,
        storeName,
        attachPdf,
        items: (order.items || []).map((item) => ({
          garmentSku: item.garmentSku,
          garmentName: item.garmentName,
          precioAplicado: item.precioAplicado
        }))
      });

      if (data.mode === 'BAILEYS' || data.mode === 'WHATSAPP_WEB_JS') {
        toast.success(
          data.pdfAttached
            ? `Mensaje y Boleta PDF enviados por WhatsApp a ${clientPhone}`
            : `Comunicado enviado por WhatsApp a ${clientPhone}`
        );
        onClose();
      } else if (data.mode === 'FALLBACK_URL' && data.directWhatsAppUrl) {
        toast.info('Número de tienda aún no vinculado. Abriendo WhatsApp Web directo.');
        window.open(data.directWhatsAppUrl, '_blank');
        onClose();
      } else {
        toast.success('Comunicado despachado');
        onClose();
      }
    } catch {
      toast.warning('No se pudo usar el bot WhatsApp. Despachando vía enlace directo Web.');
      handleDirectWhatsApp();
      onClose();
    } finally {
      setIsSendingBot(false);
    }
  };

  const templates: { id: NotificationType; title: string; subtitle: string; icon: React.ElementType; accentClass: string }[] = [
    {
      id: 'RETURN_ALERT',
      title: 'Devolución (24h)',
      subtitle: 'Evitar cargo por retraso',
      icon: AlertTriangle,
      accentClass: 'text-[var(--accent-burgundy)]'
    },
    {
      id: 'EVENT_REMINDER',
      title: 'Retiro de Prenda',
      subtitle: 'Prenda ajustada y lista',
      icon: Calendar,
      accentClass: 'text-[var(--accent-gold-text)]'
    },
    {
      id: 'CONTRACT_CONFIRMATION',
      title: 'Confirmación',
      subtitle: 'Constancia de garantía',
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
            className="relative w-full max-w-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] overflow-y-auto overscroll-contain max-h-[90dvh] my-4 sm:my-8 text-[var(--text-primary)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 border border-[var(--accent-sage)]/40 bg-[var(--accent-sage-light)] flex items-center justify-center text-[var(--accent-sage)]">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[var(--accent-gold-text)]">
                      Mensajería WhatsApp
                    </span>
                    <span className="text-[9px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[var(--accent-sage-light)] text-[var(--accent-sage)] border border-[var(--accent-sage)]/30">
                      Envío Directo
                    </span>
                  </div>
                  <h3 className="text-lg font-serif-editorial font-medium text-[var(--text-primary)] leading-tight mt-0.5">
                    Mensaje para <span className="italic text-[var(--accent-gold-text)]">{clientName}</span>{' '}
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

            <div className="p-4 sm:p-6 space-y-6">
              {/* Selector de Plantilla */}
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-[0.18em] mb-2.5">
                  Seleccione el Tipo de Mensaje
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

              {/* Microservicio Bot Info + Opción Boleta PDF */}
              <div className="bg-[var(--surface-elevated)] p-3.5 border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <Bot className="w-4 h-4 text-[var(--accent-sage)] shrink-0" />
                  <div>
                    <span className="font-mono font-semibold text-[11px] text-[var(--text-primary)]">
                      Motor WhatsApp IGAV (Baileys)
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Envío seguro vía backend sin depender del navegador cliente.
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none px-2.5 py-1.5 bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[var(--accent-gold)]">
                  <input
                    type="checkbox"
                    checked={attachPdf}
                    onChange={(e) => setAttachPdf(e.target.checked)}
                    className="accent-[var(--accent-gold)]"
                  />
                  <FileText className="w-3.5 h-3.5 text-[var(--accent-gold-text)]" />
                  <span className="text-[11px] font-mono text-[var(--text-primary)]">Adjuntar Boleta PDF</span>
                </label>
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
                  <span>{isSendingBot ? 'Enviando...' : 'Enviar Automático'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
