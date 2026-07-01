const { getRedisSubscriber } = require('../config/redis');
const holdService = require('../services/hold.service');
const { emitTicketReleased, broadcastTicketCounts } = require('./ticket.socket');
const logger = require('../utils/logger');

/**
 * Primary auto-release mechanism: Redis fires a keyspace notification the
 * instant a `ticket:hold:{id}` key's TTL expires. This reacts within
 * milliseconds, well before the sweeper cron job's poll interval. The
 * sweeper (jobs/releaseExpiredHolds.job.js) exists as a safety net in case
 * this event is ever missed (Redis restart, notifications disabled, etc.) —
 * never rely on this listener alone for correctness, only for speed.
 */
function startRedisExpiryListener() {
  const subscriber = getRedisSubscriber();
  const dbIndex = subscriber.options.db || 0;
  const channel = `__keyevent@${dbIndex}__:expired`;

  subscriber.subscribe(channel, (err) => {
    if (err) {
      logger.error('Failed to subscribe to Redis keyspace notifications:', err);
      return;
    }
    logger.info(`Subscribed to Redis expiry events on ${channel}`);
  });

  subscriber.on('message', async (subscribedChannel, expiredKey) => {
    if (subscribedChannel !== channel) return;
    if (!expiredKey.startsWith(holdService.HOLD_KEY_PREFIX)) return;

    const ticketId = expiredKey.slice(holdService.HOLD_KEY_PREFIX.length);
    try {
      const released = await holdService.releaseHold(ticketId, { reason: 'redis-ttl-expired' });
      if (released) {
        emitTicketReleased({ ticketId, ticketTypeId: released.ticketTypeId });
        await broadcastTicketCounts();
      }
    } catch (err) {
      logger.error(`Failed to release expired hold for ticket ${ticketId}:`, err);
    }
  });
}

module.exports = { startRedisExpiryListener };
