const Booking = require('../models/Booking');
const Ticket = require('../models/Ticket');
const holdService = require('./hold.service');
const { getTicketTypeById } = require('./ticket.service');
const ApiError = require('../utils/ApiError');
const { BOOKING_STATUS } = require('../utils/constants');
const { emitTicketHeld, broadcastTicketCounts } = require('../sockets/ticket.socket');

async function createHoldBooking(ticketTypeId) {
  const ticketType = await getTicketTypeById(ticketTypeId);
  if (!ticketType) {
    throw ApiError.notFound('Ticket type not found');
  }

  const { ticket, holdExpiresAt } = await holdService.acquireHold(ticketTypeId);

  const booking = await Booking.create({
    ticketId: ticket._id,
    ticketTypeId,
    status: BOOKING_STATUS.PENDING_PAYMENT,
    holdExpiresAt,
    amount: ticketType.price,
  });

  await Ticket.updateOne({ _id: ticket._id }, { $set: { bookingId: booking._id } });

  emitTicketHeld({ ticketId: ticket._id, ticketTypeId, holdExpiresAt });
  await broadcastTicketCounts();

  return { booking, ticket, ticketType };
}

module.exports = { createHoldBooking };
