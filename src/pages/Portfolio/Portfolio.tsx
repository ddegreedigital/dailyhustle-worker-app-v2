import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import SearchBox from "../../components/common/SearchBox";
import { searchList } from "../../utils/search";

/**
 * My portfolio: creative entries the worker chose to keep (private or
 * public). Employers see only the public ones, as watermarked previews, with
 * the type of work but never the brief or the brand.
 */
const box = { border: "1px solid rgba(0,0,0,0.1)", borderRadius: 12 };
const BADGE = { "Top creative": "5 or more entries chosen", "Chosen creative": "At least one entry chosen", "Rising talent": "Shortlisted 3 or more times" };

interface PortfolioItem {
  id: string;
  type?: string;
  keep?: string;
  title?: string;
  chosen?: boolean;
  text?: string;
  preview?: string;
  mime?: string;
  task_id?: string;
  [key: string]: unknown;
}

interface PortfolioStats {
  entries?: number;
  shortlisted?: number;
  chosen?: number;
  badge?: string;
  [key: string]: unknown;
}

interface PortfolioData {
  stats?: PortfolioStats;
  items: PortfolioItem[];
}

export default function Portfolio() {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    api.get("/tasks/creative/portfolio/me").then((r) => setData(r.data?.data)).catch((e) => setError(e?.response?.data?.message || "Couldn't load your portfolio."));
  }, []);
  const s = data?.stats;
  return (
    <div className="py-4 px-3">
      <h1 className="h2 fw-bold mb-1" style={{ color: "#c62828" }}>My portfolio</h1>
      <p className="text-muted">Your creative work: voice-overs, videos, photos, designs and writing you chose to keep. Employers see only what you make public, as watermarked previews, without the brief or brand name.</p>
      {error && <div className="alert alert-danger small" role="alert">{error}</div>}
      {!data && !error && <p>Loading…</p>}
      {s && (
        <div className="row g-3 mb-3">
          {[["Sent", s.entries], ["Shortlisted", s.shortlisted], ["Chosen", s.chosen]].map(([l, v]) => (
            <div className="col-4" key={l}><div className="p-3 h-100 bg-white" style={box}><div className="text-muted" style={{ fontSize: 12, wordBreak: "normal", overflowWrap: "normal" }}>{l}</div><div className="fs-4 fw-bold">{v}</div></div></div>
          ))}
          <div className="col-12">
            {s.badge ? <span className="badge bg-danger fs-6">★ {s.badge}</span> : <span className="small text-muted">Badges: Rising talent (shortlisted 3 times), Chosen creative (1 chosen), Top creative (5 chosen).</span>}
            {s.badge && <span className="small text-muted ms-2">{BADGE[s.badge]}</span>}
          </div>
        </div>
      )}
      {data && data.items.length === 0 && <p className="text-muted">Nothing kept yet. After a creative brief closes, open it under <Link to="/dashboard/tasks">Tasks</Link> and choose “Keep privately” or “Show in my public portfolio”.</p>}
      {data && data.items.length > 0 && (
        <SearchBox value={query} onChange={setQuery} placeholder="Search your work" count={searchList(data.items, query).length} total={data.items.length} />
      )}
      {data && data.items.length > 0 && query && !searchList(data.items, query).length && <p className="text-muted">Nothing matches “{query}”.</p>}
      {data && data.items.length > 0 && (
        <div className="row g-3">
          {searchList(data.items, query).map((it) => (
            <div className="col-md-6 col-lg-4" key={it.id}>
              <div className="p-3 h-100 bg-white text-start" style={box}>
                <div className="d-flex flex-row justify-content-between align-items-center gap-2 mb-2">
                  <b className="small">{it.type}</b>
                  <span className={`badge ${it.keep === "public" ? "bg-success" : "bg-secondary"}`} style={{ width: "auto", flex: "0 0 auto" }}>{it.keep === "public" ? "Public" : "Private"}</span>
                </div>
                {it.title && <div className="small text-muted mb-2">{it.title}{it.chosen ? " · chosen" : ""}</div>}
                {it.text && <div className="small p-2" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 8, whiteSpace: "pre-wrap" }}>{it.text}</div>}
                {it.preview && String(it.mime).startsWith("audio") && <audio controls preload="none" src={it.preview} className="w-100" />}
                {it.preview && String(it.mime).startsWith("video") && <video controls preload="none" src={it.preview} className="w-100 rounded" style={{ maxHeight: 220 }} />}
                {it.preview && String(it.mime).startsWith("image") && <img src={it.preview} alt={it.type} className="img-fluid rounded" style={{ maxHeight: 220, objectFit: "contain" }} />}
                {it.task_id && <Link className="small mt-2 d-inline-block" to={`/dashboard/tasks/${it.task_id}`}>Change or delete</Link>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
