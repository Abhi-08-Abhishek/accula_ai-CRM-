import winston from 'winston';
import path from 'path';
import { AsyncLocalStorage } from 'async_hooks';

/**
 * Unified Logger Service
 * Single logger instance used throughout the application
 * Based on Winston for production-grade logging
 */
export const requestStorage = new AsyncLocalStorage();

// Define log levels
const levels = {
    error: 0,
    warn: 1,
    info: 2,
    http: 3,
    debug: 4,
};

// Define colors for each level
const colors = {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    http: 'magenta',
    debug: 'blue',
};

winston.addColors(colors);

// Determine log level based on environment
const level = () => {
    const env = process.env.NODE_ENV || 'development';
    const isDevelopment = env === 'development';
    return isDevelopment ? 'debug' : 'info';
};

// Define log format
const format = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.colorize({ all: true }),
    winston.format.printf(
        (info) => {
            const store = requestStorage.getStore();
            const requestId = store?.requestId ? ` [RID:${store.requestId}]` : '';
            return `[${info.timestamp}]${requestId} ${info.level}: ${info.message}`;
        }
    )
);

// Define transports
const transports = [
    // Console transport
    new winston.transports.Console(),

    // Error log file
    new winston.transports.File({
        filename: path.join('logs', 'error.log'),
        level: 'error',
    }),

    // Combined log file
    new winston.transports.File({
        filename: path.join('logs', 'combined.log'),
    }),
];

// Create the logger instance
const logger = winston.createLogger({
    level: level(),
    levels,
    format,
    transports,
});

/**
 * Helper function to create namespaced logger
 * @param {string} namespace - Service or module name
 * @returns {object} Logger instance with namespace
 */
logger.createNamespace = (namespace) => {
    return {
        error: (message, meta = {}) => {
            if (typeof message === 'object') {
                logger.error(`[${namespace}] ${JSON.stringify(message)}`, meta);
            } else {
                logger.error(`[${namespace}] ${message}`, meta);
            }
        },
        warn: (message, meta = {}) => {
            if (typeof message === 'object') {
                logger.warn(`[${namespace}] ${JSON.stringify(message)}`, meta);
            } else {
                logger.warn(`[${namespace}] ${message}`, meta);
            }
        },
        info: (message, meta = {}) => {
            if (typeof message === 'object') {
                logger.info(`[${namespace}] ${JSON.stringify(message)}`, meta);
            } else {
                logger.info(`[${namespace}] ${message}`, meta);
            }
        },
        http: (message, meta = {}) => {
            if (typeof message === 'object') {
                logger.http(`[${namespace}] ${JSON.stringify(message)}`, meta);
            } else {
                logger.http(`[${namespace}] ${message}`, meta);
            }
        },
        debug: (message, meta = {}) => {
            if (typeof message === 'object') {
                logger.debug(`[${namespace}] ${JSON.stringify(message)}`, meta);
            } else {
                logger.debug(`[${namespace}] ${message}`, meta);
            }
        },
    };
};

/**
 * Log HTTP requests
 */
logger.logRequest = (req, res, duration) => {
    const message = `${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`;
    logger.http(message);
};

/**
 * Log business events
 */
logger.logEvent = (eventName, data = {}) => {
    logger.info(`Event: ${eventName}`, data);
};

export default logger;
