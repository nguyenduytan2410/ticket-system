const router = require('express').Router();
const validate = require('../middlewares/validate');
const { holdTicketSchema } = require('../validations/booking.validation');
const bookingController = require('../controllers/booking.controller');

router.post('/hold', validate(holdTicketSchema), bookingController.holdTicket);

module.exports = router;
