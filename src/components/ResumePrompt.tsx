import { ago } from "../utils/drafts";
import type { DraftHandle } from "../hooks/useDraft";

export default function ResumePrompt({ draft, what = "form" }: { draft?: DraftHandle; what?: string }) {
  if (!draft || !draft.pending) return null;
  const d = draft.pending;
  return (
    <div
      role="status"
      className="alert d-flex flex-wrap align-items-center gap-2"
      style={{ background: "#fff4e5", border: "1px solid #f2c27b", color: "#5a3a00", borderRadius: 10 }}
    >
      <i className="bi bi-clock-history" aria-hidden="true" style={{ fontSize: "1.2rem" }} />
      <div style={{ flex: "1 1 240px", minWidth: 0 }}>
        <strong>Continue where you stopped?</strong>{" "}
        You have an unfinished {what}
        {d.title ? <> &ldquo;{d.title}&rdquo;</> : null}, saved {ago(d.updatedAt)}.
      </div>
      <button type="button" className="btn btn-danger" style={{ minHeight: 44 }} onClick={draft.resume}>
        Continue
      </button>
      <button type="button" className="btn btn-outline-secondary" style={{ minHeight: 44 }} onClick={draft.discard}>
        Discard and start again
      </button>
    </div>
  );
}

export function SavedNote({ draft }: { draft?: DraftHandle }) {
  if (!draft || !draft.savedAt || draft.pending) return null;
  return (
    <div className="small text-muted" role="status" aria-live="polite">
      <i className="bi bi-cloud-check me-1" aria-hidden="true" />
      Draft saved {ago(draft.savedAt)}. You can leave and continue later.
    </div>
  );
}
