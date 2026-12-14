import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { logoutUser, getUser } from "../services/authService";
import { getIssueDetails, submitFeedback, reopenIssue, supportIssue } from "../services/issueService";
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



export default function IssueDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = getUser();

  const [issue, setIssue] = useState(null);
  const [aiHistory, setAiHistory] = useState([]);
  const [assignmentHistory, setAssignmentHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [reopenSubmitting, setReopenSubmitting] = useState(false);
  const [reopenMessage, setReopenMessage] = useState("");
  const [supporting, setSupporting] = useState(false);
  const [supportMessage, setSupportMessage] = useState("");

  useEffect(() => {
    getIssueDetails(id)
      .then(({ data }) => {
        const payload = data.data || data;
        // backend returns { issue, statusHistory }
        const issueDoc = payload.issue || payload;
        const history  = payload.statusHistory || [];
        setAiHistory(payload.aiHistory || []);
        setAssignmentHistory(payload.assignmentHistory || []);
        setIssue({ ...issueDoc, statusHistory: history });
      })
      .catch(() => setError("Failed to load issue details."))
      .finally(() => setLoading(false));
  }, [id]);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const handleFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackRating) {
      setFeedbackError("Please select a rating.");
      return;
    }
    setFeedbackSubmitting(true);
    setFeedbackError("");
    try {
      await submitFeedback(id, { rating: feedbackRating, comment: feedbackComment });
      setFeedbackDone(true);
    } catch (err) {
      setFeedbackError(err.response?.data?.message || "Failed to submit feedback.");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleReopen = async (e) => {
    e.preventDefault();
    setReopenSubmitting(true);
    setFeedbackError("");
    try {
      const { data } = await reopenIssue(id, { reason: reopenReason });
      setIssue((prev) => ({ ...prev, ...(data.data || {}), status: "REOPENED" }));
      setReopenMessage("Your issue has been reopened for review.");
    } catch (err) {
      setFeedbackError(err.response?.data?.message || "Could not reopen this issue.");
    } finally {
      setReopenSubmitting(false);
    }
  };

  const handleSupport = async () => {
    setSupporting(true);
    setSupportMessage("");
    try {
      const { data } = await supportIssue(id);
      setIssue((prev) => ({ ...prev, hasSupported: true, supportersCount: data.data.supportersCount }));
      setSupportMessage("Your support was added to this issue.");
    } catch (err) {
      setSupportMessage(err.response?.data?.message || "Could not add your support.");
    } finally {
      setSupporting(false);
    }
  };

  const role = currentUser?.role;

  if (loading) {
    return (
      <div className="dashboard-page">
        <DashboardNavbar />
        <main className="dashboard-container">
          <p style={{ color: "#718096" }}>Loading issue details…</p>
        </main>
      </div>
    );
  }

  if (error || !issue) {
    return (
      <div className="dashboard-page">
        <DashboardNavbar />
        <main className="dashboard-container">
          <div className="issue-not-found">
            <p className="dashboard-label">{role === "citizen" ? "CITIZEN PORTAL" : role === "admin" ? "ADMIN" : "WORKER PORTAL"}</p>
            <h1>Issue Not Found</h1>
            <p>{error || `We could not find a report with ID ${id}.`}</p>
            <div className="issue-not-found-actions">
              {role === "citizen" && <Link to="/my-reports" className="dashboard-report-btn">Back to My Reports</Link>}
              {role === "admin" && <Link to="/admin/complaints" className="dashboard-report-btn">Back to Complaints</Link>}
              {role === "worker" && <Link to="/worker/tasks" className="dashboard-report-btn">Back to Tasks</Link>}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const hasFeedback = issue.feedback && (issue.feedback.rating || issue.feedback.comment);
  const showFeedbackForm =
    role === "citizen" && issue.status === "CLOSED" && !hasFeedback && !feedbackDone;
  const showReopenForm = role === "citizen" && issue.status === "CLOSED";

  // photos stored as base64 data URLs directly in DB
  const photoUrl = issue.photos?.[0] || null;

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <div className="issue-breadcrumb">
          {role === "citizen" && <Link to="/my-reports">← Back to My Reports</Link>}
          {role === "admin" && <Link to="/admin/complaints">← Back to Complaints</Link>}
          {role === "worker" && <Link to="/worker/tasks">← Back to Tasks</Link>}
        </div>

        <section className="issue-header-card">
          <div className="issue-header-top">
            <span className="dashboard-label">REPORT ID: {issue.refNumber || id}</span>
            <span className={`status-badge ${getStatusClass(issue.status)}`}>
              {formatStatus(issue.status)}
            </span>
          </div>
          <h1>{issue.title}</h1>
          <p className="issue-header-meta">
            <span>{issue.category}</span>
            <span>•</span>
            <span>{issue.locationName || "—"}</span>
            <span>•</span>
            <span>Submitted on {new Date(issue.createdAt).toLocaleDateString()}</span>
          </p>
        </section>
        {reopenMessage && <p role="status" style={{ color: "#15803d", background: "#f0fdf4", border: "1px solid #86efac", padding: "12px 16px", borderRadius: "8px" }}>{reopenMessage}</p>}

        <section className="issue-details-grid">
          <div className="issue-main-column">
            <div className="issue-card">
              <h2>Issue Description</h2>
              <p className="issue-description-text">{issue.description}</p>
            </div>

            <div className="issue-card">
              <h2>Attached Photo</h2>
              {photoUrl ? (
                <div className="issue-photo-box">
                  <img src={photoUrl} alt={issue.title} />
                </div>
              ) : (
                <div className="issue-photo-placeholder">
                  No photo was uploaded with this report.
                </div>
              )}
            </div>

            <div className="issue-card">
              <h2>Progress Timeline</h2>
              <div className="issue-timeline">
                {(issue.statusHistory || []).length === 0 ? (
                  <p style={{ color: "#718096", fontSize: "14px" }}>No timeline updates yet.</p>
                ) : (
                  [...(issue.statusHistory || [])].reverse().map((entry, index) => (
                    <div className="timeline-item" key={index}>
                      <div className="timeline-dot" />
                      <div className="timeline-content">
                        <div className="timeline-top">
                          <h3>{formatStatus(entry.toStatus || entry.status)}</h3>
                          <span>{new Date(entry.timestamp || entry.changedAt).toLocaleString()}</span>
                        </div>
                        <p>{entry.reason || entry.remark || `Status changed to ${formatStatus(entry.toStatus || entry.status)}`}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {role === "admin" && (aiHistory.length > 0 || assignmentHistory.length > 0) && (
              <div className="issue-card">
                <h2>AI and Assignment History</h2>
                {aiHistory.map((entry) => (
                  <div key={entry._id} style={{ padding: "12px 0", borderBottom: "1px solid #e8edf3" }}>
                    <strong>AI · {entry.decision.replaceAll("_", " ")}</strong>
                    <p style={{ margin: "5px 0", color: "#526078", fontSize: "14px" }}>{entry.category || "No category suggestion"} · {entry.departmentId?.name || "No department"} · {Math.round((entry.confidence || 0) * 100)}% confidence</p>
                    <small style={{ color: "#718096" }}>{entry.reason} · {new Date(entry.createdAt).toLocaleString()}</small>
                  </div>
                ))}
                {assignmentHistory.map((entry) => (
                  <div key={entry._id} style={{ padding: "12px 0", borderBottom: "1px solid #e8edf3" }}>
                    <strong>{entry.source === "ai" ? "AI assignment" : entry.source === "reassignment" ? "Worker reassignment" : "Admin assignment"}</strong>
                    <p style={{ margin: "5px 0", color: "#526078", fontSize: "14px" }}>{entry.workerId?.name || "Unknown worker"} · {entry.active ? "Active" : "Previous"}</p>
                    <small style={{ color: "#718096" }}>{entry.reason || "—"} · {new Date(entry.createdAt).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            )}

            {showFeedbackForm && (
              <div className="issue-card">
                <h2>Rate the Resolution</h2>
                <p className="issue-note-hint">Your issue has been resolved. Share your feedback.</p>
                {feedbackError && (
                  <p style={{ color: "#dc3545", fontSize: "13px", marginBottom: "10px" }}>{feedbackError}</p>
                )}
                <form className="issue-note-form" onSubmit={handleFeedback}>
                  <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setFeedbackRating(star)}
                        style={{
                          fontSize: "24px",
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: star <= feedbackRating ? "#f59e0b" : "#cbd5e1",
                        }}
                      >
                        ★
                      </button>
                    ))}
                    <span style={{ marginLeft: "8px", fontSize: "14px", color: "#718096", alignSelf: "center" }}>
                      {feedbackRating > 0 ? `${feedbackRating}/5` : "Select rating"}
                    </span>
                  </div>
                  <textarea
                    rows="3"
                    placeholder="Share your experience (optional)…"
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                  />
                  <button type="submit" className="submit-report-btn" disabled={feedbackSubmitting}>
                    {feedbackSubmitting ? "Submitting…" : "Submit Feedback"}
                  </button>
                </form>
              </div>
            )}

            {showReopenForm && (
              <div className="issue-card">
                <h2>Reopen or Dispute This Issue</h2>
                <p className="issue-note-hint">If the problem remains or returned, explain why it needs another review.</p>
                {reopenMessage && <p style={{ color: "#15803d", fontSize: "14px" }}>{reopenMessage}</p>}
                {feedbackError && <p style={{ color: "#dc3545", fontSize: "13px" }}>{feedbackError}</p>}
                {!reopenMessage && <form className="issue-note-form" onSubmit={handleReopen}>
                  <textarea rows="3" required value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} placeholder="Describe what remains unresolved…" />
                  <button type="submit" className="submit-report-btn" disabled={reopenSubmitting}>{reopenSubmitting ? "Reopening…" : "Reopen Issue"}</button>
                </form>}
              </div>
            )}

            {feedbackDone && (
              <div className="issue-card" style={{ background: "#f0fdf4", borderColor: "#86efac" }}>
                <p style={{ color: "#15803d", fontWeight: 600 }}>✓ Thank you for your feedback!</p>
              </div>
            )}
          </div>

          <aside className="issue-sidebar-column">
            <div className="issue-card">
              <h2>Report Summary</h2>
              <dl className="issue-meta-list">
                <div>
                  <dt>Report ID</dt>
                  <dd>{issue.refNumber || id}</dd>
                </div>
                <div>
                  <dt>Supporters</dt>
                  <dd>{issue.supportersCount || 0}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{formatStatus(issue.status)}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{issue.category}</dd>
                </div>
                <div>
                  <dt>Priority</dt>
                  <dd>{issue.priority || "—"}</dd>
                </div>
                <div>
                  <dt>Department</dt>
                  <dd>{issue.departmentId?.name || "—"}</dd>
                </div>
                <div>
                  <dt>Assigned Worker</dt>
                  <dd>{issue.assignedWorker?.name || "—"}</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{issue.locationName || "—"}</dd>
                </div>
                <div>
                  <dt>Submitted On</dt>
                  <dd>{new Date(issue.createdAt).toLocaleDateString()}</dd>
                </div>
                {issue.deadline && (
                  <div>
                    <dt>Deadline</dt>
                    <dd>{new Date(issue.deadline).toLocaleDateString()}</dd>
                  </div>
                )}
              </dl>
              {role === "admin" && issue.aiClassification && (
                <div style={{ marginTop: "16px", padding: "12px", background: "#f8fafc", borderRadius: "8px", fontSize: "13px" }}>
                  <strong>AI decision: {issue.aiClassification.assignmentDecision?.replaceAll("_", " ") || "manual review"}</strong>
                  <p style={{ margin: "6px 0 0", color: "#526078" }}>{issue.aiClassification.reason || "No explanation available"}</p>
                </div>
              )}
              {role === "citizen" && !issue.isReporter && issue.status !== "CLOSED" && issue.status !== "REJECTED" && (
                <div style={{ marginTop: "16px" }}>
                  {supportMessage && <p style={{ color: supportMessage.includes("added") ? "#15803d" : "#dc3545", fontSize: "13px" }}>{supportMessage}</p>}
                  <button type="button" className="submit-report-btn" disabled={supporting || issue.hasSupported} onClick={handleSupport}>
                    {issue.hasSupported ? "You Supported This Issue" : supporting ? "Adding Support…" : "Me Too – Support This Issue"}
                  </button>
                </div>
              )}
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
