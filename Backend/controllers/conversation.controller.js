// src/controllers/conversation.controller.js — Chat menu: 1-on-1 + group chats for game negotiation.
const { Conversation, Message, Game, User } = require("../models");
const AppError = require("../utils/AppError");
const messageService = require("../services/message.service");
const gameService = require("../services/game.service");
const anticheat = require("../services/anticheat.service");
const realtime = require("../services/realtime");
const { publicUrl } = require("../middleware/upload");
const { isStaff } = require("../middleware/auth");
const { ok, created, paging, pagination } = require("../utils/respond");

const ACTIVE = ["IN_PROGRESS", "AWAITING_VERIFICATION", "DISPUTED"];
const USER_FIELDS = "username photoUrl";

const shape = async (convo, meId) => {
  const c = convo.toJSON();
  const me = String(meId);
  const readAt = convo.reads.find((r) => String(r.user) === me)?.at || new Date(0);
  const [unread, activeGame] = await Promise.all([
    Message.countDocuments({ conversation: convo._id, createdAt: { $gt: readAt }, sender: { $ne: meId }, messageType: { $ne: "SYSTEM" } }),
    Game.findOne({ conversation: convo._id, status: { $in: ACTIVE } }).select("status stakeAmount gameType player1 player2 claimedBy claimedWinner").lean(),
  ]);
  const others = c.participants.filter((p) => String(p.id || p._id) !== me);
  return {
    id: c.id, isGroup: c.isGroup,
    name: c.isGroup ? c.name : others[0]?.username || "Unknown",
    photoUrl: c.isGroup ? null : others[0]?.photoUrl || null,
    participants: c.participants, otherUserId: !c.isGroup ? others[0]?.id : null,
    lastMessage: c.lastMessage, updatedAt: c.updatedAt, unread,
    activeGame: activeGame ? { ...activeGame, id: activeGame._id } : null,
  };
};

exports.list = async (req, res, next) => {
  try {
    const convos = await Conversation.find({ participants: req.user._id }).sort({ updatedAt: -1 }).limit(100).populate("participants", USER_FIELDS);
    ok(res, { conversations: await Promise.all(convos.map((c) => shape(c, req.user._id))) });
  } catch (e) { next(e); }
};

exports.create = async (req, res, next) => {
  try {
    const { userId, userIds, name } = req.body;
    if (userId) {
      if (String(userId) === String(req.user._id)) throw new AppError("You can't message yourself.", 400);
      const other = await User.findById(userId).select("blocked isBanned");
      if (!other || other.isBanned) throw new AppError("User not found.", 404);
      if (other.blocked.some((b) => String(b) === String(req.user._id))) throw new AppError("You can't message this user.", 403);
      const directKey = Conversation.keyFor(req.user._id, userId);
      let convo = await Conversation.findOne({ directKey });
      let isNew = false;
      if (!convo) {
        try { convo = await Conversation.create({ participants: [req.user._id, userId], createdBy: req.user._id, directKey }); isNew = true; }
        catch (err) { if (err.code === 11000) convo = await Conversation.findOne({ directKey }); else throw err; }
      }
      await convo.populate("participants", USER_FIELDS);
      return (isNew ? created : ok)(res, { conversation: await shape(convo, req.user._id) });
    }
    const ids = [...new Set((userIds || []).map(String))].filter((i) => i !== String(req.user._id));
    if (!name || ids.length < 2) throw new AppError("Group chats need a name and at least 2 other players.", 400);
    if (ids.length > 19) throw new AppError("Groups can have at most 20 players.", 400);
    const found = await User.countDocuments({ _id: { $in: ids }, isBanned: false });
    if (found !== ids.length) throw new AppError("One or more players were not found.", 404);
    const convo = await Conversation.create({ isGroup: true, name, participants: [req.user._id, ...ids], createdBy: req.user._id });
    await convo.populate("participants", USER_FIELDS);
    ids.forEach((i) => realtime.toUser(i, "conversation:update", { conversationId: String(convo._id) }));
    created(res, { conversation: await shape(convo, req.user._id) });
  } catch (e) { next(e); }
};

exports.get = async (req, res, next) => {
  try {
    const convo = await messageService.assertConversationMember(req.params.id, req.user._id, { staff: isStaff(req.user) });
    await convo.populate("participants", USER_FIELDS);
    ok(res, { conversation: await shape(convo, req.user._id) });
  } catch (e) { next(e); }
};

exports.messages = async (req, res, next) => {
  try {
    await messageService.assertConversationMember(req.params.id, req.user._id, { staff: isStaff(req.user) });
    const { limit } = paging(req.query, { defLimit: 50, maxLimit: 100 });
    const filter = { conversation: req.params.id, ...(req.query.before && { createdAt: { $lt: new Date(req.query.before) } }) };
    const rows = await Message.find(filter).sort({ createdAt: -1 }).limit(limit).populate("sender", USER_FIELDS);
    ok(res, { messages: rows.reverse(), hasMore: rows.length === limit });
  } catch (e) { next(e); }
};

exports.send = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isShot = !!req.file;
    const message = await messageService.create({
      senderId: req.user._id, conversationId: id,
      content: req.body.content, messageType: isShot ? "SCREENSHOT" : "TEXT",
      screenshotUrl: isShot ? publicUrl(req.file) : null,
    });

    // A screenshot sent during an active match counts as proof of the result.
    if (isShot) {
      const game = await Game.findOne({ conversation: id, status: "IN_PROGRESS" });
      if (game && gameService.isPlayer(game, req.user._id)) {
        await gameService.attachProof(game, req.user._id, { publicUrl: publicUrl(req.file), hash: anticheat.hashUpload(req.file) });
      }
    }
    created(res, { message });
  } catch (e) { next(e); }
};

// POST /:id/offer  { amount, gameType?, conditions? } — "Send Coin Offer"
exports.offer = async (req, res, next) => {
  try {
    const convo = await messageService.assertConversationMember(req.params.id, req.user._id);
    if (convo.isGroup) throw new AppError("Stake offers can only be sent in 1-on-1 chats.", 400);
    const amount = Number(req.body.amount);
    if (!Number.isInteger(amount) || amount <= 0) throw new AppError("Enter a valid coin amount.", 400);
    const gameType = req.body.gameType || "OTHER";
    if (!Game.GAME_TYPES.includes(gameType)) throw new AppError("Unknown game type.", 400);

    const me = await User.findById(req.user._id).select("coinBalance");
    if (me.coinBalance < amount) throw new AppError("You don't have enough coins for this offer.", 400);
    const opponent = convo.participants.find((p) => String(p) !== String(req.user._id));
    await gameService.assertCanChallenge(req.user._id, opponent);
    if (await Game.exists({ conversation: convo._id, status: { $in: ACTIVE } })) throw new AppError("Finish your current match in this chat first.", 400);

    // newer offer replaces my older pending ones
    await Message.updateMany({ conversation: convo._id, sender: req.user._id, messageType: "COIN_OFFER", "offer.status": "PENDING" }, { "offer.status": "EXPIRED" });

    const message = await messageService.create({
      senderId: req.user._id, conversationId: convo._id, messageType: "COIN_OFFER",
      content: req.body.conditions || null, offer: { amount, gameType, conditions: req.body.conditions || null, status: "PENDING" },
    });
    require("../services/notification.service").send(opponent, {
      type: "MATCH_INVITE", title: "New stake offer 💰",
      body: `${req.user.username} offered a ${amount} coin ${gameService.labelOf(gameType)} match.`,
      data: { conversationId: convo._id, messageId: message._id, fromUserId: req.user._id, stake: amount, actionRequired: true },
    });
    created(res, { message });
  } catch (e) { next(e); }
};

// POST /:id/offers/:messageId/respond  { accept: boolean }
exports.respondOffer = async (req, res, next) => {
  try {
    const convo = await messageService.assertConversationMember(req.params.id, req.user._id);
    const accept = req.body.accept === true || req.body.accept === "true";
    const status = accept ? "ACCEPTED" : "DECLINED";

    // atomic claim: only a pending offer, not from me
    const msg = await Message.findOneAndUpdate(
      { _id: req.params.messageId, conversation: convo._id, messageType: "COIN_OFFER", "offer.status": "PENDING", sender: { $ne: req.user._id } },
      { "offer.status": status }, { returnDocument: "after" }
    );
    if (!msg) throw new AppError("This offer is no longer available.", 400);

    let game = null;
    if (accept) {
      try {
        if (await Game.exists({ conversation: convo._id, status: { $in: ACTIVE } })) throw new AppError("Finish your current match in this chat first.", 400);
        const draft = await Game.create({
          conversation: convo._id, player1: msg.sender, player2: req.user._id,
          gameType: msg.offer.gameType || "OTHER", stakeAmount: msg.offer.amount, conditions: msg.offer.conditions, status: "PENDING",
        });
        game = await gameService.acceptGame(draft._id, req.user._id).catch(async (err) => { await Game.deleteOne({ _id: draft._id }); throw err; });
        msg.offer.game = game._id;
        await msg.save();
      } catch (err) {
        await Message.updateOne({ _id: msg._id }, { "offer.status": "PENDING" });   // let them retry
        throw err;
      }
    }
    await msg.populate("sender", USER_FIELDS);
    realtime.toRoom(`conversation:${convo._id}`, "message:update", msg.toJSON());

    await messageService.create({
      senderId: req.user._id, conversationId: convo._id, messageType: "SYSTEM",
      content: accept ? `🏁 ${req.user.username} accepted the ${msg.offer.amount} coin stake. Match started — good luck!` : `${req.user.username} declined the stake offer.`,
    });
    ok(res, { message: msg, game });
  } catch (e) { next(e); }
};

exports.markRead = async (req, res, next) => {
  try {
    const convo = await messageService.assertConversationMember(req.params.id, req.user._id);
    const mine = convo.reads.find((r) => String(r.user) === String(req.user._id));
    if (mine) mine.at = new Date(); else convo.reads.push({ user: req.user._id, at: new Date() });
    await Conversation.updateOne({ _id: convo._id }, { reads: convo.reads }, { timestamps: false });
    ok(res, { read: true });
  } catch (e) { next(e); }
};

exports.leave = async (req, res, next) => {
  try {
    const convo = await messageService.assertConversationMember(req.params.id, req.user._id);
    if (!convo.isGroup) throw new AppError("You can only leave group chats.", 400);
    convo.participants.pull(req.user._id);
    await convo.save();
    ok(res, { message: "You left the group." });
  } catch (e) { next(e); }
};
