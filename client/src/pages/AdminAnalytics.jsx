import DashboardNavbar from "../components/DashboardNavbar";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { logoutUser } from "../services/authService";
import { getAnalytics } from "../services/issueService";
import NotificationBell from "../components/NotificationBell";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const CATEGORY_COLORS = [
  "rgba(37,99,235,0.75)",
  "rgba(21,128,61,0.75)",
  "rgba(234,88,12,0.75)",
  "rgba(126,34,206,0.75)",
  "rgba(220,38,38,0.75)",
  "rgba(234,179,8,0.75)",
  "rgba(14,165,233,0.75)",
];

export default function AdminAnalytics() {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getAnalytics()
      .then(({ data }) => setAnalytics(data.data || data))
      .catch(() => setError("Failed to load analytics."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    logoutUser();
    navigate("/login");
  };

  // Backend field names: monthlyCounts, departmentPerformance, resolvedIssues, avgResolutionTimeHours
  const monthlyLabels = analytics?.monthlyCounts?.map((m) => m.month) || [];
  const monthlyReported = analytics?.monthlyCounts?.map((m) => m.reported || 0) || [];
  const monthlyResolved = analytics?.monthlyCounts?.map((m) => m.resolved || 0) || [];

  const barData = {
    labels: monthlyLabels.length ? monthlyLabels : ["No data"],
    datasets: [
      {
        label: "Reported",
        data: monthlyReported,
        backgroundColor: "rgba(37,99,235,0.7)",
        borderRadius: 4,
      },
      {
        label: "Resolved",
        data: monthlyResolved,
        backgroundColor: "rgba(21,128,61,0.7)",
        borderRadius: 4,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    plugins: {
      legend: { position: "top" },
      title: { display: true, text: "Monthly Reported vs Resolved (Last 6 Months)" },
    },
    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
  };

  // Status breakdown doughnut — using real backend fields
  const statusLabels = ["Resolved", "Pending", "In Progress"];
  const statusCounts = analytics
    ? [
        analytics.resolvedIssues || 0,
        analytics.pendingIssues || 0,
        analytics.inProgressIssues || 0,
      ]
    : [];

  const doughnutData = {
    labels: statusLabels,
    datasets: [
      {
        data: statusCounts.length ? statusCounts : [1],
        backgroundColor: [
          "rgba(21,128,61,0.75)",
          "rgba(234,88,12,0.75)",
          "rgba(37,99,235,0.75)",
        ],
        borderWidth: 1,
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    plugins: {
      legend: { position: "right" },
      title: { display: true, text: "Issues by Status" },
    },
  };

  // Department performance — backend field: departmentPerformance[{ departmentName, total, resolved }]
  const deptLabels = analytics?.departmentPerformance?.map((d) => d.departmentName || "Unassigned") || [];
  const deptResolved = analytics?.departmentPerformance?.map((d) => d.resolved || 0) || [];

  const deptBarData = {
    labels: deptLabels.length ? deptLabels : ["No data"],
    datasets: [
      {
        label: "Resolved",
        data: deptResolved,
        backgroundColor: "rgba(126,34,206,0.7)",
        borderRadius: 4,
      },
    ],
  };

  const deptBarOptions = {
    responsive: true,
    plugins: {
      legend: { position: "top" },
      title: { display: true, text: "Department Performance (Resolved Issues)" },
    },
    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
  };

  return (
    <div className="dashboard-page">
      <DashboardNavbar />

      <main className="dashboard-container">
        <section className="dashboard-welcome">
          <div>
            <p className="dashboard-label">ADMIN</p>
            <h1>City Analytics</h1>
            <p>City-wide issue resolution performance metrics.</p>
          </div>
        </section>

        {loading && <p style={{ color: "#718096" }}>Loading analytics…</p>}
        {error && <p style={{ color: "#dc3545" }}>{error}</p>}

        {!loading && !error && analytics && (
          <>
            <section className="dashboard-stats" style={{ marginBottom: "35px" }}>
              <div className="stat-card">
                <span>Total Issues</span>
                <h2>{analytics.totalIssues ?? "—"}</h2>
                <p>All time</p>
              </div>
              <div className="stat-card">
                <span>Resolved</span>
                <h2>{analytics.resolvedIssues ?? "—"}</h2>
                <p>Verified and closed</p>
              </div>
              <div className="stat-card">
                <span>Resolution Rate</span>
                <h2>
                  {analytics.verifiedResolutionRate != null
                    ? `${Number(analytics.verifiedResolutionRate).toFixed(1)}%`
                    : "—"}
                </h2>
                <p>Verified resolutions</p>
              </div>
              <div className="stat-card">
                <span>Avg Resolution Time</span>
                <h2>
                  {analytics.avgResolutionTimeHours != null
                    ? `${Number(analytics.avgResolutionTimeHours).toFixed(1)}h`
                    : "—"}
                </h2>
                <p>Hours to resolve</p>
              </div>
            </section>

            {analytics.overdueCount != null && (
              <div
                style={{
                  background: "#fef3c7",
                  border: "1px solid #fcd34d",
                  borderRadius: "8px",
                  padding: "14px 18px",
                  marginBottom: "24px",
                  color: "#92400e",
                  fontSize: "14px",
                }}
              >
                ⚠ <strong>{analytics.overdueCount}</strong> overdue issue
                {analytics.overdueCount !== 1 ? "s" : ""} require attention.
              </div>
            )}

            <div className="reports-section" style={{ marginBottom: "24px" }}>
              <Bar data={barData} options={barOptions} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>
              <div className="reports-section">
                <Doughnut data={doughnutData} options={doughnutOptions} />
              </div>
              <div className="reports-section">
                <Bar data={deptBarData} options={deptBarOptions} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
