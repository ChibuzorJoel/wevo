const router = require("express").Router();
const ctrl = require("../controllers/moderation.controller");
const { authenticate, requireRole } = require("../middleware/auth");

router.use(authenticate);

// Any player can file a report
router.post("/report", ctrl.createReport);

// Moderator + Admin
router.use(requireRole("MODERATOR", "ADMIN"));
router.get("/stats", ctrl.getStats);
router.get("/pending-games", ctrl.getPendingGames);
router.get("/games/:gameId", ctrl.getGameDetail);
router.post("/decide", ctrl.decide);
router.get("/reports", ctrl.getReports);
router.patch("/reports/:reportId", ctrl.resolveReport);
router.get("/logs", ctrl.getLogs);

// Admin only — payouts
router.get("/withdrawals", requireRole("ADMIN"), ctrl.getWithdrawals);
router.post("/withdrawals/:id", requireRole("ADMIN"), ctrl.reviewWithdrawal);

module.exports = router;
