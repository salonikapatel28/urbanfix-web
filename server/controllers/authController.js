const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { enqueueUserEmail } = require("../services/emailQueue");

const signToken = (id) =>
    jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    });

const formatUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    departmentId: user.departmentId || null,
    emailPreferences: user.emailPreferences,
});

// POST /api/v1/auth/register
const register = async (req, res) => {
    try {
        const { name, email, password, confirmPassword, phone } = req.body;

        if (!name || !email || !password || !confirmPassword) {
            return res.status(400).json({ success: false, message: "All fields are required" });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ success: false, message: "Passwords do not match" });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(409).json({ success: false, message: "Email already in use" });
        }

        // Public registration always produces a citizen — never trust role from body
        const user = await User.create({
            name,
            email: normalizedEmail,
            passwordHash: password,
            phone: phone || undefined,
            role: "citizen",
        });

        const token = signToken(user._id);

        await enqueueUserEmail(user, {
            eventKey: `registration:${user._id}`,
            eventType: "registration",
            title: "Welcome to UrbanFix",
            message: `Your UrbanFix account is ready, ${user.name}. You can now report and track public issues.`,
        }).catch((error) => console.error("Registration email queue failed:", error.message));

        res.status(201).json({
            success: true,
            message: "Account created successfully",
            token,
            user: formatUser(user),
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ success: false, message: "Email already in use" });
        }
        if (err.name === "ValidationError") {
            const message = Object.values(err.errors).map((e) => e.message).join(", ");
            return res.status(400).json({ success: false, message });
        }
        console.error("Register error:", err);
        res.status(500).json({ success: false, message: "Registration failed. Please try again." });
    }
};

// POST /api/v1/auth/login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email and password are required" });
        }

        const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select("+passwordHash");
        if (!user || !(await user.matchPassword(password))) {
            return res.status(401).json({ success: false, message: "Invalid email or password" });
        }

        if (!user.isActive) {
            return res.status(403).json({ success: false, message: "Account has been deactivated" });
        }

        const token = signToken(user._id);

        res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: formatUser(user),
        });
    } catch (err) {
        console.error("Login error:", err);
        res.status(500).json({ success: false, message: "Login failed. Please try again." });
    }
};

// GET /api/v1/auth/me  (protected)
const getMe = async (req, res) => {
    try {
        res.status(200).json({
            success: true,
            user: formatUser(req.user),
        });
    } catch (err) {
        console.error("GetMe error:", err);
        res.status(500).json({ success: false, message: "Could not fetch user." });
    }
};

const updateEmailPreferences = async (req, res) => {
    try {
        const fields = ["registration", "complaintSubmitted", "assignment", "reassignment", "resolution", "reopening"];
        for (const field of fields) {
            if (typeof req.body[field] === "boolean") req.user.emailPreferences[field] = req.body[field];
        }
        await req.user.save();
        res.status(200).json({ success: true, data: req.user.emailPreferences });
    } catch (err) {
        console.error("updateEmailPreferences error:", err);
        res.status(500).json({ success: false, message: "Could not update email preferences" });
    }
};

module.exports = { register, login, getMe, updateEmailPreferences };
