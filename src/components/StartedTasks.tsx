import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { myTasks } from "../services/services";
import { discardDraft } from "../utils/drafts";
import { ask } from "../utils/dialog";
import type { ApiErrorShape } from "../types";

interface StartedProofRow {
  _id: string;
  submission_progress?: string;
  approval_status?: string;
  expires_at?: string;
  task?: {
    _id: string;
    title?: string;
    reward?: {
      currency?: string;
      amount_per_worker?: number;
    };
  };
}

/**
 * "Finish what you started": tasks this worker started but hasn't sent proof
 * for, with the time left. Continue opens the task where it stopped (any
 * proof text already typed comes back too); Give up frees the place for
 * other workers. Shown on the dashboard and the task list.
 */
const left = (iso?: string): string => {
  if (!iso) return "";
  const m = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (m <= 0) return "time is up";
  if (m < 60) return `${m} min left`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h ${m % 60} min left` : `${Math.round(h / 24)} days left`;
};

export default function StartedTasks() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<StartedProofRow[]>([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const load = () => {
    myTasks()
      .then((r) => {
        const raw = (r.data?.data?.data || []) as StartedProofRow[];
        const now = Date.now();
        setRows(
          raw.filter(
            (p) =>
              p.submission_progress === "STARTED" &&
              ["pending", "resubmit"].includes(String(p.approval_status || "")) &&
              (!p.expires_at || new Date(p.expires_at).getTime() > now) &&
              Boolean(p.task?._id)
          )
        );
      })
      .catch(() => setRows([]));
  };

  useEffect(() => {
    load();
  }, []);

  if (!rows.length) return null;

  const giveUp = async (p: StartedProofRow) => {
    const taskTitle = p.task?.title || "this task";
    if (
      !(await ask(
        `Give up "${taskTitle}"? Its place goes back to other workers. You can start it again later if places are left.`
      ))
    ) {
      return;
    }
    setBusy(p._id);
    setMsg("");
    try {
      await api.post(`/task-proof/users/${p._id}/give-up`);
      if (p.task?._id) {
        await discardDraft("proof", String(p.task._id));
      }
      setMsg("Task given up. Its place has gone back to other workers.");
      load();
    } catch (e: unknown) {
      const err = e as ApiErrorShape;
      setMsg(err.response?.data?.message || "Couldn't give it up. Try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="card mb-3" aria-labelledby="started-h" style={{ borderColor: "#f2c27b" }}>
      <div className="card-body">
        <h2 id="started-h" className="h6 fw-bold mb-1">
          <i className="bi bi-clock-history me-1" aria-hidden="true" />
          Finish what you started
        </h2>
        <p className="small text-muted mb-2">
          You started {rows.length === 1 ? "this task" : `these ${rows.length} tasks`} but
          haven&apos;t sent proof yet. Send it before the time runs out, or give it up so someone
          else can take the place.
        </p>
        <ul className="list-unstyled mb-0">
          {rows.map((p) => (
            <li
              key={p._id}
              className="d-flex flex-wrap align-items-center gap-2 py-2"
              style={{ borderTop: "1px solid var(--dh-line, #eee)" }}
            >
              <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                <div className="fw-semibold text-truncate">{p.task?.title}</div>
                <div className="small text-muted">
                  {p.task?.reward?.currency || "NGN"}{" "}
                  {Number(p.task?.reward?.amount_per_worker || 0).toLocaleString()}
                  {p.expires_at ? ` · ${left(p.expires_at)}` : ""}
                  {p.approval_status === "resubmit"
                    ? " · the employer asked you to send it again"
                    : ""}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ minHeight: 40 }}
                onClick={() => navigate(`/dashboard/tasks/${p.task?._id}`)}
              >
                Continue
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                style={{ minHeight: 40 }}
                disabled={busy === p._id}
                onClick={() => giveUp(p)}
              >
                {busy === p._id ? "Giving up…" : "Give up"}
              </button>
            </li>
          ))}
        </ul>
        {msg && (
          <div className="small mt-2" role="status">
            {msg}
          </div>
        )}
      </div>
    </section>
  );
}
