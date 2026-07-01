const asyncHandler = require('../middlewares/asyncHandler');
const { sendSuccess } = require('../utils/ApiResponse');
const authService = require('../services/auth.service');
const adminService = require('../services/admin.service');

const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const result = await authService.login(username, password);
  sendSuccess(res, result);
});

const getStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getStats();
  sendSuccess(res, stats);
});

const getHeldTickets = asyncHandler(async (req, res) => {
  const heldTickets = await adminService.getHeldTicketsList();
  sendSuccess(res, { heldTickets });
});

module.exports = { login, getStats, getHeldTickets };
