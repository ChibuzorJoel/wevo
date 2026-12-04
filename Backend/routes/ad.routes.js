const router = require("express").Router();
const ctrl = require("../controllers/ad.controller");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);
router.get("/tiers", ctrl.tiers);
router.get("/mine", ctrl.mine);
router.get("/", ctrl.list);
router.post("/", ctrl.create);
router.post("/:id/click", ctrl.click);

module.exports = router;
