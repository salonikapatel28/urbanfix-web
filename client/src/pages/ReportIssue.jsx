import DashboardNavbar from "../components/DashboardNavbar";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { logoutUser } from "../services/authService";
import { findSimilarIssues, submitIssue, supportIssue } from "../services/issueService";
import NotificationBell from "../components/NotificationBell";

// Fix default marker icon broken by webpack/vite bundling
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function MapPicker({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

export default function ReportIssue() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: "",
    category: "",
    location: "",
    description: "",
  });
  const [photo, setPhoto] = useState(null);
  const [coordinates, setCoordinates] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [successRef, setSuccessRef] = useState("");
  const [successType, setSuccessType] = useState("report");
  const [successIssueId, setSuccessIssueId] = useState("");
  const [similarIssues, setSimilarIssues] = useState([]);
  const [aiNotice, setAiNotice] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const makePayload = () => {
    const payload = new FormData();
    payload.append("title", formData.title);
    payload.append("category", formData.category);
    payload.append("locationName", formData.location);
    payload.append("description", formData.description);
    if (coordinates) payload.append("coordinates", JSON.stringify([coordinates[1], coordinates[0]]));
    if (photo) payload.append("photos", photo);
    return payload;
  };

  const performSubmit = async (checkForMatches) => {
    setError("");
    setLoading(true);

    try {
      if (checkForMatches) {
        const { data: matchResult } = await findSimilarIssues({
          ...formData,
          category: formData.category || undefined,
          coordinates: coordinates ? [coordinates[1], coordinates[0]] : undefined,
        });
        const matches = matchResult.data || [];
        if (matchResult.aiAvailable && matches.length) {
          setSimilarIssues(matches);
          return;
        }
      }

        const { data } = await submitIssue(makePayload());
      const ref = data.data?.refNumber || data.refNumber || "";
      setSuccessRef(ref);
      setSuccessType("report");
      setAiNotice(data.ai?.decision === "unavailable"
        ? "AI is not configured or available, so this report is waiting for Admin review."
        : data.ai?.decision === "admin_review"
          ? "AI suggested a category, but Admin review is needed before assignment."
          : "");
      setTimeout(() => navigate("/my-reports"), 2000);
    } catch (err) {
      if (err.response?.data?.code === "POSSIBLE_DUPLICATE") {
        setSimilarIssues(err.response.data.data || []);
        setError(err.response.data.message || "A similar open issue already exists. Support it instead of creating a duplicate.");
        return;
      }
      setError(err.response?.data?.message || "Failed to submit report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSimilarIssues([]);
    performSubmit(true);
  };

  const handleSupport = async (issue) => {
    setLoading(true);
    setError("");
    try {
      await supportIssue(issue._id);
      setSuccessType("support");
      setSuccessIssueId(issue._id);
      setSuccessRef(issue.refNumber || "");
      setTimeout(() => navigate(`/issues/${issue._id}`), 1800);
    } catch (err) {
      setError(err.response?.data?.message || "Could not support this issue.");
    } finally {
      setLoading(false);
    }
  };

  if (successRef) {
    return (
      <div className="report-page">
        <DashboardNavbar />
        <main className="report-container">
          <div style={{
            background: "#f0fdf4",
            border: "1px solid #86efac",
            borderRadius: "10px",
            padding: "32px",
            textAlign: "center",
          }}>
            <h2 style={{ color: "#15803d", marginBottom: "12px" }}>✓ {successType === "support" ? "Support Added!" : "Report Submitted!"}</h2>
            {successRef && (
              <p style={{ fontSize: "16px", marginBottom: "8px" }}>
                {successType === "support" ? "Supported issue: " : "Your reference number: "}<strong>{successRef}</strong>
              </p>
            )}
            <p style={{ color: "#718096" }}>{successType === "support" ? "Opening the issue…" : "Redirecting to My Reports…"}</p>
            {aiNotice && <p style={{ color: "#92400e", fontSize: "14px" }}>{aiNotice}</p>}
            {successIssueId && <Link to={`/issues/${successIssueId}`}>View supported issue</Link>}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="report-page">
      <DashboardNavbar />

      <main className="report-container">
        <div className="report-heading">
          <p className="dashboard-label">CITIZEN PORTAL</p>
          <h1>Report a Public Issue</h1>
          <p>Help improve your community by reporting a problem.</p>
        </div>

        {error && (
          <p style={{ color: "#dc3545", marginBottom: "16px", fontSize: "14px" }}>{error}</p>
        )}

        {similarIssues.length > 0 && (
          <section className="issue-card" style={{ marginBottom: "20px", borderColor: "#f2c46d" }}>
            <h2>We found a similar issue near your location</h2>
            <p className="issue-note-hint">These reports may describe the same incident. Support the matching issue instead of creating a duplicate report.</p>
            <div style={{ display: "grid", gap: "12px" }}>
              {similarIssues.map((issue) => (
                <article key={issue._id} style={{ padding: "16px", border: "1px solid #e8edf3", borderRadius: "8px" }}>
                  <strong>{issue.title}</strong>
                  <p style={{ margin: "8px 0", color: "#526078" }}>{issue.locationName || "Location not specified"} · {issue.refNumber} · {issue.status?.replaceAll("_", " ")}</p>
                  <p style={{ margin: "0 0 12px", color: "#718096", fontSize: "13px" }}>{issue.supportersCount || 0} citizens supporting · {Math.round(issue.matchConfidence * 100)}% match confidence</p>
                  {issue.isReporter ? (
                    <Link className="submit-report-btn" to={`/issues/${issue._id}`}>View Your Existing Report</Link>
                  ) : (
                    <button type="button" className="submit-report-btn" disabled={loading} onClick={() => handleSupport(issue)}>
                      Me Too – Support This Issue
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        <form className="report-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div className="form-group">
            <label>Issue Title</label>
            <input
              type="text"
              name="title"
              placeholder="e.g. Damaged road near the market"
              value={formData.title}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Issue Category</label>
            <select name="category" value={formData.category} onChange={handleChange}>
              <option value="">Let UrbanFix suggest a category</option>
              <option value="Roads">Roads and Potholes</option>
              <option value="Sanitation">Garbage and Sanitation</option>
              <option value="Water">Water Supply</option>
              <option value="Electricity">Street Lights and Electricity</option>
              <option value="Drainage">Drainage and Sewage</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="form-group">
            <label>Issue Location</label>
            <input
              type="text"
              name="location"
              placeholder="Enter area, street or landmark"
              value={formData.location}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Pin Location on Map <span style={{ fontWeight: 400, color: "#718096" }}>(optional — click to place marker)</span></label>
            <div style={{ height: "300px", borderRadius: "7px", overflow: "hidden", border: "1px solid #dce3ec" }}>
              <MapContainer
                center={[20.5937, 78.9629]}
                zoom={5}
                style={{ height: "100%", width: "100%" }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                />
                <MapPicker onSelect={setCoordinates} />
                {coordinates && <Marker position={coordinates} />}
              </MapContainer>
            </div>
            {coordinates && (
              <p className="file-name">
                Selected: {coordinates[0].toFixed(5)}, {coordinates[1].toFixed(5)}
              </p>
            )}
          </div>

          <div className="form-group">
            <label>Issue Description</label>
            <textarea
              name="description"
              placeholder="Describe the issue in detail…"
              rows="5"
              value={formData.description}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Upload Photo (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files[0])}
            />
            {photo && <p className="file-name">{photo.name}</p>}
          </div>

          <div className="report-actions">
            <Link to="/dashboard" className="cancel-btn">Cancel</Link>
            <button type="submit" className="submit-report-btn" disabled={loading}>
              {loading ? "Checking and submitting…" : "Check Similar Issues & Submit"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
