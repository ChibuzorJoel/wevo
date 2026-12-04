// src/models/Conversation.js
const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    isGroup:      { type: Boolean, default: false },
    name:         { type: String, default: null, trim: true, maxlength: 60 },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    createdBy:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Deterministic key for 1-on-1 chats so a pair of users only ever has one thread
    directKey:    { type: String, default: null },
    lastMessage:  {
      text:   { type: String, default: null },
      type:   { type: String, default: "TEXT" },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      at:     { type: Date, default: null },
    },
    reads: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      at:   { type: Date, default: Date.now },
    }],
  },
  { timestamps: true, toJSON: { virtuals: true, transform(doc, ret) { ret.id = ret._id; delete ret._id; delete ret.__v; } } }
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: "string" } } });

conversationSchema.statics.keyFor = (a, b) => [String(a), String(b)].sort().join(":");

module.exports = mongoose.model("Conversation", conversationSchema);
