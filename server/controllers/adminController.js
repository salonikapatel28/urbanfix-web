const User = require("../models/User");
const { enqueueUserEmail } = require("../services/emailQueue");
const EmailDelivery = require("../models/EmailDelivery");

// GET /api/v1/admin/users (admin)
const getAllUsers = async (req, res) => {
    try {
        const filter = {};
        if (req.query.role) filter.role = req.query.role;

        // Never return passwordHash
        const users = await User.find(filter)
            .populate("departmentId", "name")
            .sort({ createdAt: -1 });

        res.status(200).json({ success: true, data: users });
    } catch (err) {
        console.error("getAllUsers error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch users" });
    }
};

// POST /api/v1/admin/users (admin)
const createUser = async (req, res) => {
    try {
        const { name, email, password, phone, role, departmentId, skills, serviceAreas, isAvailable } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ success: false, message: "name, email and password are required" });
        }

        if (!role || !["citizen", "worker"].includes(role)) {
            return res.status(400).json({ success: false, message: "Admins may create citizen or worker accounts only" });
        }
        if (role === "worker" && !departmentId) {
            return res.status(400).json({ success: false, message: "A department is required for worker accounts" });
        }

        const existing = await User.findOne({ email });
        if (existing) return res.status(409).json({ success: false, message: "Email already in use" });

        const user = await User.create({
            name,
            email,
            passwordHash: password,
            phone,
            role,
            departmentId: role === "worker" ? departmentId : null,
            skills: role === "worker" && Array.isArray(skills) ? skills.map(String).map((s) => s.trim()).filter(Boolean) : [],
            serviceAreas: role === "worker" && Array.isArray(serviceAreas) ? serviceAreas.map(String).map((s) => s.trim()).filter(Boolean) : [],
            isAvailable: role === "worker" ? isAvailable !== false : true,
        });

        await enqueueUserEmail(user, {
            eventKey: `account-created:${user._id}`,
            eventType: "registration",
            title: "Your UrbanFix account is ready",
            message: `An UrbanFix administrator created an account for you. Your sign-in email is ${user.email}.`,
        });

        res.status(201).json({
            success: true,
            message: "User created",
            data: { id: user._id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId },
        });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ success: false, message: "Email already in use" });
        if (err.name === "ValidationError") {
            const message = Object.values(err.errors).map((e) => e.message).join(", ");
            return res.status(400).json({ success: false, message });
        }
        console.error("createUser error:", err);
        res.status(500).json({ success: false, message: "Failed to create user" });
    }
};

// PATCH /api/v1/admin/users/:id (admin)
const updateUser = async (req, res) => {
    try {
        const { name, email, phone, role, departmentId, isActive, isAvailable, skills, serviceAreas } = req.body;

        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });

        if (name !== undefined) user.name = name;
        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
                return res.status(400).json({ success: false, message: "Enter a valid email address" });
            }
            const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
            if (existing) return res.status(409).json({ success: false, message: "Email already in use" });
            user.email = normalizedEmail;
        }
        if (phone !== undefined) user.phone = phone;
        if (role !== undefined) {
            if (!["citizen", "worker"].includes(role)) {
                return res.status(400).json({ success: false, message: "Only citizen and worker roles may be managed here" });
            }
            user.role = role;
        }
        if (departmentId !== undefined) user.departmentId = departmentId || null;
        if (isActive !== undefined) user.isActive = isActive;
        if (isAvailable !== undefined) user.isAvailable = isAvailable;
        if (skills !== undefined) user.skills = skills;
        if (serviceAreas !== undefined) user.serviceAreas = serviceAreas;
        if (user.role === "worker" && !user.departmentId) {
            return res.status(400).json({ success: false, message: "A department is required for worker accounts" });
        }

        await user.save();

        res.status(200).json({
            success: true,
            message: "User updated",
            data: { id: user._id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId, isActive: user.isActive },
        });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ success: false, message: "Email already in use" });
        console.error("updateUser error:", err);
        res.status(500).json({ success: false, message: "Failed to update user" });
    }
};

// PATCH /api/v1/admin/users/:id/deactivate (admin)
const deactivateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });

        user.isActive = false;
        await user.save();

        res.status(200).json({ success: true, message: "User deactivated" });
    } catch (err) {
        console.error("deactivateUser error:", err);
        res.status(500).json({ success: false, message: "Failed to deactivate user" });
    }
};

const getEmailDeliveries = async (_req, res) => {
    try {
        const deliveries = await EmailDelivery.find({})
            .select("to eventType status attempts lastError sentAt createdAt nextAttemptAt")
            .sort({ createdAt: -1 })
            .limit(200);
        res.status(200).json({ success: true, data: deliveries });
    } catch (err) {
        console.error("getEmailDeliveries error:", err);
        res.status(500).json({ success: false, message: "Could not load email delivery log" });
    }
};

module.exports = { getAllUsers, createUser, updateUser, deactivateUser, getEmailDeliveries };
