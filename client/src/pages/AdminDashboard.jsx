import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser, getUser } from "../services/authService";
import { getAllIssues, getAnalytics } from "../services/issueService";
import NotificationBell from "../components/NotificationBell";

function getStatusClass(status) {
  if (!status) return "pending";
  const s = status.toUpperCase();
  if (["CLOSED", "RESOLVED"].includes(s)) return "resolved";
  if (s === "REJECTED") return "rejected";
  if (s === "SUBMITTED") return "pending";
  return "in-progress";
}

function formatStatus(status) {
  return status ? status.replace(/_/g, " ") : "Unknown";
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const admin = getUser();

  const [analytics, setAnalytics] = useState(null);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getAnalytics(), getAllIssues()])
      .then(([analyticsRes, issuesRes]) => {
        setAnalytics(analyticsRes.data.data || analyticsRes.data);
        const raw = issuesRes.data.data || issuesRes.data;
        setIssues(Array.isArray(raw) ? raw : []);
      })
      .catch(() => setError("Failed to load dashboard data."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">ADMIN</p>
            <h1>Welcome, {admin?.name || "Admin"}!</h1>
            <p>City-wide issue management and oversight.</p>
          </div>
        </section>

        {error && <p style={{ color: "#dc3545", marginBottom: "16px" }}>{error}</p>}

        <section className="dashboard-stats">
          <div className="stat-card">
            <span>Total Issues</span>
            <h2>{loading ? "…" : (analytics?.totalIssues ?? issues.length)}</h2>
            <p>City-wide</p>
          </div>
          <div className="stat-card">
            <span>Closed</span>
            <h2>{loading ? "…" : (analytics?.resolvedIssues ?? "—")}</h2>
            <p>Final admin-verified complaints</p>
          </div>
          <div className="stat-card">
            <span>Resolution Rate</span>
            <h2>
              {loading
                ? "…"
                : analytics?.verifiedResolutionRate != null
                ? `${Number(analytics.verifiedResolutionRate).toFixed(1)}%`
                : "—"}
            </h2>
            <p>Verified resolutions</p>
          </div>
          <div className="stat-card">
            <span>Overdue</span>
            <h2>{loading ? "…" : (analytics?.overdueCount ?? "—")}</h2>
            <p>Past deadline</p>
          </div>
        </section>

        {/* Quick links */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "35px" }}>
          {[
            { label: "Manage Departments", to: "/admin/departments", icon: "🏢" },
            { label: "Manage Users", to: "/admin/users", icon: "👥" },
            { label: "All Complaints", to: "/admin/complaints", icon: "📋" },
            { label: "Analytics", to: "/admin/analytics", icon: "📊" },
          ].map((link) => (
            <Link
              key={link.to}
              to={link.to}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                padding: "24px",
                background: "#ffffff",
                border: "1px solid #e8edf3",
                borderRadius: "10px",
                textDecoration: "none",
                color: "#172b4d",
                fontSize: "14px",
                fontWeight: 600,
                textAlign: "center",
                transition: "border-color 0.2s",
              }}
            >
              <span style={{ fontSize: "28px" }}>{link.icon}</span>
              {link.label}
            </Link>
          ))}
        </div>

        <section className="reports-section">
          <div className="reports-heading">
            <div>
              <h2>Recent Issues</h2>
              <p>Latest city-wide reports</p>
            </div>
            <Link to="/admin/complaints">View All</Link>
          </div>

          {loading ? (
            <p style={{ padding: "20px", color: "#718096" }}>Loading…</p>
          ) : (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Ref #</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {issues.slice(0, 5).length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No issues reported yet.
                      </td>
                    </tr>
                  ) : (
                    issues.slice(0, 5).map((issue) => (
                      <tr key={issue._id}>
                        <td className="report-id-cell">{issue.refNumber || "—"}</td>
                        <td>{issue.title}</td>
                        <td>{issue.category}</td>
        <td>{issue.departmentId?.name || "—"}</td>
                        <td>
                          <span className={`status-badge ${getStatusClass(issue.status)}`}>
                            {formatStatus(issue.status)}
                          </span>
                        </td>
                        <td>{new Date(issue.createdAt).toLocaleDateString()}</td>
                        <td>
                          <Link to={`/issues/${issue._id}`} className="view-details-link">
                            View
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
