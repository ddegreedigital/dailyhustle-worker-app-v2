import { useEffect, useState } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { getNotifications } from "../../services/services";
import { ListTools } from "../../components/common/ListTools";
import { useList } from "../../utils/listView";

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  timestamp: string;
  date?: string;
  read: boolean;
  icon: string;
}

interface RawNotification {
  _id: string;
  title?: string;
  description?: string;
  date?: string;
  createdAt?: string;
  is_read?: boolean;
  read?: boolean;
}

export default function Notifications() {
  const { theme } = useTheme();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const list = useList<NotificationItem>("worker.notes", notifications, {
    filters: [
      {
        key: "read",
        label: "Show",
        options: [
          ["unread", "Unread"],
          ["read", "Read"],
        ],
        get: (n) => (n.read ? "read" : "unread"),
      },
      { key: "when", label: "Date", kind: "date", get: (n) => n.date },
    ],
  });
  const isDark = theme === "dark";

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await getNotifications();
        const data = (response.data?.data?.data || []) as RawNotification[];
        setNotifications(
          data.map((n) => ({
            id: n._id,
            title: n.title,
            message: n.description,
            timestamp: new Date(n.date || n.createdAt || Date.now()).toLocaleDateString("en-US", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
            date: n.date || n.createdAt,
            read: n.is_read !== false && n.read !== false,
            icon: "bi-bell-fill",
          }))
        );
      } catch (error) {
        console.error("Failed to fetch notifications:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, []);

  const unreadCount = 0;

  return (
    <div
      className="min-vh-100 p-4"
      style={{
        backgroundColor: isDark ? "#121212" : "#f8f9fa",
        color: isDark ? "#f8f9fa" : "#212529",
      }}
    >
      <h1 className="h2 fw-bold mb-4" style={{ color: "var(--dh-red)" }}>
        Notifications
      </h1>
      {notifications.length > 0 && (
        <ListTools list={list} placeholder="Search notifications" />
      )}

      <div
        className="card border-0"
        style={{
          backgroundColor: isDark ? "#1c1c1e" : "#fff",
          boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
        }}
      >
        <div
          className="card-header border-0 py-3"
          style={{
            backgroundColor: isDark ? "#1c1c1e" : "#fff",
            borderBottom: `1px solid ${isDark ? "#333" : "#dee2e6"}`,
          }}
        >
          <div className="d-flex align-items-center">
            <h2 className="h6 mb-0 fw-semibold">All Notifications</h2>
            {unreadCount > 0 && (
              <span
                className="badge rounded-pill ms-2"
                style={{ backgroundColor: "var(--dh-red)", fontSize: "0.75rem" }}
              >
                {unreadCount}
              </span>
            )}
          </div>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border" style={{ color: "var(--dh-red)" }} role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-5">
              <i
                className="bi bi-bell-slash fs-1 mb-3"
                style={{ color: isDark ? "#adb5bd" : "#5f6670" }}
              ></i>
              <h2 className="h5 mb-2">No notifications yet</h2>
              <p style={{ color: isDark ? "#adb5bd" : "#5f6670" }}>
                You&apos;ll see notifications here when you have new activity.
              </p>
            </div>
          ) : (
            list.shown.map((notification, index) => (
              <div
                key={notification.id}
                className="d-flex align-items-start p-3"
                style={{
                  borderBottom:
                    index < list.shown.length - 1
                      ? `1px solid ${isDark ? "#333" : "#dee2e6"}`
                      : "none",
                  backgroundColor: !notification.read
                    ? isDark
                      ? "rgba(220, 53, 69, 0.1)"
                      : "rgba(220, 53, 69, 0.05)"
                    : "transparent",
                  cursor: "pointer",
                }}
              >
                <div className="me-3">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center"
                    style={{
                      width: "40px",
                      height: "40px",
                      backgroundColor: isDark ? "#333" : "#f8f9fa",
                    }}
                  >
                    <i
                      className={notification.icon}
                      style={{
                        fontSize: "1.1rem",
                        color: isDark ? "#adb5bd" : "#5f6670",
                      }}
                    ></i>
                  </div>
                </div>

                <div className="flex-grow-1">
                  <div className="d-flex justify-content-between align-items-start mb-1">
                    <h3 className="h6 mb-0 fw-semibold" style={{ fontSize: "0.95rem" }}>
                      {notification.title}
                    </h3>
                    {!notification.read && (
                      <div
                        className="rounded-circle"
                        style={{
                          width: "8px",
                          height: "8px",
                          backgroundColor: "var(--dh-red)",
                          marginTop: "4px",
                        }}
                      ></div>
                    )}
                  </div>
                  <p
                    className="mb-1 small"
                    style={{ color: isDark ? "#adb5bd" : "#5f6670", lineHeight: "1.4" }}
                  >
                    {notification.message}
                  </p>
                  <small style={{ color: isDark ? "#adb5bd" : "#5f6670", fontSize: "0.8rem" }}>
                    {notification.timestamp}
                  </small>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
