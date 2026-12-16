import React, { useEffect, useState } from "react";
import { getInsights } from "../../services/services";

const naira = (v) => "₦" + Number(v || 0).toLocaleString("en-NG", { maximumFractionDigits: 2 });

/** Earnings over time, by work type, and approval rate — all from the server. */
export default function Stats() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null); setError("");
    getInsights(days).then((r) => setData(r.data?.data)).catch((e) => setError(e?.response?.data?.message || "Couldn't load your stats."));
  }, [days]);
  const max = data ? Math.max(1, ...data.daily.map((d) => d.v)) : 1;
  return (
    <div className="py-4 px-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div><h2 className="fw-bold mb-1" style={{ color: "#c62828" }}>My stats</h2><p className="text-muted mb-0">What you earned and how your work is reviewed.</p></div>
        <select className="form-select" style={{ maxWidth: 160 }} aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[[7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {!data && !error && <p className="text-muted">Loading…</p>}
      {data && <>
        <div className="row g-3 mb-3">
          {[["Earned", naira(data.earned)], ["Approval rate", data.approval_rate === null ? "No reviews yet" : data.approval_rate + "%"], ["Tasks reviewed", data.reviewed]].map(([l, v]) => (
            <div className="col-12 col-md-4" key={l}><div className="card h-100 shadow-sm"><div className="card-body"><div className="small text-muted">{l}</div><div className="fs-4 fw-bold">{v}</div></div></div></div>
          ))}
        </div>
        {data.level && (
          <div className="card shadow-sm mb-3"><div className="card-body d-flex align-items-center gap-3 flex-wrap">
            <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white" style={{ width: 56, height: 56, background: { Gold: "#b8860b", Silver: "#7a7a7a", Bronze: "#a0522d" }[data.level.name] || "#c62828" }} aria-hidden="true"><i className="bi bi-award fs-4" /></div>
            <div className="flex-grow-1">
              <div className="small text-muted">Your level</div>
              <div className="fs-5 fw-bold">{data.level.name}</div>
              {data.level.next ? <div className="small text-muted">Next: {data.level.next.name} — {data.level.next.approved_needed > 0 ? `${data.level.next.approved_needed} more approved tasks and ` : ""}an approval rate of {data.level.next.rate_needed}% or more.</div>
                : <div className="small text-muted">Top level. Keep your approval rate at 90% or more to stay here.</div>}
            </div>
          </div></div>
        )}
        <div className="card shadow-sm mb-3"><div className="card-body">
          <h3 className="h6">Earnings by day</h3>
          {data.daily.length ? (
            <div className="d-flex align-items-end gap-1" style={{ height: 160 }} role="img" aria-label="Earnings by day">
              {data.daily.map((d) => <div key={d._id} title={`${d._id}: ${naira(d.v)}`} style={{ flex: 1, minWidth: 4, height: `${Math.max(4, (d.v / max) * 100)}%`, background: "#c62828", borderRadius: "4px 4px 0 0" }} />)}
            </div>
          ) : <p className="text-muted mb-0">No earnings in this period yet.</p>}
        </div></div>
        <div className="card shadow-sm"><div className="card-body">
          <h3 className="h6">By type of work</h3>
          {data.by_type.length ? (
            <div className="table-responsive"><table className="table table-sm mb-0"><thead><tr><th>Type</th><th className="text-end">Tasks</th><th className="text-end">Earned</th></tr></thead>
              <tbody>{data.by_type.map((b) => <tr key={b.category}><td>{b.category}</td><td className="text-end">{b.tasks}</td><td className="text-end">{naira(b.earned)}</td></tr>)}</tbody></table></div>
          ) : <p className="text-muted mb-0">Approved tasks will show here.</p>}
        </div></div>
      </>}
    </div>
  );
}
