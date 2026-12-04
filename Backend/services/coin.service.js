// src/services/coin.service.js
//
// Wallet logic WITHOUT multi-document MongoDB transactions.
// (Transactions need a replica-set; a normal local `mongod` rejects them, which
//  made every wallet call fail in development.)  Instead every balance change is a
// single atomic conditional update — a balance can never go negative — and
// multi-step operations compensate (refund) if a later step fails.
const { User, Transaction } = require("../models");
const AppError = require("../utils/AppError");

const FEE = () => Math.min(50, Math.max(0, Number(process.env.PLATFORM_FEE_PERCENT || 0)));

/** Atomically remove coins. Throws if balance is insufficient. (single conditional update ⇒ never negative) */
const debit = async (userId, amount) => {
  const r = await User.updateOne({ _id: userId, coinBalance: { $gte: amount } }, { $inc: { coinBalance: -amount } });
  if (!r.modifiedCount) throw new AppError("Insufficient coin balance.", 400);
  return User.findById(userId).select("coinBalance username");
};

const credit = async (userId, amount) => {
  await User.updateOne({ _id: userId }, { $inc: { coinBalance: amount } });
  return User.findById(userId).select("coinBalance username");
};

exports.debit = debit;
exports.credit = credit;

/** Take stake from BOTH players when a game is accepted. */
exports.escrowStake = async (player1Id, player2Id, amount, gameId) => {
  const p1 = await debit(player1Id, amount).catch(() => {
    throw new AppError("The challenger no longer has enough coins for this stake.", 400);
  });
  try {
    await debit(player2Id, amount);
  } catch (e) {
    await credit(player1Id, amount);               // compensate
    throw new AppError("You don't have enough coins for this stake.", 400);
  }
  await Transaction.insertMany([
    { user: player1Id, type: "GAME_STAKE", amount, status: "PENDING", game: gameId, relatedUser: player2Id, description: "Stake escrowed for game" },
    { user: player2Id, type: "GAME_STAKE", amount, status: "PENDING", game: gameId, relatedUser: player1Id, description: "Stake escrowed for game" },
  ]);
  return p1;
};

/** Pay the winner (2× stake minus optional platform fee). Returns prize paid. */
exports.settleStake = async (gameId, winnerId, stakeAmount) => {
  const gross = stakeAmount * 2;
  const prize = Math.floor(gross - (gross * FEE()) / 100);
  await credit(winnerId, prize);
  await Transaction.updateMany({ game: gameId, type: "GAME_STAKE", status: "PENDING" }, { status: "COMPLETED" });
  await Transaction.create({
    user: winnerId, type: "GAME_WIN", amount: prize, status: "COMPLETED", game: gameId,
    description: `Game won — prize: ${prize} coins`, meta: { gross, fee: gross - prize },
  });
  return prize;
};

/** Give both players their stake back (cancelled game or a draw). */
exports.refundStake = async (gameId, player1Id, player2Id, amount) => {
  if (amount <= 0) return;
  const res = await Transaction.updateMany({ game: gameId, type: "GAME_STAKE", status: "PENDING" }, { status: "REVERSED" });
  if (!res.modifiedCount) return;                  // already refunded — idempotent
  await Promise.all([credit(player1Id, amount), credit(player2Id, amount)]);
  await Transaction.insertMany([
    { user: player1Id, type: "REFUND", amount, status: "COMPLETED", game: gameId, description: "Stake refunded" },
    { user: player2Id, type: "REFUND", amount, status: "COMPLETED", game: gameId, description: "Stake refunded" },
  ]);
};

/** Move coins between two users. */
exports.transfer = async (fromId, toId, amount, note) => {
  const [from, to] = await Promise.all([User.findById(fromId).select("username"), User.findById(toId).select("username")]);
  if (!to) throw new AppError("Recipient user not found.", 404);
  const updated = await debit(fromId, amount);
  await credit(toId, amount);
  await Transaction.insertMany([
    { user: fromId, relatedUser: toId,   type: "TRANSFER_OUT", amount, status: "COMPLETED", description: note || `Transfer to ${to.username}` },
    { user: toId,   relatedUser: fromId, type: "TRANSFER_IN",  amount, status: "COMPLETED", description: note || `Transfer from ${from.username}` },
  ]);
  return { newBalance: updated.coinBalance, recipient: to, sender: from };
};

/** Spend coins on a platform feature (ads, event entry). */
exports.spend = async (userId, amount, type, description, extra = {}) => {
  const u = await debit(userId, amount);
  await Transaction.create({ user: userId, type, amount, status: "COMPLETED", description, ...extra });
  return u.coinBalance;
};
