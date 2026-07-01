const ApiError = require('../utils/ApiError');

// Higher-order middleware: validate(schema, 'body'|'params'|'query').
// Replaces req[property] with the validated/coerced value on success.
function validate(schema, property = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => d.message);
      return next(ApiError.badRequest('Validation failed', details));
    }

    req[property] = value;
    next();
  };
}

module.exports = validate;
