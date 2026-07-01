const asyncHandler = require('../middlewares/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const paymentService = require('../services/payment.service');

const confirmPayment = asyncHandler(async (req, res) => {
  const { bookingId, buyerName, buyerEmail, buyerPhone } = req.body;
  const { booking, ticket } = await paymentService.confirmPayment(bookingId, {
    buyerName,
    buyerEmail,
    buyerPhone,
  });

  sendSuccess(res, {
    bookingId: booking._id,
    ticketId: ticket._id,
    ticketCode: ticket.code,
    status: booking.status,
    paidAt: booking.paidAt,
    amount: booking.amount,
  });
});

module.exports = { confirmPayment };
