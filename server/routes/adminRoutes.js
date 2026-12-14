const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { getAllUsers, createUser, updateUser, deactivateUser, getEmailDeliveries } = require("../controllers/adminController");

router.get("/email-deliveries", protect, authorize("admin"), getEmailDeliveries);
router.get("/users", protect, authorize("admin"), getAllUsers);
router.post("/users", protect, authorize("admin"), createUser);
router.patch("/users/:id/deactivate", protect, authorize("admin"), deactivateUser);
router.patch("/users/:id", protect, authorize("admin"), updateUser);

module.exports = router;
