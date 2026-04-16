// src/utils/reminder/etiquetteUtils.js

// Multi-Channel Smart Progression Chain
export const PROGRESSION_CHAIN = ['whatsapp', 'sms', 'email', 'call'];

/**
 * Channel Etiquette Matrix (Default windows)
 */
export const CHANNEL_ETIQUETTE = {
    call: { start: 10, end: 17 },     // 10 AM - 5 PM
    whatsapp: { start: 9, end: 20 }, // 9 AM - 8 PM
    sms: { start: 9, end: 20 },      // 9 AM - 8 PM
    email: { start: 8, end: 21 },    // 8 AM - 9 PM
};

/**
 * Get the next best channel in the progression chain
 */
export function getNextBestChannel(currentChannel) {
    const idx = PROGRESSION_CHAIN.indexOf(currentChannel);
    if (idx === -1 || idx === PROGRESSION_CHAIN.length - 1) return null;
    return PROGRESSION_CHAIN[idx + 1];
}

/**
 * Check if a channel is within its specific etiquette window
 */
export function isWithinEtiquette(channel, nowHour, config = {}) {
    const defaults = CHANNEL_ETIQUETTE[channel] || { start: 9, end: 20 };
    const start = Math.max(defaults.start, config.professionalStartHour ?? 0);
    const end = Math.min(defaults.end, config.professionalEndHour ?? 24);
    return nowHour >= start && nowHour < end;
}

/**
 * Find next available channel in chain based on customer info
 */
export function getNextAvailableChannel(currentChannel, invoice) {
    let next = getNextBestChannel(currentChannel);
    while (next) {
        const hasPhone = !!(invoice.customer?.phone || invoice.customerPhone);
        const hasEmail = !!(invoice.customer?.email || invoice.customerEmail);
        const whatsappEnabled = invoice.customer?.whatsappEnabled !== false;

        if (next === 'whatsapp' && hasPhone && whatsappEnabled) return next;
        if (next === 'sms' && hasPhone) return next;
        if (next === 'email' && hasEmail) return next;
        if (next === 'call' && hasPhone) return next;

        next = getNextBestChannel(next);
    }
    return null;
}
