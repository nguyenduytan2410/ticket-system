const router = require('express').Router();

router.use('/tickets', require('./ticket.routes'));
router.use('/bookings', require('./booking.routes'));
router.use('/payments', require('./payment.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
