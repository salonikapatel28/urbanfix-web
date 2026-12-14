const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { getMyNotifications, markAsRead, markAllRead } = require("../controllers/notificationController");

router.get("/", protect, getMyNotifications);
router.patch("/read-all", protect, markAllRead);
router.patch("/:id/read", protect, markAsRead);

module.exports = router;
