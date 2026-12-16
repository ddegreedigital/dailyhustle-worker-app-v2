import React, { useState } from "react";

/** 1-5 stars with optional quick tags; calls onRate(stars, tags). Shows "Rated" after. */
export default function StarRating({ onRate, tags = [], label = "Rate" }) {
  const [stars, setStars] = useState(0);
  const [picked, setPicked] = useState([]);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (done) return <span className="small text-success"><i className="bi bi-check2 me-1" aria-hidden="true" />Rated</span>;
  const send = async () => { setBusy(true); try { await onRate(stars, picked); setDone(true); } catch { /* the caller shows the error */ } finally { setBusy(false); } };
  return (
    <span className="d-inline-flex flex-column gap-1">
      <span role="radiogroup" aria-label={label} className="d-inline-flex align-items-center">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="btn btn-link p-0 px-1" style={{ minWidth: 28, minHeight: 32, color: n <= stars ? "#f5a623" : "#bbb" }} onClick={() => setStars(n)}>
            <i className={`bi ${n <= stars ? "bi-star-fill" : "bi-star"}`} aria-hidden="true" />
          </button>
        ))}
        {stars > 0 && <button type="button" className="btn btn-sm btn-outline-danger ms-1" disabled={busy} onClick={send}>{busy ? "…" : "Send"}</button>}
      </span>
      {stars > 0 && tags.length > 0 && (
        <span className="d-flex flex-wrap gap-1">{tags.map((t) => <button key={t} type="button" aria-pressed={picked.includes(t)} className={`btn btn-sm ${picked.includes(t) ? "btn-danger" : "btn-light border"}`} style={{ fontSize: 12, padding: "2px 8px" }} onClick={() => setPicked(picked.includes(t) ? picked.filter((x) => x !== t) : [...picked, t].slice(-3))}>{t}</button>)}</span>
      )}
    </span>
  );
}
