const TICKET_STATUS = {
  AVAILABLE: 'available',
  HELD: 'held',
  SOLD: 'sold',
};

const BOOKING_STATUS = {
  PENDING_PAYMENT: 'pending_payment',
  PAID: 'paid',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
};

module.exports = { TICKET_STATUS, BOOKING_STATUS };
