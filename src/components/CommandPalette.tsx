import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

interface CommandItem {
  label: string;
  hint: string;
  to?: string;
  action?: "theme" | "tour" | "logout";
}

const ITEMS: CommandItem[] = [
  { label: "Dashboard", hint: "Screen", to: "/dashboard" },
  { label: "Tasks", hint: "Screen", to: "/dashboard/tasks" },
  { label: "Wallet", hint: "Screen", to: "/dashboard/wallet" },
  { label: "My stats", hint: "Screen", to: "/dashboard/stats" },
  { label: "My portfolio", hint: "Screen", to: "/dashboard/portfolio" },
  { label: "Transactions", hint: "Screen", to: "/dashboard/transactions" },
  { label: "Notifications", hint: "Screen", to: "/dashboard/notifications" },
  { label: "Referrals", hint: "Screen", to: "/dashboard/referrals" },
  { label: "Leaderboard", hint: "Screen", to: "/dashboard/leaderboard" },
  { label: "Support", hint: "Screen", to: "/dashboard/support" },
  { label: "Settings", hint: "Screen", to: "/dashboard/settings" },
  { label: "Toggle light / dark mode", hint: "Action", action: "theme" },
  { label: "Start tour guide", hint: "Action", action: "tour" },
  { label: "Log out", hint: "Action", action: "logout" },
];

const SHORTCUTS = [
  ["Ctrl or ⌘ + K", "Search and jump anywhere"],
  ["?", "Open this shortcuts list"],
  ["g then d", "Dashboard"],
  ["g then t", "Tasks"],
  ["g then w", "Wallet"],
  ["g then a", "Alerts / Notifications"],
  ["g then s", "Settings"],
  ["Esc", "Close a window"],
];

interface CommandPaletteProps {
  mode: "palette" | "shortcuts" | null;
  onClose: () => void;
  onOpenMode: (m: "palette" | "shortcuts") => void;
  onToggleTheme: () => void;
  onStartTour: () => void;
  onLogout: () => void;
}

export default function CommandPalette({
  mode,
  onClose,
  onOpenMode,
  onToggleTheme,
  onStartTour,
  onLogout,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const gWaitRef = useRef(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ITEMS.filter((i) => !q || `${i.label} ${i.hint}`.toLowerCase().includes(q)).slice(0, 10);
  }, [query]);

  const runItem = (item: CommandItem) => {
    onClose();
    if (item.to) {
      navigate(item.to);
    } else if (item.action === "theme") {
      onToggleTheme();
    } else if (item.action === "tour") {
      onStartTour();
    } else if (item.action === "logout") {
      onLogout();
    }
  };

  useEffect(() => {
    if (mode === "palette") {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [mode]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const typing =
        !target ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
        target.isContentEditable;

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k" && !target?.isContentEditable) {
        ev.preventDefault();
        onOpenMode("palette");
        return;
      }

      if (ev.key === "Escape" && mode) {
        ev.preventDefault();
        onClose();
        return;
      }

      if (ev.key === "Enter" && mode === "palette" && filtered[0] && target === inputRef.current) {
        ev.preventDefault();
        runItem(filtered[0]);
        return;
      }

      if (typing || mode || ev.ctrlKey || ev.metaKey || ev.altKey) return;

      const k = ev.key.toLowerCase();
      if (k === "?") {
        ev.preventDefault();
        onOpenMode("shortcuts");
        return;
      }
      if (k === "g") {
        gWaitRef.current = Date.now();
        return;
      }
      if (Date.now() - gWaitRef.current < 1500) {
        gWaitRef.current = 0;
        const map: Record<string, string> = {
          d: "/dashboard",
          t: "/dashboard/tasks",
          w: "/dashboard/wallet",
          a: "/dashboard/notifications",
          s: "/dashboard/settings",
        };
        if (map[k]) {
          ev.preventDefault();
          navigate(map[k]);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filtered, mode, navigate, onClose, onOpenMode]);

  if (!mode) return null;

  return (
    <div
      className="dh-ov"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dh-md"
        role="dialog"
        aria-modal="true"
        aria-label={mode === "palette" ? "Go to" : "Keyboard shortcuts"}
      >
        <header>
          <h2>{mode === "palette" ? "Go to" : "Keyboard shortcuts"}</h2>
          <button type="button" className="x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        <div className="bdy">
          {mode === "palette" ? (
            <>
              <input
                ref={inputRef}
                className="dh-inp"
                placeholder="Type a screen or action..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
              <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
                {filtered.length ? (
                  filtered.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className="pal-item"
                      onClick={() => runItem(item)}
                    >
                      <span>{item.label}</span>
                      <span className="dh-sm dh-mute">{item.hint}</span>
                    </button>
                  ))
                ) : (
                  <p className="dh-mute" style={{ margin: "12px 0", textAlign: "center" }}>
                    Nothing found.
                  </p>
                )}
              </div>
            </>
          ) : (
            <dl className="dl">
              {SHORTCUTS.map(([keys, label]) => (
                <div key={keys} style={{ display: "contents" }}>
                  <dt>
                    <b>{keys}</b>
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {mode === "shortcuts" && (
          <footer>
            <button type="button" className="dh-btn p" onClick={onClose}>
              Close
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
