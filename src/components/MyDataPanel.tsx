import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { downloadMyData, getMyDataRequests, makeDataRequest } from "../services/services";
import { ask } from "../utils/dialog";

const msg = (e, d) => e?.response?.data?.message || d;
const LABEL = { copy: "Copy of my data", deletion: "Delete my account", correction: "Correct my details", objection: "Object to a use of my data" };

/** NDPA rights: download a copy now; ask to delete, correct or object (answered within 30 days). */
export default function MyDataPanel() {
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => getMyDataRequests().then((r) => setRows(r.data?.data || [])).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  const download = async () => {
    setBusy(true);
    try {
      const r = await downloadMyData();
      const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = `dailyhustle-my-data-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(a.href);
      load();
    } catch (e) { toast.error(msg(e, "Couldn't prepare your data.")); } finally { setBusy(false); }
  };
  const send = async () => {
    if (kind === "deletion" && !(await ask("Delete your account? Your details are removed and you won't be able to log in. Payment records the law requires are kept. Withdraw or use your balance first."))) return;
    setBusy(true);
    try { await makeDataRequest(kind, details); toast.success("Request received. We'll answer within 30 days."); setKind(""); setDetails(""); load(); }
    catch (e) { toast.error(msg(e, "Couldn't send the request.")); } finally { setBusy(false); }
  };
  return (
    <div>
      <p className="small text-muted">Under the Nigeria Data Protection Act you can get a copy of your data, and ask us to correct it, stop a use of it, or delete your account.</p>
      <div className="d-flex gap-2 flex-wrap mb-2">
        <button type="button" className="btn btn-outline-danger" style={{ minHeight: 44 }} disabled={busy} onClick={download}><i className="bi bi-download me-1" aria-hidden="true" />Download my data</button>
        <select className="form-select" style={{ maxWidth: 260 }} aria-label="Make a request" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Make a request…</option><option value="correction">Correct my details</option><option value="objection">Object to a use of my data</option><option value="deletion">Delete my account</option>
        </select>
      </div>
      {kind && (<div className="mb-2">
        <label className="form-label small fw-semibold" htmlFor="dr-details">{kind === "deletion" ? "Anything we should know (optional)" : kind === "correction" ? "What's wrong and what it should say" : "Which use you object to, and why"}</label>
        <textarea id="dr-details" className="form-control mb-2" rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
        <button type="button" className={`btn ${kind === "deletion" ? "btn-danger" : "btn-outline-danger"} fw-bold`} disabled={busy} onClick={send}>{busy ? "Sending…" : "Send request"}</button>
      </div>)}
      {rows.filter((r) => r.kind !== "copy").length > 0 && (
        <ul className="list-unstyled small mb-0">{rows.filter((r) => r.kind !== "copy").map((r) => <li key={r._id} className="border-top py-2">{LABEL[r.kind]} · <b>{r.status === "open" ? `answer due by ${new Date(r.due_at).toLocaleDateString("en-NG")}` : r.status}</b>{r.response ? ` · ${r.response}` : ""}</li>)}</ul>
      )}
    </div>
  );
}
