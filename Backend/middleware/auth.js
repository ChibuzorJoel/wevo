// src/middleware/auth.js
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const AppError = require("../utils/AppError");

/** Verifies Bearer JWT and attaches req.user. */
exports.authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) throw new AppError("No token provided", 401);

    let payload;
    try {
      payload = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    } catch {
      throw new AppError("Invalid or expired token", 401);
    }
    if (payload.type && payload.type !== "access") throw new AppError("Invalid token type", 401);

    const user = await User.findById(payload.userId).select("_id username role coinBalance photoUrl twoFAEnabled");
    if (!user) throw new AppError("User no longer exists", 401);
    if (user.isBanned) throw new AppError("This account has been suspended", 403);

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

/** Guard specific roles. Must come after authenticate. */
exports.requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError("Not authenticated", 401));
  if (!roles.includes(req.user.role)) {
    return next(new AppError("You do not have permission to perform this action", 403));
  }
  next();
};

exports.isStaff = (user) => ["MODERATOR", "ADMIN"].includes(user.role);
