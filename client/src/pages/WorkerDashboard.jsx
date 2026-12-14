import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUser, logoutUser } from "../services/authService";
import api from "../services/api";
import NotificationBell from "../components/NotificationBell";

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

export default function WorkerDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const stats = {
    total: tasks.length,
    inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    awaitingVerification: tasks.filter((t) => t.status === "RESOLVED").length,
    completed: tasks.filter((t) => t.status === "CLOSED").length,
  };

  const recent = tasks.slice(0, 5);

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">WORKER PORTAL</p>
            <h1>Welcome, {user?.name || "Worker"}!</h1>
            <p>View and manage your assigned tasks.</p>
          </div>
          <Link to="/worker/tasks" className="dashboard-report-btn">
            View All Tasks
          </Link>
        </section>

        <section className="dashboard-stats">
          <div className="stat-card">
            <span>Total Assigned</span>
            <h2>{stats.total}</h2>
            <p>All tasks</p>
          </div>
          <div className="stat-card">
            <span>In Progress</span>
            <h2>{stats.inProgress}</h2>
            <p>Currently working</p>
          </div>
          <div className="stat-card">
            <span>Resolved · Awaiting Admin</span>
            <h2>{stats.awaitingVerification}</h2>
            <p>Completed work awaiting final review</p>
          </div>
          <div className="stat-card">
            <span>Completed</span>
            <h2>{stats.completed}</h2>
            <p>Verified and closed</p>
          </div>
        </section>

        <section className="reports-section">
          <div className="reports-heading">
            <div>
              <h2>Recent Tasks</h2>
              <p>Latest assignments</p>
            </div>
            <Link to="/worker/tasks">View All</Link>
          </div>

          {loading && <p style={{ padding: "20px", color: "#718096" }}>Loading tasks…</p>}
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
                  {recent.length === 0 ? (
                    <tr>
                      <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No tasks assigned yet.
                      </td>
                    </tr>
                  ) : (
                    recent.map((task) => (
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
