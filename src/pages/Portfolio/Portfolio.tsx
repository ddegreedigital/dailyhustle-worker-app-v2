import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import { ListTools } from "../../components/common/ListTools";
import { useList } from "../../utils/listView";
import { ListTools } from "../../components/common/ListTools";
import { useList } from "../../utils/listView";
import type { ApiErrorShape } from "../../types";

interface PortfolioItem {
  id: string;
  type: string;
  keep?: string;
  title?: string;
  chosen?: boolean;
  text?: string;
  preview?: string;
  mime?: string;
  task_id?: string;
}

interface PortfolioStats {
  entries: number;
  shortlisted: number;
  chosen: number;
  badge?: string;
}

interface PortfolioData {
  stats?: PortfolioStats;
  items: PortfolioItem[];
}

const BADGE: Record<string, string> = {
  "Top creative": "5 or more entries chosen",
  "Chosen creative": "At least one entry chosen",
  "Rising talent": "Shortlisted 3 or more times",
};

export default function Portfolio() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<{ data?: { stats?: PortfolioStats; items?: PortfolioItem[] } }>(
        "/tasks/creative/portfolio/me"
      )
      .then((r) => {
        const d = r.data?.data && typeof r.data.data === "object" ? r.data.data : {};
        setData({ stats: d.stats, items: Array.isArray(d.items) ? d.items : [] });
      })
      .catch((e: unknown) => {
        const err = e as ApiErrorShape;
        setError(err?.response?.data?.message || "Couldn't load your portfolio.");
      });
  }, []);

  const s = data?.stats;
  const list = useList("worker.portfolio", data?.items || [], {
    filters: [
      { key: "type", label: "Type", get: (it) => it.type || "" },
      { key: "keep", label: "Visibility", options: [["public", "Public"], ["private", "Private"]], get: (it) => it.keep || "private" },
    ],
  });
  const filtered = list.shown;

  return (
    <div>
      <div className="ph">
        <div>
          <h1>My portfolio</h1>
          <p>
            Voice-overs, videos, photos, designs and writing you chose to keep.
            Public entries show as watermarked previews without the brief or brand name.
          </p>
        </div>
        {s?.badge && <span className="bd">★ {s.badge}</span>}
      </div>

      {error && (
        <div className="note bad" role="alert">
          {error}
        </div>
      )}
      {!data && !error && <div className="dh-card dh-empty">Loading…</div>}

      {s && (
        <div style={{ marginBottom: 16 }}>
          <div className="dh-grid g3" style={{ marginBottom: 10 }}>
            {[
              ["Sent", s.entries ?? 0],
              ["Shortlisted", s.shortlisted ?? 0],
              ["Chosen", s.chosen ?? 0],
            ].map(([l, v]) => (
              <div className="dh-card kpi" key={String(l)}>
                <small>{l}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <div className="dh-sm dh-mute">
            {s.badge ? (
              <>
                <span className="bd no" style={{ marginInlineEnd: 8 }}>
                  ★ {s.badge}
                </span>
                {BADGE[s.badge]}
              </>
            ) : (
              "Badges: Rising talent (shortlisted 3 times), Chosen creative (1 chosen), Top creative (5 chosen)."
            )}
          </div>
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="dh-card dh-empty">
          Nothing kept yet. After a creative brief closes, open it under{" "}
          <Link to="/dashboard/tasks">Tasks</Link> and choose “Keep privately” or
          “Show in my public portfolio”.
        </div>
      )}

      {data && data.items.length > 0 && (
        <ListTools list={list} placeholder="Search your work" />
      )}

      {data && data.items.length > 0 && list.active && !filtered.length && (
        <div className="dh-card dh-empty">Nothing matches your search or filter.</div>
      )}

      {data && filtered.length > 0 && (
        <div className="dh-grid g3">
          {filtered.map((it) => (
            <div className="dh-card tcard" key={it.id}>
              <div className="top" style={{ alignItems: "center" }}>
                <b style={{ fontSize: 14 }}>{it.type}</b>
                <span className={it.keep === "public" ? "bd ok" : "bd"}>
                  {it.keep === "public" ? "Public" : "Private"}
                </span>
              </div>
              {it.title && (
                <div className="dh-sm dh-mute">
                  {it.title}
                  {it.chosen ? " · chosen" : ""}
                </div>
              )}
              {it.text && (
                <div
                  className="dh-sm"
                  style={{
                    background: "var(--surf2)",
                    border: "1px solid var(--line)",
                    borderRadius: 8,
                    padding: 10,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {it.text}
                </div>
              )}
              {it.preview && String(it.mime).startsWith("audio") && (
                <audio controls preload="none" src={it.preview} style={{ width: "100%" }} />
              )}
              {it.preview && String(it.mime).startsWith("video") && (
                <video
                  controls
                  preload="none"
                  src={it.preview}
                  style={{ width: "100%", borderRadius: 8, maxHeight: 220 }}
                />
              )}
              {it.preview && String(it.mime).startsWith("image") && (
                <img
                  src={it.preview}
                  alt={it.type}
                  style={{ width: "100%", borderRadius: 8, maxHeight: 220, objectFit: "contain" }}
                />
              )}
              {it.task_id && (
                <Link className="dh-btn s" to={`/dashboard/tasks/${it.task_id}`}>
                  Change or delete
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
