// src/sockets/index.js — realtime chat, presence, notifications
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { User, Conversation } = require("../models");
const realtime = require("../services/realtime");
const messageService = require("../services/message.service");
const logger = require("../utils/logger");

const online = new Map();   // userId -> connection count

exports.isOnline = (id) => (online.get(String(id)) || 0) > 0;

exports.initSocket = (httpServer) => {
  const origins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()) : "*";
  const io = new Server(httpServer, { cors: { origin: origins }, pingTimeout: 60000, pingInterval: 25000 });
  realtime.setIO(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required"));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.type && payload.type !== "access") throw new Error("bad type");
      socket.userId = String(payload.userId);
      next();
    } catch { next(new Error("Invalid or expired token")); }
  });

  io.on("connection", async (socket) => {
    const uid = socket.userId;
    online.set(uid, (online.get(uid) || 0) + 1);
    socket.join(`user:${uid}`);
    socket.join("public");

    // auto-join the rooms for all of the user's conversations
    try {
      const convos = await Conversation.find({ participants: uid }).select("_id");
      convos.forEach((c) => socket.join(`conversation:${c._id}`));
    } catch (e) { logger.warn(`[Socket] room preload failed: ${e.message}`); }

    // Every handler validates access — a socket may only join rooms it is allowed to read.
    const guard = (fn) => async (data = {}, ack) => {
      try { await fn(data, ack); } catch (err) { ack?.({ error: err.message || "Request failed" }); }
    };

    socket.on("join:conversation", guard(async ({ conversationId }, ack) => {
      await messageService.assertConversationMember(conversationId, uid);
      socket.join(`conversation:${conversationId}`); ack?.({ success: true });
    }));
    socket.on("leave:conversation", ({ conversationId }) => socket.leave(`conversation:${conversationId}`));

    socket.on("join:game", guard(async ({ gameId }, ack) => {
      await messageService.assertGameParticipant(gameId, uid);
      socket.join(`game:${gameId}`); ack?.({ success: true });
    }));
    socket.on("leave:game", ({ gameId }) => socket.leave(`game:${gameId}`));

    socket.on("join:server", guard(async ({ serverId }, ack) => {
      await messageService.assertServerMember(serverId, uid);
      socket.join(`server:${serverId}`); ack?.({ success: true });
    }));
    socket.on("leave:server", ({ serverId }) => socket.leave(`server:${serverId}`));

    // Send a chat message (persisted + broadcast by message.service)
    socket.on("message:send", guard(async (data, ack) => {
      const message = await messageService.create({
        senderId: uid, conversationId: data.conversationId, gameId: data.gameId, serverId: data.serverId,
        content: data.content, messageType: "TEXT",   // screenshots / offers go through REST (file upload + escrow checks)
      });
      ack?.({ success: true, message: message.toJSON() });
    }));

    const typing = (state) => guard(async ({ conversationId, gameId }) => {
      const room = conversationId ? `conversation:${conversationId}` : gameId ? `game:${gameId}` : null;
      if (room && socket.rooms.has(room)) socket.to(room).emit(`typing:${state}`, { userId: uid, conversationId, gameId });
    });
    socket.on("typing:start", typing("start"));
    socket.on("typing:stop", typing("stop"));

    User.updateOne({ _id: uid }, { lastSeenAt: new Date() }).catch(() => {});

    socket.on("disconnect", () => {
      const n = (online.get(uid) || 1) - 1;
      if (n <= 0) online.delete(uid); else online.set(uid, n);
      User.updateOne({ _id: uid }, { lastSeenAt: new Date() }).catch(() => {});
    });
  });

  logger.info("[Socket] Socket.io initialised");
  return io;
};

exports.getIO = () => realtime.getIO();
