const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema({
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    source: { type: String, enum: ["ai", "admin", "reassignment"], required: true },
    active: { type: Boolean, default: true },
    reason: String,
    createdAt: { type: Date, default: Date.now },
}, { timestamps: false });

assignmentSchema.index({ issueId:  1, active: 1 });

module.exports = mongoose.model("Assignment", assignmentSchema);
