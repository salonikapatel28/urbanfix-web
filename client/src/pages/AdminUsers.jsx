import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser } from "../services/authService";
import { getAllUsers, createUser, updateUser, deactivateUser } from "../services/adminService";
import { getDepartments } from "../services/departmentService";
import NotificationBell from "../components/NotificationBell";

const ROLE_TABS = ["All", "citizen", "worker", "admin"];

function roleLabel(role) {
  const map = {
    citizen: "Citizen",
    worker: "Worker",
    admin: "Admin",
  };
  return map[role] || role;
}

export default function AdminUsers() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [roleTab, setRoleTab] = useState("All");

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "citizen",
    departmentId: "",
    phone: "",
    skills: "",
    serviceAreas: "",
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    Promise.all([
      getAllUsers(roleTab !== "All" ? { role: roleTab } : {}),
      getDepartments(),
    ])
      .then(([usersRes, deptsRes]) => {
        const rawUsers = usersRes.data.data || usersRes.data;
        const rawDepts = deptsRes.data.data  || deptsRes.data;
        setUsers(Array.isArray(rawUsers) ? rawUsers : []);
        setDepartments(Array.isArray(rawDepts) ? rawDepts : []);
      })
      .catch(() => setError("Failed to load users."))
      .finally(() => setLoading(false));
  }, [roleTab]);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const payload = { ...createForm };
      if (!payload.departmentId) delete payload.departmentId;
      if (!payload.phone) delete payload.phone;
      payload.skills = payload.skills.split(",").map((value) => value.trim()).filter(Boolean);
      payload.serviceAreas = payload.serviceAreas.split(",").map((value) => value.trim()).filter(Boolean);
      const { data } = await createUser(payload);
      const newUser = data.data || data.user || data;
      setUsers((prev) => [newUser, ...prev]);
      setCreateForm({ name: "", email: "", password: "", role: "citizen", departmentId: "", phone: "", skills: "", serviceAreas: "" });
      setShowCreate(false);
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create user.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeactivate = async (id) => {
    try {
      await deactivateUser(id);
      setUsers((prev) =>
        prev.map((u) => (u._id === id ? { ...u, isActive: false } : u))
      );
    } catch {
      /* ignore */
    }
  };

  const handleAvailability = async (user) => {
    try {
      const { data } = await updateUser(user._id, { isAvailable: !user.isAvailable });
      setUsers((previous) => previous.map((item) => item._id === user._id ? { ...item, ...(data.data || {}), isAvailable: data.data?.isAvailable ?? !user.isAvailable } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Could not update worker availability.");
    }
  };

  const handleActivate = async (user) => {
    try {
      const { data } = await updateUser(user._id, { isActive: true });
      setUsers((previous) => previous.map((item) => item._id === user._id ? { ...item, ...(data.data || {}), isActive: true } : item));
    } catch (err) {
      setError(err.response?.data?.message || "Could not activate account.");
    }
  };

  const handleChangeEmail = async (user) => {
    const email = window.prompt("Enter a real inbox for this account:", user.email || "");
    if (email === null || !email.trim()) return;
    try {
      const { data } = await updateUser(user._id, { email: email.trim() });
      const updated = data.data || {};
      setUsers((previous) => previous.map((item) => item._id === user._id ? { ...item, ...updated } : item));
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Could not update email address.");
    }
  };

  const displayedUsers =
    roleTab === "All" ? users : users.filter((u) => u.role === roleTab);

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">ADMIN</p>
            <h1>Users</h1>
            <p>Manage all system users.</p>
          </div>
          <button className="dashboard-report-btn" onClick={() => setShowCreate((v) => !v)}>
            + Create User
          </button>
        </section>

        {/* Role tabs */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
          {ROLE_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => { setRoleTab(tab); setLoading(true); }}
              style={{
                padding: "7px 14px",
                borderRadius: "20px",
                border: "1px solid",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                background: roleTab === tab ? "#2563eb" : "#ffffff",
                color: roleTab === tab ? "#ffffff" : "#526078",
                borderColor: roleTab === tab ? "#2563eb" : "#dce3ec",
              }}
            >
              {tab === "All" ? "All Roles" : roleLabel(tab)}
            </button>
          ))}
        </div>

        {/* Create user form */}
        {showCreate && (
          <div className="reports-section" style={{ marginBottom: "24px" }}>
            <h2 style={{ marginBottom: "16px", fontSize: "17px", color: "#172b4d" }}>New User</h2>
            {createError && (
              <p style={{ color: "#dc3545", fontSize: "13px", marginBottom: "10px" }}>{createError}</p>
            )}
            <form onSubmit={handleCreate} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px" }}>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  minLength="8"
                  required
                />
              </div>
              <div className="form-group">
                <label>Role *</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                >
                  <option value="citizen">Citizen</option>
                  <option value="worker">Worker</option>
                </select>
              </div>
              <div className="form-group">
                <label>Department</label>
                <select
                  value={createForm.departmentId}
                  onChange={(e) => setCreateForm({ ...createForm, departmentId: e.target.value })}
                  required={createForm.role === "worker"}
                >
                  <option value="">{createForm.role === "worker" ? "Choose a department" : "None"}</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  placeholder="+91 00000 00000"
                />
              </div>
              {createForm.role === "worker" && <>
                <div className="form-group">
                  <label>Skills</label>
                  <input value={createForm.skills} onChange={(e) => setCreateForm({ ...createForm, skills: e.target.value })} placeholder="roads, repairs" />
                </div>
                <div className="form-group">
                  <label>Service Areas</label>
                  <input value={createForm.serviceAreas} onChange={(e) => setCreateForm({ ...createForm, serviceAreas: e.target.value })} placeholder="Ahmedabad, Maninagar" />
                </div>
              </>}
              <div style={{ gridColumn: "1 / -1", display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                <button type="button" className="cancel-btn" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="submit-report-btn" disabled={creating}>
                  {creating ? "Creating…" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        )}

        <section className="reports-section">
          {loading && <p style={{ padding: "20px", color: "#718096" }}>Loading users…</p>}
          {error && <p style={{ color: "#dc3545", padding: "16px" }}>{error}</p>}

          {!loading && !error && (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedUsers.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: "center", padding: "32px", color: "#718096" }}>
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    displayedUsers.map((u) => (
                      <tr key={u._id}>
                        <td style={{ fontWeight: 600, color: "#172b4d" }}>{u.name}</td>
                        <td>{u.email}</td>
                        <td>
                          <span className="status-badge in-progress">{roleLabel(u.role)}</span>
                        </td>
                        <td>{u.departmentId?.name || "—"}</td>
                        <td>
                          <span className={`status-badge ${u.isActive !== false ? "resolved" : "rejected"}`}>
                            {u.isActive !== false ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                            <button className="view-details-link" style={{ background: "none", border: "none" }} onClick={() => handleChangeEmail(u)}>Change email</button>
                            {u.isActive !== false
                              ? <button className="view-details-link" style={{ background: "none", border: "none", color: "#dc3545" }} onClick={() => handleDeactivate(u._id)}>Deactivate</button>
                              : <button className="view-details-link" style={{ background: "none", border: "none", color: "#15803d" }} onClick={() => handleActivate(u)}>Activate</button>}
                            {u.role === "worker" && u.isActive !== false && <button className="view-details-link" style={{ background: "none", border: "none" }} onClick={() => handleAvailability(u)}>{u.isAvailable === false ? "Mark Available" : "Mark Unavailable"}</button>}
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
    </div>
  );
}
