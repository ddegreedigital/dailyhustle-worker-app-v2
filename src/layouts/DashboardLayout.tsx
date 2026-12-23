import React, { useEffect, useState } from "react";
import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import BackBar from "../components/common/BackBar";
import PageBoundary from "../components/PageBoundary";
import ResumeBanner from "../components/ResumeBanner";
import CommandPalette from "../components/CommandPalette";
import TourGuide from "../components/TourGuide";
import { useTheme } from "../hooks/useThemeContext";
import { useAppData } from "../hooks/AppDataContext";
import { getUnreadCount } from "../services/services";
import logo from "../assets/logo.png";

// Pages with their own Back (null), or where Back goes after a fresh open.
const BACK_RULES: Array<[string, string | null]> = [
  ["/dashboard/dashboard", null],
  ["/dashboard/tasks/:taskId", null],
  ["/dashboard/transactions", null],
];

const IC: Record<string, string> = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  task: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/><path d="M6 6l9-3 2 3"/>',
  chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="11" width="3" height="6"/><rect x="12" y="7" width="3" height="10"/><rect x="17" y="13" width="3" height="4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.6.1 4.6 1.9 5.3 5.4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><circle cx="12" cy="17.5" r=".6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 15H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9 4.6V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4z"/>',
  out: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
};

function Icon({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: IC[name] || "" }}
    />
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: string;
  badgeKey?: "notifications";
}

const MENU: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: "home" },
  { to: "/dashboard/tasks", label: "Tasks", icon: "task" },
  { to: "/dashboard/wallet", label: "Wallet", icon: "wallet" },
  { to: "/dashboard/stats", label: "My stats", icon: "chart" },
  { to: "/dashboard/portfolio", label: "My portfolio", icon: "grid" },
  { to: "/dashboard/transactions", label: "Transactions", icon: "list" },
  { to: "/dashboard/notifications", label: "Notifications", icon: "bell", badgeKey: "notifications" },
  { to: "/dashboard/referrals", label: "Referrals", icon: "users" },
  { to: "/dashboard/support", label: "Support", icon: "help" },
  { to: "/dashboard/settings", label: "Settings", icon: "gear" },
];

const TAB_ITEMS: NavItem[] = [
  { to: "/dashboard", label: "Home", icon: "home" },
  { to: "/dashboard/tasks", label: "Tasks", icon: "task" },
  { to: "/dashboard/wallet", label: "Wallet", icon: "wallet" },
  { to: "/dashboard/notifications", label: "Alerts", icon: "bell", badgeKey: "notifications" },
];

function initials(name: string): string {
  return (
    String(name || "W")
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "DH"
  );
}

export default function DashboardLayout() {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const { userData, refreshUserData, logout } = useAppData();

  const [unreadCount, setUnreadCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<"palette" | "shortcuts" | null>(null);
  const [tourOpen, setTourOpen] = useState(false);

  const isDark = theme === "dark";
  const user = (userData || {}) as Record<string, any>;
  const fullName =
    [user.first_name, user.last_name].filter(Boolean).join(" ") ||
    user.username ||
    "Worker";
  const handle = user.username
    ? `@${user.username}${user.country ? ` · ${user.country}` : ""}`
    : user.email || "Worker account";
  const isVerified = Boolean(user.kyc?.is_approved);

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  // Refresh all API calls when location changes
  useEffect(() => {
    if (refreshUserData) {
      refreshUserData();
    }
    window.dispatchEvent(new CustomEvent("refreshData"));
  }, [location.pathname, refreshUserData]);

  // Keep live unread notification count updated
  useEffect(() => {
    let active = true;
    const fetchUnreadCount = async () => {
      try {
        const response = await getUnreadCount();
        if (active) setUnreadCount(response.data?.data?.count || 0);
      } catch (error) {
        console.error("Failed to fetch unread count:", error);
      }
    };
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [location.pathname]);

  const isMenuActive = (to: string) => {
    const p = location.pathname;
    if (to === "/dashboard") return p === "/dashboard" || p === "/dashboard/dashboard";
    if (to === "/dashboard/tasks") return p === to || p.startsWith("/dashboard/tasks/");
    return p === to;
  };

  const inMobileTabs = TAB_ITEMS.some((t) => isMenuActive(t.to));

  const handleToolsChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    e.target.value = "";
    if (val === "tour") setTourOpen(true);
    else if (val === "palette") setPaletteMode("palette");
    else if (val === "keys") setPaletteMode("shortcuts");
    else if (val === "theme") toggleTheme();
  };

  return (
    <div data-bs-theme={isDark ? "dark" : "light"}>
      {/* ===== Sticky Brand Top Bar (.pbar) ===== */}
      <header className="pbar">
        <Link to="/dashboard" className="pbar-brand" aria-label="DailyHustle home">
          <img src={logo} alt="DailyHustle logo" />
          <span className="nm">
            Daily<b>Hustle</b>
            <small className="by">
              By <span>D-Degree Digital Hub</span>
            </small>
          </span>
        </Link>

        <div className="pbar-spacer" />

        <button
          type="button"
          className="search-trigger"
          onClick={() => setPaletteMode("palette")}
          aria-label="Jump to screen or action"
        >
          <span>Search</span>
          <kbd>Ctrl+K</kbd>
        </button>

        <select
          className="pbt-tools"
          aria-label="Help and settings"
          defaultValue=""
          onChange={handleToolsChange}
        >
          <option value="">Help</option>
          <option value="tour">Tour guide</option>
          <option value="palette">Command palette (Ctrl+K)</option>
          <option value="keys">Keyboard shortcuts (?)</option>
          <option value="theme">{isDark ? "Light mode" : "Dark mode"}</option>
        </select>

        <button type="button" className="out" onClick={logout} aria-label="Log out">
          <Icon name="out" />
          <span>Log out</span>
        </button>
      </header>

      {/* ===== Two-Column Shell ===== */}
      <div className="shell">
        <nav className="side" aria-label="Worker menu">
          <div className="who">
            {user.photo ? (
              <img src={user.photo} alt={fullName} className="av-img" />
            ) : (
              <div className="av rd">{initials(fullName)}</div>
            )}
            <div>
              <b style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{fullName}</span>
                {isVerified && (
                  <i
                    className="bi bi-patch-check-fill"
                    title="Verified"
                    aria-label="Verified"
                    style={{ color: "var(--ok)", fontSize: 13, flex: "none" }}
                  />
                )}
              </b>
              <small>{handle}</small>
            </div>
          </div>

          {MENU.map((item) => {
            const count = item.badgeKey === "notifications" ? unreadCount : 0;
            const active = isMenuActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/dashboard"}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {count > 0 && <span className="cnt">{count > 99 ? "99+" : count}</span>}
              </NavLink>
            );
          })}

          <button type="button" onClick={() => setTourOpen(true)}>
            <Icon name="help" />
            <span>Tour guide</span>
          </button>

          <div className="grp">Session</div>
          <button type="button" onClick={toggleTheme}>
            <Icon name={isDark ? "sun" : "moon"} />
            <span>{isDark ? "Light mode" : "Dark mode"}</span>
          </button>
          <button type="button" onClick={logout}>
            <Icon name="out" />
            <span>Log out</span>
          </button>
        </nav>

        <main className="dh-main" id="main">
          <ResumeBanner labels={{ proof: "Unfinished task proof" }} />
          <BackBar home="/dashboard" rules={BACK_RULES} />
          <PageBoundary>
            <Outlet />
          </PageBoundary>
        </main>
      </div>

      {/* ===== Mobile Bottom Tab Bar (<= 860px) ===== */}
      <nav className="tabbar" aria-label="Worker app tabs">
        {TAB_ITEMS.map((item) => {
          const count = item.badgeKey === "notifications" ? unreadCount : 0;
          const active = isMenuActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {count > 0 && <i>{count > 99 ? "99+" : count}</i>}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-current={!inMobileTabs ? "page" : undefined}
        >
          <Icon name="grid" />
          <span>More</span>
        </button>
      </nav>

      {/* ===== Mobile Slide-up More Menu ===== */}
      {moreOpen && (
        <div
          className="dh-ov sheet"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="dh-md" role="dialog" aria-modal="true" aria-label="Menu">
            <header>
              <h2>Menu</h2>
              <button
                type="button"
                className="x"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </header>
            <div className="bdy">
              <div className="menu-list">
                {MENU.map((item) => {
                  const count = item.badgeKey === "notifications" ? unreadCount : 0;
                  const active = isMenuActive(item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={active ? "active" : ""}
                      onClick={() => setMoreOpen(false)}
                    >
                      <Icon name={item.icon} />
                      <span>{item.label}</span>
                      {count > 0 && <span className="cnt">{count > 99 ? "99+" : count}</span>}
                    </Link>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setTourOpen(true);
                  }}
                >
                  <Icon name="help" />
                  <span>Tour guide</span>
                </button>
                <div className="grp">Session</div>
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMoreOpen(false);
                  }}
                >
                  <Icon name={isDark ? "sun" : "moon"} />
                  <span>{isDark ? "Light mode" : "Dark mode"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    logout();
                  }}
                >
                  <Icon name="out" />
                  <span>Log out</span>
                </button>
              </div>
            </div>
            <footer>
              <button type="button" className="dh-btn" onClick={() => setMoreOpen(false)}>
                Close
              </button>
            </footer>
          </div>
        </div>
      )}

      <CommandPalette
        mode={paletteMode}
        onClose={() => setPaletteMode(null)}
        onOpenMode={(m) => setPaletteMode(m)}
        onToggleTheme={toggleTheme}
        onStartTour={() => setTourOpen(true)}
        onLogout={logout}
      />
      <TourGuide open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
