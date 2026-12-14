import { Navigate, Route, Routes } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import About from "./pages/About";
import Contact from "./pages/Contact";
import CitizenDashboard from "./pages/CitizenDashboard";
import ReportIssue from "./pages/ReportIssue";
import MyReports from "./pages/MyReports";
import IssueDetails from "./pages/IssueDetails";
import WorkerDashboard from "./pages/WorkerDashboard";
import WorkerTasks from "./pages/WorkerTasks";
import WorkerTaskDetails from "./pages/WorkerTaskDetails";
import NotificationsPage from "./pages/NotificationsPage";
import AdminDashboard from "./pages/AdminDashboard";
import AdminDepartments from "./pages/AdminDepartments";
import AdminUsers from "./pages/AdminUsers";
import AdminComplaints from "./pages/AdminComplaints";
import AdminAnalytics from "./pages/AdminAnalytics";
import NotificationSettings from "./pages/NotificationSettings";
import AdminEmailLogs from "./pages/AdminEmailLogs";

const citizen = ["citizen"];
const worker = ["worker"];
const admin = ["admin"];
const authenticated = ["citizen", "worker", "admin"];

const guarded = (roles, page) => <PrivateRoute roles={roles}>{page}</PrivateRoute>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />

      <Route path="/dashboard" element={guarded(citizen, <CitizenDashboard />)} />
      <Route path="/report-issue" element={guarded(citizen, <ReportIssue />)} />
      <Route path="/my-reports" element={guarded(citizen, <MyReports />)} />
      <Route path="/notifications" element={guarded(citizen, <NotificationsPage />)} />

      <Route path="/worker/dashboard" element={guarded(worker, <WorkerDashboard />)} />
      <Route path="/worker/tasks" element={guarded(worker, <WorkerTasks />)} />
      <Route path="/worker/tasks/:id" element={guarded(worker, <WorkerTaskDetails />)} />
      <Route path="/worker/notifications" element={guarded(worker, <NotificationsPage />)} />

      <Route path="/admin/dashboard" element={guarded(admin, <AdminDashboard />)} />
      <Route path="/admin/departments" element={guarded(admin, <AdminDepartments />)} />
      <Route path="/admin/users" element={guarded(admin, <AdminUsers />)} />
      <Route path="/admin/complaints" element={guarded(admin, <AdminComplaints />)} />
      <Route path="/admin/analytics" element={guarded(admin, <AdminAnalytics />)} />
      <Route path="/admin/notifications" element={guarded(admin, <NotificationsPage />)} />
      <Route path="/admin/email-logs" element={guarded(admin, <AdminEmailLogs />)} />

      <Route path="/issues/:id" element={guarded(authenticated, <IssueDetails />)} />
      <Route path="/settings/notifications" element={guarded(authenticated, <NotificationSettings />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
