const { verifyToken } = require('../services/auth.service');
const ApiError = require('../utils/ApiError');

function requireAdminAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing authorization token'));
  }

  const token = header.slice('Bearer '.length);
  try {
    req.admin = verifyToken(token);
    next();
  } catch (err) {
    next(ApiError.unauthorized('Invalid or expired token'));
  }
}

module.exports = requireAdminAuth;
