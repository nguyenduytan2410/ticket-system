const router = require('express').Router();
const validate = require('../middlewares/validate');
const { confirmPaymentSchema } = require('../validations/payment.validation');
const paymentController = require('../controllers/payment.controller');

router.post('/confirm', validate(confirmPaymentSchema), paymentController.confirmPayment);

module.exports = router;
