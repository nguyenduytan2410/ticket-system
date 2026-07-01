const TicketType = require('../models/TicketType');
const Ticket = require('../models/Ticket');
const { TICKET_STATUS } = require('../utils/constants');
const { getAvailableCount } = require('./hold.service');

async function getTicketTypeSummaries() {
  const ticketTypes = await TicketType.find().sort({ price: -1 }).lean();

  return Promise.all(
    ticketTypes.map(async (tt) => {
      const available = await getAvailableCount(tt._id);
      const sold = await Ticket.countDocuments({ ticketTypeId: tt._id, status: TICKET_STATUS.SOLD });
      const held = Math.max(tt.totalQuantity - available - sold, 0);
      return {
        ticketTypeId: String(tt._id),
        name: tt.name,
        price: tt.price,
        totalQuantity: tt.totalQuantity,
        available,
        held,
        sold,
      };
    })
  );
}

async function getTicketTypeById(ticketTypeId) {
  return TicketType.findById(ticketTypeId);
}

module.exports = { getTicketTypeSummaries, getTicketTypeById };
