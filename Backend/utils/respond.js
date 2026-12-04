// src/utils/respond.js — one response envelope for the whole API.
exports.ok = (res, data = {}, status = 200) =>
  res.status(status).json({ status: "success", success: true, data });

exports.created = (res, data = {}) => exports.ok(res, data, 201);

exports.pagination = (page, limit, total) => ({
  page, limit, total, pages: Math.max(1, Math.ceil(total / limit)),
});

exports.paging = (query, { defLimit = 20, maxLimit = 100 } = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
};

/** Escape user input before using it inside a RegExp (search boxes). */
exports.escapeRegex = (s = "") => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
