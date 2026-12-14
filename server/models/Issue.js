const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema(
    {
        refNumber: {
            type: String,
            unique: true,
        },
        title: {
            type: String,
            required: [true, "Title is required"],
            trim: true,
        },
        description: {
            type: String,
            required: [true, "Description is required"],
        },
        category: {
            type: String,
            required: [true, "Category is required"],
            enum: ["Roads", "Sanitation", "Water", "Electricity", "Drainage", "Parks", "Other"],
        },
        aiSuggestedCategory: {
            type: String,
        },
        priority: {
            type: String,
            enum: ["Low", "Medium", "High", "Critical"],
            default: "Medium",
        },
        status: {
            type: String,
            enum: [
                "SUBMITTED",
                "UNDER_REVIEW",
                "ASSIGNED",
                "IN_PROGRESS",
                "RESOLVED",
                "CLOSED",
                "REJECTED",
                "REOPENED",
            ],
            default: "SUBMITTED",
        },
        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        departmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Department",
        },
        assignedWorker: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        deadline: {
            type: Date,
        },
        rejectionReason: {
            type: String,
        },
        location: {
            type: {
                type: String,
                enum: ["Point"],
            },
            coordinates: {
                type: [Number],
            },
        },
        locationName: {
            type: String,
        },
        photos: {
            type: [String],
            default: [],
        },
        workEvidence: {
            beforePhotos: { type: [String], default: [] },
            afterPhotos: { type: [String], default: [] },
            notes: { type: String },
        },
        supportersCount: { type: Number, default: 0, min: 0 },
        aiClassification: {
            provider: String,
            model: String,
            category: String,
            departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
            confidence: { type: Number, min: 0, max: 1 },
            workerRecommendation: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            assignmentDecision: { type: String, enum: ["automatic", "admin_review", "manual", "unavailable"] },
            reason: String,
            classifiedAt: Date,
        },
        reopenedAt: Date,
        closedAt: Date,
        feedback: {
            rating: { type: Number, min: 1, max: 5 },
            comment: { type: String },
            submittedAt: { type: Date },
        },
    },
    { timestamps: true }
);

// 2dsphere index for geospatial queries
issueSchema.index({ location: "2dsphere" });

// Auto-generate refNumber before first save
issueSchema.pre("save", async function () {
    if (this.refNumber) return; // already set
    const count = await mongoose.model("Issue").countDocuments();
    const padded = String(count + 1).padStart(6, "0");
    this.refNumber = `URB-${padded}`;
});

module.exports = mongoose.model("Issue", issueSchema);
