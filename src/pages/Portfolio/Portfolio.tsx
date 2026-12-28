import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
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

/**
 * My portfolio: creative entries the worker chose to keep (private or
 * public). Employers see only the public ones, as watermarked previews, with
 * the type of work but never the brief or the brand.
 */
const box = { border: "1px solid var(--dh-line, rgba(0,0,0,0.1))", borderRadius: 12 };
const BADGE: Record<string, string> = {
  "Top creative": "5 or more entries chosen",
  "Chosen creative": "At least one entry chosen",
  "Rising talent": "Shortlisted 3 or more times",
};

export default function Portfolio() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState("");
  const list = useList<PortfolioItem>("worker.portfolio", data ? data.items : [], {
    filters: [
      { key: "type", label: "Kind of work", get: (it) => it.type },
      {
        key: "keep",
        label: "Visibility",
        options: [
          ["public", "Public"],
          ["private", "Private"],
        ],
        get: (it) => (it.keep === "public" ? "public" : "private"),
      },
      {
        key: "chosen",
        label: "Result",
        options: [
          ["yes", "Chosen"],
          ["no", "Not chosen"],
        ],
        get: (it) => (it.chosen ? "yes" : "no"),
      },
    ],
    views: true,
    defaultView: "grid",
  });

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
  return (
    <div className="py-4 px-3">
      <h1 className="h2 fw-bold mb-1" style={{ color: "var(--dh-red, #c62828)" }}>
        My portfolio
      </h1>
      <p className="text-muted">
        Your creative work: voice-overs, videos, photos, designs and writing you chose to keep.
        Employers see only what you make public, as watermarked previews, without the brief or
        brand name.
      </p>
      {error && (
        <div className="alert alert-danger small" role="alert">
          {error}
        </div>
      )}
      {!data && !error && <p>Loading…</p>}
      {s && (
        <div className="row g-3 mb-3">
          {(
            [
              ["Sent", s.entries],
              ["Shortlisted", s.shortlisted],
              ["Chosen", s.chosen],
            ] as Array<[string, number]>
          ).map(([l, v]) => (
            <div className="col-4" key={l}>
              <div className="card p-3 h-100" style={box}>
                <div
                  className="text-muted"
                  style={{ fontSize: 12, wordBreak: "normal", overflowWrap: "normal" }}
                >
                  {l}
                </div>
                <div className="fs-4 fw-bold">{v}</div>
              </div>
            </div>
          ))}
          <div className="col-12">
            {s.badge ? (
              <span className="badge bg-danger fs-6">★ {s.badge}</span>
            ) : (
              <span className="small text-muted">
                Badges: Rising talent (shortlisted 3 times), Chosen creative (1 chosen), Top
                creative (5 chosen).
              </span>
            )}
            {s.badge && <span className="small text-muted ms-2">{BADGE[s.badge]}</span>}
          </div>
        </div>
      )}
      {data && data.items.length === 0 && (
        <p className="text-muted">
          Nothing kept yet. After a creative brief closes, open it under{" "}
          <Link to="/dashboard/tasks">Tasks</Link> and choose “Keep privately” or “Show in my
          public portfolio”.
        </p>
      )}
      {data && data.items.length > 0 && <ListTools list={list} placeholder="Search your work" />}
      {data && data.items.length > 0 && list.active && !list.shown.length && (
        <p className="text-muted">
          Nothing matches.{" "}
          <button type="button" className="btn btn-link p-0 align-baseline" onClick={list.clear}>
            Clear search and filters
          </button>
        </p>
      )}
      {data &&
        data.items.length > 0 &&
        (list.view === "table" ? (
          <div className="card table-responsive" style={{ ...box, position: "relative" }}>
            <table className="table align-middle mb-0">
              <caption className="visually-hidden">Your kept work</caption>
              <thead>
                <tr>
                  <th scope="col">Work</th>
                  <th scope="col">Brief</th>
                  <th scope="col">Visibility</th>
                  <th scope="col">Result</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.shown.map((it) => (
                  <tr key={it.id}>
                    <td className="fw-semibold">
                      {it.type}
                      {it.preview && (
                        <div>
                          <a
                            className="small"
                            href={it.preview}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open file ↗
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="small">{it.title || "—"}</td>
                    <td>
                      <span
                        className={`badge ${it.keep === "public" ? "bg-success" : "bg-secondary"}`}
                      >
                        {it.keep === "public" ? "Public" : "Private"}
                      </span>
                    </td>
                    <td className="small">{it.chosen ? "Chosen" : "Not chosen"}</td>
                    <td className="text-end">
                      {it.task_id && (
                        <Link className="small" to={`/dashboard/tasks/${it.task_id}`}>
                          Change or delete
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="row g-3 dh-portfolio-grid">
            {list.shown.map((it) => (
              <div className="col-md-6 col-lg-4" key={it.id}>
                <div className="card p-3 h-100 text-start" style={box}>
                  <div className="d-flex flex-row justify-content-between align-items-center gap-2 mb-2">
                    <b className="small">{it.type}</b>
                    <span
                      className={`badge ${it.keep === "public" ? "bg-success" : "bg-secondary"}`}
                      style={{ width: "auto", flex: "0 0 auto" }}
                    >
                      {it.keep === "public" ? "Public" : "Private"}
                    </span>
                  </div>
                  {it.title && (
                    <div className="small text-muted mb-2">
                      {it.title}
                      {it.chosen ? " · chosen" : ""}
                    </div>
                  )}
                  {it.text && (
                    <div
                      className="small p-2"
                      style={{
                        background: "rgba(128,128,128,0.12)",
                        borderRadius: 8,
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {it.text}
                    </div>
                  )}
                  {it.preview && String(it.mime).startsWith("audio") && (
                    <audio controls preload="none" src={it.preview} className="w-100" />
                  )}
                  {it.preview && String(it.mime).startsWith("video") && (
                    <video
                      controls
                      preload="none"
                      src={it.preview}
                      className="w-100 rounded"
                      style={{ maxHeight: 220 }}
                    />
                  )}
                  {it.preview && String(it.mime).startsWith("image") && (
                    <img
                      src={it.preview}
                      alt={it.type}
                      className="img-fluid rounded"
                      style={{ maxHeight: 220, objectFit: "contain" }}
                    />
                  )}
                  {it.task_id && (
                    <Link
                      className="small mt-2 d-inline-block"
                      to={`/dashboard/tasks/${it.task_id}`}
                    >
                      Change or delete
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
