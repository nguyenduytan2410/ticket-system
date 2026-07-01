const Joi = require('joi');

const confirmPaymentSchema = Joi.object({
  bookingId: Joi.string().hex().length(24).required(),
  buyerName: Joi.string().trim().min(2).max(100).required(),
  buyerEmail: Joi.string().trim().email().required(),
  buyerPhone: Joi.string()
    .trim()
    .pattern(/^[0-9+\-\s]{8,15}$/)
    .required(),
});

module.exports = { confirmPaymentSchema };
