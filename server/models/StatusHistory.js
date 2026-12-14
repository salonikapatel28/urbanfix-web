const mongoose = require("mongoose");

const statusHistorySchema = new mongoose.Schema({
    issueId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Issue",
        required: true,
        index: true,
    },
    fromStatus: {
        type: String,
    },
    toStatus: {
        type: String,
        required: true,
    },
    changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: false,
    },
    reason: {
        type: String,
    },
    timestamp: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("StatusHistory", statusHistorySchema);
