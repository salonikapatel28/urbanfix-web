const mongoose = require("mongoose");

const emailDeliverySchema = new mongoose.Schema({
    eventKey: { type: String, required: true, unique: true },
    to: { type: String, required: true },
    eventType: { type: String, required: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    status: { type: String, enum: ["queued", "sending", "sent", "failed"], default: "queued", index: true },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now, index: true },
    lastError: String,
    sentAt: Date,
}, { timestamps: true });

module.exports = mongoose.model("EmailDelivery", emailDeliverySchema);
