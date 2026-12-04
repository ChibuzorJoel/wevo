// node scripts/seed.js — idempotent: badges, staff accounts, demo players and starter servers.
require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { User, Badge, Server } = require("../models");
const { DEFAULT_BADGES } = require("../services/badge.service");

(async () => {
  await connectDB();

  for (const b of DEFAULT_BADGES) await Badge.updateOne({ name: b.name }, { $set: b }, { upsert: true });
  console.log(`✔ ${DEFAULT_BADGES.length} badges`);

  const pw = process.env.SEED_PASSWORD || "Password#123";
  const hash = await bcrypt.hash(pw, 12);
  const people = [
    { username: "admin",      email: "admin@coins.app",     role: "ADMIN",     coinBalance: 100000, isVerified: true },
    { username: "moderator",  email: "mod@coins.app",       role: "MODERATOR", coinBalance: 5000,   isVerified: true },
    { username: "ShadowGamer",email: "shadow@coins.app",    role: "PLAYER",    coinBalance: 5000 },
    { username: "ProKicker99",email: "kicker@coins.app",    role: "PLAYER",    coinBalance: 5000 },
    { username: "SniperElite",email: "sniper@coins.app",    role: "PLAYER",    coinBalance: 5000 },
  ];
  const users = {};
  for (const p of people) {
    let u = await User.findOne({ email: p.email });
    if (!u) u = await User.create({ ...p, passwordHash: hash });
    users[p.username] = u;
  }
  console.log(`✔ accounts (password for all: ${pw})`);

  const servers = [
    { name: "PUBG Pro League",      gameType: "PUBG_MOBILE",    description: "Squad & solo high-stake matches." },
    { name: "8 Ball Champions Cup", gameType: "EIGHT_BALL",     description: "Race to 5 — fair play only." },
    { name: "FIFA PS5 Arena",       gameType: "FIFA_PS5",       description: "Console legends, 6 min halves." },
    { name: "Browser Brawlers",     gameType: "ONLINE_BROWSER", description: "Quick online browser game duels." },
  ];
  for (const s of servers) {
    if (!(await Server.exists({ name: s.name }))) {
      await Server.create({ ...s, isPublic: true, createdBy: users.admin._id, members: [users.admin._id], inviteCode: Math.random().toString(16).slice(2, 10).toUpperCase(),
        events: [{ title: "Weekend Tournament", description: "Top 3 win coin prizes.", scheduledAt: new Date(Date.now() + 2 * 86400000), entryFee: 100 }] });
    }
  }
  console.log(`✔ ${servers.length} servers`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
