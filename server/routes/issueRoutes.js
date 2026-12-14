const express = require("express");
const router = express.Router();
const multer = require("multer");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
    createIssue,
    getMyIssues,
    findSimilarIssues,
    supportIssue,
    reopenIssue,
    getAllIssues,
    getAnalytics,
    getIssueDetails,
    reviewIssue,
    assignWorker,
    workerAcceptTask,
    uploadEvidence,
    submitForVerification,
    verifyWork,
    submitFeedback,
    updateStatus,
    assignDepartment,
} = require("../controllers/issueController");

// Accept only small image files before they are converted to data URLs in MongoDB.
const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, callback) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            return callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
        }
        callback(null, true);
    },
});
const uploadImages = (field, maxCount) => (req, res, next) => {
    imageUpload.array(field, maxCount)(req, res, (error) => {
        if (error) {
            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Each image must be 5 MB or smaller"
                : "Upload up to 5 JPG, PNG, or WebP images only";
            return res.status(400).json({ success: false, message });
        }
        const validImage = (file) => {
            const b = file.buffer;
            if (file.mimetype === "image/jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
            if (file.mimetype === "image/png") return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
            if (file.mimetype === "image/webp") return b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
            return false;
        };
        if ((req.files || []).some((file) => !validImage(file))) {
            return res.status(400).json({ success: false, message: "One or more files are not valid JPG, PNG, or WebP images" });
        }
        next();
    });
};

// Static routes first (before /:id)
router.post("/similar", protect, authorize("citizen"), findSimilarIssues);
router.post("/", protect, authorize("citizen"), uploadImages("photos", 5), createIssue);
router.get("/my", protect, authorize("citizen"), getMyIssues);
router.get("/analytics", protect, authorize("admin"), getAnalytics);
router.get("/", protect, authorize("admin"), getAllIssues);

// Admin routing and review endpoints.
router.patch("/:id/assign-department", protect, authorize("admin"), assignDepartment);
router.patch("/:id/assign-worker", protect, authorize("admin"), assignWorker);
// GET /:id — all authenticated roles
router.get("/:id", protect, getIssueDetails);
router.patch("/:id/review", protect, authorize("admin"), reviewIssue);
router.patch("/:id/accept", protect, authorize("worker"), workerAcceptTask);
router.post("/:id/evidence", protect, authorize("worker"), uploadImages("photos", 10), uploadEvidence);
router.patch("/:id/submit-verification", protect, authorize("worker"), submitForVerification);
router.patch("/:id/verify", protect, authorize("admin"), verifyWork);
router.post("/:id/feedback", protect, authorize("citizen"), submitFeedback);
router.patch("/:id/status", protect, authorize("admin"), updateStatus);
router.post("/:id/support", protect, authorize("citizen"), supportIssue);
router.post("/:id/reopen", protect, authorize("citizen"), reopenIssue);

module.exports = router;
