const mongoose = require("mongoose");

const aiClassificationSchema = new mongoose.Schema({
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    provider: { type: String, required: true },
    model: String,
    category: String,
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
    confidence: { type: Number, min: 0, max: 1, default: 0 },
    recommendedWorker: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    decision: { type: String, enum: ["automatic", "admin_review", "unavailable"], required: true },
    reason: String,
    createdAt: { type: Date, default: Date.now },
}, { timestamps: false });

module.exports = mongoose.model("AIClassification", aiClassificationSchema);
