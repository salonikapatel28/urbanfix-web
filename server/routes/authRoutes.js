const express = require("express");
const router = express.Router();
const { register, login, getMe, updateEmailPreferences } = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, getMe);
router.patch("/preferences", protect, updateEmailPreferences);

module.exports = router;
