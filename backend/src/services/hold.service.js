const { v4: uuidv4 } = require('uuid');
const Ticket = require('../models/Ticket');
const Booking = require('../models/Booking');
const { getRedisClient } = require('../config/redis');
const { TICKET_STATUS, BOOKING_STATUS } = require('../utils/constants');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');
const logger = require('../utils/logger');

const HOLD_KEY_PREFIX = 'ticket:hold:';
const poolKey = (ticketTypeId) => `ticketType:${ticketTypeId}:pool`;
const holdKey = (ticketId) => `${HOLD_KEY_PREFIX}${ticketId}`;

// Atomically pops a random available ticket id out of the type's pool set and
// sets a TTL'd hold key for it in the same round-trip. Using SPOP on a Set
// (rather than a single NX lock per "first available" ticket) means 5,000
// concurrent requesters for the same ticket type are spread across all
// remaining tickets instead of all colliding on one document, while still
// guaranteeing no two callers can ever receive the same ticket id.
const ACQUIRE_SCRIPT = `
local ticketId = redis.call("SPOP", KEYS[1])
if not ticketId then
  return nil
end
local holdK = ARGV[2] .. ticketId
redis.call("SET", holdK, ARGV[1], "PX", ARGV[3])
return ticketId
`;

// Returns a ticket id back into its type's available pool (used on release).
const RELEASE_SCRIPT = `
redis.call("SADD", KEYS[1], ARGV[1])
return 1
`;

async function getAvailableCount(ticketTypeId) {
  const redis = getRedisClient();
  return redis.scard(poolKey(ticketTypeId));
}

/**
 * Claims one available ticket of the given type for `env.holdTtlMs`.
 * Redis is the fast-path gatekeeper (rejects the vast majority of concurrent
 * racers without touching Mongo); the subsequent Mongo conditional update is
 * the durable safety net and final source of truth.
 */
async function acquireHold(ticketTypeId) {
  const redis = getRedisClient();
  const holdId = uuidv4();

  const ticketId = await redis.eval(
    ACQUIRE_SCRIPT,
    1,
    poolKey(ticketTypeId),
    holdId,
    HOLD_KEY_PREFIX,
    env.holdTtlMs
  );

  if (!ticketId) {
    throw ApiError.conflict('No tickets of this type are currently available');
  }

  const holdExpiresAt = new Date(Date.now() + env.holdTtlMs);

  const ticket = await Ticket.findOneAndUpdate(
    { _id: ticketId, status: TICKET_STATUS.AVAILABLE },
    {
      $set: { status: TICKET_STATUS.HELD, holdId, holdExpiresAt },
      $inc: { version: 1 },
    },
    { new: true }
  );

  if (!ticket) {
    // Mongo disagreed with Redis (state divergence, e.g. manual data fix or
    // a Redis restart that lost the pool while Mongo kept a stale 'sold'
    // record). Roll back the Redis claim and surface a conflict — Mongo is
    // always the final arbiter, Redis only ever accelerates the happy path.
    await redis.eval(RELEASE_SCRIPT, 1, poolKey(ticketTypeId), ticketId);
    await redis.del(holdKey(ticketId));
    logger.error(`Hold rollback: ticket ${ticketId} unavailable in Mongo despite Redis claim`);
    throw ApiError.conflict('Ticket is no longer available, please try again');
  }

  return { ticket, holdId, holdExpiresAt };
}

/**
 * Releases a held ticket back to available (pool + Mongo) and expires its
 * pending booking. Idempotent: calling it on a ticket that is not currently
 * held is a safe no-op, so both the keyspace-notification listener and the
 * sweeper cron job can call it without coordinating with each other.
 */
async function releaseHold(ticketId, { reason = 'expired' } = {}) {
  const redis = getRedisClient();

  const ticket = await Ticket.findById(ticketId);
  if (!ticket || ticket.status !== TICKET_STATUS.HELD) {
    return null;
  }

  const updated = await Ticket.findOneAndUpdate(
    { _id: ticketId, status: TICKET_STATUS.HELD },
    { $set: { status: TICKET_STATUS.AVAILABLE, holdId: null, holdExpiresAt: null }, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) {
    // Lost a race with a concurrent release/payment — nothing left to do.
    return null;
  }

  await redis.eval(RELEASE_SCRIPT, 1, poolKey(ticket.ticketTypeId), String(ticketId));
  await redis.del(holdKey(ticketId));

  await Booking.updateMany(
    { ticketId, status: BOOKING_STATUS.PENDING_PAYMENT },
    { $set: { status: BOOKING_STATUS.EXPIRED } }
  );

  logger.info(`Released hold on ticket ${ticketId} (reason: ${reason})`);
  return updated;
}

// Removes a ticket's hold key without returning it to the pool — used when a
// hold transitions to "sold" rather than expiring/being released.
async function clearHoldKey(ticketId) {
  const redis = getRedisClient();
  await redis.del(holdKey(ticketId));
}

module.exports = {
  acquireHold,
  releaseHold,
  clearHoldKey,
  getAvailableCount,
  poolKey,
  holdKey,
  HOLD_KEY_PREFIX,
};
