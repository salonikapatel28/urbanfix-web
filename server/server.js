const express = require("express");
const cors = require("cors");
const http = require("http");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { Server } = require("socket.io");
require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const issueRoutes = require("./routes/issueRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const workerRoutes = require("./routes/workerRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { startEmailQueue } = require("./services/emailQueue");

const app = express();

// Security headers
app.use(helmet());

// Rate limiting — relaxed in development
app.use(
    rateLimit({
        windowMs: 15 * 60 * 1000,
        max: process.env.NODE_ENV === "production" ? 100 : 1000,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message: "Too many requests, please try again later." },
    })
);

// CORS
app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    })
);

app.use(express.json());

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/issues", issueRoutes);
app.use("/api/v1/departments", departmentRoutes);
app.use("/api/v1/workers", workerRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/admin", adminRoutes);

// Health check
app.get("/api/v1/health", (req, res) => {
    res.status(200).json({ success: true, message: "UrbanFix backend is running" });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ success: false, message: err.message || "Internal server error" });
});

// HTTP server + Socket.IO
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        credentials: true,
    },
});

// Store io on app so controllers can emit via req.app.get('io')
app.set("io", io);

io.on("connection", (socket) => {
    // Client joins their own room by userId to receive targeted notifications
    socket.on("join", (userId) => {
        socket.join(userId);
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();
    startEmailQueue();
    server.listen(PORT, () => {
        console.log(`UrbanFix server running on port ${PORT}`);
    });
};

startServer();
