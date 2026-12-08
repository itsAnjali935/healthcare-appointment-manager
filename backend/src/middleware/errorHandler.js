const logger = require('../config/logger');
const env = require('../config/env');

function errorHandler(err, req, res, _next) {
  logger.error('Unhandled error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Prisma known errors
  if (err.code === 'P2002') {
    const field = err.meta?.target?.join(', ') || 'field';
    return res.status(409).json({ error: `A record with this ${field} already exists.` });
  }
  if (err.code === 'P2003') {
    return res.status(409).json({ error: 'Cannot complete operation because this record is referenced by other records.' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Record not found.' });
  }

  // Custom app errors
  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Default
  const status = err.status || 500;
  const message = env.isProd() ? 'Internal server error' : err.message;
  res.status(status).json({ error: message });
}

class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';
  }
}

module.exports = { errorHandler, AppError };
