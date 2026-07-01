const mongoose = require('mongoose');
const { TICKET_STATUS } = require('../utils/constants');

const ticketSchema = new mongoose.Schema(
  {
    ticketTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketType', required: true },
    code: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.AVAILABLE,
    },
    holdId: { type: String, default: null },
    holdExpiresAt: { type: Date, default: null },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    // Incremented on every state transition; gives an audit trail of how many
    // times a ticket changed hands (available -> held -> sold/available...).
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ticketSchema.index({ status: 1, ticketTypeId: 1 });
ticketSchema.index({ holdExpiresAt: 1 }, { sparse: true });

module.exports = mongoose.model('Ticket', ticketSchema);
