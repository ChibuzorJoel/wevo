// src/controllers/game.controller.js
const { Game, User, Post, Message } = require("../models");
const AppError = require("../utils/AppError");
const coinService = require("../services/coin.service");
const notifService = require("../services/notification.service");
const gameService = require("../services/game.service");
const messageService = require("../services/message.service");
const anticheat = require("../services/anticheat.service");
const realtime = require("../services/realtime");
const { publicUrl } = require("../middleware/upload");
const { isStaff } = require("../middleware/auth");
const { ok, created, paging, pagination } = require("../utils/respond");

const POP = [
  ["player1", "username photoUrl"], ["player2", "username photoUrl"],
  ["winner", "username photoUrl"], ["server", "name gameType"],
];
const populate = (q) => POP.reduce((acc, [p, s]) => acc.populate(p, s), q);

const systemNote = async (game, userId, text) => {
  if (!game.conversation) return;
  try { await messageService.create({ senderId: userId, conversationId: game.conversation, content: text, messageType: "SYSTEM" }); } catch { /* chat note is best-effort */ }
};

// POST /api/game/start — create a challenge (1v1 invite when opponentId is given, open challenge otherwise)
exports.startGame = async (req, res, next) => {
  try {
    const { serverId, opponentId, gameType, title, conditions, conversationId } = req.body;
    const stakeAmount = Number(req.body.stakeAmount || 0);
    if (!gameType) throw new AppError("gameType is required.", 400);
    if (!Game.GAME_TYPES.includes(gameType)) throw new AppError("Unknown gameType.", 400);
    if (!Number.isInteger(stakeAmount) || stakeAmount < 0) throw new AppError("stakeAmount must be a whole number ≥ 0.", 400);

    if (opponentId) await gameService.assertCanChallenge(req.user._id, opponentId);
    if (stakeAmount > 0) {
      const me = await User.findById(req.user._id).select("coinBalance");
      if (me.coinBalance < stakeAmount) throw new AppError("Insufficient coins for this stake amount.", 400);
    }

    const game = await Game.create({
      server: serverId || null, conversation: conversationId || null,
      player1: req.user._id, player2: opponentId || null,
      gameType, stakeAmount, title: title || null, conditions: conditions || null, status: "PENDING",
    });
    const full = await populate(Game.findById(game._id));

    if (opponentId) {
      await notifService.send(opponentId, {
        type: "MATCH_INVITE", title: "You've been challenged! 🎮",
        body: `${req.user.username} challenged you to ${gameService.labelOf(gameType)} for ${stakeAmount} coins.`,
        data: { gameId: game._id, fromUserId: req.user._id, stake: stakeAmount, actionRequired: true },
      });
    }
    created(res, { game: full });
  } catch (err) { next(err); }
};

// GET /api/game/open — open challenges anyone can accept (ads first)
exports.listOpen = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const filter = {
      status: "PENDING", player2: null, player1: { $ne: req.user._id },
      ...(req.query.serverId && { server: req.query.serverId }),
      ...(req.query.gameType && { gameType: req.query.gameType }),
    };
    const me = await User.findById(req.user._id).select("blocked");
    if (me.blocked.length) filter.player1 = { $ne: req.user._id, $nin: me.blocked };
    const [games, total] = await Promise.all([
      populate(Game.find(filter).sort({ isAd: -1, createdAt: -1 }).skip(skip).limit(limit)),
      Game.countDocuments(filter),
    ]);
    ok(res, { games, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

// GET /api/game/incoming — challenges sent directly to me
exports.listIncoming = async (req, res, next) => {
  try {
    const games = await populate(Game.find({ player2: req.user._id, status: "PENDING" }).sort({ createdAt: -1 }).limit(50));
    ok(res, { games });
  } catch (err) { next(err); }
};

exports.acceptGame = async (req, res, next) => {
  try {
    const game = await gameService.acceptGame(req.params.gameId, req.user._id);
    await gameService.ensureConversation(game);
    await systemNote(game, req.user._id, `🏁 Match started — ${game.stakeAmount} coins staked each. Good luck!`);
    ok(res, { game, conversationId: game.conversation });
  } catch (err) { next(err); }
};

exports.declineGame = async (req, res, next) => {
  try {
    const game = await Game.findOneAndUpdate(
      { _id: req.params.gameId, status: "PENDING", player2: req.user._id },
      { status: "DECLINED" }, { returnDocument: "after" }
    );
    if (!game) throw new AppError("No pending challenge to decline.", 404);
    notifService.send(game.player1, { type: "MATCH_INVITE", title: "Challenge declined", body: `${req.user.username} declined your challenge.`, data: { gameId: game._id } });
    ok(res, { game });
  } catch (err) { next(err); }
};

// POST /api/game/submit_screenshot  (multipart: gameId + screenshot, or screenshotUrl)
exports.submitScreenshot = async (req, res, next) => {
  try {
    const { gameId } = req.body;
    if (!gameId) throw new AppError("gameId is required.", 400);
    if (!req.file && !req.body.screenshotUrl) throw new AppError("A screenshot file or URL is required.", 400);

    const game = await Game.findById(gameId);
    if (!game) throw new AppError("Game not found.", 404);
    const file = req.file
      ? { publicUrl: publicUrl(req.file), hash: anticheat.hashUpload(req.file) }
      : { publicUrl: req.body.screenshotUrl, hash: null };
    await gameService.attachProof(game, req.user._id, file);

    if (game.conversation && req.file) {
      await messageService.create({ senderId: req.user._id, conversationId: game.conversation, messageType: "SCREENSHOT", screenshotUrl: file.publicUrl, content: "Result screenshot" }).catch(() => {});
    }
    ok(res, { game: await populate(Game.findById(game._id)), message: "Screenshot submitted for verification." });
  } catch (err) { next(err); }
};

// POST /api/game/:gameId/declare  { winnerId? } — "Declare Winner" button
exports.declareWinner = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) throw new AppError("Game not found.", 404);
    if (!gameService.isPlayer(game, req.user._id)) throw new AppError("You are not a participant in this game.", 403);
    if (!["IN_PROGRESS", "AWAITING_VERIFICATION"].includes(game.status)) throw new AppError("This game can't be declared right now.", 400);

    const winnerId = String(req.body.winnerId || req.user._id);
    if (!gameService.isPlayer(game, winnerId)) throw new AppError("Winner must be one of the players.", 400);
    const opp = gameService.opponentOf(game, req.user._id);

    if (game.status === "AWAITING_VERIFICATION" && game.claimedBy && String(game.claimedBy) !== String(req.user._id)) {
      // the other player has already made a claim
      if (String(game.claimedWinner) !== winnerId) {
        game.status = "DISPUTED";
        game.flags = [...new Set([...game.flags, "CONFLICTING_CLAIMS"])];
        game.riskScore = Math.min(100, game.riskScore + 15);
        await game.save();
        gameService.notifyStaff({ title: "Disputed result ⚠️", body: "Both players claim a different winner.", data: { gameId: game._id } });
        await systemNote(game, req.user._id, "⚠️ Both players claim victory — a moderator will review this dispute.");
        return ok(res, { game: await populate(Game.findById(game._id)) });
      }
      game.conceded = true;           // both agree
    } else {
      game.claimedBy = req.user._id;
      game.claimedWinner = winnerId;
    }
    game.status = "AWAITING_VERIFICATION";
    await game.save();

    if (opp) notifService.send(opp, { type: "GAME_RESULT", title: "Winner declared", body: `${req.user.username} declared ${winnerId === String(req.user._id) ? "themselves" : "you"} the winner. A moderator will confirm.`, data: { gameId: game._id, conversationId: game.conversation, fromUserId: req.user._id } });
    gameService.notifyStaff({ title: "Game awaiting verification", body: `A ${gameService.labelOf(game.gameType)} match needs review.`, data: { gameId: game._id } });
    await systemNote(game, req.user._id, `🏆 ${req.user.username} declared a winner. Waiting for moderator confirmation.`);
    [game.player1, game.player2].forEach((p) => realtime.toUser(p, "game:update", { gameId: String(game._id), status: game.status }));
    ok(res, { game: await populate(Game.findById(game._id)) });
  } catch (err) { next(err); }
};

// POST /api/game/:gameId/concede — "I lost" (speeds up moderation)
exports.concede = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) throw new AppError("Game not found.", 404);
    if (!gameService.isPlayer(game, req.user._id)) throw new AppError("You are not a participant in this game.", 403);
    if (!["IN_PROGRESS", "AWAITING_VERIFICATION"].includes(game.status)) throw new AppError("This game can't be conceded right now.", 400);

    const opp = gameService.opponentOf(game, req.user._id);
    game.claimedBy = req.user._id;
    game.claimedWinner = opp;
    game.conceded = true;
    game.status = "AWAITING_VERIFICATION";
    await game.save();
    gameService.notifyStaff({ title: "Game awaiting verification", body: "A player conceded. Please confirm the result.", data: { gameId: game._id } });
    await systemNote(game, req.user._id, `🏳️ ${req.user.username} conceded the match.`);
    ok(res, { game: await populate(Game.findById(game._id)) });
  } catch (err) { next(err); }
};

exports.disputeGame = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) throw new AppError("Game not found.", 404);
    if (game.status !== "AWAITING_VERIFICATION") throw new AppError("Only games awaiting verification can be disputed.", 400);
    if (!gameService.isPlayer(game, req.user._id)) throw new AppError("You are not a participant in this game.", 403);

    game.status = "DISPUTED";
    if (req.body.reason) game.conditions = `${game.conditions ? game.conditions + "\n" : ""}Dispute: ${String(req.body.reason).slice(0, 300)}`;
    await game.save();
    gameService.notifyStaff({ title: "Dispute raised ⚠️", body: "A player disputed a result.", data: { gameId: game._id } });
    await systemNote(game, req.user._id, `⚠️ ${req.user.username} disputed the result.`);
    ok(res, { game: await populate(Game.findById(game._id)) });
  } catch (err) { next(err); }
};

exports.cancelGame = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) throw new AppError("Game not found.", 404);
    const isOwner = String(game.player1) === String(req.user._id);
    if (!isOwner && !isStaff(req.user)) throw new AppError("Only the challenger can cancel a game.", 403);
    if (!["PENDING", "IN_PROGRESS"].includes(game.status)) throw new AppError("This game cannot be cancelled.", 400);

    if (game.status === "IN_PROGRESS") {
      if (!isStaff(req.user) && game.startedAt && Date.now() - game.startedAt.getTime() > 10 * 60 * 1000) {
        throw new AppError("Matches in progress for more than 10 minutes must be settled by a moderator.", 400);
      }
      if (game.stakeAmount > 0 && game.player2) await coinService.refundStake(game._id, game.player1, game.player2, game.stakeAmount);
    }
    game.status = "CANCELLED";
    await game.save();
    if (game.player2) notifService.send(game.player2, { type: "MATCH_INVITE", title: "Challenge cancelled", body: `${req.user.username} cancelled the match.${game.stakeAmount ? " Your stake was refunded." : ""}`, data: { gameId: game._id } });
    await systemNote(game, req.user._id, "❌ Match cancelled.");
    ok(res, { game });
  } catch (err) { next(err); }
};

exports.getGame = async (req, res, next) => {
  try {
    const game = await populate(Game.findById(req.params.gameId));
    if (!game) throw new AppError("Game not found.", 404);
    const involved = gameService.isPlayer({ player1: game.player1?._id, player2: game.player2?._id }, req.user._id);
    if (!involved && !isStaff(req.user) && game.player2) throw new AppError("You are not a participant in this game.", 403);
    ok(res, { game });
  } catch (err) { next(err); }
};

exports.getGameHistory = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const { status, gameType } = req.query;
    const userId = req.query.userId || req.user._id;
    if (String(userId) !== String(req.user._id)) {
      const owner = await User.findById(userId).select("settings.privacy");
      if (owner && owner.settings?.privacy?.showGameHistory === false) throw new AppError("This player's game history is private.", 403);
    }
    const filter = {
      $or: [{ player1: userId }, { player2: userId }],
      ...(status ? { status } : { status: { $nin: ["DECLINED"] } }),
      ...(gameType && { gameType }),
    };
    const [games, total] = await Promise.all([
      populate(Game.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)),
      Game.countDocuments(filter),
    ]);
    ok(res, { games, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};
