import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import { uploadFile } from "../services/services";
import ScreeningGate from "./Screening/ScreeningGate";

const STATUS: Record<string, [string, string]> = {
  pending: ["Waiting for review", "#b26a00"],
  approved: ["Approved, paid", "#1b7f3b"],
  rejected: ["Rejected", "#c62828"],
  resubmit: ["Sent back: fix it", "#6b3fa0"],
  "not sent": ["Started, not sent", "#666"],
};
const naira = (n: any) => `₦${Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
const blank = (fields: any[]) => Object.fromEntries(fields.map((f) => [f.key, f.type === "check" ? false : ""]));
const err = (e: any, d: string) => e?.response?.data?.message || d;

function EntryFields({
  fields,
  value,
  onChange,
  idp,
  uploading,
  onFile,
}: {
  fields: any[];
  value: Record<string, any>;
  onChange: (v: Record<string, any>) => void;
  idp: string;
  uploading: string | null;
  onFile: (key: string, file?: File) => void;
}) {
  return (
    <div className="row g-2">
      {fields.map((f) => {
        const id = `${idp}-${f.key}`;
        const v = value[f.key];
        const lab = (
          <label className="form-label small fw-semibold mb-1" htmlFor={id}>
            {f.label}
            {f.required ? "" : " (optional)"}
          </label>
        );
        if (f.type === "shot") {
          return (
            <div className="col-12 col-md-6" key={f.key}>
              {lab}
              <input
                id={id}
                type="file"
                accept="image/*"
                className="form-control"
                onChange={(e) => onFile(f.key, e.target.files?.[0])}
              />
              {uploading === f.key && <div className="small text-muted">Uploading…</div>}
              {v && uploading !== f.key && (
                <div className="small text-success">
                  Screenshot added.{" "}
                  <a href={v} target="_blank" rel="noopener noreferrer">
                    View
                  </a>
                </div>
              )}
            </div>
          );
        }
        if (f.type === "check") {
          return (
            <div className="col-12" key={f.key}>
              <div className="form-check">
                <input
                  id={id}
                  type="checkbox"
                  className="form-check-input"
                  checked={Boolean(v)}
                  onChange={(e) => onChange({ ...value, [f.key]: e.target.checked })}
                />
                <label className="form-check-label small" htmlFor={id}>
                  {f.label}
                </label>
              </div>
            </div>
          );
        }
        if (f.type === "choice") {
          return (
            <div className="col-12 col-md-6" key={f.key}>
              {lab}
              <select
                id={id}
                className="form-select"
                value={v || ""}
                onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
              >
                <option value="">Choose…</option>
                {(f.options || []).map((o: string) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </div>
          );
        }
        return (
          <div className="col-12 col-md-6" key={f.key}>
            {lab}
            <input
              id={id}
              className="form-control"
              value={v || ""}
              inputMode={f.type === "last4" ? "numeric" : undefined}
              maxLength={f.type === "last4" ? 12 : 300}
              placeholder={f.type === "last4" ? "4 digits" : f.type === "link" ? "https://" : ""}
              onChange={(e) =>
                onChange({
                  ...value,
                  [f.key]: f.type === "last4" ? e.target.value.replace(/\D/g, "").slice(0, 4) : e.target.value,
                })
              }
            />
          </div>
        );
      })}
    </div>
  );
}

export default function SpecialEntries({
  task,
  notify,
}: {
  task: any;
  notify?: (msg: string, kind?: string) => void;
}) {
  const [info, setInfo] = useState<any>(null);
  const [rows, setRows] = useState<Record<string, any>[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [fix, setFix] = useState<any>(null);
  const [filter, setFilter] = useState("all");

  const load = useCallback(
    () =>
      api
        .get(`/tasks/${task._id}/entries/me`)
        .then((r) => {
          const d = r.data?.data;
          setInfo(d);
          setRows((cur) => (cur.length ? cur : [blank(d.settings.entry_fields)]));
        })
        .catch((e) => setInfo({ error: err(e, "Couldn't load your entries.") })),
    [task._id],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (!info) return <p className="text-muted small">Loading your entries…</p>;
  if (info.error) return <div className="alert alert-warning small">{info.error}</div>;

  const fields: any[] = info.settings.entry_fields;
  const limit: number = info.can_send;
  const filled = (v: Record<string, any>) =>
    fields.every((f) => !f.required || (f.type === "check" ? v[f.key] : String(v[f.key] || "").trim()));
  const ready = rows.filter(filled);
  const say = (m: string, kind = "success") => (notify ? notify(m, kind) : window.alert(m));

  const upload = async (setter: (i: any, key: string, src: string) => void, i: any, key: string, file?: File) => {
    if (!file) return;
    setUploading(`${i}:${key}`);
    try {
      const r = await uploadFile(file);
      const src = r.data?.data?.[0]?.src;
      if (!src) throw new Error("Upload failed. Try again.");
      setter(i, key, src);
    } catch (e: any) {
      say(err(e, e.message || "Upload failed. Try again."), "error");
    } finally {
      setUploading(null);
    }
  };
  const setRowVal = (i: number, key: string, v: any) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, [key]: v } : r)));

  const send = async () => {
    if (!rows.length || rows.some((r) => !filled(r))) {
      say("Fill every required field in each entry, or remove the empty ones.", "error");
      return;
    }
    setBusy(true);
    try {
      const r = await api.post(`/tasks/${task._id}/entries`, { entries: rows.map((values) => ({ values })) });
      const d = r.data?.data || {};
      say(r.data?.message || `${d.sent} entries sent.`, d.failed?.length ? "warning" : "success");
      setRows([blank(fields)]);
      await load();
    } catch (e: any) {
      say(err(e, "Couldn't send your entries."), "error");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!fix || !filled(fix.values)) {
      say("Fill every required field.", "error");
      return;
    }
    setBusy(true);
    try {
      await api.patch(`/task-proof/${fix.id}`, { src: fix.values });
      say("Entry sent again for review.");
      setFix(null);
      await load();
    } catch (e: any) {
      say(err(e, "Couldn't send it again."), "error");
    } finally {
      setBusy(false);
    }
  };

  const t = info.totals;
  const shown = info.entries.filter((e: any) => filter === "all" || e.status === filter);

  return (
    <div className="mb-4 mt-4">
      <h2 className="h5 fw-bold mb-1">Your entries</h2>
      <p className="small text-muted mb-2">
        This is a Special Task: do it as many times as you can and report each time with this same DailyHustle account.
        Add several entries and send them together, then come back and send more. Each entry is checked and paid on its own ({naira(task.reward?.amount_per_worker)} each).
        {info.settings.max_per_worker > 0 ? ` Up to ${info.settings.max_per_worker} entries in all.` : ""}
        {info.settings.max_per_day > 0 ? ` Up to ${info.settings.max_per_day} a day.` : ""}
      </p>
      {info.settings.note && <div className="alert alert-light border small py-2">{info.settings.note}</div>}
      <div className="d-flex flex-wrap gap-3 small mb-3" role="status">
        <span><b>{t.sent}</b> sent</span>
        <span style={{ color: STATUS.approved[1] }}><b>{t.approved}</b> approved</span>
        <span style={{ color: STATUS.pending[1] }}><b>{t.waiting}</b> waiting</span>
        {t.resubmit > 0 && <span style={{ color: STATUS.resubmit[1] }}><b>{t.resubmit}</b> to fix</span>}
        {t.rejected > 0 && <span style={{ color: STATUS.rejected[1] }}><b>{t.rejected}</b> rejected</span>}
        <span>Earned <b>{naira(t.earned)}</b></span>
      </div>

      <ScreeningGate taskId={task._id}>
        <div className="card shadow-sm mb-3">
          <div className="card-body">
            <h3 className="h6 fw-bold mb-2">Add entries ({rows.length} of up to {limit})</h3>
            {limit < 1 && (
              <div className="alert alert-secondary small py-2 mb-2">
                You can&apos;t send more entries right now: the task is full or you&apos;ve reached your limit.
              </div>
            )}
            {rows.map((r, i) => (
              <div key={i} className="border rounded-3 p-2 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-semibold">Entry {i + 1}{filled(r) ? " ✓" : ""}</span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      aria-label={`Remove entry ${i + 1}`}
                      onClick={() => setRows(rows.filter((_, k) => k !== i))}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <EntryFields
                  fields={fields}
                  value={r}
                  idp={`se-${i}`}
                  uploading={uploading && uploading.startsWith(`${i}:`) ? uploading.split(":")[1] : null}
                  onChange={(v) => setRows(rows.map((x, k) => (k === i ? v : x)))}
                  onFile={(key, file) => upload(setRowVal, i, key, file)}
                />
              </div>
            ))}
            <div className="d-flex flex-wrap gap-2 align-items-center">
              {rows.length < limit && (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => setRows([...rows, blank(fields)])}
                >
                  + Add another entry
                </button>
              )}
              <button
                type="button"
                className="btn btn-danger fw-bold"
                disabled={busy || limit < 1 || !rows.length || Boolean(uploading)}
                onClick={send}
              >
                {busy ? "Sending…" : `Send ${rows.length} ${rows.length === 1 ? "entry" : "entries"}`}
              </button>
              <span className="small text-muted">{ready.length} of {rows.length} ready</span>
            </div>
          </div>
        </div>
      </ScreeningGate>

      {fix && (
        <div className="card border-warning mb-3">
          <div className="card-body">
            <h3 className="h6 fw-bold mb-1">Fix entry #{fix.entry_no}</h3>
            {fix.reason && <p className="small mb-2">Why it was sent back: {fix.reason}</p>}
            <EntryFields
              fields={fields}
              value={fix.values}
              idp="se-fix"
              uploading={uploading && uploading.startsWith("fix:") ? uploading.split(":")[1] : null}
              onChange={(v) => setFix({ ...fix, values: v })}
              onFile={(key, file) =>
                upload((_, k, src) => setFix((f: any) => ({ ...f, values: { ...f.values, [k]: src } })), "fix", key, file)
              }
            />
            <div className="d-flex gap-2 mt-2">
              <button type="button" className="btn btn-danger btn-sm" disabled={busy || Boolean(uploading)} onClick={resend}>
                Send it again
              </button>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setFix(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <h3 className="h6 fw-bold mb-0">Sent so far</h3>
        <select
          className="form-select form-select-sm"
          style={{ width: "auto" }}
          aria-label="Show entries"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All</option>
          <option value="pending">Waiting</option>
          <option value="approved">Approved</option>
          <option value="resubmit">To fix</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {!shown.length && <p className="small text-muted">No entries here yet.</p>}
      <ul className="list-unstyled mb-0">
        {shown.map((e: any) => (
          <li key={e.id} className="border rounded-3 p-2 mb-2 small">
            <div className="d-flex justify-content-between flex-wrap gap-2">
              <span>
                <b>#{e.entry_no || "—"}</b>{" "}
                {fields.filter((f) => f.type !== "shot" && f.type !== "check").map((f) => e.values[f.key]).filter(Boolean).join(" · ")}
              </span>
              <span style={{ color: (STATUS[e.status] || [])[1], fontWeight: 600 }}>
                {(STATUS[e.status] || [e.status])[0]}
              </span>
            </div>
            <div className="text-muted">
              Sent {new Date(e.sent_at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              {e.batch_id ? ` · submission ${e.batch_id}` : ""}
            </div>
            {e.reason && <div>Reason: {e.reason}</div>}
            {e.status === "resubmit" && (
              <button
                type="button"
                className="btn btn-sm btn-outline-danger mt-1"
                onClick={() => setFix({ id: e.id, entry_no: e.entry_no, reason: e.reason, values: { ...blank(fields), ...e.values } })}
              >
                Fix and send again
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
