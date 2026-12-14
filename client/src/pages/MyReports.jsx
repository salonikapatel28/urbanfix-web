import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import NotificationBell from "../components/NotificationBell";
import { getMyIssues } from "../services/issueService";

const STATUS_OPTIONS = [
  "All",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
  "REJECTED",
  "REOPENED",
];

const CATEGORY_OPTIONS = [
  "All",
  "Roads",
  "Sanitation",
  "Water",
  "Electricity",
  "Drainage",
  "Other",
];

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

export default function MyReports() {
  const navigate = useNavigate();
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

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

  const filteredIssues = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return issues.filter((issue) => {
      const matchesStatus =
        statusFilter === "All" || issue.status === statusFilter;
      const matchesCategory =
        categoryFilter === "All" || issue.category === categoryFilter;
      const matchesQuery =
        !query ||
        (issue.refNumber || "").toLowerCase().includes(query) ||
        (issue.title || "").toLowerCase().includes(query) ||
        (issue.locationName || "").toLowerCase().includes(query);
      return matchesStatus && matchesCategory && matchesQuery;
    });
  }, [issues, searchQuery, statusFilter, categoryFilter]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("All");
    setCategoryFilter("All");
  };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">CITIZEN PORTAL</p>
            <h1>My Reports</h1>
            <p>View, filter, and track all public issues you have submitted.</p>
          </div>
          <Link to="/report-issue" className="dashboard-report-btn">
            + Report an Issue
          </Link>
        </section>

        <section className="reports-section">
          <div className="reports-heading">
            <div>
              <h2>All Submitted Issues</h2>
              <p>
                {loading
                  ? "Loading…"
                  : `Showing ${filteredIssues.length} of ${issues.length} reports`}
              </p>
            </div>
            <Link to="/dashboard">← Back to Dashboard</Link>
          </div>

          {error && <p style={{ color: "#dc3545", marginBottom: "16px" }}>{error}</p>}

          <div className="reports-filters">
            <input
              type="search"
              className="filter-search"
              placeholder="Search by ID, title, or location…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All Statuses" : s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
            <select
              className="filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All Categories" : c}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p style={{ padding: "32px", textAlign: "center", color: "#718096" }}>Loading your reports…</p>
          ) : filteredIssues.length > 0 ? (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Issue</th>
                    <th>Category</th>
                    <th>Location</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIssues.map((issue) => (
                    <tr key={issue._id}>
                      <td className="report-id-cell">
                        {issue.refNumber || issue._id.slice(-6).toUpperCase()}
                      </td>
                      <td>
                        <Link to={`/issues/${issue._id}`} className="report-title-link">
                          {issue.title}
                        </Link>
                      </td>
                      <td>{issue.category}</td>
                      <td>{issue.locationName || "—"}</td>
                      <td>{new Date(issue.createdAt).toLocaleDateString()}</td>
                      <td>
                        <span className={`status-badge ${getStatusClass(issue.status)}`}>
                          {formatStatus(issue.status)}
                        </span>
                      </td>
                      <td>
                        <Link to={`/issues/${issue._id}`} className="view-details-link">
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-reports">
              <h3>No matching reports found</h3>
              <p>Try adjusting your search or filter criteria.</p>
              <button type="button" className="reset-filters-btn" onClick={handleResetFilters}>
                Clear Filters
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
