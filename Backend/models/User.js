// src/models/User.js
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    username:     { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 30 },
    email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    photoUrl:     { type: String, default: null },
    bio:          { type: String, default: null, maxlength: 300 },
    coinBalance:  { type: Number, default: 0, min: 0 },
    isPremium:    { type: Boolean, default: false },
    isVerified:   { type: Boolean, default: false },
    isBanned:     { type: Boolean, default: false },
    role:         { type: String, enum: ["PLAYER", "MODERATOR", "ADMIN"], default: "PLAYER" },
    pin:          { type: String, default: null, select: false },
    twoFASecret:  { type: String, default: null, select: false },
    twoFAPending: { type: String, default: null, select: false },
    twoFAEnabled: { type: Boolean, default: false },
    badges:       [{ type: mongoose.Schema.Types.ObjectId, ref: "Badge" }],

    // Lifetime stats (updated when a moderator settles a game)
    wins:         { type: Number, default: 0, min: 0 },
    losses:       { type: Number, default: 0, min: 0 },
    draws:        { type: Number, default: 0, min: 0 },
    totalWon:     { type: Number, default: 0, min: 0 },

    blocked:      [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    settings: {
      theme: { type: String, enum: ["dark", "light", "gold", "system"], default: "dark" },
      notifications: {
        matchInvites: { type: Boolean, default: true },
        playerReady:  { type: Boolean, default: true },
        coinAlerts:   { type: Boolean, default: true },
        social:       { type: Boolean, default: true },
        serverEvents: { type: Boolean, default: true },
        results:      { type: Boolean, default: true },
      },
      privacy: {
        profileVisibility:  { type: String, enum: ["PUBLIC", "FOLLOWERS", "PRIVATE"], default: "PUBLIC" },
        showCoinBalance:    { type: Boolean, default: true },
        showGameHistory:    { type: Boolean, default: true },
        allowChallengesFrom:{ type: String, enum: ["EVERYONE", "FOLLOWING", "NOBODY"], default: "EVERYONE" },
      },
      serverPrefs: {
        autoJoinPublic: { type: Boolean, default: false },
        showReadyAlerts:{ type: Boolean, default: true },
      },
    },
    lastSeenAt:   { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id;
        ret.hasPin = !!doc.pin;           // never expose the hash, only whether one is set
        ret.winRate = ret.wins + ret.losses > 0 ? Math.round((ret.wins / (ret.wins + ret.losses)) * 100) : 0;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.pin;
        delete ret.twoFASecret;
        delete ret.twoFAPending;
        return ret;
      },
    },
  }
);

userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.statics.findByCredentials = async function (email, password) {
  const user = await this.findOne({ email: String(email).toLowerCase().trim() }).select("+passwordHash +twoFASecret");
  if (!user) return null;
  const match = await user.comparePassword(password);
  return match ? user : null;
};

module.exports = mongoose.model("User", userSchema);
