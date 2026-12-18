import React, { useState } from "react";
import { Modal } from "react-bootstrap";
import { toast } from "react-toastify";
import { appealRejection } from "../../services/services";

/**
 * Shown on rejected work: the employer's reason, and a way to ask DailyHustle
 * staff to look again (once, within 7 days).
 */
export default function AppealButton({ proofId, reason, status }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState(status || "none");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try { await appealRejection(proofId, text.trim()); setState("open"); setOpen(false); toast.success("Appeal sent. DailyHustle staff will look at it."); }
    catch (e) { toast.error(e?.response?.data?.message || "Couldn't send the appeal."); }
    finally { setBusy(false); }
  };
  const label = { open: "Appeal under review", upheld: "Appeal: rejection stands", overturned: "Appeal won: paid" }[state];
  return (
    <div className="small mt-2 text-start">
      {reason && <div className="text-muted mb-1"><strong>Reason:</strong> {reason}</div>}
      {label ? <span className={`badge ${state === "overturned" ? "text-bg-success" : state === "open" ? "text-bg-warning" : "text-bg-secondary"}`}>{label}</span>
        : proofId && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setOpen(true)}>Appeal</button>}
      <Modal show={open} onHide={() => setOpen(false)} centered>
        <Modal.Header closeButton><Modal.Title className="h6">Appeal this rejection</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="small text-muted">DailyHustle staff will check your proof against the task steps. If you were right, you get paid. You can appeal once, within 7 days.</p>
          <label className="form-label small fw-semibold" htmlFor="appeal-text">Why was the rejection wrong?</label>
          <textarea id="appeal-text" className="form-control" rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. My screenshot shows I followed the page at 10:42." />
          <div className="form-text">{Math.max(0, 15 - text.trim().length) ? `${15 - text.trim().length} more characters` : "Ready to send"}</div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-danger fw-bold" disabled={busy || text.trim().length < 15} onClick={send}>{busy ? "Sending…" : "Send appeal"}</button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
