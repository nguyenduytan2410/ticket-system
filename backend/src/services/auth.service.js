const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const AdminUser = require('../models/AdminUser');
const ApiError = require('../utils/ApiError');

async function login(username, password) {
  const admin = await AdminUser.findOne({ username });
  if (!admin) {
    throw ApiError.unauthorized('Invalid username or password');
  }

  const matches = await bcrypt.compare(password, admin.passwordHash);
  if (!matches) {
    throw ApiError.unauthorized('Invalid username or password');
  }

  const token = jwt.sign({ sub: admin._id.toString(), username: admin.username, role: admin.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  return { token, admin: { id: admin._id, username: admin.username, role: admin.role } };
}

function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

module.exports = { login, verifyToken };
