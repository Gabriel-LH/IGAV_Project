import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import pino from 'pino';
import QRCode from 'qrcode';
import qrcodeTerminal from 'qrcode-terminal';
import {
    makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    fetchLatestWaWebVersion,
    Browsers
} from '@whiskeysockets/baileys';
import { generateReceiptPdfBuffer } from './pdfReceipt.js';

const app = express();
const PORT = Number(process.env.PORT || 5001);
const AUTH_DIR = process.env.WSP_AUTH_DIR || './.wsp_auth';
const MAX_RECENT_MESSAGES = 15;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

let sock = null;
let connectionStatus = 'DISCONNECTED'; // DISCONNECTED | CONNECTING | WAITING_QR | PAIRING_CODE | CONNECTED
let lastQrRaw = null;
let lastQrDataUrl = null;
let lastPairingCode = null;
let connectedPhone = null;
let connectedName = null;
let lastError = null;
let reconnectTimer = null;
let isConnecting = false;
const recentMessages = [];

const logger = pino({ level: process.env.WSP_LOG_LEVEL || 'warn' });

function pushRecentMessage(entry) {
    recentMessages.unshift({
        id: entry.id || `msg-${Date.now()}`,
        timestamp: new Date().toISOString(),
        phone: entry.phone || '-',
        contractCode: entry.contractCode || '-',
        type: entry.type || 'ALERT',
        pdfAttached: Boolean(entry.pdfAttached),
        mode: entry.mode || 'BAILEYS'
    });
    if (recentMessages.length > MAX_RECENT_MESSAGES) {
        recentMessages.length = MAX_RECENT_MESSAGES;
    }
}

function normalizePhone(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 9 && digits.startsWith('9')) {
        digits = '51' + digits;
    } else if (digits.length === 9) {
        digits = '51' + digits;
    }
    return {
        digits,
        jid: digits ? `${digits}@s.whatsapp.net` : ''
    };
}

function formatPairingCode(code) {
    const clean = String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (clean.length === 8) {
        return `${clean.slice(0, 4)}-${clean.slice(4)}`;
    }
    return clean;
}

function extractConnectedPhone(user) {
    if (!user || !user.id) return null;
    const beforeAt = String(user.id).split('@')[0];
    return beforeAt.split(':')[0] || null;
}

function clearAuthDir() {
    if (!fs.existsSync(AUTH_DIR)) return;
    try {
        for (const entry of fs.readdirSync(AUTH_DIR)) {
            try {
                fs.rmSync(path.join(AUTH_DIR, entry), { recursive: true, force: true });
            } catch (entryErr) {
                console.warn(`>>> [BAILEYS] No se pudo eliminar ${entry}:`, entryErr.message);
            }
        }
    } catch (err) {
        console.warn('>>> [BAILEYS] No se pudo limpiar el directorio auth:', err.message);
    }
}

function closeActiveSocket() {
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (sock) {
        try {
            sock.ev.removeAllListeners();
            sock.end(undefined);
        } catch {
            // Ignorar cierre previo
        }
        sock = null;
    }
}

function buildStatusSnapshot() {
    return {
        status: connectionStatus,
        engine: 'BAILEYS',
        reachable: true,
        hasQr: Boolean(lastQrDataUrl || lastQrRaw),
        qrDataUrl: lastQrDataUrl,
        pairingCode: lastPairingCode,
        connectedPhone,
        connectedName,
        lastError,
        recentMessages: [...recentMessages],
        timestamp: new Date().toISOString()
    };
}

function buildMessageText({ type, clientName, contractCode, date, garmentName, depositAmount, storeName, customMessage }) {
    if (customMessage && String(customMessage).trim()) {
        return String(customMessage).trim();
    }

    const store = storeName || 'Sede Principal San Isidro';
    const depositText = Number(depositAmount || 0).toFixed(2);

    switch (type) {
        case 'EVENT_REMINDER':
            return `✨ *I.G.A.V. Gala Luxury - Recordatorio de Retiro de Vestuario* ✨\n\n` +
                `Estimada/o *${clientName}*,\n\n` +
                `Le recordamos cordialmente que su vestuario (*${garmentName || 'Prenda de Gala'}*) ` +
                `del contrato *${contractCode}* se encuentra listo para retiro este *${date || 'día pactado'}*.\n\n` +
                `📍 *Sede:* ${store}\n` +
                `📄 *Requisito:* Presentar DNI o Documento de Identidad en recepción.\n\n` +
                `_Será un honor vestirle para su evento especial._\n` +
                `*I.G.A.V. Atelier*`;

        case 'RETURN_ALERT':
            return `⚠️ *I.G.A.V. Gala Luxury - Recordatorio de Devolución* ⚠️\n\n` +
                `Estimada/o *${clientName}*,\n\n` +
                `Esperamos que haya disfrutado su evento. Le recordamos que la devolución de ` +
                `(*${garmentName || 'Vestuario de Gala'}*) del contrato *${contractCode}* está programada para *${date || 'mañana'}*.\n\n` +
                `💰 *Garantía en Custodia:* S/ ${depositText}\n` +
                `🔒 *Liquidación Inmediata:* Al entregar las prendas en recepción, verificaremos su estado y devolveremos su garantía.\n` +
                `⏰ *Importante:* Entregas posteriores generan recargo por mora de S/ 50.00 por día (Cláusula 2).\n\n` +
                `📍 *Punto de Entrega:* ${store}\n` +
                `*I.G.A.V. Concierge*`;

        case 'CONTRACT_CONFIRMATION':
            return `🎩 *I.G.A.V. — Constancia de Contrato y Boleta* 📜\n\n` +
                `Estimada/o *${clientName}*,\n\n` +
                `Su contrato *${contractCode}* ha sido registrado con éxito.\n\n` +
                `👗 *Prendas:* ${garmentName || 'Vestuario de Gala'}\n` +
                `📅 *Fecha de Retiro:* ${date || 'Según contrato'}\n` +
                `🛡️ *Garantía en Custodia:* S/ ${depositText}\n` +
                `📍 *Sede:* ${store}\n\n` +
                `Adjuntamos su boleta digital en PDF. _¡Gracias por elegir I.G.A.V.!_`;

        default:
            return `✨ *I.G.A.V. Notificaciones* ✨\n\nEstimada/o *${clientName}*, le saludamos de I.G.A.V. respecto a su contrato *${contractCode}*.`;
    }
}

async function resolveWhatsAppVersion() {
    try {
        const waWeb = await fetchLatestWaWebVersion({});
        if (Array.isArray(waWeb?.version) && waWeb.version.length === 3) {
            return waWeb.version;
        }
    } catch {
        // Fallback a fetchLatestBaileysVersion
    }
    try {
        const latest = await fetchLatestBaileysVersion();
        if (Array.isArray(latest?.version) && latest.version.length === 3) {
            return latest.version;
        }
    } catch {
        // Usar version incluida por defecto en Baileys
    }
    return undefined;
}

async function startBaileysSession({ mode = 'qr', pairingPhone = null, forceReset = false } = {}) {
    if (forceReset) {
        closeActiveSocket();
        clearAuthDir();
        lastQrRaw = null;
        lastQrDataUrl = null;
        lastPairingCode = null;
        connectedPhone = null;
        connectedName = null;
    } else if (isConnecting) {
        return;
    }

    isConnecting = true;
    lastError = null;
    if (mode === 'qr') {
        lastPairingCode = null;
    } else {
        lastQrRaw = null;
        lastQrDataUrl = null;
    }
    connectionStatus = 'CONNECTING';

    try {
        closeActiveSocket();
        fs.mkdirSync(AUTH_DIR, { recursive: true });
        const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
        const version = await resolveWhatsAppVersion();

        const socket = makeWASocket({
            ...(version ? { version } : {}),
            auth: state,
            logger,
            browser: Browsers.ubuntu('Chrome'),
            connectTimeoutMs: 30000,
            defaultQueryTimeoutMs: 30000,
            printQRInTerminal: false,
            syncFullHistory: false,
            markOnlineOnConnect: false
        });
        sock = socket;

        let resolvePairingReady;
        let rejectPairingReady;
        let pairingSettled = false;
        const pairingReadyPromise = new Promise((resolve, reject) => {
            resolvePairingReady = () => {
                if (!pairingSettled) {
                    pairingSettled = true;
                    resolve();
                }
            };
            rejectPairingReady = (err) => {
                if (!pairingSettled) {
                    pairingSettled = true;
                    reject(err);
                }
            };
        });
        const pairingSafetyTimer = mode === 'pairing'
            ? setTimeout(() => {
                rejectPairingReady(new Error('Tiempo de espera agotado conectando con WhatsApp para generar el código.'));
            }, 12000)
            : null;

        socket.ev.on('creds.update', saveCreds);

        socket.ev.on('connection.update', async (update) => {
            if (sock !== socket) return;
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                if (mode === 'pairing') {
                    resolvePairingReady();
                } else {
                    lastQrRaw = qr;
                    connectionStatus = 'WAITING_QR';
                    lastPairingCode = null;
                    try {
                        lastQrDataUrl = await QRCode.toDataURL(qr, {
                            width: 280,
                            margin: 2,
                            color: { dark: '#141312', light: '#FFFFFF' }
                        });
                    } catch (qrErr) {
                        lastError = 'Error al renderizar imagen QR: ' + qrErr.message;
                    }
                    console.log('>>> [BAILEYS] Nuevo QR generado para vinculacion.');
                    qrcodeTerminal.generate(qr, { small: true });
                }
            }

            if (connection === 'open') {
                resolvePairingReady();
                connectionStatus = 'CONNECTED';
                lastQrRaw = null;
                lastQrDataUrl = null;
                lastPairingCode = null;
                lastError = null;
                connectedPhone = extractConnectedPhone(socket.user);
                connectedName = socket.user?.name || 'WhatsApp IGAV';
                console.log(`>>> [BAILEYS] WhatsApp conectado: +${connectedPhone || 'N/A'} (${connectedName})`);
            } else if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const reasonMsg = lastDisconnect?.error?.message || 'Conexión cerrada';
                const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;
                const isRestartRequired = statusCode === DisconnectReason.restartRequired || statusCode === 515;
                const hasCredentials = Boolean(state.creds?.registered || state.creds?.me?.id);

                rejectPairingReady(new Error(`Conexión cerrada antes de generar código (código ${statusCode ?? 'N/A'}: ${reasonMsg})`));

                connectedPhone = null;
                connectedName = null;

                if (isLoggedOut) {
                    clearAuthDir();
                    connectionStatus = 'DISCONNECTED';
                    lastQrRaw = null;
                    lastQrDataUrl = null;
                    lastPairingCode = null;
                    lastError = 'La sesión fue cerrada desde el dispositivo.';
                    console.warn(`>>> [BAILEYS] Sesión cerrada (LoggedOut, status=${statusCode}): ${reasonMsg}`);
                } else if (isRestartRequired || hasCredentials) {
                    connectionStatus = 'CONNECTING';
                    lastQrRaw = null;
                    lastQrDataUrl = null;
                    lastPairingCode = null;
                    lastError = isRestartRequired
                        ? 'Finalizando vinculación con WhatsApp (reinicio 515)...'
                        : `Reconectando (código ${statusCode ?? 'N/A'}: ${reasonMsg})...`;
                    console.warn(`>>> [BAILEYS] ${isRestartRequired ? 'Reinicio requerido tras vinculación (515)' : `Reconectando sesión (${statusCode})`}: ${reasonMsg}`);
                    reconnectTimer = setTimeout(() => {
                        startBaileysSession({ mode: 'qr', forceReset: false }).catch(() => {});
                    }, isRestartRequired ? 1200 : 3500);
                } else {
                    connectionStatus = 'DISCONNECTED';
                    lastError = `Vinculación no completada (código ${statusCode ?? 'N/A'}: ${reasonMsg}). Intenta generar un nuevo QR o código.`;
                    console.warn(`>>> [BAILEYS] Cierre sin sesión registrada (status=${statusCode}): ${reasonMsg}`);
                }
            }
        });

        if (mode === 'pairing' && pairingPhone && !state.creds?.registered) {
            try {
                await pairingReadyPromise;
            } finally {
                if (pairingSafetyTimer) clearTimeout(pairingSafetyTimer);
            }
            if (sock === socket && !state.creds?.registered) {
                const rawCode = await socket.requestPairingCode(pairingPhone);
                lastPairingCode = formatPairingCode(rawCode);
                lastQrRaw = null;
                lastQrDataUrl = null;
                connectionStatus = 'PAIRING_CODE';
                console.log(`>>> [BAILEYS] Código de vinculación generado para +${pairingPhone}: ${lastPairingCode}`);
            }
        }
    } catch (err) {
        connectionStatus = 'DISCONNECTED';
        lastError = err.message || 'No se pudo iniciar la sesión de Baileys.';
        console.error('>>> [BAILEYS] Error iniciando sesión:', err);
        throw err;
    } finally {
        isConnecting = false;
    }
}

async function waitForQrOrConnected(timeoutMs = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        if (connectionStatus === 'CONNECTED' || lastQrDataUrl || connectionStatus === 'WAITING_QR') {
            return;
        }
        await new Promise((r) => setTimeout(r, 250));
    }
}

// ================= ENDPOINTS DE LA API =================

app.get('/api/wsp/health', (req, res) => {
    res.json({
        ok: true,
        engine: 'BAILEYS',
        status: connectionStatus,
        timestamp: new Date().toISOString()
    });
});

app.get('/api/wsp/status', (req, res) => {
    res.json(buildStatusSnapshot());
});

app.get('/api/wsp/qr', (req, res) => {
    res.json({
        status: connectionStatus,
        engine: 'BAILEYS',
        qr: lastQrRaw,
        qrDataUrl: lastQrDataUrl
    });
});

app.post('/api/wsp/connect', async (req, res) => {
    try {
        const forceReset = Boolean(req.body?.forceReset);
        if (connectionStatus === 'CONNECTED' && !forceReset) {
            return res.json(buildStatusSnapshot());
        }
        startBaileysSession({ mode: 'qr', forceReset }).catch((err) => {
            lastError = err.message;
        });
        await waitForQrOrConnected(8000);
        res.json(buildStatusSnapshot());
    } catch (err) {
        res.status(500).json({
            error: 'No se pudo iniciar vinculación QR con Baileys',
            details: err.message
        });
    }
});

app.post('/api/wsp/pairing-code', async (req, res) => {
    try {
        const { digits } = normalizePhone(req.body?.phone);
        if (!digits || digits.length < 9) {
            return res.status(400).json({
                error: 'Ingresa un número de WhatsApp válido (ej. 987654321 o 51987654321).'
            });
        }

        await startBaileysSession({ mode: 'pairing', pairingPhone: digits, forceReset: true });
        res.json({
            success: true,
            phone: digits,
            pairingCode: lastPairingCode,
            ...buildStatusSnapshot()
        });
    } catch (err) {
        res.status(500).json({
            error: 'No se pudo generar el código de vinculación de 8 dígitos.',
            details: err.message
        });
    }
});

app.post('/api/wsp/disconnect', async (req, res) => {
    try {
        if (sock && connectionStatus === 'CONNECTED') {
            try {
                await sock.logout();
            } catch {
                // Continuar limpieza local si ya cerró
            }
        }
        closeActiveSocket();
        clearAuthDir();
        connectionStatus = 'DISCONNECTED';
        lastQrRaw = null;
        lastQrDataUrl = null;
        lastPairingCode = null;
        connectedPhone = null;
        connectedName = null;
        lastError = null;
        res.json({ success: true, ...buildStatusSnapshot() });
    } catch (err) {
        res.status(500).json({ error: 'Error al desvincular WhatsApp', details: err.message });
    }
});

app.post('/api/wsp/test', async (req, res) => {
    try {
        if (connectionStatus !== 'CONNECTED' || !sock) {
            return res.status(409).json({
                error: 'WhatsApp aún no está vinculado. Escanea el QR o usa el código de 8 dígitos primero.'
            });
        }
        const { digits, jid } = normalizePhone(req.body?.phone);
        if (!digits || digits.length < 9) {
            return res.status(400).json({ error: 'Número de destino inválido.' });
        }
        const text = String(req.body?.message || '').trim() ||
            '✅ *I.G.A.V. Atelier*: Prueba de conexión exitosa con el motor WhatsApp Baileys.';
        const sent = await sock.sendMessage(jid, { text });
        pushRecentMessage({
            id: sent?.key?.id,
            phone: `+${digits}`,
            contractCode: 'PRUEBA',
            type: 'TEST',
            pdfAttached: false,
            mode: 'BAILEYS'
        });
        res.json({
            success: true,
            mode: 'BAILEYS',
            engine: 'BAILEYS',
            messageId: sent?.key?.id || null,
            phone: `+${digits}`
        });
    } catch (err) {
        res.status(500).json({ error: 'No se pudo enviar el mensaje de prueba', details: err.message });
    }
});

async function handleSendAlertOrReceipt(req, res, forcePdf = false) {
    try {
        const body = req.body || {};
        const {
            phone,
            type = 'CONTRACT_CONFIRMATION',
            clientName,
            contractCode
        } = body;

        if (!phone || !clientName || !contractCode) {
            return res.status(400).json({
                error: 'Faltan parámetros obligatorios: phone, clientName, contractCode'
            });
        }

        const attachPdf = forcePdf || Boolean(body.attachPdf);
        const messageText = buildMessageText(body);
        const { digits, jid } = normalizePhone(phone);

        if (connectionStatus === 'CONNECTED' && sock && jid) {
            let sent;
            if (attachPdf) {
                const pdfBuffer = await generateReceiptPdfBuffer(body);
                const safeCode = String(contractCode).replace(/[^A-Za-z0-9_-]/g, '');
                sent = await sock.sendMessage(jid, {
                    document: pdfBuffer,
                    mimetype: 'application/pdf',
                    fileName: `Boleta-${safeCode || 'IGAV'}.pdf`,
                    caption: messageText
                });
            } else {
                sent = await sock.sendMessage(jid, { text: messageText });
            }

            pushRecentMessage({
                id: sent?.key?.id,
                phone: `+${digits}`,
                contractCode,
                type,
                pdfAttached: attachPdf,
                mode: 'BAILEYS'
            });

            console.log(`>>> [BAILEYS] Enviado a +${digits} (${contractCode}, PDF=${attachPdf})`);
            return res.json({
                success: true,
                mode: 'BAILEYS',
                engine: 'BAILEYS',
                messageId: sent?.key?.id || null,
                phone: jid,
                type,
                contractCode,
                pdfAttached: attachPdf,
                preview: messageText
            });
        }

        const directUrl = `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(messageText)}`;
        return res.json({
            success: true,
            mode: 'FALLBACK_URL',
            engine: 'BAILEYS',
            note: 'El número de la tienda aún no está vinculado. Se generó enlace directo WhatsApp Web.',
            directWhatsAppUrl: directUrl,
            phone: `+${digits}`,
            type,
            contractCode,
            pdfAttached: false,
            preview: messageText
        });
    } catch (error) {
        console.error('>>> [BAILEYS] Error al enviar mensaje WhatsApp:', error);
        res.status(500).json({
            error: 'Error interno al procesar el envío de WhatsApp',
            details: error.message
        });
    }
}

app.post('/api/wsp/send-alert', (req, res) => handleSendAlertOrReceipt(req, res, false));
app.post('/api/wsp/send-receipt', (req, res) => handleSendAlertOrReceipt(req, res, true));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`>>> [BAILEYS] Microservicio WhatsApp IGAV escuchando en http://0.0.0.0:${PORT}`);
    if (fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
        console.log('>>> [BAILEYS] Sesión guardada detectada; restaurando conexión...');
        startBaileysSession({ mode: 'qr' }).catch((err) => {
            console.warn('>>> [BAILEYS] No se pudo restaurar sesión automáticamente:', err.message);
        });
    }
});
