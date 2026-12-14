import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import api from "../services/api";
import NotificationBell from "../components/NotificationBell";

export default function AdminEmailLogs() {
  const navigate = useNavigate();
  const [deliveries, setDeliveries] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/admin/email-deliveries").then(({ data }) => setDeliveries(data.data || []))
      .catch(() => setError("Could not load email delivery history."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => { logoutUser(); navigate("/login"); };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />
      <main className="dashboard-container">
        <section className="dashboard-welcome"><div><p className="dashboard-label">ADMIN</p><h1>Email Delivery Log</h1><p>Review queued, sent, and failed email events.</p></div></section>
        {error && <p role="alert" style={{ color: "#dc3545" }}>{error}</p>}
        <section className="reports-section">
          {loading ? <p style={{ padding: "20px", color: "#718096" }}>Loading email history…</p> : (
            <div className="reports-table-wrapper"><table className="reports-table">
              <thead><tr><th>Created</th><th>Recipient</th><th>Event</th><th>Status</th><th>Attempts</th><th>Last Error</th></tr></thead>
              <tbody>{deliveries.length === 0 ? <tr><td colSpan="6" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>No email events recorded yet.</td></tr> : deliveries.map((item) => (
                <tr key={item._id}><td>{new Date(item.createdAt).toLocaleString()}</td><td>{item.to}</td><td>{item.eventType}</td><td><span className={`status-badge ${item.status === "sent" ? "resolved" : item.status === "failed" ? "rejected" : "pending"}`}>{item.status}</span></td><td>{item.attempts}</td><td style={{ maxWidth: "280px", whiteSpace: "normal", color: "#718096" }}>{item.lastError || "—"}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </main>
    </div>
  );
}
