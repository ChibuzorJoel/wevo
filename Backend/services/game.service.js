// src/services/game.service.js — shared game lifecycle logic (REST + chat offers + ads).
const { Game, User, Follow, Conversation } = require("../models");
const AppError = require("../utils/AppError");
const coinService = require("./coin.service");
const notif = require("./notification.service");
const realtime = require("./realtime");
const anticheat = require("./anticheat.service");

const same = (a, b) => a && b && String(a) === String(b);
exports.isPlayer = (game, userId) => same(game.player1, userId) || same(game.player2, userId);
exports.opponentOf = (game, userId) => (same(game.player1, userId) ? game.player2 : game.player1);

const labelOf = (t) => ({ PUBG_MOBILE: "PUBG Mobile", EIGHT_BALL: "8 Ball Pool", FIFA_PS5: "FIFA (PS5)", ONLINE_BROWSER: "Browser game", OTHER: "game" }[t] || t);
exports.labelOf = labelOf;

/** Can `challengerId` challenge `targetId`? (blocking + privacy) */
exports.assertCanChallenge = async (challengerId, targetId) => {
  const target = await User.findById(targetId).select("blocked settings.privacy isBanned username");
  if (!target || target.isBanned) throw new AppError("Opponent not found.", 404);
  if (same(challengerId, targetId)) throw new AppError("You cannot challenge yourself.", 400);
  if (target.blocked.some((b) => same(b, challengerId))) throw new AppError("This player is not accepting challenges from you.", 403);
  const rule = target.settings?.privacy?.allowChallengesFrom;
  if (rule === "NOBODY") throw new AppError(`${target.username} is not accepting challenges.`, 403);
  if (rule === "FOLLOWING") {
    const follows = await Follow.exists({ follower: targetId, following: challengerId });
    if (!follows) throw new AppError(`${target.username} only accepts challenges from people they follow.`, 403);
  }
  return target;
};

/**
 * Move a PENDING game to IN_PROGRESS for `userId` and escrow both stakes.
 * The status flip is an atomic compare-and-set so two people can't accept the same open challenge.
 */
exports.acceptGame = async (gameId, userId) => {
  const game = await Game.findOneAndUpdate(
    {
      _id: gameId, status: "PENDING", player1: { $ne: userId },
      $or: [{ player2: null }, { player2: userId }],
    },
    { status: "IN_PROGRESS", player2: userId, startedAt: new Date() },
    { returnDocument: "after" }
  );
  if (!game) {
    const g = await Game.findById(gameId);
    if (!g) throw new AppError("Game not found.", 404);
    if (same(g.player1, userId)) throw new AppError("You can't accept your own challenge.", 400);
    if (g.player2 && !same(g.player2, userId)) throw new AppError("This challenge was not sent to you.", 403);
    throw new AppError("This game is no longer available.", 400);
  }
  if (game.stakeAmount > 0) {
    try {
      await coinService.escrowStake(game.player1, userId, game.stakeAmount, game._id);
    } catch (err) {
      // roll the status back so the challenge can still be accepted later
      await Game.updateOne({ _id: game._id }, { status: "PENDING", startedAt: null, ...(game.isAd || !game.conversation ? { player2: null } : {}) });
      throw err;
    }
  }
  await game.populate([{ path: "player1", select: "username photoUrl" }, { path: "player2", select: "username photoUrl" }]);
  const me = String(userId) === String(game.player1._id) ? game.player1 : game.player2;
  notif.send(game.player1._id, {
    type: "MATCH_INVITE", title: "Challenge accepted! 🏁",
    body: `${me.username} accepted your ${labelOf(game.gameType)} challenge${game.stakeAmount ? ` for ${game.stakeAmount} coins` : ""}. Game on!`,
    data: { gameId: game._id, conversationId: game.conversation, fromUserId: userId },
  });
  [game.player1._id, game.player2._id].forEach((p) => realtime.toUser(p, "game:update", { gameId: String(game._id), status: game.status }));
  return game;
};

/** Make sure an accepted game has a chat thread between the two players (open challenges / ads / invites). */
exports.ensureConversation = async (game) => {
  if (game.conversation) return game.conversation;
  const a = game.player1._id || game.player1, b = game.player2._id || game.player2;
  const directKey = Conversation.keyFor(a, b);
  let convo = await Conversation.findOne({ directKey });
  if (!convo) {
    try { convo = await Conversation.create({ participants: [a, b], createdBy: a, directKey }); }
    catch (e) { if (e.code === 11000) convo = await Conversation.findOne({ directKey }); else throw e; }
  }
  await Game.updateOne({ _id: game._id }, { conversation: convo._id });
  game.conversation = convo._id;
  return convo._id;
};

exports.notifyStaff = async (payload) => {
  const staff = await User.find({ role: { $in: ["MODERATOR", "ADMIN"] }, isBanned: false }).select("_id").limit(50);
  staff.forEach((s) => notif.send(s._id, { type: "MODERATION", ...payload }));
};

/** Register a result screenshot for a game (from chat or the game endpoint). */
exports.attachProof = async (game, userId, file) => {
  if (!exports.isPlayer(game, userId)) throw new AppError("You are not a participant in this game.", 403);
  if (!["IN_PROGRESS", "AWAITING_VERIFICATION", "DISPUTED"].includes(game.status)) {
    throw new AppError("This game is not accepting result screenshots.", 400);
  }
  const url = file.publicUrl;
  game.screenshots.push({ user: userId, url, hash: file.hash });
  game.screenshotUrl = url;
  const first = game.status === "IN_PROGRESS";
  if (first) game.status = "AWAITING_VERIFICATION";
  await anticheat.inspect(game, { hash: file.hash });
  await game.save();

  if (first) {
    const opp = exports.opponentOf(game, userId);
    if (opp) notif.send(opp, { type: "GAME_RESULT", title: "Result screenshot submitted 📸", body: "Your opponent submitted a result. A moderator will verify it.", data: { gameId: game._id, conversationId: game.conversation, fromUserId: userId } });
    exports.notifyStaff({ title: "Game awaiting verification", body: `A ${labelOf(game.gameType)} match needs review.`, data: { gameId: game._id } });
  }
  [game.player1, game.player2].filter(Boolean).forEach((p) => realtime.toUser(p, "game:update", { gameId: String(game._id), status: game.status }));
  return game;
};
