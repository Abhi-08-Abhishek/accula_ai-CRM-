import { proto } from '@whiskeysockets/baileys';
import { BufferJSON, initAuthCreds } from '@whiskeysockets/baileys';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import pLimit from 'p-limit';

const logger = createLogger('prisma-auth-state');

export const usePrismaAuthState = async (companyId) => {
    // 1. Ensure WhatsAppSession exists and get its internal ID
    const session = await prisma.whatsAppSession.upsert({
        where: { companyId },
        update: {},
        create: { companyId, status: 'disconnected' }
    });

    const sessionId = session.id;

    const writeData = async (data, keyId) => {
        try {
            // Use specialized Baileys replacer for each individual key type
            const dbReadyData = JSON.parse(JSON.stringify(data, BufferJSON.replacer));

            await prisma.whatsAppKey.upsert({
                where: {
                    sessionId_keyId: { sessionId, keyId }
                },
                update: { data: dbReadyData },
                create: { sessionId, keyId, data: dbReadyData }
            });
        } catch (error) {
            // P2003: Foreign key constraint failed (session deleted during write)
            if (error.code === 'P2003') {
                logger.warn(`[WhatsApp-Auth] ⏭️ Skipping write for ${keyId}: Session ${sessionId} no longer exists.`);
            } else {
                logger.error(`[WhatsApp-Auth] ❌ Error writing ${keyId}: ${error.message}`, {
                    code: error.code,
                    meta: error.meta,
                    stack: error.stack
                });
            }
        }
    };

    const readData = async (keyId) => {
        try {
            const keyRecord = await prisma.whatsAppKey.findUnique({
                where: {
                    sessionId_keyId: { sessionId, keyId }
                }
            });

            if (!keyRecord || !keyRecord.data) return null;

            // specialized Baileys reviver for Buffers/Uint8Arrays
            return JSON.parse(JSON.stringify(keyRecord.data), BufferJSON.reviver);
        } catch (error) {
            if (error.code === 'P2003') return null;
            logger.error(`[WhatsApp-Auth] ❌ Error reading ${keyId}: ${error.message}`);
            return null;
        }
    };

    let creds = await readData('creds');
    if (!creds) {
        creds = initAuthCreds();
        await writeData(creds, 'creds');
    }

    const limit = pLimit(5); // Throttle to 5 concurrent DB operations

    return {
        state: {
            creds,
            keys: {
                get: async (type, ids) => {
                    const data = {};
                    await Promise.all(
                        ids.map(id => limit(async () => {
                            let value = await readData(`${type}-${id}`);
                            if (type === 'app-state-sync-key' && value) {
                                value = proto.Message.AppStateSyncKeyData.fromObject(value);
                            }
                            data[id] = value;
                        }))
                    );
                    return data;
                },
                set: async (data) => {
                    const tasks = [];
                    for (const type in data) {
                        for (const id in data[type]) {
                            const value = data[type][id];
                            const keyId = `${type}-${id}`;

                            tasks.push(limit(async () => {
                                if (value) {
                                    await writeData(value, keyId);
                                } else {
                                    await prisma.whatsAppKey.delete({
                                        where: { sessionId_keyId: { sessionId, keyId } }
                                    }).catch((err) => {
                                        if (err.code !== 'P2003' && err.code !== 'P2025') {
                                            logger.debug(`[WhatsApp-Auth] Key deletion failed for ${keyId}: ${err.message}`);
                                        }
                                    });
                                }
                            }));
                        }
                    }
                    await Promise.all(tasks);
                },
            },
        },
        saveCreds: async () => {
            await writeData(creds, 'creds');
        },
    };
};
