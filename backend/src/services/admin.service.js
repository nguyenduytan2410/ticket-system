const Ticket = require('../models/Ticket');
const Booking = require('../models/Booking');
const { TICKET_STATUS, BOOKING_STATUS } = require('../utils/constants');

async function getStats() {
  const [soldCount, revenueAgg] = await Promise.all([
    Ticket.countDocuments({ status: TICKET_STATUS.SOLD }),
    Booking.aggregate([
      { $match: { status: BOOKING_STATUS.PAID } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    soldCount,
    totalRevenue: revenueAgg[0]?.total || 0,
  };
}

async function getHeldTicketsList() {
  const tickets = await Ticket.find({ status: TICKET_STATUS.HELD })
    .populate('ticketTypeId', 'name price')
    .sort({ holdExpiresAt: 1 })
    .lean();

  return tickets.map((t) => ({
    ticketId: t._id,
    code: t.code,
    ticketTypeName: t.ticketTypeId?.name,
    price: t.ticketTypeId?.price,
    holdExpiresAt: t.holdExpiresAt,
  }));
}

module.exports = { getStats, getHeldTicketsList };
