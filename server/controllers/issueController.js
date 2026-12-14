const Issue = require("../models/Issue");
const StatusHistory = require("../models/StatusHistory");
const Notification = require("../models/Notification");
const User = require("../models/User");
const Assignment = require("../models/Assignment");
const IssueSupport = require("../models/IssueSupport");
const AIClassification = require("../models/AIClassification");
const { classifyIssue, findPossibleDuplicates } = require("../services/aiProvider");
const { enqueueUserEmail } = require("../services/emailQueue");

// ─── Helpers ────────────────────────────────────────────────────────────────

const emitNotification = (app, notification) => {
    try {
        const io = app.get("io");
        if (io) {
            io.to(notification.userId.toString()).emit("notification", notification);
        }
    } catch (_) {}
};

const createNotification = async (app, { userId, title, message, type, issueId }) => {
    const notif = await Notification.create({ userId, title, message, type, issueId });
    emitNotification(app, notif);
    return notif;
};

const addHistory = (issueId, fromStatus, toStatus, changedBy, reason) =>
    StatusHistory.create({ issueId, fromStatus, toStatus, changedBy, reason });

// ─── createIssue (citizen) ───────────────────────────────────────────────────

const createIssue = async (req, res) => {
    try {
        const { title, description, category, locationName, coordinates } = req.body;

        if (!title || !description) {
            return res.status(400).json({ success: false, message: "title and description are required" });
        }

        // Convert uploaded files to base64 data URLs for DB storage
        const photoFilenames = req.files
            ? req.files.map((f) => `data:${f.mimetype};base64,${f.buffer.toString("base64")}`)
            : [];

        // Build location object only when coordinates are supplied
        let location;
        if (coordinates) {
            const coords = Array.isArray(coordinates)
                ? coordinates.map(Number)
                : JSON.parse(coordinates);
            if (coords.length === 2) {
                location = { type: "Point", coordinates: coords };
            }
        }

        // Recheck on the server immediately before saving so the pre-submit
        // matching screen cannot be bypassed.
        const duplicateCheck = await findPossibleDuplicates({
            title, description, category, locationName, coordinates: location?.coordinates, reporterId: req.user._id,
        });
        if (duplicateCheck.available && duplicateCheck.matches.length) {
            return res.status(409).json({
                success: false,
                code: "POSSIBLE_DUPLICATE",
                message: "A similar open issue already exists. Support the matching issue instead of creating a duplicate report.",
                data: duplicateCheck.matches,
            });
        }

        const issue = await Issue.create({
            title,
            description,
            category: category || "Other",
            locationName,
            location,
            photos: photoFilenames,
            reportedBy: req.user._id,
            status: "SUBMITTED",
        });

        const ai = await classifyIssue({ title, description, locationName, coordinates: location?.coordinates });
        issue.aiClassification = {
            provider: ai.provider,
            model: ai.model,
            category: ai.category,
            departmentId: ai.departmentId,
            confidence: ai.confidence,
            workerRecommendation: ai.recommendedWorker,
            assignmentDecision: ai.decision,
            reason: ai.reason,
            classifiedAt: new Date(),
        };
        if (ai.category) issue.category = ai.category;
        if (ai.decision === "automatic" && ai.departmentId && ai.recommendedWorker) {
            issue.departmentId = ai.departmentId;
            issue.assignedWorker = ai.recommendedWorker;
            issue.status = "ASSIGNED";
        }
        await issue.save();

        await AIClassification.create({
            issueId: issue._id,
            provider: ai.provider,
            model: ai.model,
            category: ai.category,
            departmentId: ai.departmentId,
            confidence: ai.confidence,
            recommendedWorker: ai.recommendedWorker,
            decision: ai.decision === "admin_review" ? "admin_review" : ai.decision,
            reason: ai.reason,
        });
        if (issue.assignedWorker) {
            await Assignment.create({
                issueId: issue._id,
                workerId: issue.assignedWorker,
                source: "ai",
                reason: ai.reason,
            });
            await createNotification(req.app, {
                userId: issue.assignedWorker,
                title: "New task assigned to you",
                message: `You have been assigned issue ${issue.refNumber} — "${issue.title}".`,
                type: "assignment",
                issueId: issue._id,
            });
            const assignedWorker = await User.findById(issue.assignedWorker);
            await enqueueUserEmail(assignedWorker, {
                eventKey: `assignment:${issue._id}:${assignedWorker._id}`,
                eventType: "assignment",
                issueId: issue._id,
                title: "New UrbanFix task assigned",
                status: issue.status,
                message: `Issue ${issue.refNumber} — ${issue.title} has been assigned to you.`,
            });
        }
        await addHistory(issue._id, null, "SUBMITTED", req.user._id, "Issue submitted by citizen");
        if (issue.status !== "SUBMITTED") {
            await addHistory(issue._id, "SUBMITTED", issue.status, null, `Automatically assigned by AI: ${ai.reason}`);
        }

        // Notify admins that a new report needs classification or review.
        const admins = await User.find({ role: "admin", isActive: true }).select("_id");
        await Promise.all(
            admins.map((admin) =>
                createNotification(req.app, {
                    userId: admin._id,
                    title: "New complaint submitted",
                    message: `Issue ${issue.refNumber} — "${issue.title}" has been submitted.`,
                    type: "system",
                    issueId: issue._id,
                })
            )
        );

        const reporter = await User.findById(req.user._id);
        await enqueueUserEmail(reporter, {
            eventKey: `complaint-submitted:${issue._id}`,
            eventType: "complaint_submitted",
            issueId: issue._id,
            title: "Your report was received",
            status: issue.status,
            message: `UrbanFix received issue ${issue.refNumber} — ${issue.title}.`,
        });

        res.status(201).json({ success: true, message: "Issue reported successfully", data: issue, ai: { decision: ai.decision, reason: ai.reason } });
    } catch (err) {
        console.error("createIssue error:", err);
        res.status(500).json({ success: false, message: "Failed to submit issue" });
    }
};

// ─── getMyIssues (citizen) ───────────────────────────────────────────────────

const getMyIssues = async (req, res) => {
    try {
        const issues = await Issue.find({ reportedBy: req.user._id })
            .populate("departmentId", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, data: issues });
    } catch (err) {
        console.error("getMyIssues error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch issues" });
    }
};

const findSimilarIssues = async (req, res) => {
    try {
        const { title, description, category, locationName, coordinates } = req.body;
        if (!title || !description) return res.status(400).json({ success: false, message: "title and description are required" });
        const result = await findPossibleDuplicates({ title, description, category, locationName, coordinates, reporterId: req.user._id });
        res.status(200).json({ success: true, aiAvailable: result.available, data: result.matches });
    } catch (err) {
        console.error("findSimilarIssues error:", err);
        res.status(500).json({ success: false, message: "Could not check for similar issues" });
    }
};

const supportIssue = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });
        if (String(issue.reportedBy) === String(req.user._id)) {
            return res.status(400).json({ success: false, message: "You cannot support your own issue" });
        }
        if (["CLOSED", "REJECTED"].includes(issue.status)) {
            return res.status(400).json({ success: false, message: "This issue is no longer accepting support" });
        }
        await IssueSupport.create({ issueId: issue._id, citizenId: req.user._id });
        const updatedIssue = await Issue.findOneAndUpdate(
            { _id: issue._id, status: { $nin: ["CLOSED", "REJECTED"] } },
            { $inc: { supportersCount: 1 } },
            { returnDocument: "after" }
        );
        if (!updatedIssue) {
            await IssueSupport.deleteOne({ issueId: issue._id, citizenId: req.user._id });
            return res.status(409).json({ success: false, message: "This issue is no longer accepting support" });
        }
        await createNotification(req.app, {
            userId: req.user._id,
            title: "Support added",
            message: `Your support was added to issue ${issue.refNumber}.`,
            type: "support",
            issueId: issue._id,
        });
        if (String(issue.reportedBy) !== String(req.user._id)) {
            await createNotification(req.app, {
                userId: issue.reportedBy,
                title: "Your issue received support",
                message: `Another citizen supported issue ${issue.refNumber}.`,
                type: "support",
                issueId: issue._id,
            });
        }
        res.status(201).json({ success: true, message: "Support added", data: { issueId: updatedIssue._id, supportersCount: updatedIssue.supportersCount } });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ success: false, message: "You have already supported this issue" });
        console.error("supportIssue error:", err);
        res.status(500).json({ success: false, message: "Could not support issue" });
    }
};

const reopenIssue = async (req, res) => {
    try {
        const issue = await Issue.findOne({ _id: req.params.id, reportedBy: req.user._id });
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });
        if (issue.status !== "CLOSED") return res.status(400).json({ success: false, message: "Only closed issues can be reopened" });
        const reason = String(req.body.reason || "").trim();
        if (!reason) return res.status(400).json({ success: false, message: "A reason is required to reopen an issue" });
        const fromStatus = issue.status;
        issue.status = "REOPENED";
        issue.reopenedAt = new Date();
        await issue.save();
        await addHistory(issue._id, fromStatus, "REOPENED", req.user._id, reason);
        const admins = await User.find({ role: "admin", isActive: true }).select("_id");
        await Promise.all(admins.map((admin) => createNotification(req.app, {
            userId: admin._id,
            title: "Complaint reopened",
            message: `Issue ${issue.refNumber} was reopened: ${reason}`,
            type: "status_update",
            issueId: issue._id,
        })));
        const reporter = await User.findById(req.user._id);
        await enqueueUserEmail(reporter, {
            eventKey: `reopening:${issue._id}:${issue.reopenedAt.getTime()}`,
            eventType: "reopening",
            issueId: issue._id,
            title: "Your UrbanFix issue was reopened",
            status: issue.status,
            message: `Issue ${issue.refNumber} — ${issue.title} has been reopened for review.`,
        });
        res.status(200).json({ success: true, message: "Issue reopened for review", data: issue });
    } catch (err) {
        console.error("reopenIssue error:", err);
        res.status(500).json({ success: false, message: "Could not reopen issue" });
    }
};

// ─── getAllIssues (admin) ────────────────────────────────────────────────────

const getAllIssues = async (req, res) => {
    try {
        const filter = {};
        if (req.query.status) filter.status = req.query.status;
        if (req.query.category) filter.category = req.query.category;
        if (req.query.departmentId) filter.departmentId = req.query.departmentId;

        const issues = await Issue.find(filter)
            .populate("reportedBy", "name email")
            .populate("departmentId", "name")
            .populate("assignedWorker", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, data: issues });
    } catch (err) {
        console.error("getAllIssues error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch issues" });
    }
};

// ─── reviewIssue (admin) ────────────────────────────────────────────────────

const reviewIssue = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        const { action, rejectionReason, priority, category } = req.body;

        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ success: false, message: "action must be 'approve' or 'reject'" });
        }
        const validCategories = ["Roads", "Sanitation", "Water", "Electricity", "Drainage", "Parks", "Other"];
        if (category && !validCategories.includes(category)) {
            return res.status(400).json({ success: false, message: "Invalid issue category" });
        }

        const fromStatus = issue.status;

        if (action === "approve") {
            if (priority) issue.priority = priority;
            if (category) issue.category = category;
            issue.status = "UNDER_REVIEW";

            if (req.body.departmentId) {
                issue.departmentId = req.body.departmentId;
            }

            await issue.save();
            await addHistory(issue._id, fromStatus, "UNDER_REVIEW", req.user._id, "Issue reviewed by admin");

            // Notify citizen
            await createNotification(req.app, {
                userId: issue.reportedBy,
                title: "Issue Approved",
                message: `Your issue ${issue.refNumber} has been approved and is under review.`,
                type: "status_update",
                issueId: issue._id,
            });
        } else {
            if (!rejectionReason) {
                return res.status(400).json({ success: false, message: "rejectionReason is required when rejecting" });
            }
            issue.status = "REJECTED";
            issue.rejectionReason = rejectionReason;
            await issue.save();
            await addHistory(issue._id, fromStatus, "REJECTED", req.user._id, rejectionReason);

            await createNotification(req.app, {
                userId: issue.reportedBy,
                title: "Issue Rejected",
                message: `Your issue ${issue.refNumber} was rejected: ${rejectionReason}`,
                type: "status_update",
                issueId: issue._id,
            });
        }

        res.status(200).json({ success: true, message: `Issue ${action}d`, data: issue });
    } catch (err) {
        console.error("reviewIssue error:", err);
        res.status(500).json({ success: false, message: "Failed to review issue" });
    }
};

// ─── assignWorker (admin) ───────────────────────────────────────────────────

const assignWorker = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        const { workerId, deadline } = req.body;
        if (!workerId) return res.status(400).json({ success: false, message: "workerId is required" });

        // Worker must belong to same department
        const worker = await User.findById(workerId);
        if (!worker || worker.role !== "worker" || !worker.isActive || !worker.isAvailable) {
            return res.status(404).json({ success: false, message: "Worker not found" });
        }
        if (issue.departmentId && String(worker.departmentId) !== String(issue.departmentId)) {
            return res.status(400).json({ success: false, message: "Worker does not belong to the selected department" });
        }
        if (String(issue.assignedWorker || "") === String(workerId) && ["ASSIGNED", "IN_PROGRESS", "RESOLVED"].includes(issue.status)) {
            return res.status(409).json({ success: false, message: "This worker is already assigned to the issue" });
        }

        const fromStatus = issue.status;
        const previousWorkerId = issue.assignedWorker ? String(issue.assignedWorker) : null;
        if (issue.assignedWorker) {
            await Assignment.updateMany({ issueId: issue._id, active: true }, { active: false });
        }
        issue.assignedWorker = workerId;
        issue.status = "ASSIGNED";
        if (deadline) issue.deadline = new Date(deadline);
        await issue.save();
        const assignment = await Assignment.create({
            issueId: issue._id,
            workerId,
            assignedBy: req.user._id,
            source: req.body.source === "ai" ? "ai" : (fromStatus === "ASSIGNED" ? "reassignment" : "admin"),
            active: true,
            reason: req.body.reason || "Assigned by admin",
        });

        await addHistory(issue._id, fromStatus, "ASSIGNED", req.user._id, `Assigned to worker ${worker.name}`);

        await createNotification(req.app, {
            userId: workerId,
            title: "New task assigned to you",
            message: `You have been assigned issue ${issue.refNumber} — "${issue.title}".`,
            type: "assignment",
            issueId: issue._id,
        });

        const reassigned = Boolean(previousWorkerId && previousWorkerId !== String(workerId));
        await enqueueUserEmail(worker, {
            eventKey: `${reassigned ? "reassignment" : "assignment"}:${assignment._id}`,
            eventType: reassigned ? "reassignment" : "assignment",
            issueId: issue._id,
            title: reassigned ? "UrbanFix task reassigned to you" : "New UrbanFix task assigned",
            status: issue.status,
            message: `Issue ${issue.refNumber} — ${issue.title} has been assigned to you.`,
        });
        if (reassigned) {
            const reporter = await User.findById(issue.reportedBy);
            await enqueueUserEmail(reporter, {
                eventKey: `reassignment-reporter:${assignment._id}`,
                eventType: "reassignment",
                issueId: issue._id,
                title: "Your issue was reassigned",
                status: issue.status,
                message: `The worker handling issue ${issue.refNumber} — ${issue.title} has changed.`,
            });
        }

        res.status(200).json({ success: true, message: "Worker assigned", data: issue });
    } catch (err) {
        console.error("assignWorker error:", err);
        res.status(500).json({ success: false, message: "Failed to assign worker" });
    }
};

// ─── workerAcceptTask (worker) ───────────────────────────────────────────────

const workerAcceptTask = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        if (String(issue.assignedWorker) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This task is not assigned to you" });
        }

        if (!["ASSIGNED", "REOPENED"].includes(issue.status)) {
            return res.status(409).json({ success: false, message: "This task cannot be accepted in its current status" });
        }

        const fromStatus = issue.status;
        issue.status = "IN_PROGRESS";
        await issue.save();

        await addHistory(issue._id, fromStatus, "IN_PROGRESS", req.user._id, "Worker accepted task");

        res.status(200).json({ success: true, message: "Task accepted, status set to IN_PROGRESS", data: issue });
    } catch (err) {
        console.error("workerAcceptTask error:", err);
        res.status(500).json({ success: false, message: "Failed to accept task" });
    }
};

// ─── uploadEvidence (worker) ─────────────────────────────────────────────────

const uploadEvidence = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        if (String(issue.assignedWorker) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This task is not assigned to you" });
        }

        if (!["IN_PROGRESS", "REOPENED"].includes(issue.status)) {
            return res.status(409).json({ success: false, message: "Evidence can only be added while work is in progress" });
        }

        const { type, notes } = req.body;
        if (!["before", "after"].includes(type)) {
            return res.status(400).json({ success: false, message: "type must be 'before' or 'after'" });
        }

        // Convert uploaded files to base64 data URLs for DB storage
        const filenames = req.files
            ? req.files.map((f) => `data:${f.mimetype};base64,${f.buffer.toString("base64")}`)
            : [];

        if (type === "before") {
            issue.workEvidence.beforePhotos.push(...filenames);
        } else {
            issue.workEvidence.afterPhotos.push(...filenames);
            if (notes) issue.workEvidence.notes = notes;
        }

        await issue.save();
        res.status(200).json({ success: true, message: "Evidence uploaded", data: issue.workEvidence });
    } catch (err) {
        console.error("uploadEvidence error:", err);
        res.status(500).json({ success: false, message: "Failed to upload evidence" });
    }
};

// ─── submitForVerification (worker) ──────────────────────────────────────────

const submitForVerification = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        if (String(issue.assignedWorker) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This task is not assigned to you" });
        }

        if (issue.status !== "IN_PROGRESS") {
            return res.status(409).json({ success: false, message: "Only work in progress can be submitted for review" });
        }
        if (!issue.workEvidence?.afterPhotos?.length) {
            return res.status(400).json({ success: false, message: "Upload an after photo before submitting for review" });
        }

        const fromStatus = issue.status;
        issue.status = "RESOLVED";
        if (req.body.notes) issue.workEvidence.notes = req.body.notes;
        await issue.save();

        await addHistory(issue._id, fromStatus, "RESOLVED", req.user._id, "Worker marked the work resolved; admin review required");

        const admins = await User.find({ role: "admin", isActive: true }).select("_id");
        await Promise.all(admins.map((admin) => createNotification(req.app, {
            userId: admin._id,
            title: "Work is ready for review",
            message: `Issue ${issue.refNumber} has been marked resolved by its worker.`,
            type: "verification",
            issueId: issue._id,
        })));

        res.status(200).json({ success: true, message: "Submitted for verification", data: issue });
    } catch (err) {
        console.error("submitForVerification error:", err);
        res.status(500).json({ success: false, message: "Failed to submit for verification" });
    }
};

// ─── verifyWork (admin) ─────────────────────────────────────────────────────

const verifyWork = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        const { action, reason } = req.body;
        if (!["approve", "reject"].includes(action)) {
            return res.status(400).json({ success: false, message: "action must be 'approve' or 'reject'" });
        }
        if (issue.status !== "RESOLVED") {
            return res.status(409).json({ success: false, message: "Only work submitted as resolved can be reviewed" });
        }

        const fromStatus = issue.status;

        if (action === "approve") {
            issue.status = "CLOSED";
            issue.closedAt = new Date();
            await issue.save();

            await addHistory(issue._id, fromStatus, "CLOSED", req.user._id, reason || "Work reviewed and closed");

            // Notify citizen — resolved
            await createNotification(req.app, {
                userId: issue.reportedBy,
                title: "Your complaint has been resolved",
                message: `Issue ${issue.refNumber} has been verified and closed.`,
                type: "status_update",
                issueId: issue._id,
            });
            const reporter = await User.findById(issue.reportedBy);
            await enqueueUserEmail(reporter, {
                eventKey: `resolution:${issue._id}`,
                eventType: "resolution",
                issueId: issue._id,
                title: "Your UrbanFix issue is resolved",
                status: issue.status,
                message: `Issue ${issue.refNumber} — ${issue.title} has been resolved and closed.`,
            });

            // Feedback request
            await createNotification(req.app, {
                userId: issue.reportedBy,
                title: "Please rate your experience",
                message: `How was your experience with issue ${issue.refNumber}? Please submit feedback.`,
                type: "feedback_request",
                issueId: issue._id,
            });
        } else {
            if (!reason) {
                return res.status(400).json({ success: false, message: "reason is required when rejecting verification" });
            }
            issue.status = "IN_PROGRESS";
            await issue.save();

            await addHistory(issue._id, fromStatus, "IN_PROGRESS", req.user._id, reason);

            if (issue.assignedWorker) {
                await createNotification(req.app, {
                    userId: issue.assignedWorker,
                    title: "Verification rejected — rework needed",
                    message: `Issue ${issue.refNumber} verification was rejected: ${reason}`,
                    type: "status_update",
                    issueId: issue._id,
                });
            }
        }

        res.status(200).json({ success: true, message: `Work ${action}d`, data: issue });
    } catch (err) {
        console.error("verifyWork error:", err);
        res.status(500).json({ success: false, message: "Failed to verify work" });
    }
};

// ─── submitFeedback (citizen) ─────────────────────────────────────────────────

const submitFeedback = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        if (String(issue.reportedBy) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This is not your issue" });
        }

        if (issue.status !== "CLOSED") {
            return res.status(400).json({ success: false, message: "Feedback can only be submitted after the issue is closed" });
        }

        const { rating, comment } = req.body;
        if (!rating || rating < 1 || rating > 5) {
            return res.status(400).json({ success: false, message: "rating must be between 1 and 5" });
        }

        issue.feedback = { rating, comment, submittedAt: new Date() };
        await issue.save();

        res.status(200).json({ success: true, message: "Feedback submitted", data: issue.feedback });
    } catch (err) {
        console.error("submitFeedback error:", err);
        res.status(500).json({ success: false, message: "Failed to submit feedback" });
    }
};

// ─── updateStatus (admin) ────────────────────────────────────────────────────

const updateStatus = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });

        const { status, reason } = req.body;
        const allowed = [
            "SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS",
            "RESOLVED", "CLOSED", "REJECTED", "REOPENED",
        ];
        if (!status || !allowed.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid status value" });
        }

        const fromStatus = issue.status;
        issue.status = status;
        if (status === "REOPENED") issue.reopenedAt = new Date();
        if (status === "CLOSED") issue.closedAt = new Date();
        await issue.save();

        await addHistory(issue._id, fromStatus, status, req.user._id, reason || "Admin status update");

        res.status(200).json({ success: true, message: "Status updated", data: issue });
    } catch (err) {
        console.error("updateStatus error:", err);
        res.status(500).json({ success: false, message: "Failed to update status" });
    }
};

// ─── getIssueDetails ──────────────────────────────────────────────────────────

const getIssueDetails = async (req, res) => {
    try {
        const issue = await Issue.findById(req.params.id)
            .populate("reportedBy", "name")
            .populate("departmentId", "name description")
            .populate("assignedWorker", "name email");

        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });
        if (req.user.role === "worker" && String(issue.assignedWorker?._id || issue.assignedWorker) !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This task is not assigned to you" });
        }
        if (req.user.role === "citizen" && String(issue.reportedBy?._id || issue.reportedBy) === String(req.user._id)) {
            issue.reportedBy = await User.findById(req.user._id).select("name email phone");
        }

        const statusHistory = await StatusHistory.find({ issueId: issue._id })
            .populate("changedBy", "name role")
            .sort({ timestamp: 1 });
        const issueData = issue.toObject();
        issueData.isReporter = String(issue.reportedBy?._id || issue.reportedBy) === String(req.user._id);
        let aiHistory = [];
        let assignmentHistory = [];
        if (req.user.role === "citizen") {
            issueData.hasSupported = Boolean(await IssueSupport.exists({ issueId: issue._id, citizenId: req.user._id }));
        }
        if (req.user.role === "admin") {
            [aiHistory, assignmentHistory] = await Promise.all([
                AIClassification.find({ issueId: issue._id }).populate("departmentId", "name").populate("recommendedWorker", "name").sort({ createdAt: -1 }),
                Assignment.find({ issueId: issue._id }).populate("workerId", "name email").populate("assignedBy", "name").sort({ createdAt: -1 }),
            ]);
        }
        res.status(200).json({ success: true, data: { issue: issueData, statusHistory, aiHistory, assignmentHistory } });
    } catch (err) {
        console.error("getIssueDetails error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch issue details" });
    }
};

// ─── getAnalytics (admin) ────────────────────────────────────────────────────

const getAnalytics = async (req, res) => {
    try {
        const baseFilter = {};

        const now = new Date();

        const [
            totalIssues,
            resolvedIssues,
            pendingIssues,
            inProgressIssues,
            overdueCount,
            resolvedDocs,
        ] = await Promise.all([
            Issue.countDocuments(baseFilter),
            Issue.countDocuments({ ...baseFilter, status: "CLOSED" }),
            Issue.countDocuments({ ...baseFilter, status: { $in: ["SUBMITTED", "UNDER_REVIEW", "REOPENED"] } }),
            Issue.countDocuments({ ...baseFilter, status: { $in: ["ASSIGNED", "IN_PROGRESS", "RESOLVED"] } }),
            Issue.countDocuments({
                ...baseFilter,
                deadline: { $lt: now },
                status: { $nin: ["CLOSED", "REJECTED"] },
            }),
            Issue.find({
                ...baseFilter,
                status: "CLOSED",
                closedAt: { $exists: true },
            }).select("createdAt closedAt"),
        ]);

        const verifiedResolutionRate = totalIssues > 0 ? ((resolvedIssues / totalIssues) * 100).toFixed(2) : 0;

        const totalMs = resolvedDocs.reduce((acc, doc) => {
            return acc + (doc.closedAt - doc.createdAt);
        }, 0);
        const avgResolutionTimeHours =
            resolvedDocs.length > 0
                ? (totalMs / resolvedDocs.length / (1000 * 60 * 60)).toFixed(2)
                : 0;

        // Monthly counts — last 6 months
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            months.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
        }

        const monthlyCounts = await Promise.all(
            months.map(async ({ year, month }) => {
                const start = new Date(year, month - 1, 1);
                const end = new Date(year, month, 1);
                const [reported, resolved] = await Promise.all([
                    Issue.countDocuments({ ...baseFilter, createdAt: { $gte: start, $lt: end } }),
                    Issue.countDocuments({
                        ...baseFilter,
                        status: "CLOSED",
                        closedAt: { $gte: start, $lt: end },
                    }),
                ]);
                return { month: `${year}-${String(month).padStart(2, "0")}`, reported, resolved };
            })
        );

        const analytics = {
            totalIssues,
            resolvedIssues,
            pendingIssues,
            inProgressIssues,
            verifiedResolutionRate: Number(verifiedResolutionRate),
            avgResolutionTimeHours: Number(avgResolutionTimeHours),
            overdueCount,
            monthlyCounts,
        };

        {
            const departmentPerformance = await Issue.aggregate([
                { $group: { _id: "$departmentId", total: { $sum: 1 }, resolved: { $sum: { $cond: [{ $in: ["$status", ["RESOLVED", "CLOSED"]] }, 1, 0] } } } },
                { $lookup: { from: "departments", localField: "_id", foreignField: "_id", as: "dept" } },
                { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
                { $project: { departmentName: "$dept.name", total: 1, resolved: 1 } },
            ]);
            analytics.departmentPerformance = departmentPerformance;
        }

        const workerStats = await Issue.aggregate([
            { $match: { assignedWorker: { $exists: true, $ne: null } } },
            { $group: { _id: "$assignedWorker", total: { $sum: 1 }, resolved: { $sum: { $cond: [{ $in: ["$status", ["RESOLVED", "CLOSED"]] }, 1, 0] } }, inProgress: { $sum: { $cond: [{ $eq: ["$status", "IN_PROGRESS"] }, 1, 0] } } } },
            { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "worker" } },
            { $unwind: "$worker" },
            { $project: { workerName: "$worker.name", total: 1, resolved: 1, inProgress: 1 } },
        ]);
        analytics.workerStats = workerStats;

        res.status(200).json({ success: true, data: analytics });
    } catch (err) {
        console.error("getAnalytics error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch analytics" });
    }
};

// ─── assignDepartment (admin) ────────────────────────────────────────────────

const assignDepartment = async (req, res) => {
    try {
        const { departmentId, workerId, deadline, reason, category } = req.body;
        if (!departmentId) {
            return res.status(400).json({ success: false, message: "departmentId is required" });
        }

        const issue = await Issue.findById(req.params.id);
        if (!issue) return res.status(404).json({ success: false, message: "Issue not found" });
        const Department = require("../models/Department");
        const department = await Department.findOne({ _id: departmentId, isActive: true });
        if (!department) return res.status(404).json({ success: false, message: "Active department not found" });

        let worker = null;
        if (workerId) {
            worker = await User.findOne({ _id: workerId, role: "worker", isActive: true, isAvailable: true });
            if (!worker) return res.status(404).json({ success: false, message: "Active available worker not found" });
            if (String(worker.departmentId) !== String(departmentId)) {
                return res.status(400).json({ success: false, message: "Worker does not belong to the selected department" });
            }
        }
        const validCategories = ["Roads", "Sanitation", "Water", "Electricity", "Drainage", "Parks", "Other"];
        if (category && !validCategories.includes(category)) {
            return res.status(400).json({ success: false, message: "Invalid issue category" });
        }

        const fromStatus = issue.status;
        const previousWorkerId = issue.assignedWorker ? String(issue.assignedWorker) : null;
        const nextWorkerId = worker ? String(worker._id) : null;
        const changedWorker = previousWorkerId !== nextWorkerId;
        if (changedWorker) {
            await Assignment.updateMany({ issueId: issue._id, active: true }, { active: false });
        }
        issue.departmentId = departmentId;
        if (category) issue.category = category;
        issue.assignedWorker = worker?._id || null;
        issue.status = worker ? (changedWorker ? "ASSIGNED" : fromStatus) : "UNDER_REVIEW";
        if (deadline) issue.deadline = new Date(deadline);

        await issue.save();
        if (worker && changedWorker) {
            const assignment = await Assignment.create({ issueId: issue._id, workerId: worker._id, assignedBy: req.user._id, source: previousWorkerId ? "reassignment" : "admin", active: true, reason: reason || "Routed by admin" });
            await createNotification(req.app, {
                userId: worker._id,
                title: previousWorkerId ? "Task reassigned to you" : "New task assigned to you",
                message: `You have been assigned issue ${issue.refNumber} — "${issue.title}".`,
                type: "assignment",
                issueId: issue._id,
            });
            await enqueueUserEmail(worker, {
                eventKey: `${previousWorkerId ? "reassignment" : "assignment"}:${assignment._id}`,
                eventType: previousWorkerId ? "reassignment" : "assignment",
                issueId: issue._id,
                title: previousWorkerId ? "UrbanFix task reassigned to you" : "New UrbanFix task assigned",
                status: issue.status,
                message: `Issue ${issue.refNumber} — ${issue.title} has been assigned to you.`,
            });
            const reporter = await User.findById(issue.reportedBy);
            await enqueueUserEmail(reporter, {
                eventKey: `${previousWorkerId ? "reassignment" : "assignment"}-reporter:${assignment._id}`,
                eventType: previousWorkerId ? "reassignment" : "assignment",
                issueId: issue._id,
                title: previousWorkerId ? "Your issue was reassigned" : "A worker has been assigned to your issue",
                status: issue.status,
                message: `Issue ${issue.refNumber} — ${issue.title} is assigned to ${worker.name}.`,
            });
        }
        if (previousWorkerId && previousWorkerId !== String(worker?._id || "")) {
            const previousWorker = await User.findById(previousWorkerId);
            if (previousWorker) await createNotification(req.app, {
                userId: previousWorker._id,
                title: "Task reassigned",
                message: `Issue ${issue.refNumber} is no longer assigned to you.`,
                type: "status_update",
                issueId: issue._id,
            });
        }

        await addHistory(
            issue._id,
            fromStatus,
            issue.status,
            req.user._id,
            reason || (worker ? `Department and worker assigned by admin: ${worker.name}` : "Department assigned for admin review")
        );

        const populated = await Issue.findById(issue._id)
            .populate("departmentId", "name")
            .populate("reportedBy", "name email");

        res.status(200).json({ success: true, message: "Department assigned", data: populated });
    } catch (err) {
        console.error("assignDepartment error:", err);
        res.status(500).json({ success: false, message: "Failed to assign department" });
    }
};

module.exports = {
    createIssue,
    getMyIssues,
    findSimilarIssues,
    supportIssue,
    reopenIssue,
    getAllIssues,
    reviewIssue,
    assignWorker,
    workerAcceptTask,
    uploadEvidence,
    submitForVerification,
    verifyWork,
    submitFeedback,
    updateStatus,
    getIssueDetails,
    getAnalytics,
    assignDepartment,
};
