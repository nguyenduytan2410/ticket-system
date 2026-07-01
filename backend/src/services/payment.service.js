const Booking = require('../models/Booking');
const Ticket = require('../models/Ticket');
const holdService = require('./hold.service');
const ApiError = require('../utils/ApiError');
const { BOOKING_STATUS, TICKET_STATUS } = require('../utils/constants');
const { emitTicketSold, broadcastTicketCounts } = require('../sockets/ticket.socket');

/**
 * Simulated payment confirmation. Both updates below are atomic, status-guarded
 * conditional writes — they re-validate server-side that the hold is still
 * within its window, regardless of what the client's local countdown shows.
 */
async function confirmPayment(bookingId, buyerInfo) {
  const now = new Date();

  const booking = await Booking.findOneAndUpdate(
    { _id: bookingId, status: BOOKING_STATUS.PENDING_PAYMENT, holdExpiresAt: { $gt: now } },
    { $set: { status: BOOKING_STATUS.PAID, paidAt: now, ...buyerInfo } },
    { new: true }
  );

  if (!booking) {
    throw ApiError.gone('Hold has expired or this booking can no longer be paid, please select a ticket again');
  }

  const ticket = await Ticket.findOneAndUpdate(
    { _id: booking.ticketId, status: TICKET_STATUS.HELD },
    { $set: { status: TICKET_STATUS.SOLD, bookingId: booking._id }, $inc: { version: 1 } },
    { new: true }
  );

  if (!ticket) {
    // Lost a race with an expiry release that landed between the two updates.
    await Booking.updateOne({ _id: booking._id }, { $set: { status: BOOKING_STATUS.EXPIRED } });
    throw ApiError.gone('Hold expired right before payment completed, please select a ticket again');
  }

  await holdService.clearHoldKey(ticket._id);

  emitTicketSold({ ticketId: ticket._id, ticketTypeId: ticket.ticketTypeId });
  await broadcastTicketCounts();

  return { booking, ticket };
}

module.exports = { confirmPayment };
