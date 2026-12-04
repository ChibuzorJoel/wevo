// src/utils/AppError.js
// Exported BOTH as the class itself and as a named property, so
//   const AppError = require("../utils/AppError");
//   const { AppError } = require("../utils/AppError");
// both work (the original code mixed the two styles and crashed).
class AppError extends Error {
  constructor(message, statusCode = 500, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.name = "AppError";
    this.extra = extra;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

module.exports = AppError;
module.exports.AppError = AppError;
