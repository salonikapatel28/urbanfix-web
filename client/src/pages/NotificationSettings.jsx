import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUser, logoutUser, updateEmailPreferences } from "../services/authService";
import api from "../services/api";
import NotificationBell from "../components/NotificationBell";

const OPTIONS = [
  ["registration", "Account registration", "Confirmation when your account is created."],
  ["complaintSubmitted", "Complaint submission", "Confirmation when you submit a complaint."],
  ["assignment", "New worker assignment", "Assignment notice for workers."],
  ["reassignment", "Important reassignment", "When a complaint you follow or work on is reassigned."],
  ["resolution", "Complaint resolution", "When an issue is marked resolved and closed."],
  ["reopening", "Complaint reopening", "When your closed complaint is reopened."],
];

const roleLinks = {
  citizen: [["Dashboard", "/dashboard"], ["My Reports", "/my-reports"], ["Report Issue", "/report-issue"]],
  worker: [["Dashboard", "/worker/dashboard"], ["My Tasks", "/worker/tasks"]],
  admin: [["Dashboard", "/admin/dashboard"], ["Departments", "/admin/departments"], ["Users", "/admin/users"], ["Complaints", "/admin/complaints"], ["Analytics", "/admin/analytics"], ["Email Logs", "/admin/email-logs"]],
};

export default function NotificationSettings() {
  const navigate = useNavigate();
  const user = getUser();
  const role = user?.role || "citizen";
  const [preferences, setPreferences] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api.get("/auth/me").then(({ data }) => setPreferences(data.user?.emailPreferences || {}))
      .catch(() => setMessage("Could not load your preferences."))
      .finally(() => setLoading(false));
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const { data } = await updateEmailPreferences(preferences);
      setPreferences(data.data || preferences);
      setMessage("Email preferences saved.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />
      <main className="dashboard-container">
        <section className="dashboard-welcome"><div><p className="dashboard-label">ACCOUNT SETTINGS</p><h1>Email Preferences</h1><p>Choose which important UrbanFix updates arrive by email.</p></div></section>
        <form className="issue-card" onSubmit={save} style={{ maxWidth: "720px" }}>
          {loading ? <p>Loading preferences…</p> : OPTIONS.map(([key, label, description]) => (
            <label key={key} style={{ display: "flex", gap: "12px", padding: "14px 0", borderBottom: "1px solid #e8edf3", cursor: "pointer" }}>
              <input type="checkbox" checked={preferences[key] !== false} onChange={(event) => setPreferences((prev) => ({ ...prev, [key]: event.target.checked }))} />
              <span><strong>{label}</strong><br /><small style={{ color: "#718096" }}>{description}</small></span>
            </label>
          ))}
          <p style={{ color: "#718096", fontSize: "13px", margin: "16px 0" }}>Email delivery requires the free SMTP account configured by the UrbanFix administrator. In-app notifications remain available.</p>
          {message && <p role="status" style={{ color: message.includes("Could not") ? "#dc3545" : "#15803d" }}>{message}</p>}
          <button type="submit" className="submit-report-btn" disabled={loading || saving}>{saving ? "Saving…" : "Save Preferences"}</button>
        </form>
      </main>
    </div>
  );
}
