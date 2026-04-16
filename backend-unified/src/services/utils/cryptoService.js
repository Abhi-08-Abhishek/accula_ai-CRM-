/**
 * Crypto Service
 * Handles encryption/decryption of sensitive credentials for multi-tenant security
 * Uses AES-256-GCM for authenticated encryption
 */

import crypto from 'crypto';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('cryptoService');

// Algorithm configuration
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;

/**
 * Get encryption key from environment
 * Key must be 32 bytes (256 bits) for AES-256
 */
function getEncryptionKey() {
    const keyEnv = process.env.ENCRYPTION_KEY;
    if (!keyEnv) {
        throw new Error('ENCRYPTION_KEY environment variable is not set. Cannot encrypt/decrypt credentials.');
    }

    // If key is hex-encoded (64 chars), decode it
    if (keyEnv.length === 64) {
        return Buffer.from(keyEnv, 'hex');
    }

    // Otherwise, derive a key using scrypt
    const salt = 'accula-credential-salt'; // Static salt for deterministic key derivation
    return crypto.scryptSync(keyEnv, salt, 32);
}

/**
 * Encrypt sensitive data
 * @param {string} plainText - The plain text to encrypt
 * @returns {string} - Base64 encoded encrypted string (iv:authTag:cipherText)
 */
export function encrypt(plainText) {
    if (!plainText) return null;

    try {
        const key = getEncryptionKey();
        const iv = crypto.randomBytes(IV_LENGTH);

        const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

        let encrypted = cipher.update(plainText, 'utf8', 'base64');
        encrypted += cipher.final('base64');

        const authTag = cipher.getAuthTag();

        // Format: iv:authTag:cipherText (all base64 encoded)
        return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`;
    } catch (error) {
        logger.error('Encryption error:', error.message);
        throw new Error('Failed to encrypt data');
    }
}

/**
 * Decrypt sensitive data
 * @param {string} encryptedData - Base64 encoded encrypted string (iv:authTag:cipherText)
 * @returns {string} - Decrypted plain text
 */
export function decrypt(encryptedData) {
    if (!encryptedData) return null;

    try {
        const key = getEncryptionKey();
        const parts = encryptedData.split(':');

        if (parts.length !== 3) {
            throw new Error('Invalid encrypted data format');
        }

        const iv = Buffer.from(parts[0], 'base64');
        const authTag = Buffer.from(parts[1], 'base64');
        const cipherText = parts[2];

        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);

        let decrypted = decipher.update(cipherText, 'base64', 'utf8');
        decrypted += decipher.final('utf8');

        return decrypted;
    } catch (error) {
        logger.error('Decryption error:', error.message);
        throw new Error('Failed to decrypt data');
    }
}

/**
 * Hash sensitive data (one-way, for comparison)
 * @param {string} data - Data to hash
 * @returns {string} - SHA-256 hash
 */
export function hash(data) {
    if (!data) return null;
    return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Generate a secure random string (for tokens, keys, etc.)
 * @param {number} length - Length in bytes
 * @returns {string} - Hex-encoded random string
 */
export function generateSecureToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
}

/**
 * Mask sensitive data for logging (show only last 4 chars)
 * @param {string} data - Data to mask
 * @returns {string} - Masked data
 */
export function maskSensitive(data) {
    if (!data || data.length <= 4) return '****';
    return '*'.repeat(data.length - 4) + data.slice(-4);
}

export default {
    encrypt,
    decrypt,
    hash,
    generateSecureToken,
    maskSensitive
};
