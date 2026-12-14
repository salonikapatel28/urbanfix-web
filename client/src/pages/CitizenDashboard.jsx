import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUser, logoutUser } from "../services/authService";
import { getMyIssues } from "../services/issueService";
import NotificationBell from "../components/NotificationBell";

function getStatusClass(status) {
  if (!status) return "pending";
  const s = status.toUpperCase();
  if (["CLOSED", "RESOLVED"].includes(s)) return "resolved";
  if (s === "REJECTED") return "rejected";
  if (["SUBMITTED"].includes(s)) return "pending";
  return "in-progress";
}

function formatStatus(status) {
  if (!status) return "Unknown";
  return status.replace(/_/g, " ");
}

export default function CitizenDashboard() {
  const navigate = useNavigate();
  const user = getUser();

  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getMyIssues()
      .then(({ data }) => {
        const raw = data.data || data;
        setIssues(Array.isArray(raw) ? raw : []);
      })
      .catch(() => setError("Failed to load your reports."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const stats = {
    total: issues.length,
    pending: issues.filter((i) => i.status === "SUBMITTED").length,
    inProgress: issues.filter((i) =>
      ["UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "REOPENED"].includes(i.status)
    ).length,
    resolved: issues.filter((i) => ["RESOLVED", "CLOSED"].includes(i.status)).length,
  };

  const recent = issues.slice(0, 3);

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">CITIZEN PORTAL</p>
            <h1>Welcome back, {user?.name || "Citizen"}!</h1>
            <p>Report public issues and keep track of their progress.</p>
          </div>
          <Link to="/report-issue" className="dashboard-report-btn">
            + Report an Issue
          </Link>
        </section>

        <section className="dashboard-stats">
          <div className="stat-card">
            <span>Total Reports</span>
            <h2>{String(stats.total).padStart(2, "0")}</h2>
            <p>All submitted reports</p>
          </div>
          <div className="stat-card">
            <span>Pending</span>
            <h2>{String(stats.pending).padStart(2, "0")}</h2>
            <p>Waiting for action</p>
          </div>
          <div className="stat-card">
            <span>In Progress</span>
            <h2>{String(stats.inProgress).padStart(2, "0")}</h2>
            <p>Currently being handled</p>
          </div>
          <div className="stat-card">
            <span>Resolved</span>
            <h2>{String(stats.resolved).padStart(2, "0")}</h2>
            <p>Successfully completed</p>
          </div>
        </section>

        <section className="reports-section">
          <div className="reports-heading">
            <div>
              <h2>My Recent Reports</h2>
              <p>Check the latest updates on your complaints.</p>
            </div>
            <Link to="/my-reports">View All</Link>
          </div>

          {loading && <p style={{ padding: "20px", color: "#718096" }}>Loading your reports…</p>}
          {error && <p style={{ padding: "20px", color: "#dc3545" }}>{error}</p>}

          {!loading && !error && (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Issue</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No reports yet. <Link to="/report-issue" style={{ color: "#2563eb" }}>Submit your first issue</Link>.
                      </td>
                    </tr>
                  ) : (
                    recent.map((issue) => (
                      <tr key={issue._id}>
                        <td>
                          <Link to={`/issues/${issue._id}`} className="report-title-link">
                            {issue.refNumber || issue._id.slice(-6).toUpperCase()}
                          </Link>
                        </td>
                        <td>
                          <Link to={`/issues/${issue._id}`} className="report-title-link">
                            {issue.title}
                          </Link>
                        </td>
                        <td>{issue.category}</td>
                        <td>{new Date(issue.createdAt).toLocaleDateString()}</td>
                        <td>
                          <span className={`status-badge ${getStatusClass(issue.status)}`}>
                            {formatStatus(issue.status)}
                          </span>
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
