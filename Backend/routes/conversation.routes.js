const router = require("express").Router();
const ctrl = require("../controllers/conversation.controller");
const { authenticate } = require("../middleware/auth");
const { uploadScreenshot } = require("../middleware/upload");

router.use(authenticate);
router.get("/", ctrl.list);
router.post("/", ctrl.create);
router.get("/:id", ctrl.get);
router.get("/:id/messages", ctrl.messages);
router.post("/:id/messages", uploadScreenshot, ctrl.send);
router.post("/:id/offer", ctrl.offer);
router.post("/:id/offers/:messageId/respond", ctrl.respondOffer);
router.post("/:id/read", ctrl.markRead);
router.delete("/:id/leave", ctrl.leave);

module.exports = router;
