// src/services/realtime.js — safe emit helpers (no-ops if sockets aren't up, e.g. in scripts).
let _io = null;
exports.setIO = (io) => { _io = io; };
exports.getIO = () => _io;
exports.toUser = (userId, event, payload) => _io && _io.to(`user:${userId}`).emit(event, payload);
exports.toRoom = (room, event, payload) => _io && _io.to(room).emit(event, payload);
