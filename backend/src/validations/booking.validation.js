const Joi = require('joi');

const holdTicketSchema = Joi.object({
  ticketTypeId: Joi.string().hex().length(24).required(),
});

module.exports = { holdTicketSchema };
