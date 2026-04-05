const router = require("express").Router();
const auth = require("../middleware/auth");
const role = require("../middleware/role");
const authController = require("../controllers/Auth");

router.post("/register", authController.register);
router.post("/login", authController.login);

router.get(
  "/users",
  auth,
  role("admin"),
  authController.listUsers,
);

router.post(
  "/users",
  auth,
  role("admin"),
  authController.createUserAdmin,
);

router.patch(
  "/users/:id",
  auth,
  role("admin"),
  authController.updateUserAdmin,
);

module.exports = router;
