// src/controllers/server.controller.js — Server menu: public/private servers, events, ready alerts, moderation
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { Server, Game, Ready, User, EventRegistration } = require("../models");
const AppError = require("../utils/AppError");
const notifService = require("../services/notification.service");
const coins = require("../services/coin.service");
const realtime = require("../services/realtime");
const { isStaff } = require("../middleware/auth");
const { ok, created, paging, pagination, escapeRegex } = require("../utils/respond");

const same = (a, b) => String(a) === String(b);
const isMember = (s, id) => s.members.some((m) => same(m, id));
const isOwner = (s, user) => same(s.createdBy, user._id) || isStaff(user);
const newInviteCode = () => crypto.randomBytes(4).toString("hex").toUpperCase();

/** Public-facing server shape (never leaks password hash / full member list). */
const shape = (s, meId, live = {}) => {
  const o = s.toJSON ? s.toJSON() : s;
  const members = s.members || [];
  return {
    id: o.id, name: o.name, description: o.description, gameType: o.gameType, isPublic: o.isPublic,
    maxPlayers: o.maxPlayers, logoUrl: o.logoUrl, createdBy: o.createdBy, createdAt: o.createdAt,
    memberCount: members.length, isMember: !!meId && members.some((m) => same(m._id || m, meId)),
    isOwner: !!meId && same(o.createdBy?._id || o.createdBy, meId),
    isFull: members.length >= o.maxPlayers, liveGames: live[o.id] || 0,
    status: members.length >= o.maxPlayers ? "full" : (live[o.id] || 0) > 0 ? "in_game" : "active",
  };
};

/** attach attendeeCount + "am I registered" to a list of event subdocs */
const withRegistrations = async (events, meId) => {
  if (!events.length) return [];
  const ids = events.map((e) => e._id);
  const [counts, mine] = await Promise.all([
    EventRegistration.aggregate([{ $match: { event: { $in: ids } } }, { $group: { _id: "$event", n: { $sum: 1 } } }]),
    EventRegistration.find({ event: { $in: ids }, user: meId }).select("event"),
  ]);
  const c = Object.fromEntries(counts.map((r) => [String(r._id), r.n]));
  const m = new Set(mine.map((r) => String(r.event)));
  return events.map((e) => ({ ...e.toJSON(), attendeeCount: c[String(e._id)] || 0, registered: m.has(String(e._id)) }));
};

const liveCounts = async (ids) => {
  const rows = await Game.aggregate([{ $match: { server: { $in: ids }, status: "IN_PROGRESS" } }, { $group: { _id: "$server", n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
};

exports.listServers = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const { gameType, search } = req.query;
    const filter = {
      isPublic: true,
      ...(gameType && { gameType }),
      ...(search && { name: { $regex: escapeRegex(search), $options: "i" } }),
    };
    const [servers, total] = await Promise.all([
      Server.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("createdBy", "username photoUrl").select("-events"),
      Server.countDocuments(filter),
    ]);
    const live = await liveCounts(servers.map((s) => s._id));
    ok(res, { servers: servers.map((s) => shape(s, req.user._id, live)), pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.myServers = async (req, res, next) => {
  try {
    const servers = await Server.find({ members: req.user._id }).populate("createdBy", "username photoUrl").select("-events").sort({ createdAt: -1 });
    const live = await liveCounts(servers.map((s) => s._id));
    ok(res, { servers: servers.map((s) => ({ ...shape(s, req.user._id, live), inviteCode: same(s.createdBy._id, req.user._id) ? s.inviteCode : undefined })) });
  } catch (err) { next(err); }
};

exports.createServer = async (req, res, next) => {
  try {
    const { name, description, gameType, maxPlayers, logoUrl, password } = req.body;
    const isPublic = req.body.isPublic === undefined ? true : req.body.isPublic === true || req.body.isPublic === "true";
    if (!name || !gameType) throw new AppError("name and gameType are required.", 400);
    if (!isPublic && (!password || String(password).length < 4)) throw new AppError("Private servers need a password (min 4 characters).", 400);

    const server = await Server.create({
      name, description, gameType, isPublic, maxPlayers: maxPlayers || 100, logoUrl,
      passwordHash: !isPublic ? await bcrypt.hash(String(password), 10) : null,
      inviteCode: newInviteCode(),
      createdBy: req.user._id, members: [req.user._id],
    });
    await server.populate("createdBy", "username photoUrl");
    created(res, { server: { ...shape(server, req.user._id), inviteCode: server.inviteCode } });
  } catch (err) { next(err); }
};

// POST /api/server/join  { serverId, password? } or { inviteCode }
exports.joinServer = async (req, res, next) => {
  try {
    const { serverId, inviteCode, password } = req.body;
    if (!serverId && !inviteCode) throw new AppError("serverId or inviteCode is required.", 400);

    const server = await Server.findOne(serverId ? { _id: serverId } : { inviteCode: String(inviteCode).toUpperCase().trim() }).select("+passwordHash");
    if (!server) throw new AppError("Server not found.", 404);
    if (server.banned.some((b) => same(b, req.user._id))) throw new AppError("You have been banned from this server.", 403);

    if (!isMember(server, req.user._id)) {
      if (!server.isPublic && !inviteCode) {
        const okPw = server.passwordHash && (await bcrypt.compare(String(password || ""), server.passwordHash));
        if (!okPw) throw new AppError("Incorrect server password.", 403, { requiresPassword: true });
      }
      if (server.members.length >= server.maxPlayers) throw new AppError("Server is full.", 400);
      await Server.updateOne({ _id: server._id }, { $addToSet: { members: req.user._id } });
      server.members.push(req.user._id);
    }
    realtime.toRoom(`server:${server._id}`, "server:member", { serverId: String(server._id), memberCount: server.members.length });
    ok(res, { message: `Joined ${server.name}.`, memberCount: server.members.length, serverId: server._id });
  } catch (err) { next(err); }
};

exports.getServer = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId).populate("createdBy", "username photoUrl");
    if (!server) throw new AppError("Server not found.", 404);
    const member = isMember(server, req.user._id);
    if (!server.isPublic && !member && !isStaff(req.user)) throw new AppError("This is a private server.", 403);

    const now = new Date();
    const evs = server.events.filter((e) => e.scheduledAt > now).sort((a, b) => a.scheduledAt - b.scheduledAt).slice(0, 10);
    const upcomingEvents = await withRegistrations(evs, req.user._id);
    const live = await liveCounts([server._id]);
    ok(res, { server: { ...shape(server, req.user._id, live), upcomingEvents, inviteCode: isOwner(server, req.user) ? server.inviteCode : undefined } });
  } catch (err) { next(err); }
};

exports.getMembers = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 50 });
    const server = await Server.findById(req.params.serverId).select("members isPublic createdBy name");
    if (!server) throw new AppError("Server not found.", 404);
    if (!server.isPublic && !isMember(server, req.user._id) && !isStaff(req.user)) throw new AppError("This is a private server.", 403);
    const ids = server.members.slice(skip, skip + limit);
    const [users, ready] = await Promise.all([
      User.find({ _id: { $in: ids } }).select("username photoUrl wins losses"),
      Ready.find({ server: server._id, user: { $in: ids } }).select("user"),
    ]);
    const readySet = new Set(ready.map((r) => String(r.user)));
    ok(res, {
      members: users.map((u) => ({ ...u.toJSON(), isReady: readySet.has(String(u.id)), isOwner: same(u.id, server.createdBy) })),
      pagination: pagination(page, limit, server.members.length),
    });
  } catch (err) { next(err); }
};

exports.leaveServer = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId);
    if (!server) throw new AppError("Server not found.", 404);
    if (same(server.createdBy, req.user._id)) throw new AppError("Server owner cannot leave. Delete the server instead.", 400);
    await Promise.all([
      Server.updateOne({ _id: server._id }, { $pull: { members: req.user._id } }),
      Ready.deleteOne({ server: server._id, user: req.user._id }),
    ]);
    ok(res, { message: "Left server successfully." });
  } catch (err) { next(err); }
};

exports.deleteServer = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId);
    if (!server) throw new AppError("Server not found.", 404);
    if (!isOwner(server, req.user)) throw new AppError("Only the owner can delete this server.", 403);
    if (await Game.exists({ server: server._id, status: { $in: ["IN_PROGRESS", "AWAITING_VERIFICATION", "DISPUTED"] } })) {
      throw new AppError("Finish active matches before deleting this server.", 400);
    }
    await Promise.all([server.deleteOne(), Ready.deleteMany({ server: server._id })]);
    ok(res, { message: "Server deleted." });
  } catch (err) { next(err); }
};

// ── Events ───────────────────────────────────────────────────────────────────
exports.createEvent = async (req, res, next) => {
  try {
    const { title, description, scheduledAt } = req.body;
    const entryFee = Number(req.body.entryFee || 0);
    if (!title || !scheduledAt) throw new AppError("title and scheduledAt are required.", 400);
    if (Number.isNaN(new Date(scheduledAt).getTime()) || new Date(scheduledAt) < new Date()) throw new AppError("scheduledAt must be a future date.", 400);
    if (!Number.isInteger(entryFee) || entryFee < 0) throw new AppError("entryFee must be a whole number ≥ 0.", 400);

    const server = await Server.findById(req.params.serverId);
    if (!server) throw new AppError("Server not found.", 404);
    if (!isOwner(server, req.user)) throw new AppError("Only the server owner can schedule events.", 403);

    server.events.push({ title, description, scheduledAt: new Date(scheduledAt), entryFee });
    await server.save();
    const newEvent = server.events[server.events.length - 1];

    notifService.sendMany(server.members.filter((m) => !same(m, req.user._id)), {
      type: "SERVER_EVENT", title: `📅 New event: ${title}`, body: `${server.name} scheduled a new event.`,
      data: { serverId: server._id, eventId: newEvent._id },
    });
    realtime.toRoom(`server:${server._id}`, "server:event", { serverId: String(server._id) });
    created(res, { event: newEvent });
  } catch (err) { next(err); }
};

exports.registerEvent = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId);
    if (!server) throw new AppError("Server not found.", 404);
    if (!isMember(server, req.user._id)) throw new AppError("Join the server first.", 403);
    const event = server.events.id(req.params.eventId);
    if (!event) throw new AppError("Event not found.", 404);
    if (event.scheduledAt < new Date()) throw new AppError("This event has already started.", 400);

    // claim the seat first (unique index ⇒ atomic, race-proof), then charge; undo the seat if payment fails
    try { await EventRegistration.create({ server: server._id, event: event._id, user: req.user._id }); }
    catch (e) { if (e.code === 11000) throw new AppError("You're already registered.", 409); throw e; }
    if (event.entryFee > 0) {
      try { await coins.spend(req.user._id, event.entryFee, "EVENT_ENTRY", `Entry: ${event.title}`); }
      catch (err) { await EventRegistration.deleteOne({ event: event._id, user: req.user._id }); throw err; }
    }
    ok(res, { message: `Registered for ${event.title}.`, entryFee: event.entryFee });
  } catch (err) { next(err); }
};

// GET /api/server/events/upcoming — events from servers I'm in
exports.upcomingEvents = async (req, res, next) => {
  try {
    const servers = await Server.find({ members: req.user._id, "events.scheduledAt": { $gt: new Date() } }).select("name events");
    const now = new Date();
    const flat = servers.flatMap((s) => s.events.filter((e) => e.scheduledAt > now).map((e) => ({ e, s })))
      .sort((a, b) => a.e.scheduledAt - b.e.scheduledAt).slice(0, 20);
    const shaped = await withRegistrations(flat.map((x) => x.e), req.user._id);
    ok(res, { events: shaped.map((ev, i) => ({ ...ev, serverId: flat[i].s._id, serverName: flat[i].s.name })) });
  } catch (err) { next(err); }
};

// ── Ready to Contest ─────────────────────────────────────────────────────────
exports.setReady = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId).select("members name gameType");
    if (!server) throw new AppError("Server not found.", 404);
    if (!isMember(server, req.user._id)) throw new AppError("Join the server first.", 403);
    const stake = Number(req.body.stake || 0);
    if (!Number.isInteger(stake) || stake < 0) throw new AppError("stake must be a whole number ≥ 0.", 400);
    if (stake > 0) {
      const me = await User.findById(req.user._id).select("coinBalance");
      if (me.coinBalance < stake) throw new AppError("You don't have enough coins for that stake.", 400);
    }
    const minutes = Math.min(120, Math.max(5, Number(req.body.minutes) || 30));
    const ready = await Ready.findOneAndUpdate(
      { user: req.user._id, server: server._id },
      { gameType: req.body.gameType || server.gameType, stake, expiresAt: new Date(Date.now() + minutes * 60000) },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    const payload = { serverId: String(server._id), userId: String(req.user._id), username: req.user.username, gameType: ready.gameType, stake };
    realtime.toRoom(`server:${server._id}`, "player:ready", payload);

    // alert other members who enabled ready alerts
    const others = await User.find({ _id: { $in: server.members, $ne: req.user._id }, "settings.serverPrefs.showReadyAlerts": { $ne: false } }).select("_id").limit(200);
    notifService.sendMany(others.map((o) => o._id), {
      type: "PLAYER_READY", title: "Player ready ⚡",
      body: `${req.user.username} is ready to play ${server.gameType.replace(/_/g, " ")}${stake ? ` for ${stake} coins` : ""} in ${server.name}.`,
      data: { serverId: server._id, fromUserId: req.user._id, stake, actionRequired: true },
    });
    ok(res, { ready });
  } catch (err) { next(err); }
};

exports.clearReady = async (req, res, next) => {
  try {
    await Ready.deleteOne({ user: req.user._id, server: req.params.serverId });
    realtime.toRoom(`server:${req.params.serverId}`, "player:unready", { serverId: req.params.serverId, userId: String(req.user._id) });
    ok(res, { message: "You're no longer marked ready." });
  } catch (err) { next(err); }
};

// GET /api/server/ready/live — everyone ready across my servers
exports.liveReady = async (req, res, next) => {
  try {
    const me = await User.findById(req.user._id).select("blocked");
    const servers = await Server.find({ members: req.user._id }).select("_id name");
    const names = Object.fromEntries(servers.map((s) => [String(s._id), s.name]));
    const rows = await Ready.find({ server: { $in: servers.map((s) => s._id) }, user: { $nin: [req.user._id, ...me.blocked] }, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 }).limit(50).populate("user", "username photoUrl wins losses");
    ok(res, { players: rows.filter((r) => r.user).map((r) => ({ id: r.id, user: r.user, serverId: r.server, serverName: names[String(r.server)], gameType: r.gameType, stake: r.stake, since: r.updatedAt })) });
  } catch (err) { next(err); }
};

exports.myReady = async (req, res, next) => {
  try {
    const rows = await Ready.find({ user: req.user._id, expiresAt: { $gt: new Date() } }).populate("server", "name gameType");
    ok(res, { ready: rows.filter((r) => r.server).map((r) => ({ id: r.id, serverId: r.server._id, serverName: r.server.name, gameType: r.gameType, stake: r.stake, expiresAt: r.expiresAt })) });
  } catch (err) { next(err); }
};

exports.serverReady = async (req, res, next) => {
  try {
    const rows = await Ready.find({ server: req.params.serverId, expiresAt: { $gt: new Date() } }).populate("user", "username photoUrl");
    ok(res, { players: rows.map((r) => ({ id: r.id, user: r.user, gameType: r.gameType, stake: r.stake, since: r.updatedAt })) });
  } catch (err) { next(err); }
};

// ── Server moderation controls ───────────────────────────────────────────────
exports.kick = async (req, res, next) => {
  try {
    const server = await Server.findById(req.params.serverId);
    if (!server) throw new AppError("Server not found.", 404);
    if (!isOwner(server, req.user)) throw new AppError("Only the server owner can remove players.", 403);
    const { userId } = req.params;
    if (same(userId, server.createdBy)) throw new AppError("You can't remove the owner.", 400);
    const ban = req.query.ban === "true" || req.body?.ban === true;
    await Server.updateOne({ _id: server._id }, { $pull: { members: userId }, ...(ban && { $addToSet: { banned: userId } }) });
    await Ready.deleteOne({ server: server._id, user: userId });
    notifService.send(userId, { type: "SERVER_EVENT", title: ban ? "Banned from server" : "Removed from server", body: `You were ${ban ? "banned from" : "removed from"} ${server.name}.`, data: { serverId: server._id } });
    ok(res, { message: ban ? "Player banned." : "Player removed." });
  } catch (err) { next(err); }
};
