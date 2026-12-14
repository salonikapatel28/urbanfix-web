import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { logoutUser } from "../services/authService";
import {
  workerAcceptTask,
  uploadEvidence,
  submitForVerification,
} from "../services/issueService";
import api from "../services/api";
import NotificationBell from "../components/NotificationBell";



function formatStatus(status) {
  return status ? status.replace(/_/g, " ") : "Unknown";
}

function getStatusClass(status) {
  if (!status) return "pending";
  const s = status.toUpperCase();
  if (["CLOSED", "RESOLVED"].includes(s)) return "resolved";
  if (s === "REJECTED") return "rejected";
  if (s === "ASSIGNED") return "pending";
  return "in-progress";
}

export default function WorkerTaskDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [accepting, setAccepting] = useState(false);
  const [beforePhoto, setBeforePhoto] = useState(null);
  const [afterPhoto, setAfterPhoto] = useState(null);
  const [afterUploaded, setAfterUploaded] = useState(false);
  const [notes, setNotes] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    api
      .get(`/workers/tasks/${id}`)
      .then(({ data }) => {
        // backend returns { success, data: { issue, statusHistory } }
        const payload = data.data || data;
        const issueDoc = payload.issue || payload;
        const history = payload.statusHistory || [];
        setTask({ ...issueDoc, statusHistory: history });
      })
      .catch(() => setError("Failed to load task details."))
      .finally(() => setLoading(false));
  }, [id]);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const handleAccept = async () => {
    setAccepting(true);
    setActionError("");
    try {
      const { data } = await workerAcceptTask(id);
      const updated = data.data?.issue || data.data || data.issue || data.task;
      setTask((prev) => updated ? { ...prev, ...updated } : { ...prev, status: "IN_PROGRESS" });
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to accept task.");
    } finally {
      setAccepting(false);
    }
  };

  const handleUpload = async (type, file) => {
    if (!file) return;
    setUploadMsg("");
    setActionError("");
    const fd = new FormData();
    fd.append("photos", file);
    fd.append("type", type);
    try {
      const { data } = await uploadEvidence(id, fd);
      // backend returns { success, data: workEvidence }
      const workEvidence = data.data || data.workEvidence;
      if (workEvidence) setTask((prev) => ({ ...prev, workEvidence }));
      if (type === "after") setAfterUploaded(true);
      setUploadMsg(`${type === "before" ? "Before" : "After"} photo uploaded.`);
    } catch (err) {
      setActionError(err.response?.data?.message || "Upload failed.");
    }
  };

  const handleSubmitForVerification = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setActionError("");
    // Require at least one after-photo (either uploaded this session or already saved)
    const hasAfterPhoto =
      afterUploaded ||
      (task.workEvidence?.afterPhotos && task.workEvidence.afterPhotos.length > 0);
    if (!hasAfterPhoto) {
      setActionError("You must upload an after-photo showing the completed work before submitting.");
      setSubmitting(false);
      return;
    }
    try {
      const { data } = await submitForVerification(id, { notes });
      const updated = data.data?.issue || data.data || data.issue || data.task;
      setTask((prev) => updated ? { ...prev, ...updated } : { ...prev, status: "RESOLVED" });
      setSubmitMsg("Submitted for verification successfully.");
    } catch (err) {
      setActionError(err.response?.data?.message || "Failed to submit for verification.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="dashboard-page">
        <DashboardNavbar />
        <main className="dashboard-container">
          <p style={{ color: "#718096" }}>Loading task…</p>
        </main>
      </div>
    );

  if (error || !task)
    return (
      <div className="dashboard-page">
        <DashboardNavbar />
        <main className="dashboard-container">
          <div className="issue-not-found">
            <h1>Task Not Found</h1>
            <p>{error}</p>
            <div className="issue-not-found-actions">
              <Link to="/worker/tasks" className="dashboard-report-btn">Back to Tasks</Link>
            </div>
          </div>
        </main>
      </div>
    );

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <div className="issue-breadcrumb">
          <Link to="/worker/tasks">← Back to Tasks</Link>
        </div>

        <section className="issue-header-card">
          <div className="issue-header-top">
            <span className="dashboard-label">TASK: {task.refNumber || id}</span>
            <span className={`status-badge ${getStatusClass(task.status)}`}>
              {formatStatus(task.status)}
            </span>
          </div>
          <h1>{task.title}</h1>
          <p className="issue-header-meta">
            <span>{task.category}</span>
            <span>•</span>
            <span>{task.locationName || "—"}</span>
            {task.deadline && (
              <>
                <span>•</span>
                <span>Deadline: {new Date(task.deadline).toLocaleDateString()}</span>
              </>
            )}
          </p>
        </section>

        {actionError && (
          <p style={{ color: "#dc3545", marginBottom: "16px", fontSize: "14px" }}>{actionError}</p>
        )}

        <section className="issue-details-grid">
          <div className="issue-main-column">
            <div className="issue-card">
              <h2>Task Description</h2>
              <p className="issue-description-text">{task.description}</p>
            </div>

            <div className="issue-card">
              <h2>Progress Timeline</h2>
              <div className="issue-timeline">
                {(task.statusHistory || []).length === 0 ? (
                  <p style={{ color: "#718096", fontSize: "14px" }}>No timeline updates yet.</p>
                ) : (
                  [...(task.statusHistory || [])].reverse().map((entry, i) => (
                    <div className="timeline-item" key={i}>
                      <div className="timeline-dot" />
                      <div className="timeline-content">
                        <div className="timeline-top">
                          <h3>{formatStatus(entry.toStatus || entry.status)}</h3>
                          <span>
                            {new Date(entry.changedAt || entry.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p>{entry.reason || entry.remark || entry.note || ""}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Accept button */}
            {task.status === "ASSIGNED" && (
              <div className="issue-card">
                <h2>Accept Task</h2>
                <p className="issue-note-hint">
                  Accept this task to begin working on it.
                </p>
                <button
                  className="submit-report-btn"
                  onClick={handleAccept}
                  disabled={accepting}
                >
                  {accepting ? "Accepting…" : "Accept Task"}
                </button>
              </div>
            )}

            {/* Evidence upload & submit for verification */}
            {task.status === "IN_PROGRESS" && (
              <>
                <div className="issue-card">
                  <h2>Upload Evidence</h2>
                  {uploadMsg && (
                    <p style={{ color: "#15803d", fontSize: "13px", marginBottom: "10px" }}>{uploadMsg}</p>
                  )}
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div className="form-group">
                      <label>Before Photo</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setBeforePhoto(e.target.files[0])}
                      />
                      {beforePhoto && (
                        <button
                          type="button"
                          className="submit-report-btn"
                          style={{ marginTop: "8px", width: "fit-content" }}
                          onClick={() => handleUpload("before", beforePhoto)}
                        >
                          Upload Before Photo
                        </button>
                      )}
                    </div>
                    <div className="form-group">
                      <label>After Photo</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setAfterPhoto(e.target.files[0])}
                      />
                      {afterPhoto && (
                        <button
                          type="button"
                          className="submit-report-btn"
                          style={{ marginTop: "8px", width: "fit-content" }}
                          onClick={() => handleUpload("after", afterPhoto)}
                        >
                          Upload After Photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="issue-card">
                  <h2>Submit for Verification</h2>
                  {!afterUploaded && !(task.workEvidence?.afterPhotos?.length > 0) && (
                    <p style={{ color: "#b45309", fontSize: "13px", background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: "6px", padding: "10px 14px", marginBottom: "12px" }}>
                      ⚠ You must upload an after-photo above before submitting.
                    </p>
                  )}
                  {submitMsg && (
                    <p style={{ color: "#15803d", fontSize: "13px", marginBottom: "10px" }}>{submitMsg}</p>
                  )}
                  <form className="issue-note-form" onSubmit={handleSubmitForVerification}>
                    <textarea
                      rows="4"
                      placeholder="Describe the work completed…"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      required
                    />
                    <button
                      type="submit"
                      className="submit-report-btn"
                      disabled={submitting || (!afterUploaded && !(task.workEvidence?.afterPhotos?.length > 0))}
                    >
                      {submitting ? "Saving…" : "Mark Work Resolved"}
                    </button>
                  </form>
                </div>
              </>
            )}

          </div>

          <aside className="issue-sidebar-column">
            <div className="issue-card">
              <h2>Task Summary</h2>
              <dl className="issue-meta-list">
                <div><dt>Ref #</dt><dd>{task.refNumber || "—"}</dd></div>
                <div><dt>Status</dt><dd>{formatStatus(task.status)}</dd></div>
                <div><dt>Category</dt><dd>{task.category}</dd></div>
                <div><dt>Priority</dt><dd>{task.priority || "—"}</dd></div>
                <div><dt>Location</dt><dd>{task.locationName || "—"}</dd></div>
                <div>
                  <dt>Deadline</dt>
                  <dd>
                    {task.deadline
                      ? new Date(task.deadline).toLocaleDateString()
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Assigned On</dt>
                  <dd>{new Date(task.createdAt).toLocaleDateString()}</dd>
                </div>
              </dl>
            </div>
            {task.workEvidence && (
              <div className="issue-card">
                <h2>Uploaded Evidence</h2>
                {task.workEvidence.notes && (
                  <p style={{ color: "#526078", fontSize: "14px", marginBottom: "12px" }}>
                    {task.workEvidence.notes}
                  </p>
                )}
                {task.workEvidence.beforePhotos?.length > 0 && (
                  <div style={{ marginBottom: task.workEvidence.afterPhotos?.length > 0 ? "18px" : 0 }}>
                    <h3 style={{ color: "#526078", fontSize: "14px", margin: "0 0 10px" }}>Before photos</h3>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      {[...task.workEvidence.beforePhotos].reverse().map((photo, idx) => (
                        <img key={idx} src={photo} alt={`Before evidence ${idx + 1}`} style={{ width: "100%", maxWidth: "180px", height: "120px", objectFit: "cover", borderRadius: "8px", border: "1px solid #e8edf3" }} />
                      ))}
                    </div>
                  </div>
                )}
                {task.workEvidence.afterPhotos?.length > 0 && (
                  <div>
                    <h3 style={{ color: "#526078", fontSize: "14px", margin: "0 0 10px" }}>After photos · newest first</h3>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      {[...task.workEvidence.afterPhotos].reverse().map((photo, idx) => (
                        <img key={idx} src={photo} alt={`After evidence ${idx + 1}`} style={{ width: "100%", maxWidth: "180px", height: "120px", objectFit: "cover", borderRadius: "8px", border: "1px solid #e8edf3" }} />
                      ))}
                    </div>
                  </div>
                )}
                {!task.workEvidence.beforePhotos?.length && !task.workEvidence.afterPhotos?.length && (
                  <p style={{ color: "#718096", fontSize: "14px", margin: 0 }}>No photos uploaded yet.</p>
                )}
              </div>
            )}
          </aside>
        </section>
      </main>
    </div>
  );
}
