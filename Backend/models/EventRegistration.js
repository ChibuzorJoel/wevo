// src/models/EventRegistration.js — one row per (event, user); the unique index makes sign-ups race-proof.
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    server: { type: mongoose.Schema.Types.ObjectId, ref: "Server", required: true },
    event:  { type: mongoose.Schema.Types.ObjectId, required: true },
    user:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);
schema.index({ event: 1, user: 1 }, { unique: true });
schema.index({ user: 1 });

module.exports = mongoose.model("EventRegistration", schema);
