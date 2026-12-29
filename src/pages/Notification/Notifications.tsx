import { useState, useEffect } from "react";
import { getNotifications } from "../../services/services";
import { ListTools } from "../../components/common/ListTools";
import { useList } from "../../utils/listView";

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  date?: string;
  timestamp: string;
  read: boolean;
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

const relTime = (d?: string) => {
  if (!d) return "";
  const ms = Date.now() - new Date(d).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const dy = Math.floor(hr / 24);
  return `${dy}d ago`;
};

export default function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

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
            date: n.date || n.createdAt,
            timestamp: relTime(n.date || n.createdAt),
            read: n.is_read !== false && n.read !== false,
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

  const unreadCount = notifications.filter((n) => !n.read).length;
  const list = useList("worker.notifications", notifications, {
    filters: [
      { key: "read", label: "Status", options: [["false", "Unread"], ["true", "Read"]], get: (n) => String(Boolean(n.read)) },
      { key: "when", label: "Date", kind: "date", get: (n) => n.date },
    ],
    sorts: [
      { key: "new", label: "Newest first", cmp: (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime() },
      { key: "old", label: "Oldest first", cmp: (a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime() },
    ],
  });
  const filtered = list.shown;

  return (
    <div>
      {/* Exact prototype notesView() header */}
      <div className="ph">
        <div>
          <h1>Notifications</h1>
          <p>{unreadCount} unread</p>
        </div>
      </div>

      {notifications.length > 0 && <ListTools list={list} placeholder="Search notifications" />}

      <div className="dh-card">
        {loading ? (
          <div className="dh-empty">
            <div className="spinner-border" style={{ color: "var(--act)" }} role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="dh-empty">
            No notifications yet. You will see activity here.
          </div>
        ) : filtered.length === 0 ? (
          <div className="dh-empty">No notifications match your search or filter.</div>
        ) : (
          <div className="dh-list">
            {filtered.map((n) => (
              <div key={n.id} style={n.read ? undefined : { fontWeight: 500 }}>
                <div className={`av ${n.read ? "" : "rd"}`}>
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    style={{ width: 18, height: 18, stroke: "#fff", fill: "none", strokeWidth: 1.8 }}
                  >
                    <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z" />
                    <path d="M10 20a2 2 0 0 0 4 0" />
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="dh-sm" style={{ display: "block" }}>
                    {n.title}
                  </b>
                  <div className={`dh-sm ${n.read ? "dh-mute" : ""}`}>
                    {n.message}
                  </div>
                </div>
                <span className="dh-sm dh-mute" style={{ whiteSpace: "nowrap" }}>
                  {n.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
