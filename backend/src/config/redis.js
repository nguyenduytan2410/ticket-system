const Redis = require('ioredis');
const env = require('./env');
const logger = require('../utils/logger');

let client = null;
let subscriber = null;

function getRedisClient() {
  if (!client) {
    client = new Redis(env.redisUrl);
    client.on('connect', () => logger.info(`Redis connected: ${env.redisUrl}`));
    client.on('error', (err) => logger.error(`Redis client error: ${err.message}`));
  }
  return client;
}

// Dedicated connection for pub/sub (keyspace notifications) — a connection
// in subscribe mode cannot run regular commands, so it must be separate
// from the main command client.
function getRedisSubscriber() {
  if (!subscriber) {
    subscriber = new Redis(env.redisUrl);
    subscriber.on('connect', () => logger.info('Redis subscriber connected'));
    subscriber.on('error', (err) => logger.error(`Redis subscriber error: ${err.message}`));
  }
  return subscriber;
}

async function closeRedis() {
  if (client) await client.quit();
  if (subscriber) await subscriber.quit();
  client = null;
  subscriber = null;
}

module.exports = { getRedisClient, getRedisSubscriber, closeRedis };
