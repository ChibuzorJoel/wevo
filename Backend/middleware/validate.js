// src/middleware/validate.js
// Optional Zod validation middleware (only used if you install zod).
const AppError = require("../utils/AppError");

exports.validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issues = result.error.issues || result.error.errors || [];
    const message = issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
    return next(new AppError(message, 422));
  }
  req.body = result.data;
  next();
};
