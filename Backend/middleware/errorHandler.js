// src/middleware/errorHandler.js
const logger = require("../utils/logger");

const normalise = (err) => {
  if (err.name === "ValidationError" && err.errors) {
    return { statusCode: 422, message: Object.values(err.errors).map((e) => e.message).join(", ") };
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "value";
    return { statusCode: 409, message: `${field} is already taken` };
  }
  if (err.name === "CastError") {
    return { statusCode: 400, message: `Invalid ${err.path}: ${err.value}` };
  }
  if (err.name === "MulterError") {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File too large (max 5MB)" : err.message;
    return { statusCode: err.code === "LIMIT_FILE_SIZE" ? 413 : 400, message };
  }
  if (err.message === "Only image files are allowed") return { statusCode: 400, message: err.message };
  if (err.type === "entity.parse.failed") return { statusCode: 400, message: "Malformed JSON body" };
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return { statusCode: 401, message: "Invalid or expired token" };
  }
  return { statusCode: err.statusCode || 500, message: err.message || "Internal Server Error" };
};

exports.errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  const { statusCode, message } = normalise(err);

  if (statusCode >= 500) {
    logger.error(`[${req.method}] ${req.originalUrl} → ${err.stack || err.message}`);
  }

  res.status(statusCode).json({
    status: "error",
    success: false,
    error: statusCode >= 500 && process.env.NODE_ENV === "production" ? "Internal Server Error" : message,
    message: statusCode >= 500 && process.env.NODE_ENV === "production" ? "Internal Server Error" : message,
    ...(err.extra && Object.keys(err.extra).length ? err.extra : {}),
    ...(process.env.NODE_ENV === "development" && statusCode >= 500 && { stack: err.stack }),
  });
};
