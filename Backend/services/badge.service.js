// src/services/badge.service.js — auto-award achievement badges.
const { Badge, User, Follow } = require("../models");
const notif = require("./notification.service");

exports.DEFAULT_BADGES = [
  { name: "First Blood",   description: "Win your first match",           iconUrl: "flash",     condition: "WIN_1" },
  { name: "Rising Star",   description: "Win 5 matches",                  iconUrl: "star",      condition: "WIN_5" },
  { name: "Champion",      description: "Win 25 matches",                 iconUrl: "trophy",    condition: "WIN_25" },
  { name: "Legend",        description: "Win 100 matches",                iconUrl: "diamond",   condition: "WIN_100" },
  { name: "Veteran",       description: "Play 50 matches",                iconUrl: "shield",    condition: "PLAY_50" },
  { name: "High Roller",   description: "Win 5,000 coins in total",       iconUrl: "cash",      condition: "WON_5000" },
  { name: "Fan Favourite", description: "Reach 25 followers",             iconUrl: "people",    condition: "FOLLOW_25" },
];

const CHECKS = {
  WIN_1:     (u) => u.wins >= 1,
  WIN_5:     (u) => u.wins >= 5,
  WIN_25:    (u) => u.wins >= 25,
  WIN_100:   (u) => u.wins >= 100,
  PLAY_50:   (u) => u.wins + u.losses + u.draws >= 50,
  WON_5000:  (u) => u.totalWon >= 5000,
  FOLLOW_25: (u, extra) => extra.followers >= 25,
};

exports.evaluate = async (userId) => {
  const user = await User.findById(userId);
  if (!user) return [];
  const [badges, followers] = await Promise.all([Badge.find({}), Follow.countDocuments({ following: userId })]);
  const have = new Set(user.badges.map(String));
  const earned = badges.filter((b) => CHECKS[b.condition]?.(user, { followers }) && !have.has(String(b._id)));
  if (!earned.length) return [];
  user.badges.push(...earned.map((b) => b._id));
  await user.save();
  await Promise.all(earned.map((b) =>
    notif.send(userId, { type: "GAME_RESULT", title: `Badge unlocked: ${b.name} 🏅`, body: b.description, data: { badgeId: b._id } })
  ));
  return earned;
};
