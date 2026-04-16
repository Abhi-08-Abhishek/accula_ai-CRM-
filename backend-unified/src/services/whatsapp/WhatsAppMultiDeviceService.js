import { makeWASocket, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion, Browsers } from '@whiskeysockets/baileys';
import pino from 'pino';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import fs from 'fs';
import { whatsAppChatbotService } from './WhatsAppChatbotService.js';
import { WhatsAppIdentityService } from './WhatsAppIdentityService.js';
import { Transform } from 'stream';
import { usePrismaAuthState } from './PrismaAuthState.js';
import os from 'os';

const logger = createLogger('whatsapp-multi-device');

// Centralized Configuration to avoid hardcoding and ease maintenance
const WS_CONFIG = {
    TIMEOUTS: {
        CONNECT: 90000,
        QUERY: 90000,
        KEEP_ALIVE: 30000,
        LOGOUT_WAKEUP: 10000
    },
    DELAYS: {
        RECONNECT_RESTART: 15000,
        RECONNECT_MIN: 20000,
        RECONNECT_MAX: 30000,
        COOLDOWN_CONFLICT: 60000,
        RETRY_SEND: 2000,
        RESTORE_SESSION_STAGGER: 30000
    },
    THRESHOLDS: {
        IMMEDIATE_FAIL_MS: 10000,
        MAX_515_ATTEMPTS: 5,
        MESSAGE_CACHE_SIZE: 500
    },
    BROWSER: {
        NAME: "Accula ERP",
        VERSION: "1.1.0"
    }
};

class WhatsAppMultiDeviceService {
    constructor() {
        this.sockets = new Map();
        this.qrCodes = new Map();
        this.identityService = new WhatsAppIdentityService();
        this.initializing = new Set(); // Prevent concurrent re-inits
        this.messageCache = []; // FIFO deduplication cache
        this.failureCounters = new Map(); // Track persistent 515 loops
        this.cooldowns = new Map(); // Track conflict-induced delays
        this.lastInitTime = new Map(); // Track timing for immediate fail detection
        this.instanceId = `${os.hostname()}-${process.pid}`;
        this.heartbeatIntervals = new Map();
        this.handshaking = new Set(); // Track sessions in pairing handshake
    }

    async init(companyId) {
        if (!companyId) return;

        if (this.initializing.has(companyId)) {
            logger.info(`[WhatsApp] ⏳ Session for ${companyId} is already initializing. Skipping duplicate request.`);
            return;
        }

        // --- DISTRIBUTED LOCKING ---
        const hasLock = await this._acquireLock(companyId);
        if (!hasLock) {
            logger.info(`[WhatsApp] 🛡️ [${companyId}] Follower Mode: Lock held by another instance. Skipping init.`);
            return;
        }

        // Check for cooldown (Conflict handling)
        const cooldownUntil = this.cooldowns.get(companyId);
        if (cooldownUntil && Date.now() < cooldownUntil) {
            const remaining = Math.round((cooldownUntil - Date.now()) / 1000);
            logger.warn(`[WhatsApp] 🛡️ Reconnect blocked by cooldown for ${companyId} (${remaining}s remaining).`);
            return;
        }

        this.initializing.add(companyId);
        this.lastInitTime.set(companyId, Date.now());

        try {
            if (this.sockets.has(companyId)) {
                const oldSock = this.sockets.get(companyId);
                try {
                    oldSock.ev.removeAllListeners();
                    oldSock.ws.close();
                } catch (e) { }
                this.sockets.delete(companyId);
            }

            const { state, saveCreds } = await usePrismaAuthState(companyId);
            const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307] }));
            logger.info(`[WhatsApp] 🚀 Initializing socket for ${companyId} (WA Version: ${version.join('.')})`);

            await this._updateSessionStatus(companyId, 'connecting').catch(() => { });

            const sock = makeWASocket({
                auth: state,
                version,
                printQRInTerminal: false,
                browser: Browsers.ubuntu('Chrome'),
                connectTimeoutMs: WS_CONFIG.TIMEOUTS.CONNECT,
                defaultQueryTimeoutMs: WS_CONFIG.TIMEOUTS.QUERY,
                keepAliveIntervalMs: WS_CONFIG.TIMEOUTS.KEEP_ALIVE,
                markOnline: true,
                generateHighQualityLinkPreview: true,
                syncFullHistory: false,
                shouldSyncHistoryMessage: () => false,
                logger: this._getBaileysLogger(companyId),
            });

            // CRITICAL: Register socket in the map immediately to allow lookups during handshake
            this.sockets.set(companyId, sock);

            sock.ev.on('creds.update', async () => {
                await saveCreds();
            });

            // Track consecutive 515 errors to prevent infinite loops
            if (!this.failureCounters) this.failureCounters = new Map();

            sock.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect, qr, isNewLogin } = update;

                if (connection) {
                    logger.info(`[WhatsApp] 🔄 Connection: ${connection.toUpperCase()} | ${companyId}`);
                }

                if (qr) {
                    logger.info(`[WhatsApp] 📲 New QR Code generated for ${companyId}`);
                    this.qrCodes.set(companyId, qr);
                    this.failureCounters.delete(companyId); // Reset on new QR
                    await this._updateSessionStatus(companyId, 'qr_ready').catch((err) =>
                        logger.error(`[WhatsApp] Failed to update session status to qr_ready: ${err.message}`)
                    );
                }

                if (isNewLogin) {
                    logger.info(`[WhatsApp] ✨ Pair Detected for ${companyId}. Handshaking...`);
                    this.handshaking.add(companyId);
                    this.failureCounters.delete(companyId); // Reset on successful pairing
                }

                if (connection === 'close') {
                    const statusCode = (lastDisconnect?.error)?.output?.statusCode;
                    const errorData = lastDisconnect?.error ? (lastDisconnect.error.message || JSON.stringify(lastDisconnect.error)) : 'Unknown Error';
                    const isRestart = statusCode === 515 || statusCode === DisconnectReason.restartRequired || errorData.includes('515');
                    const lifeSpan = Date.now() - (this.lastInitTime.get(companyId) || 0);

                    if (isRestart && this.handshaking.has(companyId)) {
                        logger.info(`[WhatsApp] 🔄 Handshake Restart (515) for ${companyId}. Finalizing pairing...`);
                    } else {
                        logger.error(`[WhatsApp] 🔌 CLOSED | ${companyId} | Status: ${statusCode} | Reason: ${errorData} | Life: ${Math.round(lifeSpan / 1000)}s | Action: ${shouldReconnect ? 'Reconnecting' : 'Purging'}`);
                    }

                    // Use a local flag to see if we should ignore this event (e.g. if we just deleted the session)
                    if (!this.initializing.has(companyId) && !this.sockets.has(companyId)) {
                        logger.debug(`[WhatsApp] Skipping session update for ${companyId} - already cleaned up.`);
                        return;
                    }

                    // Increment and check failure counter for 515 errors
                    if (isRestart) {
                        let count = (this.failureCounters.get(companyId) || 0) + 1;

                        // Treat as 'Immediate' only if very short (< 10s) 
                        // and not currently in a pairing handshake
                        if (lifeSpan < 10000) count += 1;

                        this.failureCounters.set(companyId, count);

                        if (count >= WS_CONFIG.THRESHOLDS.MAX_515_ATTEMPTS) {
                            logger.error(`🚨 [WhatsApp] Persistent 515 loop detected for ${companyId} (${count} fails). Resetting internal state.`);
                            await this.reset(companyId).catch(() => { });
                            return;
                        }
                    }

                    // Detection for "Replaced" session (Code 440)
                    const isReplaced = statusCode === DisconnectReason.replaced ||
                        lastDisconnect?.error?.message?.includes('conflict') ||
                        statusCode === 440;

                    const shouldReconnect = statusCode !== DisconnectReason.loggedOut &&
                        statusCode !== 401 &&
                        !isReplaced;

                    this.sockets.delete(companyId);
                    this.qrCodes.delete(companyId);

                    if (isReplaced) {
                        const me = sock?.user?.id || 'Unknown';
                        logger.warn(`⚠️ [WhatsApp] Session for ${companyId} (${me}) was REPLACED (Code 440). Setting 60s cooldown.`);

                        this.cooldowns.set(companyId, Date.now() + WS_CONFIG.DELAYS.COOLDOWN_CONFLICT);

                        await this._updateSessionStatus(companyId, 'reconnected_elsewhere').catch(() => { });
                        return;
                    }

                    if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
                        logger.error(`❌ Session Invalid for ${companyId} (Status: ${statusCode}) - Purging credentials.`);
                        this.logout(companyId).catch((err) => logger.error(`[WhatsApp] Logout failed for ${companyId}: ${err.message}`));
                    } else if (shouldReconnect) {
                        const isHandshakeRestart = isRestart && this.handshaking.has(companyId);
                        const delay = isHandshakeRestart ? 5000 : // Fast 5s retry for handshake 
                            (isRestart ? WS_CONFIG.DELAYS.RECONNECT_RESTART :
                                (WS_CONFIG.DELAYS.RECONNECT_MIN + Math.random() * (WS_CONFIG.DELAYS.RECONNECT_MAX - WS_CONFIG.DELAYS.RECONNECT_MIN)));

                        logger.info(`⏳ [WhatsApp] Reconnecting ${companyId} in ${Math.round(delay / 1000)}s... (Attempts: ${this.failureCounters.get(companyId) || 0})`);
                        setTimeout(() => this.init(companyId), delay);
                    } else {
                        await this._updateSessionStatus(companyId, 'disconnected').catch(() => { });
                    }
                }
                else if (connection === 'open') {
                    const me = sock?.user?.id;
                    logger.info(`[WhatsApp] ✅ CONNECTED SUCCESSFULLY for ${companyId} | Identity: ${me}`);
                    this.qrCodes.delete(companyId);
                    this.failureCounters.delete(companyId); // Reset on success
                    this.handshaking.delete(companyId); // Handshake complete
                    const phoneNumber = me?.split(':')[0];
                    await this._updateSessionStatus(companyId, 'connected', { phoneNumber }).catch(() => { });
                    this._startHeartbeat(companyId);
                }
            });

            sock.ev.on('messages.upsert', async (m) => {
                if (m.type !== 'notify') return;
                for (const msg of m.messages) {
                    if (!msg.message || msg.key.fromMe) continue;
                    const jid = msg.key.remoteJid;

                    // Message Deduplication
                    const msgId = msg.key.id;
                    if (this.messageCache.includes(msgId)) {
                        logger.debug(`[WhatsApp] ⏭️ Skipping duplicate message: ${msgId} from ${jid}`);
                        continue;
                    }
                    this.messageCache.push(msgId);
                    if (this.messageCache.length > 500) this.messageCache.shift();

                    // Ignore Status Updates and Group Messages (for now)
                    if (jid.includes('@broadcast') || jid.includes('@g.us')) {
                        continue;
                    }

                    const phone = jid.split('@')[0];

                    const isImage = !!(msg.message.imageMessage);
                    const isDocument = !!(msg.message.documentMessage);
                    const isAudio = !!(msg.message.audioMessage);
                    const isButtonResponse = !!(msg.message.buttonsResponseMessage || msg.message.templateButtonReplyMessage);
                    const content = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || msg.message.documentMessage?.caption;

                    // Optimization: If no content and no media/button, it's likely a protocol message (read receipt, etc.)
                    // We skip identity lookup and processing for these to save resources.
                    if (!content && !isImage && !isDocument && !isAudio && !isButtonResponse) {
                        logger.debug(`[WhatsApp] Skipping protocol message (read receipt/etc) from ${jid}`);
                        continue;
                    }

                    logger.info(`📩 Incoming from ${jid} | Content: "${content || '[Media/Button]'}" | Media: ${isImage ? 'Image' : (isAudio ? 'Audio' : (isDocument ? 'Document' : 'None'))}`);

                    try {
                        const identity = await this.identityService.getActiveContext(phone, companyId);
                        if (!identity) {
                            logger.warn(`⚠️ [WhatsApp] No identity found for ${phone}. Skipping unknown contact.`);
                            continue;
                        }

                        const buttonId = msg.message.buttonsResponseMessage?.selectedButtonId || msg.message.templateButtonReplyMessage?.selectedId;

                        let response;
                        if (isImage) {
                            response = await whatsAppChatbotService.processImage(msg, identity, phone);
                        } else if (isAudio) {
                            response = await whatsAppChatbotService.processAudio(msg, identity, phone);
                        } else if (isButtonResponse && buttonId) {
                            logger.info(`Click detection: ${buttonId}`);
                            const [action, id] = buttonId.split('_');

                            if (action === 'BillApprove') {
                                response = await whatsAppChatbotService.processMessage(`acknowledge bill ${id}`, identity, phone);
                            } else if (action === 'BillDispute') {
                                response = await whatsAppChatbotService.processMessage(`dispute bill ${id}`, identity, phone);
                            } else if (action === 'POAccept') {
                                response = await whatsAppChatbotService.processMessage(`accept purchase order ${id}`, identity, phone);
                            } else if (action === 'PODecline') {
                                response = await whatsAppChatbotService.processMessage(`decline purchase order ${id}`, identity, phone);
                            } else if (action === 'PODispatch') {
                                response = await whatsAppChatbotService.processMessage(`confirm dispatch for po ${id}`, identity, phone);
                            } else if (action === 'InvoiceConfirm') {
                                response = await whatsAppChatbotService.processMessage(`acknowledge invoice ${id}`, identity, phone);
                            } else if (action === 'InvoicePay') {
                                response = await whatsAppChatbotService.processMessage(`how can I pay invoice ${id}`, identity, phone);
                            } else if (action === 'InvoiceDispute') {
                                response = await whatsAppChatbotService.processMessage(`dispute invoice ${id}`, identity, phone);
                            } else if (action === 'BillVerify') {
                                response = await whatsAppChatbotService.processMessage(`verify bill ${id}`, identity, phone);
                            } else if (action === 'BillPay') {
                                response = await whatsAppChatbotService.processMessage(`record payment for bill ${id}`, identity, phone);
                            }
                            else if (action === 'pending') {
                                response = await whatsAppChatbotService.processMessage(`record payment for bill ${id}`, identity, phone);
                            }
                            else if (action === 'POApprove') {
                                response = await whatsAppChatbotService.processMessage(`approve purchase order ${id}`, identity, phone);
                            } else if (action === 'InventoryReorder') {
                                response = await whatsAppChatbotService.processMessage(`generate purchase order for item ${id}`, identity, phone);
                            } else if (action === 'InventoryView') {
                                response = await whatsAppChatbotService.processMessage(`show details for item ${id}`, identity, phone);
                            } else if (action === 'InventoryIgnore') {
                                response = "Inventory alert dismissed. I won't remind you about this item again for 24 hours.";
                            } else if (action === 'ApproveRecord') {
                                response = await whatsAppChatbotService.processMessage(`approve the ${id}`, identity, phone);
                            } else if (action === 'RejectRecord') {
                                response = await whatsAppChatbotService.processMessage(`reject the ${id}`, identity, phone);
                            } else if (action === 'AIQuery') {

                                response = await whatsAppChatbotService.processMessage(id, identity, phone);
                            } else if (action === 'AILink') {
                                response = `You can find that here: ${id}`;
                            } else if (action === 'Approve') { // Fallback for old IDs if any
                                response = await whatsAppChatbotService.processMessage(`acknowledge bill ${id}`, identity, phone);
                            } else if (action === 'Dispute') { // Fallback
                                response = await whatsAppChatbotService.processMessage(`dispute bill ${id}`, identity, phone);
                            }
                        } else {
                            if (!content) continue;
                            response = await whatsAppChatbotService.processMessage(content, identity, phone);
                        }

                        if (response) {
                            const responseText = typeof response === 'string' ? response : response.text;
                            const jid = msg.key.remoteJid;
                            logger.info(`📤 Sending Reply to ${jid} | Length: ${responseText?.length || 0}`);

                            if (typeof response === 'object' && response.actions?.length > 0) {
                                // Convert AI actions to WhatsApp buttons
                                const buttons = response.actions.slice(0, 3).map(action => ({
                                    id: action.type === 'query' ? `AIQuery_${action.payload}` : `AILink_${action.payload}`,
                                    text: action.label
                                }));

                                await this.sendButtons(companyId, phone, responseText, buttons);
                            } else if (typeof response === 'object' && response.image) {
                                logger.info(`🖼️ Sending Image response to ${jid}`);
                                await msg.message.imageMessage ?
                                    sock.sendMessage(jid, { image: { url: response.image }, caption: responseText }) :
                                    this.sendText(companyId, phone, responseText + `\n\n[Image: ${response.image}]`);
                            } else {
                                await this.sendText(companyId, phone, responseText);
                            }
                        } else {
                            logger.warn(`⚠️ Chatbot returned null/empty response for ${phone}`);
                        }
                    } catch (error) {
                        logger.error(`❌ Msg Error: ${error.message}`);
                    }
                }
            });

        } catch (error) {
            logger.error(`❌ [WhatsApp] Initialization failed for ${companyId}: ${error.message}`);
            throw error;
        } finally {
            this.initializing.delete(companyId);
        }
    }

    /**
     * Download media from an incoming message
     */
    async downloadMedia(message) {
        try {
            const buffer = await downloadMediaMessage(
                message,
                'buffer',
                {},
                {
                    logger: pino({ level: 'error' }),
                    reuploadRequest: (msg) => {
                        logger.info("Requesting reupload of media...");
                        return null;
                    }
                }
            );
            return buffer;
        } catch (error) {
            logger.error(`❌ Media Download Fail: ${error.message}`);
            throw error;
        }
    }

    getQR(companyId) {
        return this.qrCodes.get(companyId);
    }

    async getStatus(companyId) {
        const session = await prisma.whatsAppSession.findUnique({ where: { companyId } });
        return session?.status || 'disconnected';
    }

    /**
     * Centralized message sender with retry logic and connection detection
     */
    async _safeSendMessage(companyId, to, content, type = 'text', retryCount = 0) {
        try {
            const sock = await this._getSocket(companyId);
            const jid = this._formatJid(to);
            return await sock.sendMessage(jid, content);
        } catch (error) {
            const isConnectionError = error.message?.includes('Connection Closed') ||
                error.output?.statusCode === 428 ||
                error.message?.includes('not connected') ||
                error.message?.includes('stream error');

            if (retryCount < 3 && isConnectionError) {
                const delay = (retryCount + 1) * 2000;
                logger.warn(`⚠️ [WhatsApp] Transient error (${type}) for ${companyId} (${error.message}). Retrying in ${delay / 1000}s... (Attempt ${retryCount + 1}/3)`);

                // FORCE DELETE STALE SOCKET FROM MAP TO TRIGGER FRESH INIT IN RETRY
                this.sockets.delete(companyId);
                this.qrCodes.delete(companyId);

                await new Promise(r => setTimeout(r, delay));
                return this._safeSendMessage(companyId, to, content, type, retryCount + 1);
            }
            logger.error(`❌ [WhatsApp] Permanent failure sending ${type} to ${to}: ${error.message}`);
            throw error;
        }
    }

    async sendText(companyId, to, text) {
        return this._safeSendMessage(companyId, to, { text }, 'text');
    }

    /**
     * Send interactive buttons
     * @param {string} to - Phone number
     * @param {string} text - Main body text
     * @param {Array} buttons - Array of { id, text }
     * @param {string} footer - Optional footer text
     */
    async sendButtons(companyId, to, text, buttons, footer = '') {
        const btnMessage = {
            text,
            footer,
            buttons: buttons.map(b => ({
                buttonId: b.id,
                buttonText: { displayText: b.text },
                type: 1
            })),
            headerType: 1
        };

        return this._safeSendMessage(companyId, to, btnMessage, 'buttons');
    }

    async sendDocument(companyId, to, url, filename, caption = '') {
        const docMessage = {
            document: { url },
            fileName: filename,
            caption: caption,
            mimetype: 'application/pdf'
        };
        return this._safeSendMessage(companyId, to, docMessage, 'document');
    }

    /**
     * Internal reset: Clears local state and tracking without necessarily unlinking from mobile.
     * Useful for recovering from persistent 515 errors.
     */
    async reset(companyId) {
        logger.info(`[WhatsApp] 🔄 Resetting local state for ${companyId}`);
        const sock = this.sockets.get(companyId);

        await this._clearLocalState(companyId);

        if (sock) {
            try {
                sock.ev.removeAllListeners();
                await sock.end(undefined);
            } catch (e) { }
        }

        await this._updateSessionStatus(companyId, 'disconnected').catch(() => { });
    }

    /**
     * Hard Logout: Unlinks the device and purges all credentials.
     * Attempts remote synchronization if possible.
     */
    async logout(companyId) {
        logger.info(`[WhatsApp] 🏁 Hard Logout initiated for ${companyId}`);
        let sock = this.sockets.get(companyId);

        if (!sock) {
            logger.info(`[WhatsApp] 🔌 Socket inactive for logout - attempting brief wake-up...`);
            try {
                await Promise.race([
                    this.init(companyId),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Logout-Init Timeout')), WS_CONFIG.TIMEOUTS.LOGOUT_WAKEUP))
                ]);
                sock = this.sockets.get(companyId);
            } catch (e) {
                logger.warn(`[WhatsApp] ⚠️ Wake-up failed: ${e.message}. Remote mobile may remain Linked.`);
            }
        }

        await this._clearLocalState(companyId);

        if (sock) {
            try {
                sock.ev.removeAllListeners();
                await sock.logout().catch(err => {
                    logger.debug(`[WhatsApp] Remote logout signal failed: ${err.message}`);
                    return sock.end(undefined);
                });
            } catch (e) {
                logger.debug(`[WhatsApp] Logout execution error: ${e.message}`);
            }
        }

        await prisma.whatsAppSession.delete({
            where: { companyId }
        }).catch((err) => {
            if (err.code !== 'P2025') {
                logger.error(`[WhatsApp] DB purge failed for ${companyId}: ${err.message}`);
            }
        });

        logger.info(`[WhatsApp] ✅ Hard Logout complete for ${companyId}`);
    }

    /**
     * Graceful termination of all active sessions
     */
    async destroyAll() {
        // Stop all heartbeats
        for (const [companyId, interval] of this.heartbeatIntervals.entries()) {
            clearInterval(interval);
            await this._releaseLock(companyId).catch(() => { });
        }
        this.heartbeatIntervals.clear();

        const companies = Array.from(this.sockets.keys());
        logger.warn(`🛑 [WhatsApp] Shutting down ${companies.length} active sessions...`);

        const tasks = companies.map(async (companyId) => {
            const sock = this.sockets.get(companyId);
            if (sock) {
                try {
                    sock.ev.removeAllListeners();
                    // Just end the connection without a full logout (preserving credentials)
                    await sock.end(undefined);
                } catch (e) { }
            }
        });

        await Promise.all(tasks);
        this.sockets.clear();
        this.qrCodes.clear();
    }

    async _getSocket(companyId) {
        let sock = this.sockets.get(companyId);

        if (!sock) {
            logger.info(`🔌 No active socket for ${companyId} - Initializing...`);
            await this.init(companyId);
            sock = this.sockets.get(companyId);
        }

        // Final check: Is the socket actually connected or connecting?
        if (!sock) throw new Error(`WhatsApp socket for ${companyId} failed to initialize.`);

        return sock;
    }

    /**
     * Initialize all sessions that were previously connected
     */
    async initAllLinkedSessions() {
        try {
            const activeSessions = await prisma.whatsAppSession.findMany({
                where: { status: 'connected' }
            });

            logger.info(`🔌 Restoring ${activeSessions.length} WhatsApp sessions...`);

            for (const session of activeSessions) {
                try {
                    // Staggered initialization to prevent resource spikes
                    await new Promise(r => setTimeout(r, WS_CONFIG.DELAYS.RESTORE_SESSION_STAGGER));
                    this.init(session.companyId);
                } catch (err) {
                    logger.error(`❌ Failed to restore session for ${session.companyId}: ${err.message}`);
                }
            }
        } catch (error) {
            logger.error(`❌ Global session restoration failed: ${error.message}`);
        }
    }

    _formatJid(phone) {
        let cleaned = phone.replace(/[^0-9]/g, '');
        if (cleaned.length === 10) cleaned = '91' + cleaned;
        return `${cleaned}@s.whatsapp.net`;
    }

    // --- Private Helper Methods for Refactoring ---

    async _updateSessionStatus(companyId, status, additionalData = {}) {
        return prisma.whatsAppSession.upsert({
            where: { companyId },
            update: { status, ...additionalData },
            create: { companyId, status, ...additionalData }
        });
    }

    async _clearLocalState(companyId) {
        this.sockets.delete(companyId);
        this.qrCodes.delete(companyId);
        this.initializing.delete(companyId);
        this.failureCounters.delete(companyId);
        this.cooldowns.delete(companyId);
        this.handshaking.delete(companyId);

        // Stop heartbeat if active
        const heartbeat = this.heartbeatIntervals.get(companyId);
        if (heartbeat) {
            clearInterval(heartbeat);
            this.heartbeatIntervals.delete(companyId);
        }

        // Release lock if held
        await this._releaseLock(companyId).catch(() => { });
    }

    _getBaileysLogger(companyId) {
        const formatBaileysMsg = (msg, err) => {
            let message = typeof msg === 'object' ? JSON.stringify(msg) : msg;
            let errorPart = '';
            if (err) {
                errorPart = typeof err === 'object' ? (err.stack || err.message || JSON.stringify(err)) : ` ${err}`;
            }
            return `${message}${errorPart ? ' | Error: ' + errorPart : ''}`;
        };

        const baileysLogger = {
            level: 'error',
            info: () => { },
            error: (msg, err) => {
                const formatted = formatBaileysMsg(msg, err);
                const isHandshake515 = this.handshaking.has(companyId) && formatted.includes('515');
                const isBroadcastNoise = formatted.includes('failed to decrypt message') && formatted.includes('status@broadcast');

                if (isHandshake515 || isBroadcastNoise) {
                    // Suppress non-critical noise
                    logger.debug(`[Baileys][${companyId}] 🤫 Noise suppressed: ${formatted.substring(0, 100)}...`);
                } else {
                    logger.error(`[Baileys][${companyId}] ❌ ${formatted}`);
                }
            },
            warn: () => { },
            debug: () => { },
            trace: () => { },
            fatal: (msg, err) => logger.error(`[Baileys][${companyId}] 💀 FATAL: ${formatBaileysMsg(msg, err)}`),
            child: () => baileysLogger
        };
        return baileysLogger;
    }

    // --- DISTRIBUTED LOCKING HELPERS ---

    async _acquireLock(companyId) {
        try {
            const now = new Date();
            const lockTimeout = new Date(now.getTime() - 120000); // 2 minutes ago

            // 1. Atomic update to claim the lock if it's free, stale, or already ours
            const result = await prisma.whatsAppSession.updateMany({
                where: {
                    companyId,
                    OR: [
                        { lockedById: null },
                        { lockedAt: { lt: lockTimeout } },
                        { lockedById: this.instanceId }
                    ]
                },
                data: {
                    lockedById: this.instanceId,
                    lockedAt: now
                }
            });

            if (result.count > 0) {
                return true;
            }

            // 2. If update failed, check if we need to create the record first
            const exists = await prisma.whatsAppSession.findUnique({
                where: { companyId },
                select: { id: true }
            });

            if (!exists) {
                try {
                    await prisma.whatsAppSession.create({
                        data: {
                            companyId,
                            status: 'disconnected',
                            lockedById: this.instanceId,
                            lockedAt: now
                        }
                    });
                    return true;
                } catch (err) {
                    if (err.code === 'P2002') return this._acquireLock(companyId); // Retry if someone else created it
                    throw err;
                }
            }

            return false;
        } catch (error) {
            logger.error(`[WhatsApp] Lock acquisition failed for ${companyId}: ${error.message}\n${error.stack}`);
            if (error.meta) logger.error(`Error Metadata: ${JSON.stringify(error.meta)}`);
            return false;
        }
    }

    _startHeartbeat(companyId) {
        if (this.heartbeatIntervals.has(companyId)) {
            clearInterval(this.heartbeatIntervals.get(companyId));
        }

        const interval = setInterval(async () => {
            try {
                const session = await prisma.whatsAppSession.findUnique({
                    where: { companyId },
                    select: { lockedById: true }
                });

                // If someone else stole our lock (stale case) or session record deleted, stop our socket
                if (!session || session.lockedById !== this.instanceId) {
                    if (session) {
                        logger.error(`🛑 [WhatsApp] Lock lost for ${companyId}! Stopping socket to prevent conflict.`);
                    } else {
                        logger.info(`[WhatsApp] 🔌 Session record for ${companyId} deleted. Stopping local instance.`);
                    }
                    this.reset(companyId).catch(() => { });
                    return;
                }

                await prisma.whatsAppSession.update({
                    where: { companyId },
                    data: { lockedAt: new Date() }
                });
            } catch (error) {
                logger.error(`[WhatsApp] Heartbeat failed for ${companyId}: ${error.message}`);
            }
        }, 30000); // 30 seconds

        this.heartbeatIntervals.set(companyId, interval);
    }

    async _releaseLock(companyId) {
        try {
            await prisma.whatsAppSession.update({
                where: { companyId, lockedById: this.instanceId },
                data: { lockedById: null, lockedAt: null }
            }).catch(() => { }); // Ignore if already lost
        } catch (err) { }
    }
}

export const whatsAppMultiDeviceService = new WhatsAppMultiDeviceService();
export default whatsAppMultiDeviceService;
