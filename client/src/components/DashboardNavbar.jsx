import { Link, useLocation, useNavigate } from "react-router-dom";
import { getUser, logoutUser } from "../services/authService";
import NotificationBell from "./NotificationBell";

const roleLinks = {
  citizen: [
    ["Dashboard", "/dashboard"],
    ["My Reports", "/my-reports"],
    ["Report Issue", "/report-issue"],
  ],
  worker: [
    ["Dashboard", "/worker/dashboard"],
    ["My Tasks", "/worker/tasks"],
  ],
  admin: [
    ["Dashboard", "/admin/dashboard"],
    ["Departments", "/admin/departments"],
    ["Users", "/admin/users"],
    ["Complaints", "/admin/complaints"],
    ["Analytics", "/admin/analytics"],
    ["Email Logs", "/admin/email-logs"],
  ],
};

export default function DashboardNavbar() {
  const user = getUser();
  const role = user?.role || "citizen";
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const activePath = role === "citizen" && pathname.startsWith("/issues/")
    ? "/my-reports"
    : role === "admin" && pathname.startsWith("/issues/")
      ? "/admin/complaints"
      : role === "worker" && pathname.startsWith("/worker/tasks/")
        ? "/worker/tasks"
        : pathname;

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  return (
    <header className="dashboard-navbar">
      <Link to="/" className="dashboard-brand">
        <img src="/urbanfix-logo.svg" alt="UrbanFix" />
      </Link>
      <nav aria-label="Main navigation">
        {(roleLinks[role] || roleLinks.citizen).map(([label, href]) => (
          <Link key={href} to={href} className={activePath === href ? "nav-active" : undefined} aria-current={activePath === href ? "page" : undefined}>
            {label}
          </Link>
        ))}
        <NotificationBell />
        <Link to="/settings/notifications" className={activePath === "/settings/notifications" ? "nav-active" : undefined} aria-current={activePath === "/settings/notifications" ? "page" : undefined}>
          Email Preferences
        </Link>
        <button type="button" onClick={handleLogout} className="dashboard-logout">Logout</button>
      </nav>
    </header>
  );
}
