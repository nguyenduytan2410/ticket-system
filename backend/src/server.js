const http = require('http');
const app = require('./app');
const env = require('./config/env');
const logger = require('./utils/logger');
const { connectDb } = require('./config/db');
const { getRedisClient } = require('./config/redis');
const { initSocket } = require('./config/socket');
const { registerTicketSocketHandlers } = require('./sockets/ticket.socket');
const { startRedisExpiryListener } = require('./sockets/redisExpiry.listener');
const { startReleaseSweeperJob } = require('./jobs/releaseExpiredHolds.job');

async function start() {
  await connectDb();
  getRedisClient();

  const httpServer = http.createServer(app);
  const io = initSocket(httpServer);
  registerTicketSocketHandlers(io);

  startRedisExpiryListener();
  startReleaseSweeperJob();

  httpServer.listen(env.port, () => {
    logger.info(`Server listening on port ${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
