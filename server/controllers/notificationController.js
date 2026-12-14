const Notification = require("../models/Notification");

// GET /api/v1/notifications
const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({ userId: req.user._id })
            .sort({ createdAt: -1 });
        const unreadCount = notifications.filter((notification) => !notification.isRead).length;
        res.status(200).json({ success: true, data: notifications, unreadCount });
    } catch (err) {
        console.error("getMyNotifications error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch notifications" });
    }
};

// PATCH /api/v1/notifications/:id/read
const markAsRead = async (req, res) => {
    try {
        const notif = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { isRead: true },
            { returnDocument: "after" }
        );

        if (!notif) return res.status(404).json({ success: false, message: "Notification not found" });

        res.status(200).json({ success: true, message: "Marked as read", data: notif });
    } catch (err) {
        console.error("markAsRead error:", err);
        res.status(500).json({ success: false, message: "Failed to mark notification as read" });
    }
};

// PATCH /api/v1/notifications/read-all
const markAllRead = async (req, res) => {
    try {
        await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
        res.status(200).json({ success: true, message: "All notifications marked as read" });
    } catch (err) {
        console.error("markAllRead error:", err);
        res.status(500).json({ success: false, message: "Failed to mark all notifications as read" });
    }
};

module.exports = { getMyNotifications, markAsRead, markAllRead };
