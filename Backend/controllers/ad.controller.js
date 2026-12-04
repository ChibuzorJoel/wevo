// src/controllers/ad.controller.js — "Advertise Game" using coins (Premium / Sponsored games)
const { Ad, Game } = require("../models");
const AppError = require("../utils/AppError");
const coins = require("../services/coin.service");
const realtime = require("../services/realtime");
const { ok, created } = require("../utils/respond");

const TIERS = {
  BASIC:    { price: 100, hours: 24, label: "Basic",    perk: "Listed in Open Challenges for 24h" },
  FEATURED: { price: 250, hours: 48, label: "Featured", perk: "Pinned near the top for 48h" },
  PREMIUM:  { price: 500, hours: 72, label: "Premium",  perk: "Top spot + highlighted card for 72h" },
};
exports.TIERS = TIERS;

exports.tiers = (req, res) => ok(res, { tiers: Object.entries(TIERS).map(([id, t]) => ({ id, ...t })) });

// POST /api/ads  { title, gameType, stakeAmount, tier, serverId?, conditions? }
exports.create = async (req, res, next) => {
  try {
    const { title, gameType, serverId, conditions } = req.body;
    const tier = TIERS[req.body.tier] ? req.body.tier : "BASIC";
    const stake = Number(req.body.stakeAmount || 0);
    if (!title || !gameType) throw new AppError("title and gameType are required.", 400);
    if (!Game.GAME_TYPES.includes(gameType)) throw new AppError("Unknown gameType.", 400);
    if (!Number.isInteger(stake) || stake < 0) throw new AppError("stakeAmount must be a whole number ≥ 0.", 400);

    const t = TIERS[tier];
    await coins.spend(req.user._id, t.price, "AD_SPEND", `Advertised game “${title}” (${t.label})`);
    let game, ad;
    try {
      game = await Game.create({ server: serverId || null, player1: req.user._id, gameType, stakeAmount: stake, title, conditions: conditions || null, isAd: true });
      ad = await Ad.create({ user: req.user._id, game: game._id, server: serverId || null, title, tier, coinsSpent: t.price, expiresAt: new Date(Date.now() + t.hours * 3600 * 1000) });
    } catch (err) {
      await coins.credit(req.user._id, t.price);     // refund if creation failed
      throw err;
    }
    realtime.toRoom(serverId ? `server:${serverId}` : "public", "ad:new", { adId: String(ad._id) });
    created(res, { ad, game });
  } catch (e) { next(e); }
};

// GET /api/ads — active promoted games (premium first)
exports.list = async (req, res, next) => {
  try {
    const now = new Date();
    await Ad.updateMany({ active: true, expiresAt: { $lte: now } }, { active: false });
    const ads = await Ad.find({ active: true }).populate("user", "username photoUrl").populate({ path: "game", match: { status: "PENDING" } }).limit(100).lean();
    const rank = { PREMIUM: 3, FEATURED: 2, BASIC: 1 };
    const live = ads.filter((a) => a.game && (String(a.game.player1) !== String(req.user._id) || req.query.includeMine === "true"))
      .sort((a, b) => rank[b.tier] - rank[a.tier] || new Date(b.createdAt) - new Date(a.createdAt));
    if (live.length) await Ad.updateMany({ _id: { $in: live.map((a) => a._id) } }, { $inc: { impressions: 1 } });
    ok(res, { ads: live.map((a) => ({ ...a, id: a._id })) });
  } catch (e) { next(e); }
};

exports.mine = async (req, res, next) => {
  try {
    const ads = await Ad.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).populate("game", "status stakeAmount gameType");
    ok(res, { ads });
  } catch (e) { next(e); }
};

exports.click = async (req, res, next) => {
  try { await Ad.updateOne({ _id: req.params.id }, { $inc: { clicks: 1 } }); ok(res, {}); } catch (e) { next(e); }
};
