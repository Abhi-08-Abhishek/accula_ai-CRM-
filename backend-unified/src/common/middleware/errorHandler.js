/**
 * Global error handler middleware
 */
import logger from "../logger.js";

// Custom Error Class
export class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (err, req, res, next) => {
  // Log the error with Winston
  const errorMeta = {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    requestId: req.headers['x-request-id'],
    stack: err.stack,
    isOperational: err.isOperational
  };

  logger.error(`${err.name}: ${err.message}`, errorMeta);

  // Prisma Error Handling
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error — something went wrong.";

  if (err.code && err.code.startsWith('P')) {
    // Prisma common error codes
    if (err.code === 'P2002') {
      statusCode = 409;
      message = `Unique constraint failed on ${err.meta?.target || 'field'}`;
    } else if (err.code === 'P2025') {
      statusCode = 404;
      message = "Record not found";
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    code: err.code, // Include Prisma/System code if available
    requestId: req.headers['x-request-id'],
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
  });
};
