const router = require("express").Router();
const auth = require("../middleware/auth");
const role = require("../middleware/role");
const dashboardController = require("../controllers/Dashboard");

router.get(
  "/summary",
  auth,
  role("admin", "analyst", "viewer"),
  dashboardController.getSummary,
);

module.exports = router;
