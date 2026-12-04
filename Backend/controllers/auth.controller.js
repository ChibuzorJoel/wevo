// src/controllers/auth.controller.js
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const AppError = require("../utils/AppError");
const totp = require("../utils/totp");
const { ok, created } = require("../utils/respond");

const signTokens = (userId) => ({
  accessToken: jwt.sign({ userId, type: "access" }, process.env.JWT_SECRET, { expiresIn: process.env.ACCESS_TOKEN_TTL || "1h" }),
  refreshToken: jwt.sign({ userId, type: "refresh" }, process.env.JWT_REFRESH_SECRET, { expiresIn: "30d" }),
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.register = async (req, res, next) => {
  try {
    const username = String(req.body.username || "").trim();
    const email = String(req.body.email || "").toLowerCase().trim();
    const { password } = req.body;

    if (!username || !email || !password) throw new AppError("username, email and password are required", 400);
    if (!/^[A-Za-z0-9_.]{3,30}$/.test(username)) throw new AppError("Username must be 3–30 letters, numbers, dots or underscores", 400);
    if (!EMAIL_RE.test(email)) throw new AppError("Please enter a valid email address", 400);
    if (String(password).length < 6) throw new AppError("Password must be at least 6 characters", 400);

    const existing = await User.findOne({ $or: [{ email }, { username: new RegExp(`^${username}$`, "i") }] });
    if (existing) throw new AppError("Username or email is already taken", 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const welcomeBonus = Number(process.env.WELCOME_BONUS_COINS || 0);
    const user = await User.create({ username, email, passwordHash, coinBalance: welcomeBonus });

    created(res, { user, ...signTokens(user._id) });
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password, code } = req.body;
    if (!email || !password) throw new AppError("email and password are required", 400);

    // allow login with either email or username
    let user = await User.findByCredentials(email, password);
    if (!user) {
      const byName = await User.findOne({ username: email }).select("+passwordHash +twoFASecret");
      if (byName && (await byName.comparePassword(password))) user = byName;
    }
    if (!user) throw new AppError("Invalid email or password", 401);
    if (user.isBanned) throw new AppError("This account has been suspended", 403);

    if (user.twoFAEnabled) {
      if (!code) throw new AppError("Two-factor code required", 401, { requires2FA: true });
      if (!totp.verify(user.twoFASecret, code)) throw new AppError("Invalid two-factor code", 401, { requires2FA: true });
    }

    user.lastSeenAt = new Date();
    await user.save();
    ok(res, { user, ...signTokens(user._id) });
  } catch (err) { next(err); }
};

exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) throw new AppError("refreshToken is required", 400);
    let payload;
    try { payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET); }
    catch { throw new AppError("Invalid or expired refresh token", 401); }
    if (payload.type && payload.type !== "refresh") throw new AppError("Invalid token type", 401);

    const user = await User.findById(payload.userId).select("_id isBanned");
    if (!user || user.isBanned) throw new AppError("User not found", 401);
    ok(res, signTokens(user._id));
  } catch (err) { next(err); }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) throw new AppError("currentPassword and newPassword are required", 400);
    if (newPassword.length < 6) throw new AppError("New password must be at least 6 characters", 400);

    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!(await user.comparePassword(currentPassword))) throw new AppError("Current password is incorrect", 400);

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    ok(res, { message: "Password updated successfully" });
  } catch (err) { next(err); }
};
