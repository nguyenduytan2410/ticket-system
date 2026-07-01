const mongoose = require('mongoose');
const { BOOKING_STATUS } = require('../utils/constants');

const bookingSchema = new mongoose.Schema(
  {
    ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
    ticketTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketType', required: true },
    buyerName: { type: String, default: null },
    buyerEmail: { type: String, default: null },
    buyerPhone: { type: String, default: null },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.PENDING_PAYMENT,
    },
    holdExpiresAt: { type: Date, required: true },
    amount: { type: Number, required: true },
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
