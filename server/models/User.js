const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },
        passwordHash: {
            type: String,
            required: [true, "Password is required"],
            select: false,
        },
        phone: {
            type: String,
            trim: true,
        },
        role: {
            type: String,
            enum: ["citizen", "worker", "admin"],
            default: "citizen",
        },
        departmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Department",
            default: null,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        isAvailable: {
            type: Boolean,
            default: true,
        },
        skills: { type: [String], default: [] },
        serviceAreas: { type: [String], default: [] },
        emailPreferences: {
            registration: { type: Boolean, default: true },
            complaintSubmitted: { type: Boolean, default: true },
            assignment: { type: Boolean, default: true },
            reassignment: { type: Boolean, default: true },
            resolution: { type: Boolean, default: true },
            reopening: { type: Boolean, default: true },
        },
    },
    { timestamps: true }
);

// Hash passwordHash before saving
userSchema.pre("save", async function () {
    if (!this.isModified("passwordHash")) return;
    this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
});

// Verify password
userSchema.methods.matchPassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model("User", userSchema);
