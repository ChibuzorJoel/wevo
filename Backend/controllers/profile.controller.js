// src/controllers/profile.controller.js — Profile menu
const { User, Follow, Post, Game, Badge } = require("../models");
const AppError = require("../utils/AppError");
const notif = require("../services/notification.service");
const badges = require("../services/badge.service");
const { publicUrl } = require("../middleware/upload");
const { isStaff } = require("../middleware/auth");
const { ok, created, paging, pagination, escapeRegex } = require("../utils/respond");

const same = (a, b) => String(a) === String(b);

const likedShape = (post, meId) => {
  const o = post.toJSON();
  o.liked = (post.likes || []).some((l) => same(l, meId));
  delete o.likes;                       // don't ship every liker id to the client
  return o;
};

exports.getMe = async (req, res, next) => {
  try {
    const [user, followerCount, followingCount, postCount] = await Promise.all([
      User.findById(req.user._id).populate("badges"),
      Follow.countDocuments({ following: req.user._id }),
      Follow.countDocuments({ follower: req.user._id }),
      Post.countDocuments({ user: req.user._id }),
    ]);
    ok(res, { user: { ...user.toJSON(), followerCount, followingCount, postCount } });
  } catch (err) { next(err); }
};

exports.getProfile = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId).populate("badges");
    if (!user || user.isBanned) throw new AppError("User not found.", 404);
    const [followerCount, followingCount, postCount, isFollowing, followsMe] = await Promise.all([
      Follow.countDocuments({ following: userId }), Follow.countDocuments({ follower: userId }),
      Post.countDocuments({ user: userId }),
      Follow.exists({ follower: req.user._id, following: userId }),
      Follow.exists({ follower: userId, following: req.user._id }),
    ]);
    const json = user.toJSON();
    const self = same(userId, req.user._id);
    const priv = user.settings.privacy;
    if (!self && !isStaff(req.user)) {
      if (priv.showCoinBalance === false) delete json.coinBalance;
      delete json.email; delete json.settings; delete json.blocked; delete json.twoFAEnabled; delete json.hasPin;
    }
    const locked = !self && !isStaff(req.user) && (priv.profileVisibility === "PRIVATE" || (priv.profileVisibility === "FOLLOWERS" && !isFollowing));
    ok(res, { user: json, followerCount, followingCount, postCount, isFollowing: !!isFollowing, followsMe: !!followsMe, isBlocked: user.blocked.some((b) => same(b, req.user._id)), locked });
  } catch (err) { next(err); }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { username, bio } = req.body;
    const updates = {};
    if (username !== undefined) {
      if (!/^[A-Za-z0-9_.]{3,30}$/.test(username)) throw new AppError("Username must be 3–30 letters, numbers, dots or underscores.", 400);
      if (await User.findOne({ username: new RegExp(`^${escapeRegex(username)}$`, "i"), _id: { $ne: req.user._id } })) throw new AppError("Username is already taken.", 409);
      updates.username = username;
    }
    if (bio !== undefined) updates.bio = String(bio).slice(0, 300);
    if (req.file) updates.photoUrl = publicUrl(req.file);
    else if (req.body.removePhoto === "true" || req.body.removePhoto === true) updates.photoUrl = null;
    await User.updateOne({ _id: req.user._id }, updates, { runValidators: true });
    const user = await User.findById(req.user._id).populate("badges");
    ok(res, { user });
  } catch (err) { next(err); }
};

exports.search = async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return ok(res, { users: [] });
    const me = await User.findById(req.user._id).select("blocked");
    const users = await User.find({ username: { $regex: escapeRegex(q), $options: "i" }, _id: { $ne: req.user._id, $nin: me.blocked }, isBanned: false })
      .select("username photoUrl wins losses isVerified").limit(20);
    ok(res, { users });
  } catch (err) { next(err); }
};

exports.leaderboard = async (req, res, next) => {
  try {
    const users = await User.find({ isBanned: false, wins: { $gt: 0 } }).sort({ wins: -1, totalWon: -1 }).limit(20).select("username photoUrl wins losses totalWon");
    ok(res, { users });
  } catch (err) { next(err); }
};

exports.followUser = async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (same(userId, req.user._id)) throw new AppError("You cannot follow yourself.", 400);
    const target = await User.findById(userId);
    if (!target) throw new AppError("User not found.", 404);
    const r = await Follow.updateOne({ follower: req.user._id, following: userId }, { $setOnInsert: { follower: req.user._id, following: userId } }, { upsert: true });
    if (r.upsertedCount) {
      notif.send(userId, { type: "FOLLOW", title: "New follower", body: `${req.user.username} started following you.`, data: { fromUserId: req.user._id } });
      badges.evaluate(userId);
    }
    ok(res, { message: `Now following ${target.username}.`, isFollowing: true });
  } catch (err) { next(err); }
};

exports.unfollowUser = async (req, res, next) => {
  try {
    await Follow.deleteOne({ follower: req.user._id, following: req.params.userId });
    ok(res, { message: "Unfollowed successfully.", isFollowing: false });
  } catch (err) { next(err); }
};

// ── Posts ────────────────────────────────────────────────────────────────────
const postPop = (q) => q.populate("user", "username photoUrl").populate("game", "gameType stakeAmount winner player1 player2 status");

exports.createPost = async (req, res, next) => {
  try {
    const content = String(req.body.content || "").trim();
    if (!content && !req.file) throw new AppError("A post needs text or an image.", 400);
    const post = await Post.create({ user: req.user._id, content: content || null, imageUrl: req.file ? publicUrl(req.file) : null, game: req.body.gameId || null });
    created(res, { post: likedShape(await postPop(Post.findById(post._id)), req.user._id) });
  } catch (err) { next(err); }
};

exports.deletePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) throw new AppError("Post not found.", 404);
    if (!same(post.user, req.user._id) && !isStaff(req.user)) throw new AppError("You can't delete this post.", 403);
    await post.deleteOne();
    ok(res, { message: "Post deleted." });
  } catch (err) { next(err); }
};

exports.getUserPosts = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const [posts, total] = await Promise.all([
      postPop(Post.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit)),
      Post.countDocuments({ user: userId }),
    ]);
    ok(res, { posts: posts.map((p) => likedShape(p, req.user._id)), pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.feed = async (req, res, next) => {
  try {
    const { page, limit, skip } = paging(req.query, { defLimit: 20, maxLimit: 50 });
    const following = (await Follow.find({ follower: req.user._id }).select("following")).map((f) => f.following);
    const filter = { user: { $in: [req.user._id, ...following] } };
    const [posts, total] = await Promise.all([postPop(Post.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)), Post.countDocuments(filter)]);
    ok(res, { posts: posts.map((p) => likedShape(p, req.user._id)), pagination: pagination(page, limit, total) });
  } catch (err) { next(err); }
};

exports.likePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) throw new AppError("Post not found.", 404);
    const already = post.likes.some((id) => same(id, req.user._id));
    await Post.updateOne({ _id: post._id }, already ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } });
    const likeCount = post.likes.length + (already ? -1 : 1);
    if (!already && !same(post.user, req.user._id)) notif.send(post.user, { type: "LIKE", title: "New like ❤️", body: `${req.user.username} liked your post.`, data: { postId: post._id, fromUserId: req.user._id } });
    ok(res, { liked: !already, likeCount });
  } catch (err) { next(err); }
};

exports.commentPost = async (req, res, next) => {
  try {
    const content = String(req.body.content || "").trim();
    if (!content) throw new AppError("Comment content is required.", 400);
    const post = await Post.findById(req.params.postId);
    if (!post) throw new AppError("Post not found.", 404);
    post.comments.push({ user: req.user._id, content: content.slice(0, 500) });
    await post.save();
    const comment = post.comments[post.comments.length - 1];
    if (!same(post.user, req.user._id)) notif.send(post.user, { type: "COMMENT", title: "New comment 💬", body: `${req.user.username}: “${content.slice(0, 80)}”`, data: { postId: post._id, fromUserId: req.user._id } });
    created(res, { comment: { ...comment.toJSON(), user: { id: req.user._id, username: req.user.username, photoUrl: req.user.photoUrl } }, commentCount: post.comments.length });
  } catch (err) { next(err); }
};

exports.getComments = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postId).populate("comments.user", "username photoUrl");
    if (!post) throw new AppError("Post not found.", 404);
    ok(res, { comments: post.comments.map((c) => c.toJSON()).reverse() });
  } catch (err) { next(err); }
};

exports.sharePost = async (req, res, next) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.postId, { $inc: { shares: 1 } }, { returnDocument: "after" });
    if (!post) throw new AppError("Post not found.", 404);
    if (!same(post.user, req.user._id)) notif.send(post.user, { type: "SHARE", title: "Post shared 🔁", body: `${req.user.username} shared your post.`, data: { postId: post._id, fromUserId: req.user._id } });
    ok(res, { shares: post.shares });
  } catch (err) { next(err); }
};

exports.getFollowers = async (req, res, next) => {
  try {
    const rows = await Follow.find({ following: req.params.userId }).populate("follower", "username photoUrl").sort({ createdAt: -1 }).limit(200);
    ok(res, { followers: rows.map((r) => r.follower).filter(Boolean) });
  } catch (err) { next(err); }
};

exports.getFollowing = async (req, res, next) => {
  try {
    const rows = await Follow.find({ follower: req.params.userId }).populate("following", "username photoUrl").sort({ createdAt: -1 }).limit(200);
    ok(res, { following: rows.map((r) => r.following).filter(Boolean) });
  } catch (err) { next(err); }
};
