import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import api from "../services/api";
import NotificationBell from "../components/NotificationBell";

const STATUS_OPTIONS = [
  "All",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
  "REJECTED",
];

function getStatusClass(status) {
  if (!status) return "pending";
  const s = status.toUpperCase();
  if (["CLOSED", "RESOLVED"].includes(s)) return "resolved";
  if (s === "REJECTED") return "rejected";
  if (s === "ASSIGNED") return "pending";
  return "in-progress";
}

function formatStatus(status) {
  return status ? status.replace(/_/g, " ") : "Unknown";
}

export default function WorkerTasks() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    api
      .get("/workers/tasks")
      .then(({ data }) => {
        const raw = data.data || data;
        setTasks(Array.isArray(raw) ? raw : []);
      })
      .catch(() => setError("Failed to load tasks."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const filtered = useMemo(
    () =>
      statusFilter === "All"
        ? tasks
        : tasks.filter((t) => t.status === statusFilter),
    [tasks, statusFilter]
  );

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">WORKER PORTAL</p>
            <h1>My Tasks</h1>
            <p>All issues assigned to you.</p>
          </div>
        </section>

        <section className="reports-section">
          <div style={{ marginBottom: "16px" }}>
            <select
              className="filter-select"
              style={{ width: "220px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All Statuses" : formatStatus(s)}
                </option>
              ))}
            </select>
          </div>

          {loading && (
            <p style={{ padding: "20px", color: "#718096" }}>Loading tasks…</p>
          )}
          {error && <p style={{ color: "#dc3545", padding: "16px" }}>{error}</p>}

          {!loading && !error && (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Ref #</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Deadline</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No tasks found.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((task) => (
                      <tr key={task._id}>
                        <td className="report-id-cell">{task.refNumber || "—"}</td>
                        <td>{task.title}</td>
                        <td>{task.category}</td>
                        <td>{task.priority || "—"}</td>
                        <td>
                          {task.deadline
                            ? new Date(task.deadline).toLocaleDateString()
                            : "—"}
                        </td>
                        <td>
                          <span className={`status-badge ${getStatusClass(task.status)}`}>
                            {formatStatus(task.status)}
                          </span>
                        </td>
                        <td>
                          <Link to={`/worker/tasks/${task._id}`} className="view-details-link">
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
