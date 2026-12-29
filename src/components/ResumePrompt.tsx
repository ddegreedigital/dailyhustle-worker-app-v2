import { ago } from "../utils/drafts";
import type { UseDraftReturn } from "../hooks/useDraft";

interface ResumePromptProps<T> {
  draft: UseDraftReturn<T> | null | undefined;
  what?: string;
}

/**
 * "You have an unfinished … Continue or Discard?" shown at the top of a form
 * when a saved draft exists. `what` names the thing ("campaign", "proof").
 */
export default function ResumePrompt<T>({ draft, what = "form" }: ResumePromptProps<T>) {
  if (!draft || !draft.pending) return null;
  const d = draft.pending;
  return (
    <div
      role="status"
      className="dh-resume-prompt alert d-flex flex-wrap align-items-center gap-2"
      style={{
        background: "#fff4e5",
        border: "1px solid #f2c27b",
        color: "#5a3a00",
        borderRadius: 10,
      }}
    >
      <i className="bi bi-clock-history" aria-hidden="true" style={{ fontSize: "1.2rem" }} />
      <div style={{ flex: "1 1 240px", minWidth: 0 }}>
        <strong>Continue where you stopped?</strong> You have an unfinished {what}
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

/** Small "Saved just now" note under a form that is being kept as a draft. */
export function SavedNote<T>({ draft }: { draft: UseDraftReturn<T> | null | undefined }) {
  if (!draft || !draft.savedAt || draft.pending) return null;
  return (
    <div className="small text-muted" role="status" aria-live="polite">
      <i className="bi bi-cloud-check me-1" aria-hidden="true" />
      Draft saved {ago(draft.savedAt)}. You can leave and continue later.
    </div>
  );
}
