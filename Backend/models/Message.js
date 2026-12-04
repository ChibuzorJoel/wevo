// src/models/Message.js
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender:        { type: mongoose.Schema.Types.ObjectId, ref: "User",   required: true },
    conversation:  { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", default: null },
    game:          { type: mongoose.Schema.Types.ObjectId, ref: "Game",   default: null },
    server:        { type: mongoose.Schema.Types.ObjectId, ref: "Server", default: null },
    content:       { type: String, default: null, maxlength: 2000 },
    screenshotUrl: { type: String, default: null },
    messageType:   { type: String, enum: ["TEXT", "COIN_OFFER", "SCREENSHOT", "SYSTEM"], default: "TEXT" },
    // Coin stake offer ("let's play for 500 coins")
    offer: {
      amount:     { type: Number, default: null },
      gameType:   { type: String, default: null },
      conditions: { type: String, default: null },
      status:     { type: String, enum: ["PENDING", "ACCEPTED", "DECLINED", "EXPIRED"], default: "PENDING" },
      game:       { type: mongoose.Schema.Types.ObjectId, ref: "Game", default: null },
    },
    metadata:      { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true, transform(doc, ret) { ret.id = ret._id; delete ret._id; delete ret.__v; } } }
);

// Mongoose 9 hooks no longer receive `next` — throw to fail validation.
messageSchema.pre("validate", function () {
  if (!this.game && !this.server && !this.conversation) {
    throw new Error("Message must belong to a conversation, game or server");
  }
});

messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index({ game:   1, createdAt: 1 });
messageSchema.index({ server: 1, createdAt: 1 });

module.exports = mongoose.model("Message", messageSchema);
