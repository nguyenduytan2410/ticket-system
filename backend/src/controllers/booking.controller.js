const asyncHandler = require('../middlewares/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const bookingService = require('../services/booking.service');

const holdTicket = asyncHandler(async (req, res) => {
  const { ticketTypeId } = req.body;
  const { booking, ticket } = await bookingService.createHoldBooking(ticketTypeId);

  sendSuccess(
    res,
    {
      bookingId: booking._id,
      ticketId: ticket._id,
      ticketTypeId: booking.ticketTypeId,
      amount: booking.amount,
      holdExpiresAt: booking.holdExpiresAt,
      serverTime: new Date().toISOString(),
    },
    201
  );
});

module.exports = { holdTicket };
