const { getIoSafe } = require('../config/socket');
const ticketService = require('../services/ticket.service');
const logger = require('../utils/logger');

const ADMIN_ROOM = 'admin-room';

function registerTicketSocketHandlers(io) {
  io.on('connection', async (socket) => {
    logger.info(`Socket connected: ${socket.id}${socket.data.isAdmin ? ' (admin)' : ''}`);

    try {
      const ticketTypes = await ticketService.getTicketTypeSummaries();
      socket.emit('ticket:counts', { ticketTypes, serverTime: new Date().toISOString() });
    } catch (err) {
      logger.error('Failed to send initial ticket:counts snapshot', err);
    }

    if (socket.data.isAdmin) {
      socket.join(ADMIN_ROOM);
      try {
        // Required lazily to avoid pulling Mongo-model-heavy admin.service
        // into the require graph of every socket connection at module load time.
        const { getHeldTicketsList } = require('../services/admin.service');
        const heldTickets = await getHeldTicketsList();
        socket.emit('admin:heldList', { heldTickets });
      } catch (err) {
        logger.error('Failed to send initial admin:heldList snapshot', err);
      }
    }

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });
}

// Broadcasts the current available/held/sold snapshot to every connected
// client, plus the detailed held-ticket list to admin sockets only. Called
// after any ticket state transition (hold/release/sell).
async function broadcastTicketCounts() {
  const io = getIoSafe();
  if (!io) return; // no socket server running (e.g. unit tests) — skip silently

  const ticketTypes = await ticketService.getTicketTypeSummaries();
  io.emit('ticket:counts', { ticketTypes, serverTime: new Date().toISOString() });

  const { getHeldTicketsList } = require('../services/admin.service');
  const heldTickets = await getHeldTicketsList();
  io.to(ADMIN_ROOM).emit('admin:heldList', { heldTickets });
}

function emitTicketHeld({ ticketId, ticketTypeId, holdExpiresAt }) {
  const io = getIoSafe();
  if (!io) return;
  io.emit('ticket:held', { ticketId, ticketTypeId, holdExpiresAt });
}

function emitTicketReleased({ ticketId, ticketTypeId }) {
  const io = getIoSafe();
  if (!io) return;
  io.emit('ticket:released', { ticketId, ticketTypeId });
}

function emitTicketSold({ ticketId, ticketTypeId }) {
  const io = getIoSafe();
  if (!io) return;
  io.emit('ticket:sold', { ticketId, ticketTypeId });
}

module.exports = {
  registerTicketSocketHandlers,
  broadcastTicketCounts,
  emitTicketHeld,
  emitTicketReleased,
  emitTicketSold,
};
