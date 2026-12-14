import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUser, logoutUser } from "../services/authService";
import { getNotifications, markAllRead, markAsRead } from "../services/notificationService";

const links = {
  citizen: [["Dashboard", "/dashboard"], ["My Reports", "/my-reports"], ["Report Issue", "/report-issue"]],
  worker: [["Dashboard", "/worker/dashboard"], ["My Tasks", "/worker/tasks"]],
  admin: [["Dashboard", "/admin/dashboard"], ["Departments", "/admin/departments"], ["Users", "/admin/users"], ["Complaints", "/admin/complaints"], ["Analytics", "/admin/analytics"], ["Email Logs", "/admin/email-logs"]],
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const user = getUser();
  const role = user?.role || "citizen";
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let loadedOnce = false;
    const refresh = async () => {
      try {
        const { data } = await getNotifications();
        if (active) {
          setNotifications(data.data || []);
          setError("");
        }
      } catch {
        if (active && !loadedOnce) setError("Failed to load notifications.");
      } finally {
        if (active) setLoading(false);
        loadedOnce = true;
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const markAll = async () => {
    try {
      await markAllRead();
      setNotifications((previous) => previous.map((item) => ({ ...item, isRead: true })));
    } catch (err) {
      setError(err.response?.data?.message || "Could not mark notifications as read.");
    }
  };

  const openNotification = async (notification) => {
    if (!notification.isRead) {
      try {
        await markAsRead(notification._id);
        setNotifications((previous) => previous.map((item) => item._id === notification._id ? { ...item, isRead: true } : item));
      } catch { /* keep the notification visible if marking read fails */ }
    }
    if (notification.issueId) navigate(role === "worker" ? `/worker/tasks/${notification.issueId}` : `/issues/${notification.issueId}`);
  };

  const handleLogout = () => { logoutUser(); navigate("/login"); };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />
      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div><p className="dashboard-label">{role === "admin" ? "ADMIN" : role === "worker" ? "WORKER PORTAL" : "CITIZEN PORTAL"}</p><h1>Notifications</h1><p>Important updates and activity for your UrbanFix account.</p></div>
          {notifications.some((item) => !item.isRead) && <button onClick={markAll} className="dashboard-report-btn">Mark All Read</button>}
        </section>
        <section className="reports-section">
          {loading && <p style={{ padding: "32px", color: "#718096", textAlign: "center" }}>Loading notifications…</p>}
          {error && <p role="alert" style={{ color: "#dc3545", padding: "16px" }}>{error}</p>}
          {!loading && !error && notifications.length === 0 && <div className="empty-reports"><h3>No notifications yet</h3><p>Important issue updates will appear here.</p></div>}
          {!loading && notifications.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {notifications.map((notification) => (
              <button key={notification._id} type="button" onClick={() => openNotification(notification)} style={{ width: "100%", textAlign: "left", padding: "18px 22px", background: notification.isRead ? "#fff" : "#eff6ff", border: `1px solid ${notification.isRead ? "#e8edf3" : "#bfdbfe"}`, borderRadius: "10px", cursor: notification.issueId ? "pointer" : "default", color: "inherit" }}>
                <strong>{notification.title}</strong><p style={{ margin: "6px 0", color: "#526078" }}>{notification.message}</p><small style={{ color: "#718096" }}>{new Date(notification.createdAt).toLocaleString()}</small>
              </button>
            ))}
          </div>}
        </section>
      </main>
    </div>
  );
}
