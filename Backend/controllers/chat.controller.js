// src/controllers/chat.controller.js — game / server room chat (+ REST fallback for sockets)
const { Message, Game, Server } = require("../models");
const AppError = require("../utils/AppError");
const messageService = require("../services/message.service");
const { publicUrl } = require("../middleware/upload");
const { isStaff } = require("../middleware/auth");
const { ok, created, paging, pagination } = require("../utils/respond");

exports.getGameMessages = async (req, res, next) => {
  try {
    const { gameId } = req.params;
    const { page, limit, skip } = paging(req.query, { defLimit: 50 });
    await messageService.assertGameParticipant(gameId, req.user._id, { staff: isStaff(req.user) });
    const [messages, total] = await Promise.all([
      Message.find({ game: gameId }).sort({ createdAt: 1 }).skip(skip).limit(limit).populate("sender", "username photoUrl"),
      Message.countDocuments({ game: gameId }),
    ]);
    ok(res, { messages, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.getServerMessages = async (req, res, next) => {
  try {
    const { serverId } = req.params;
    const { page, limit, skip } = paging(req.query, { defLimit: 50 });
    await messageService.assertServerMember(serverId, req.user._id);
    const [messages, total] = await Promise.all([
      Message.find({ server: serverId }).sort({ createdAt: 1 }).skip(skip).limit(limit).populate("sender", "username photoUrl"),
      Message.countDocuments({ server: serverId }),
    ]);
    ok(res, { messages, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { gameId, serverId, conversationId, content } = req.body;
    const message = await messageService.create({
      senderId: req.user._id, gameId, serverId, conversationId, content,
      messageType: req.file ? "SCREENSHOT" : "TEXT", screenshotUrl: req.file ? publicUrl(req.file) : req.body.screenshotUrl,
    });
    created(res, { message });
  } catch (err) { next(err); }
};

exports.deleteMessage = async (req, res, next) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message) throw new AppError("Message not found.", 404);
    if (String(message.sender) !== String(req.user._id) && !isStaff(req.user)) throw new AppError("You cannot delete this message.", 403);
    await message.deleteOne();
    ok(res, { message: "Message deleted." });
  } catch (err) { next(err); }
};
