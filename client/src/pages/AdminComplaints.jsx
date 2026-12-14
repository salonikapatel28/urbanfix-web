import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import { getAllIssues, reviewIssue, verifyWork } from "../services/issueService";
import { getDepartments } from "../services/departmentService";
import { getAllUsers } from "../services/adminService";
import NotificationBell from "../components/NotificationBell";
import api from "../services/api";

const STATUS_OPTIONS = [
  "All", "SUBMITTED", "UNDER_REVIEW", "ASSIGNED",
  "IN_PROGRESS", "RESOLVED", "CLOSED",
  "REJECTED", "REOPENED",
];
const CATEGORY_OPTIONS = ["All", "Roads", "Sanitation", "Water", "Electricity", "Drainage", "Other"];

function getStatusClass(status) {
  if (!status) return "pending";
  const s = status.toUpperCase();
  if (["CLOSED", "RESOLVED"].includes(s)) return "resolved";
  if (s === "REJECTED")            return "rejected";
  if (s === "SUBMITTED")           return "pending";
  return "in-progress";
}

function formatStatus(status) {
  return status ? status.replace(/_/g, " ") : "Unknown";
}

export default function AdminComplaints() {
  const navigate = useNavigate();
  const [issues, setIssues]           = useState([]);
  const [departments, setDepartments] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState("");

  const [statusFilter,   setStatusFilter]   = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [deptFilter,     setDeptFilter]     = useState("All");

  // Assign-department modal state
  const [assignModal, setAssignModal]       = useState(null); // issue object
  const [selectedDept, setSelectedDept]     = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedWorker, setSelectedWorker] = useState("");
  const [assigning, setAssigning]           = useState(false);
  const [assignError, setAssignError]       = useState("");

  useEffect(() => {
    Promise.all([getAllIssues(), getDepartments(), getAllUsers({ role: "worker" })])
      .then(([issuesRes, deptsRes, workersRes]) => {
        const rawIssues = issuesRes.data.data || issuesRes.data;
        const rawDepts  = deptsRes.data.data  || deptsRes.data;
        setIssues(Array.isArray(rawIssues) ? rawIssues : []);
        setDepartments(Array.isArray(rawDepts) ? rawDepts : []);
        const rawWorkers = workersRes.data.data || workersRes.data;
        setWorkers(Array.isArray(rawWorkers) ? rawWorkers.filter((w) => w.isActive && w.isAvailable !== false) : []);
      })
      .catch(() => setError("Failed to load data."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => { logoutUser(); navigate("/login"); };

  const filtered = useMemo(() => issues.filter((issue) => {
    const matchStatus   = statusFilter   === "All" || issue.status           === statusFilter;
    const matchCategory = categoryFilter === "All" || issue.category         === categoryFilter;
    const matchDept     = deptFilter     === "All" || issue.departmentId?._id === deptFilter;
    return matchStatus && matchCategory && matchDept;
  }), [issues, statusFilter, categoryFilter, deptFilter]);

  const openAssign = (issue) => {
    setAssignModal(issue);
    const recommendedDept = issue.aiClassification?.departmentId;
    const deptId = issue.departmentId?._id || (typeof recommendedDept === "string" ? recommendedDept : recommendedDept?._id) || "";
    setSelectedDept(deptId);
    setSelectedCategory(issue.category || "Other");
    const recommendedWorker = issue.aiClassification?.workerRecommendation;
    const suggestedWorkerId = typeof recommendedWorker === "string" ? recommendedWorker : recommendedWorker?._id;
    const existingWorkerId = issue.assignedWorker?._id || issue.assignedWorker;
    const candidateId = existingWorkerId || suggestedWorkerId;
    const candidate = workers.find((worker) => worker._id === candidateId);
    setSelectedWorker(candidate && (!deptId || candidate.departmentId?._id === deptId || candidate.departmentId === deptId) ? candidateId : "");
    setAssignError("");
  };

  const handleAssignDept = async (e) => {
    e.preventDefault();
    if (!selectedDept) { setAssignError("Please select a department."); return; }
    setAssigning(true);
    setAssignError("");
    try {
      const { data } = await api.patch(`/issues/${assignModal._id}/assign-department`, { departmentId: selectedDept, workerId: selectedWorker || null, category: selectedCategory });
      const updated = data.data || data.issue || data;
      const finalIssue = { ...assignModal, ...updated, assignedWorker: selectedWorker ? workers.find((worker) => worker._id === selectedWorker) : null };
      setIssues((prev) => prev.map((i) => i._id === assignModal._id ? { ...i, ...finalIssue } : i));
      setAssignModal(null);
    } catch (err) {
      setAssignError(err.response?.data?.message || "Failed to assign department.");
    } finally {
      setAssigning(false);
    }
  };

  const handleReview = async (issue, action) => {
    const rejectionReason = action === "reject" ? window.prompt("Why is this complaint being rejected?") : "";
    if (action === "reject" && !rejectionReason?.trim()) return;
    try {
      const { data } = await reviewIssue(issue._id, { action, rejectionReason });
      const updated = data.data || data;
      setIssues((prev) => prev.map((item) => item._id === issue._id ? { ...item, ...updated } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Could not review complaint.");
    }
  };

  const handleVerification = async (issue, action) => {
    const reason = action === "reject" ? window.prompt("What rework is required?") : "Work reviewed and accepted";
    if (action === "reject" && !reason?.trim()) return;
    try {
      const { data } = await verifyWork(issue._id, { action, reason });
      const updated = data.data || data;
      setIssues((prev) => prev.map((item) => item._id === issue._id ? { ...item, ...updated } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Could not update verification.");
    }
  };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">ADMIN</p>
            <h1>All Complaints</h1>
            <p>Review AI suggestions, route complaints, assign workers, and oversee resolutions.</p>
          </div>
        </section>

        {/* Info banner for unassigned complaints */}
        {issues.filter(i => !i.departmentId).length > 0 && (
          <div style={{
            background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: "8px",
            padding: "12px 18px", marginBottom: "20px", color: "#92400e", fontSize: "14px",
          }}>
            ⚠ <strong>{issues.filter(i => !i.departmentId).length}</strong> complaint(s) have no department assigned.
            Use <strong>Route / Assign</strong> to set a department and worker.
          </div>
        )}

        <section className="reports-section">
          <div className="reports-filters" style={{ gridTemplateColumns: "1fr 1fr 1fr 1fr" }}>
            <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s === "All" ? "All Statuses" : formatStatus(s)}</option>
              ))}
            </select>
            <select className="filter-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>{c === "All" ? "All Categories" : c}</option>
              ))}
            </select>
            <select className="filter-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
              <option value="All">All Departments</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
            <button className="reset-filters-btn"
              onClick={() => { setStatusFilter("All"); setCategoryFilter("All"); setDeptFilter("All"); }}>
              Clear Filters
            </button>
          </div>

          {loading && <p style={{ padding: "20px", color: "#718096" }}>Loading issues…</p>}
          {error   && <p style={{ color: "#dc3545", padding: "16px" }}>{error}</p>}

          {!loading && !error && (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Ref #</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>AI Review</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Citizen</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="10" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No issues found.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((issue) => (
                      <tr key={issue._id}>
                        <td className="report-id-cell">{issue.refNumber || "—"}</td>
                        <td>{issue.title}</td>
                        <td>{issue.category}</td>
                        <td style={{ minWidth: "135px" }}>
                          {issue.aiClassification?.assignmentDecision ? (
                            <><strong>{issue.aiClassification.assignmentDecision.replaceAll("_", " ")}</strong><br /><small style={{ color: "#718096" }}>{Math.round((issue.aiClassification.confidence || 0) * 100)}% confidence</small></>
                          ) : <span style={{ color: "#718096" }}>Manual review</span>}
                        </td>
                        <td>
                          {issue.departmentId?.name
                            ? <span style={{ color: "#15803d", fontWeight: 600 }}>{issue.departmentId.name}</span>
                            : <span style={{ color: "#dc3545", fontSize: "12px", fontWeight: 600 }}>⚠ Unassigned</span>
                          }
                        </td>
                        <td>
                          <span className={`status-badge ${getStatusClass(issue.status)}`}>
                            {formatStatus(issue.status)}
                          </span>
                        </td>
                        <td>{issue.priority || "—"}</td>
                        <td>{issue.reportedBy?.name || "—"}</td>
                        <td>{new Date(issue.createdAt).toLocaleDateString()}</td>
                        <td>
                          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            <button
                              className="view-details-link"
                              style={{ background: "none", border: "none",
                                color: issue.departmentId ? "#2563eb" : "#dc3545",
                                fontWeight: 700 }}
                              onClick={() => openAssign(issue)}
                            >
                              {issue.assignedWorker ? "Reassign" : "Route / Assign"}
                            </button>
                            {issue.status === "SUBMITTED" && <button className="view-details-link" style={{ background: "none", border: 0 }} onClick={() => handleReview(issue, "approve")}>Review</button>}
                            {issue.status === "RESOLVED" && <button className="view-details-link" style={{ background: "none", border: 0, color: "#15803d" }} onClick={() => handleVerification(issue, "approve")}>Close</button>}
                            {issue.status === "RESOLVED" && <button className="view-details-link" style={{ background: "none", border: 0, color: "#b45309" }} onClick={() => handleVerification(issue, "reject")}>Request Rework</button>}
                            <Link to={`/issues/${issue._id}`} className="view-details-link">
                              View
                            </Link>
                          </div>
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

      {/* Admin routing and AI recommendation modal */}
      {assignModal && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
        }}>
          <div style={{
            background: "#fff", borderRadius: "12px", padding: "32px",
            width: "100%", maxWidth: "420px", boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          }}>
            <h2 style={{ fontSize: "18px", color: "#172b4d", marginBottom: "6px" }}>
              Route Complaint and Assign Worker
            </h2>
            <p style={{ fontSize: "13px", color: "#718096", marginBottom: "20px" }}>
              <strong>{assignModal.refNumber}</strong> — {assignModal.title}
            </p>

            <div style={{ padding: "12px", marginBottom: "16px", background: "#f8fafc", borderRadius: "8px", fontSize: "13px" }}>
              <strong>AI recommendation</strong>
              <p style={{ margin: "6px 0 0", color: "#526078" }}>
                {assignModal.aiClassification?.reason || "No AI recommendation is available. Choose a department and worker manually."}
                {assignModal.aiClassification?.confidence != null && ` · ${Math.round(assignModal.aiClassification.confidence * 100)}% confidence`}
              </p>
            </div>

            {assignError && (
              <p style={{ color: "#dc3545", fontSize: "13px", marginBottom: "12px" }}>{assignError}</p>
            )}

            <form onSubmit={handleAssignDept} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="form-group">
                <label>Confirm Category *</label>
                <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} required>
                  {CATEGORY_OPTIONS.filter((category) => category !== "All").map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Select Department *</label>
                <select value={selectedDept} onChange={(e) => { setSelectedDept(e.target.value); const selected = workers.find((worker) => worker._id === selectedWorker); if (selected && (selected.departmentId?._id || selected.departmentId) !== e.target.value) setSelectedWorker(""); }} required>
                  <option value="">Choose a department…</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Available Worker</label>
                <select value={selectedWorker} onChange={(e) => setSelectedWorker(e.target.value)}>
                  <option value="">Leave unassigned for admin review</option>
                  {workers.filter((worker) => (worker.departmentId?._id || worker.departmentId) === selectedDept).map((worker) => (
                    <option key={worker._id} value={worker._id}>{worker.name} · {worker.skills?.join(", ") || "No skills listed"}</option>
                  ))}
                </select>
                <small style={{ color: "#718096" }}>Inactive or unavailable workers are hidden.</small>
              </div>
              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                <button type="button" className="cancel-btn" onClick={() => setAssignModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="submit-report-btn" disabled={assigning}>
                  {assigning ? "Saving…" : "Save Routing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
