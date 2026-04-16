// Backward compatibility layer
// Re-exports unified logger from common/logger
// This file exists only to maintain compatibility with existing imports
// New code should import directly from '../logger'

import logger from '../logger.js';

/**
 * Create a namespaced logger instance
 * @param {string} serviceName - name of the service (e.g., 'Invoice', 'Payment')
 * @returns {object} Namespaced logger instance
 */
export const createLogger = (serviceName = "app") => {
  return logger.createNamespace(serviceName);
};

export { logger };
export default logger;
