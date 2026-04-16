import { randomUUID } from 'crypto';
import { requestStorage } from '../logger.js';

/**
 * Request ID Middleware
 * Assigns a unique UUID to each request for tracing and logging.
 */
export const requestIdMiddleware = (req, res, next) => {
    // Use X-Request-ID if provided by proxy, otherwise generate new
    const requestId = req.headers['x-request-id'] || randomUUID();

    // Set on request object for legacy compatibility
    req.id = requestId;

    // Set on response header for client-side tracing
    res.setHeader('X-Request-ID', requestId);

    // Run the rest of the request in the storage context
    requestStorage.run({ requestId }, () => {
        next();
    });
};
