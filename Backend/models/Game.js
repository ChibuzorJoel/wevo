// src/models/Game.js
const mongoose = require("mongoose");

const GAME_TYPES = ["PUBG_MOBILE", "EIGHT_BALL", "FIFA_PS5", "ONLINE_BROWSER", "OTHER"];
const GAME_STATUSES = [
  "PENDING", "ACCEPTED", "IN_PROGRESS", "AWAITING_VERIFICATION",
  "DISPUTED", "COMPLETED", "CANCELLED", "DECLINED",
];

const gameSchema = new mongoose.Schema(
  {
    server:        { type: mongoose.Schema.Types.ObjectId, ref: "Server", default: null },
    conversation:  { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", default: null },
    player1:       { type: mongoose.Schema.Types.ObjectId, ref: "User",   required: true },
    player2:       { type: mongoose.Schema.Types.ObjectId, ref: "User",   default: null },
    gameType:      { type: String, required: true, enum: GAME_TYPES },
    title:         { type: String, default: null, maxlength: 80 },
    conditions:    { type: String, default: null, maxlength: 500 },   // agreed match conditions
    stakeAmount:   { type: Number, default: 0, min: 0 },
    status:        { type: String, enum: GAME_STATUSES, default: "PENDING" },
    winner:        { type: mongoose.Schema.Types.ObjectId, ref: "User",   default: null },
    claimedWinner: { type: mongoose.Schema.Types.ObjectId, ref: "User",   default: null },
    claimedBy:     { type: mongoose.Schema.Types.ObjectId, ref: "User",   default: null },
    conceded:      { type: Boolean, default: false },
    screenshotUrl: { type: String, default: null },
    screenshots:   [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      url:  String,
      hash: String,
      at:   { type: Date, default: Date.now },
    }],
    flags:         [{ type: String }],       // anti-cheat flags
    riskScore:     { type: Number, default: 0 },
    result:        { type: String, default: null },
    decisionNote:  { type: String, default: null },
    decidedBy:     { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    isAd:          { type: Boolean, default: false },
    startedAt:     { type: Date, default: null },
    completedAt:   { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform(doc, ret) { ret.id = ret._id; delete ret._id; delete ret.__v; } } }
);

gameSchema.index({ player1: 1, createdAt: -1 });
gameSchema.index({ player2: 1, createdAt: -1 });
gameSchema.index({ status: 1, createdAt: -1 });
gameSchema.index({ server: 1, status: 1 });
gameSchema.index({ conversation: 1, status: 1 });

gameSchema.statics.GAME_TYPES = GAME_TYPES;
module.exports = mongoose.model("Game", gameSchema);
