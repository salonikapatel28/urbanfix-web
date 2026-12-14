const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { createDepartment, getDepartments, updateDepartment } = require("../controllers/departmentController");

router.post("/", protect, authorize("admin"), createDepartment);
router.get("/", protect, getDepartments);
router.patch("/:id", protect, authorize("admin"), updateDepartment);

module.exports = router;
