const express = require("express");
const router = express.Router();
const { protect, authorize } = require("../middleware/authMiddleware");
const { getMyTasks, getTaskDetails } = require("../controllers/workerController");

router.get("/tasks", protect, authorize("worker"), getMyTasks);
router.get("/tasks/:id", protect, authorize("worker"), getTaskDetails);
module.exports = router;
