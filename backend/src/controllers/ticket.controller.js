const asyncHandler = require('../middlewares/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const ticketService = require('../services/ticket.service');

const getSummary = asyncHandler(async (req, res) => {
  const ticketTypes = await ticketService.getTicketTypeSummaries();
  sendSuccess(res, { ticketTypes, serverTime: new Date().toISOString() });
});

module.exports = { getSummary };
