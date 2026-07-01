const cron = require('node-cron');
const Ticket = require('../models/Ticket');
const holdService = require('../services/hold.service');
const { TICKET_STATUS } = require('../utils/constants');
const { emitTicketReleased, broadcastTicketCounts } = require('../sockets/ticket.socket');
const logger = require('../utils/logger');

/**
 * Safety-net sweeper: polls Mongo (the durable source of truth) for any
 * ticket still marked "held" past its holdExpiresAt and force-releases it.
 * Covers the case where the Redis keyspace-notification listener missed an
 * expiry event (see sockets/redisExpiry.listener.js for the fast-path).
 */
async function sweepExpiredHolds() {
  const expiredTickets = await Ticket.find({
    status: TICKET_STATUS.HELD,
    holdExpiresAt: { $lt: new Date() },
  }).select('_id ticketTypeId');

  if (expiredTickets.length === 0) return;

  logger.info(`Sweeper: found ${expiredTickets.length} expired hold(s) to release`);

  for (const ticket of expiredTickets) {
    try {
      const released = await holdService.releaseHold(ticket._id, { reason: 'sweeper' });
      if (released) {
        emitTicketReleased({ ticketId: ticket._id, ticketTypeId: ticket.ticketTypeId });
      }
    } catch (err) {
      logger.error(`Sweeper failed to release ticket ${ticket._id}:`, err);
    }
  }

  await broadcastTicketCounts();
}

function startReleaseSweeperJob() {
  return cron.schedule('*/10 * * * * *', () => {
    sweepExpiredHolds().catch((err) => logger.error('Sweeper job error:', err));
  });
}

module.exports = { startReleaseSweeperJob, sweepExpiredHolds };
