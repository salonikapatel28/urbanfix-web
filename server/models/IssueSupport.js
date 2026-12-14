const mongoose = require("mongoose");

const issueSupportSchema = new mongoose.Schema({
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: "Issue", required: true },
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, default: Date.now },
}, { timestamps: false });

issueSupportSchema.index({ issueId: 1, citizenId: 1 }, { unique: true });

module.exports = mongoose.model("IssueSupport", issueSupportSchema);
