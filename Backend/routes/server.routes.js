const router = require("express").Router();
const ctrl = require("../controllers/server.controller");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

router.get("/", ctrl.listServers);
router.get("/my", ctrl.myServers);
router.get("/events/upcoming", ctrl.upcomingEvents);
router.get("/ready/live", ctrl.liveReady);
router.get("/ready/mine", ctrl.myReady);
router.post("/create", ctrl.createServer);
router.post("/join", ctrl.joinServer);

router.get("/:serverId", ctrl.getServer);
router.delete("/:serverId", ctrl.deleteServer);
router.get("/:serverId/members", ctrl.getMembers);
router.delete("/:serverId/members/:userId", ctrl.kick);
router.post("/:serverId/event", ctrl.createEvent);
router.post("/:serverId/events/:eventId/register", ctrl.registerEvent);
router.get("/:serverId/ready", ctrl.serverReady);
router.post("/:serverId/ready", ctrl.setReady);
router.delete("/:serverId/ready", ctrl.clearReady);
router.delete("/:serverId/leave", ctrl.leaveServer);

module.exports = router;
