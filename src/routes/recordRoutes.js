const router = require("express").Router();
const auth = require("../middleware/auth");
const role = require("../middleware/role");
const controller = require("../controllers/recordController");

router.post("/", auth, role("admin"), controller.createRecord);

router.get("/", auth, role("admin", "analyst"), controller.getRecords);

router.get("/:id", auth, role("admin", "analyst"), controller.getRecordById);

router.patch("/:id", auth, role("admin"), controller.updateRecord);

router.delete("/:id", auth, role("admin"), controller.deleteRecord);

module.exports = router;
