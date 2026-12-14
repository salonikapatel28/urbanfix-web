import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getUser } from "../services/authService";
import { getNotifications } from "../services/notificationService";

export default function NotificationBell() {
  const user = getUser();
  const href = user?.role === "admin" ? "/admin/notifications" : user?.role === "worker" ? "/worker/notifications" : "/notifications";
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => getNotifications().then(({ data }) => {
      if (active) setCount(Number(data.unreadCount) || 0);
    }).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  return (
    <Link to={href} aria-label={`Notifications${count ? `, ${count} unread` : ""}`} aria-current={pathname === href ? "page" : undefined} className={`notification-bell-link${pathname === href ? " nav-active" : ""}`}>
      <span>Notifications</span>
      {count > 0 && <span className="notification-unread-count">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
