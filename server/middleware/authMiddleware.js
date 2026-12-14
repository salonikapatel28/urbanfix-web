const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify JWT and attach user to req
const protect = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, message: "Not authorized, no token" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id);
        if (!req.user) {
            return res.status(401).json({ success: false, message: "User no longer exists" });
        }
        if (!req.user.isActive) {
            return res.status(403).json({ success: false, message: "Account has been deactivated" });
        }
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: "Not authorized, invalid token" });
    }
};

// Check that the authenticated user has one of the allowed roles
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Role '${req.user.role}' is not allowed to access this resource`,
            });
        }
        next();
    };
};

// Ensure a worker has a department assigned before accepting tasks.
const requireDepartment = (req, res, next) => {
    if (!req.user.departmentId) {
        return res.status(403).json({
            success: false,
            message: "No department assigned to this account",
        });
    }
    next();
};

module.exports = { protect, authorize, requireDepartment };
