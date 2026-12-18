import React, { useEffect, useState } from "react";
import api from "../services/api";

/**
 * Political jobs are hidden until the worker turns them on. Taking part
 * shows a political leaning, which is sensitive data under the NDPA, so it
 * is the worker's choice and nobody else sees it.
 */
export default function PoliticalConsent() {
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { api.get("/users/me/political-consent").then((r) => setOn(Boolean(r.data?.data?.on))).catch(() => setOn(false)); }, []);
  const toggle = async () => {
    setBusy(true); setMsg("");
    try { const r = await api.post("/users/me/political-consent", { on: !on }); setOn(Boolean(r.data?.data?.on)); setMsg(!on ? "Political jobs are on. You'll see them under Tasks." : "Political jobs are off."); }
    catch (e) { setMsg(e?.response?.data?.message || "Couldn't save. Try again."); } finally { setBusy(false); }
  };
  return (
    <div className="card p-3 mb-3">
      <h2 className="h6 fw-bold">Political jobs</h2>
      <p className="small mb-2">Paid work for verified parties, candidates and civic groups during election campaigns: sharing flyers and posts, polls, events. Off until you turn it on.</p>
      <ul className="small mb-2">
        <li>Nobody else, including employers, sees that you turned this on.</li>
        <li>Poll answers are shared only as totals.</li>
        <li>Never accept money for your vote or your voter card (PVC); that is a crime under the Electoral Act 2026.</li>
        <li>You can turn it off at any time.</li>
      </ul>
      {on === null ? <p className="small mb-0">Loading…</p> : (
        <div className="form-check form-switch">
          <input id="pol-consent" className="form-check-input" type="checkbox" role="switch" checked={on} disabled={busy} onChange={toggle} />
          <label className="form-check-label" htmlFor="pol-consent">{on ? "Show me political jobs" : "Political jobs are hidden"}</label>
        </div>
      )}
      {msg && <div className="small mt-2" role="status">{msg}</div>}
    </div>
  );
}
