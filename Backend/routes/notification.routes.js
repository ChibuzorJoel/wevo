const router = require("express").Router();
const ctrl = require("../controllers/notification.controller");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);
router.get("/fetch", ctrl.fetch);
router.get("/unread-count", ctrl.unreadCount);
router.patch("/read-all", ctrl.markAllRead);
router.delete("/", ctrl.clearAll);
router.patch("/:id/read", ctrl.markRead);
router.delete("/:id", ctrl.deleteNotification);

module.exports = router;
