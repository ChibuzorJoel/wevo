// src/models/Ad.js — a paid, promoted game ("Advertise Game" with coins).
const mongoose = require("mongoose");

const adSchema = new mongoose.Schema(
  {
    user:       { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    game:       { type: mongoose.Schema.Types.ObjectId, ref: "Game", required: true },
    server:     { type: mongoose.Schema.Types.ObjectId, ref: "Server", default: null },
    title:      { type: String, required: true, maxlength: 80 },
    tier:       { type: String, enum: ["BASIC", "FEATURED", "PREMIUM"], default: "BASIC" },
    coinsSpent: { type: Number, required: true, min: 0 },
    expiresAt:  { type: Date, required: true },
    impressions:{ type: Number, default: 0 },
    clicks:     { type: Number, default: 0 },
    active:     { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true, transform(doc, ret) { ret.id = ret._id; delete ret._id; delete ret.__v; } } }
);

adSchema.index({ active: 1, expiresAt: 1, tier: 1 });
module.exports = mongoose.model("Ad", adSchema);
