// src/models/ModerationLog.js — immutable audit trail of staff actions.
const mongoose = require("mongoose");

const logSchema = new mongoose.Schema(
  {
    moderator: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action:    { type: String, required: true },   // GAME_DECIDED, REPORT_RESOLVED, WITHDRAWAL_APPROVED …
    game:      { type: mongoose.Schema.Types.ObjectId, ref: "Game", default: null },
    report:    { type: mongoose.Schema.Types.ObjectId, ref: "Report", default: null },
    target:    { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    note:      { type: String, default: null },
    meta:      { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, toJSON: { virtuals: true, transform(doc, ret) { ret.id = ret._id; delete ret._id; delete ret.__v; } } }
);

logSchema.index({ createdAt: -1 });
module.exports = mongoose.model("ModerationLog", logSchema);
