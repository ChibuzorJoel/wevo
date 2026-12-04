// src/controllers/moderation.controller.js — Moderation & anti-cheat
const { Game, Report, Post, User, Transaction, ModerationLog, Message } = require("../models");
const AppError = require("../utils/AppError");
const coinService = require("../services/coin.service");
const notifService = require("../services/notification.service");
const badges = require("../services/badge.service");
const messageService = require("../services/message.service");
const realtime = require("../services/realtime");
const { ok, created, paging, pagination } = require("../utils/respond");

const same = (a, b) => a && b && String(a) === String(b);
const log = (moderator, action, extra = {}) => ModerationLog.create({ moderator, action, ...extra }).catch(() => {});

// POST /api/moderation/decide  { gameId, winnerId?, decision: "WIN"|"DRAW"|"VOID", note }
exports.decide = async (req, res, next) => {
  try {
    const { gameId, winnerId, note } = req.body;
    const decision = String(req.body.decision || (winnerId ? "WIN" : "")).toUpperCase();
    if (!gameId || !decision) throw new AppError("gameId and decision are required.", 400);
    if (!["WIN", "DRAW", "VOID"].includes(decision)) throw new AppError("decision must be WIN, DRAW or VOID.", 400);
    if (decision === "WIN" && !winnerId) throw new AppError("winnerId is required for a WIN decision.", 400);

    // Atomic claim so two moderators can't settle the same game twice
    const game = await Game.findOneAndUpdate(
      { _id: gameId, status: { $in: ["AWAITING_VERIFICATION", "DISPUTED"] } },
      { status: "COMPLETED", result: decision, decisionNote: note || null, decidedBy: req.user._id, completedAt: new Date(), winner: decision === "WIN" ? winnerId : null },
      { returnDocument: "before" }
    );
    if (!game) throw new AppError("Game is not pending a moderation decision.", 400);

    try {
      if (decision === "WIN" && ![game.player1, game.player2].some((p) => same(p, winnerId))) throw new AppError("Winner must be one of the game's players.", 400);
      if (decision !== "WIN" && !game.player2) throw new AppError("Cannot settle a game with no opponent.", 400);

      let prize = 0;
      if (game.stakeAmount > 0) {
        if (decision === "WIN") prize = await coinService.settleStake(game._id, winnerId, game.stakeAmount);
        else await coinService.refundStake(game._id, game.player1, game.player2, game.stakeAmount);
      }
      const loserId = decision === "WIN" ? (same(winnerId, game.player1) ? game.player2 : game.player1) : null;

      // stats
      if (decision === "WIN") {
        await Promise.all([
          User.updateOne({ _id: winnerId }, { $inc: { wins: 1, totalWon: prize } }),
          User.updateOne({ _id: loserId }, { $inc: { losses: 1 } }),
        ]);
        await Post.create({ user: winnerId, game: game._id, content: `Won a ${game.gameType.replace(/_/g, " ")} match${prize ? ` and earned ${prize} coins` : ""}! 🏆` });
      } else if (decision === "DRAW") {
        await User.updateMany({ _id: { $in: [game.player1, game.player2] } }, { $inc: { draws: 1 } });
      }

      const txt = (won) => decision === "WIN" ? (won ? `Moderator confirmed your win.${prize ? ` +${prize} coins added.` : ""}` : "A moderator confirmed your opponent as the winner.")
        : decision === "DRAW" ? "The match was ruled a draw. Stakes were refunded." : "The match was voided. Stakes were refunded.";
      await Promise.all([game.player1, game.player2].filter(Boolean).map((p) => {
        const won = decision === "WIN" && same(p, winnerId);
        return notifService.send(p, { type: "GAME_RESULT", title: won ? "You won! 🏆" : decision === "WIN" ? "Match result" : "Match settled", body: txt(won), data: { gameId: game._id, conversationId: game.conversation, won } });
      }));

      if (game.conversation) {
        await messageService.create({ senderId: req.user._id, conversationId: game.conversation, messageType: "SYSTEM", content: `⚖️ Moderator decision: ${decision === "WIN" ? "winner confirmed" : decision.toLowerCase()}.${note ? ` ${note}` : ""}` }).catch(() => {});
      }
      [game.player1, game.player2].filter(Boolean).forEach((p) => { realtime.toUser(p, "game:update", { gameId: String(game._id), status: "COMPLETED" }); realtime.toUser(p, "wallet:refresh", {}); });
      if (decision === "WIN") { badges.evaluate(winnerId); badges.evaluate(loserId); }

      await log(req.user._id, "GAME_DECIDED", { game: game._id, target: decision === "WIN" ? winnerId : null, note, meta: { decision, stake: game.stakeAmount, prize, flags: game.flags } });
    } catch (err) {
      // revert the claim if settlement failed so a moderator can retry
      await Game.updateOne({ _id: game._id }, { status: game.status, result: null, winner: null, completedAt: null, decidedBy: null });
      throw err;
    }
    ok(res, { game: await Game.findById(game._id).populate("player1 player2 winner", "username photoUrl") });
  } catch (err) { next(err); }
};

exports.createReport = async (req, res, next) => {
  try {
    const { reportedId, gameId, reason } = req.body;
    if (!reportedId || !reason) throw new AppError("reportedId and reason are required.", 400);
    if (same(reportedId, req.user._id)) throw new AppError("You cannot report yourself.", 400);
    if (!(await User.exists({ _id: reportedId }))) throw new AppError("User not found.", 404);
    const dupe = await Report.exists({ reporter: req.user._id, reported: reportedId, status: { $in: ["OPEN", "UNDER_REVIEW"] } });
    if (dupe) throw new AppError("You already have an open report for this player.", 409);
    const report = await Report.create({ reporter: req.user._id, reported: reportedId, game: gameId || null, reason: String(reason).slice(0, 1000) });
    created(res, { report });
  } catch (err) { next(err); }
};

exports.getReports = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const filter = req.query.status ? { status: req.query.status } : {};
    const [reports, total] = await Promise.all([
      Report.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
        .populate("reporter", "username photoUrl").populate("reported", "username photoUrl").populate("game", "gameType status stakeAmount"),
      Report.countDocuments(filter),
    ]);
    ok(res, { reports, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.resolveReport = async (req, res, next) => {
  try {
    const { status, decision, decisionNote } = req.body;
    if (!["UNDER_REVIEW", "RESOLVED", "DISMISSED"].includes(status)) throw new AppError("Invalid status.", 400);
    const resolved = status !== "UNDER_REVIEW";
    const report = await Report.findByIdAndUpdate(req.params.reportId, { status, decision: decision || null, decisionNote: decisionNote || null, moderator: req.user._id, resolvedAt: resolved ? new Date() : null }, { returnDocument: "after" });
    if (!report) throw new AppError("Report not found.", 404);
    if (decision === "BAN" && req.user.role === "ADMIN") await User.updateOne({ _id: report.reported }, { isBanned: true });
    if (resolved) notifService.send(report.reporter, { type: "MODERATION", title: "Report reviewed", body: status === "RESOLVED" ? "Thanks — we took action on your report." : "We reviewed your report and found no violation." });
    await log(req.user._id, "REPORT_" + status, { report: report._id, target: report.reported, note: decisionNote, meta: { decision } });
    ok(res, { report });
  } catch (err) { next(err); }
};

exports.getPendingGames = async (req, res, next) => {
  try {
    const games = await Game.find({ status: { $in: ["AWAITING_VERIFICATION", "DISPUTED"] } }).sort({ riskScore: -1, updatedAt: 1 })
      .populate("player1", "username photoUrl wins losses").populate("player2", "username photoUrl wins losses").populate("server", "name gameType");
    ok(res, { games, total: games.length });
  } catch (err) { next(err); }
};

// GET /api/moderation/games/:gameId — everything a moderator needs to rule on a game
exports.getGameDetail = async (req, res, next) => {
  try {
    const game = await Game.findById(req.params.gameId)
      .populate("player1", "username photoUrl wins losses").populate("player2", "username photoUrl wins losses")
      .populate("server", "name").populate("claimedBy", "username").populate("claimedWinner", "username");
    if (!game) throw new AppError("Game not found.", 404);
    const messages = await Message.find(game.conversation ? { conversation: game.conversation } : { game: game._id })
      .sort({ createdAt: -1 }).limit(100).populate("sender", "username photoUrl");
    const logs = await ModerationLog.find({ game: game._id }).sort({ createdAt: -1 }).populate("moderator", "username");
    ok(res, { game, messages: messages.reverse(), logs });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const [openReports, pendingGames, disputedGames, pendingWithdrawals, flagged] = await Promise.all([
      Report.countDocuments({ status: "OPEN" }), Game.countDocuments({ status: "AWAITING_VERIFICATION" }), Game.countDocuments({ status: "DISPUTED" }),
      Transaction.countDocuments({ type: "WITHDRAWAL", status: "PENDING" }), Game.countDocuments({ status: { $in: ["AWAITING_VERIFICATION", "DISPUTED"] }, riskScore: { $gte: 40 } }),
    ]);
    ok(res, { openReports, pendingGames, disputedGames, pendingWithdrawals, flagged });
  } catch (err) { next(err); }
};

exports.getLogs = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 30, maxLimit: 100 });
    const [logs, total] = await Promise.all([
      ModerationLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate("moderator", "username").populate("target", "username"),
      ModerationLog.countDocuments(),
    ]);
    ok(res, { logs, pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

// ── Withdrawals (admin) ──────────────────────────────────────────────────────
exports.getWithdrawals = async (req, res, next) => {
  try {
    const rows = await Transaction.find({ type: "WITHDRAWAL", status: req.query.status || "PENDING" }).sort({ createdAt: 1 }).limit(100).populate("user", "username email");
    ok(res, { withdrawals: rows });
  } catch (err) { next(err); }
};

exports.reviewWithdrawal = async (req, res, next) => {
  try {
    const approve = req.body.action === "approve";
    if (!["approve", "reject"].includes(req.body.action)) throw new AppError("action must be approve or reject.", 400);
    const txn = await Transaction.findOneAndUpdate({ _id: req.params.id, type: "WITHDRAWAL", status: "PENDING" }, { status: approve ? "COMPLETED" : "REVERSED" }, { returnDocument: "after" });
    if (!txn) throw new AppError("No pending withdrawal found.", 404);
    if (!approve) await coinService.credit(txn.user, txn.amount);
    notifService.send(txn.user, { type: "COIN_RECEIVED", title: approve ? "Withdrawal approved ✅" : "Withdrawal rejected", body: approve ? `Your withdrawal of ${txn.amount} coins was approved.` : `Your withdrawal of ${txn.amount} coins was rejected and refunded.` });
    realtime.toUser(txn.user, "wallet:refresh", {});
    await log(req.user._id, approve ? "WITHDRAWAL_APPROVED" : "WITHDRAWAL_REJECTED", { target: txn.user, meta: { amount: txn.amount } });
    ok(res, { transaction: txn });
  } catch (err) { next(err); }
};
