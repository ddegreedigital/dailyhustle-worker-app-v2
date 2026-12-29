import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { listDrafts, discardDraft, ago, DraftRecord } from "../utils/drafts";

interface ResumeBannerProps {
  labels?: Record<string, string>;
}

/**
 * Shown once per visit after sign-in: the newest unfinished work, with
 * Continue (opens it where it stopped) or Discard. `labels` names each kind.
 */
export default function ResumeBanner({ labels = {} }: ResumeBannerProps) {
  const [d, setD] = useState<DraftRecord | null>(null);
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem("dh-resume-seen") === "1";
    } catch {
      return false;
    }
  });
  const loc = useLocation();
  const nav = useNavigate();

  useEffect(() => {
    if (hidden) return;
    let live = true;
    listDrafts().then((all) => {
      if (live) setD(all.find((x) => x.route && labels[x.kind]) || null);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);

  if (hidden || !d || !d.route || loc.pathname === d.route.split("?")[0]) return null;

  const close = () => {
    try {
      sessionStorage.setItem("dh-resume-seen", "1");
    } catch {
      /* blocked */
    }
    setHidden(true);
  };

  return (
    <div
      role="status"
      className="dh-resume-banner d-flex flex-wrap align-items-center gap-2 px-3 py-2"
      style={{
        background: "#fff4e5",
        borderBottom: "1px solid #f2c27b",
        color: "#5a3a00",
      }}
    >
      <i className="bi bi-clock-history" aria-hidden="true" />
      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
        <strong>Continue where you stopped:</strong> {labels[d.kind]}
        {d.title ? <> &ldquo;{d.title}&rdquo;</> : null}{" "}
        <span className="text-muted">· {ago(d.updatedAt)}</span>
      </div>
      <button
        type="button"
        className="btn btn-danger btn-sm"
        style={{ minHeight: 40 }}
        onClick={() => {
          close();
          nav(
            /[?&]resume=1/.test(d.route)
              ? d.route
              : `${d.route}${d.route.includes("?") ? "&" : "?"}resume=1`
          );
        }}
      >
        Continue
      </button>
      <button
        type="button"
        className="btn btn-outline-secondary btn-sm"
        style={{ minHeight: 40 }}
        onClick={async () => {
          close();
          await discardDraft(d.kind, d.key);
        }}
      >
        Discard
      </button>
      <button type="button" className="btn btn-link btn-sm text-muted" onClick={close}>
        Not now
      </button>
    </div>
  );
}
