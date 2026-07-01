const router = require('express').Router();
const ticketController = require('../controllers/ticket.controller');

router.get('/summary', ticketController.getSummary);

module.exports = router;
