const dotenv = require('dotenv');

dotenv.config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 4000,

  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27018/ticketbox',
  mongoTestUri: process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test',

  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',

  holdTtlMs: parseInt(process.env.HOLD_TTL_MS, 10) || 5 * 60 * 1000,

  adminSeedUsername: process.env.ADMIN_SEED_USERNAME || 'admin',
  adminSeedPassword: process.env.ADMIN_SEED_PASSWORD || 'admin123',

  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

module.exports = env;
