import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import { getDepartments, createDepartment, updateDepartment } from "../services/departmentService";
import NotificationBell from "../components/NotificationBell";

export default function AdminDepartments() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", description: "", serviceAreas: "" });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    getDepartments({ includeInactive: true }).then(({ data }) => setDepartments(data.data || data || []))
      .catch(() => setError("Failed to load departments."))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError("");
    try {
      const payload = { ...form, serviceAreas: form.serviceAreas.split(",").map((area) => area.trim()).filter(Boolean) };
      const { data } = await createDepartment(payload);
      setDepartments((previous) => [...previous, data.data || data]);
      setForm({ name: "", description: "", serviceAreas: "" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create department.");
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (department) => {
    try {
      const { data } = await updateDepartment(department._id, { isActive: !department.isActive });
      const updated = data.data || data;
      setDepartments((previous) => previous.map((item) => item._id === department._id ? { ...item, ...updated } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Could not update the department.");
    }
  };

  const handleLogout = () => { logoutUser(); navigate("/login"); };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />
      <main className="dashboard-container">
        <section className="dashboard-welcome"><div><p className="dashboard-label">ADMIN</p><h1>Departments</h1><p>Manage service teams and the areas they cover.</p></div></section>
        <section className="reports-section" style={{ marginBottom: "24px" }}>
          <h2 style={{ marginBottom: "16px", fontSize: "17px", color: "#172b4d" }}>Add a Department</h2>
          <form onSubmit={handleCreate} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: "14px", alignItems: "end" }}>
            <div className="form-group"><label>Department Name *</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="form-group"><label>Description</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="form-group"><label>Service Areas</label><input placeholder="Ahmedabad, Maninagar" value={form.serviceAreas} onChange={(e) => setForm({ ...form, serviceAreas: e.target.value })} /></div>
            <button className="submit-report-btn" disabled={creating}>{creating ? "Adding…" : "Add Department"}</button>
          </form>
        </section>
        {error && <p role="alert" style={{ color: "#dc3545", marginBottom: "16px" }}>{error}</p>}
        <section className="reports-section">
          {loading ? <p style={{ padding: "20px", color: "#718096" }}>Loading departments…</p> : (
            <div className="reports-table-wrapper"><table className="reports-table">
              <thead><tr><th>Department</th><th>Description</th><th>Service Areas</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{departments.length === 0 ? <tr><td colSpan="5" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>No departments yet.</td></tr> : departments.map((department) => (
                <tr key={department._id}>
                  <td style={{ fontWeight: 600, color: "#172b4d" }}>{department.name}</td><td>{department.description || "—"}</td>
                  <td>{department.serviceAreas?.join(", ") || "—"}</td>
                  <td><span className={`status-badge ${department.isActive ? "resolved" : "rejected"}`}>{department.isActive ? "Active" : "Inactive"}</span></td>
                  <td><button className="view-details-link" style={{ background: "none", border: 0 }} onClick={() => toggleActive(department)}>{department.isActive ? "Deactivate" : "Activate"}</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      </main>
    </div>
  );
}
