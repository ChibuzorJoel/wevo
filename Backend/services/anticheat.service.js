// src/services/anticheat.service.js — lightweight, explainable heuristics for moderators.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Game } = require("../models");
const { uploadDir } = require("../middleware/upload");

exports.hashUpload = (file) => {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(path.join(uploadDir, file.filename))).digest("hex");
  } catch { return null; }
};

/**
 * Inspect a game after a screenshot / result claim and attach flags + a risk score.
 * Flags are advisory — a human moderator always makes the final decision.
 */
exports.inspect = async (game, { hash } = {}) => {
  const flags = new Set(game.flags || []);

  // 1. The exact same screenshot file was used in another game
  if (hash) {
    const dup = await Game.exists({ _id: { $ne: game._id }, "screenshots.hash": hash });
    if (dup) flags.add("DUPLICATE_SCREENSHOT");
  }

  // 2. Repeated high-stake matches between the same two players within 24h (possible collusion)
  if (game.player2 && game.stakeAmount > 0) {
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const pair = [game.player1, game.player2];
    const n = await Game.countDocuments({
      status: "COMPLETED", completedAt: { $gte: since },
      player1: { $in: pair }, player2: { $in: pair },
    });
    if (n >= 3) flags.add("REPEATED_OPPONENT_24H");
  }

  // 3. Result submitted suspiciously fast
  if (game.startedAt && Date.now() - game.startedAt.getTime() < 60 * 1000) flags.add("RESULT_TOO_FAST");

  const weights = { DUPLICATE_SCREENSHOT: 60, REPEATED_OPPONENT_24H: 25, RESULT_TOO_FAST: 20, CONFLICTING_CLAIMS: 15 };
  game.flags = [...flags];
  game.riskScore = Math.min(100, game.flags.reduce((s, f) => s + (weights[f] || 10), 0));
  return game;
};
