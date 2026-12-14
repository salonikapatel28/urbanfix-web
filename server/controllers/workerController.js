const Issue = require("../models/Issue");
const StatusHistory = require("../models/StatusHistory");

// GET /api/v1/workers/tasks  (worker)
const getMyTasks = async (req, res) => {
    try {
        const tasks = await Issue.find({ assignedWorker: req.user._id })
            .populate("departmentId", "name")
            .populate("reportedBy", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, data: tasks });
    } catch (err) {
        console.error("getMyTasks error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch tasks" });
    }
};

// GET /api/v1/workers/tasks/:id  (worker)
const getTaskDetails = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id)
            .populate("departmentId", "name description")
            .populate("reportedBy", "name email");

        if (!issue) return res.status(404).json({ success: false, message: "Task not found" });

        if (String(issue.assignedWorker) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This task is not assigned to you" });
        }

        const statusHistory = await StatusHistory.find({ issueId: issue._id })
            .populate("changedBy", "name role")
            .sort({ timestamp: 1 });

        res.status(200).json({ success: true, data: { issue, statusHistory } });
    } catch (err) {
        console.error("getTaskDetails error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch task details" });
    }
};

module.exports = { getMyTasks, getTaskDetails };
