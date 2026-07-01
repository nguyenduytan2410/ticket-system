const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const env = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let { statusCode, message, details } = normalizeError(err);

  if (!statusCode || statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} ->`, err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details: details || undefined,
    stack: env.nodeEnv === 'development' ? err.stack : undefined,
  });
}

function normalizeError(err) {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, message: err.message, details: err.details };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => e.message);
    return { statusCode: 400, message: 'Validation failed', details };
  }

  if (err instanceof mongoose.Error.CastError) {
    return { statusCode: 400, message: `Invalid value for field "${err.path}"` };
  }

  if (err.code === 11000) {
    return { statusCode: 409, message: 'Duplicate value violates a unique constraint' };
  }

  return { statusCode: 500, message: 'Internal server error' };
}

module.exports = errorHandler;
