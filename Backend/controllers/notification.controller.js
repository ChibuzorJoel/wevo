// src/controllers/notification.controller.js
const { Notification } = require("../models");
const AppError = require("../utils/AppError");
const { ok, paging, pagination } = require("../utils/respond");

const GROUPS = {
  match: ["MATCH_INVITE", "PLAYER_READY"],
  coin: ["COIN_RECEIVED"],
  social: ["LIKE", "COMMENT", "FOLLOW", "SHARE"],
  event: ["SERVER_EVENT"],
  result: ["GAME_RESULT", "MODERATION"],
};

exports.fetch = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 30 });
    const filter = {
      user: req.user._id,
      ...(req.query.unreadOnly === "true" && { isRead: false }),
      ...(GROUPS[req.query.group] && { type: { $in: GROUPS[req.query.group] } }),
      ...(req.query.type && { type: req.query.type }),
    };
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user._id, isRead: false }),
    ]);
    ok(res, { notifications, unreadCount, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.unreadCount = async (req, res, next) => {
  try { ok(res, { unreadCount: await Notification.countDocuments({ user: req.user._id, isRead: false }) }); } catch (e) { next(e); }
};

exports.markRead = async (req, res, next) => {
  try {
    const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { returnDocument: "after" });
    if (!n) throw new AppError("Notification not found.", 404);
    ok(res, { notification: n });
  } catch (err) { next(err); }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const { modifiedCount } = await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    ok(res, { message: `${modifiedCount} notifications marked as read.`, modifiedCount });
  } catch (err) { next(err); }
};

exports.deleteNotification = async (req, res, next) => {
  try {
    const n = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!n) throw new AppError("Notification not found.", 404);
    ok(res, { message: "Notification deleted." });
  } catch (err) { next(err); }
};

exports.clearAll = async (req, res, next) => {
  try { await Notification.deleteMany({ user: req.user._id, isRead: true }); ok(res, { message: "Read notifications cleared." }); } catch (e) { next(e); }
};
