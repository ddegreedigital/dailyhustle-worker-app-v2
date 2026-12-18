import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../../services/api";

// Tiny, safe Markdown: text is escaped first, then headings, lists, bold, links.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
const render = (md) => {
  const out = [];
  let list = null;
  for (const line of md.split("\n")) {
    const h = line.match(/^(#{1,3})\s+(.*)/);
    const li = line.match(/^\s*[-*]\s+(.*)/);
    if (li) { list = list || []; list.push(`<li>${inline(li[1])}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join("")}</ul>`); list = null; }
    if (h) out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`<ul>${list.join("")}</ul>`);
  return out.join("");
};

/** Public policy or terms page: the version currently published by DailyHustle. */
export default function LegalPage() {
  const { slug } = useParams();
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setDoc(null); setErr("");
    api.get(`/legal/${encodeURIComponent(slug)}`).then((r) => setDoc(r.data?.data)).catch(() => setErr("This document isn't available."));
  }, [slug]);
  return (
    <div className="container py-4" style={{ maxWidth: 820 }}>
      <Link to="/" className="small">← DailyHustle</Link>
      {err && <p className="mt-3 text-muted">{err}</p>}
      {!doc && !err && <p className="mt-3 text-muted">Loading…</p>}
      {doc && (<article className="mt-3">
        <h1 className="h3 fw-bold" style={{ color: "#c62828" }}>{doc.title}</h1>
        <p className="small text-muted">Version {doc.version}{doc.published_at ? ` · ${new Date(doc.published_at).toLocaleDateString("en-NG", { dateStyle: "long" })}` : ""}</p>
        <div className="legal-body" dangerouslySetInnerHTML={{ __html: render(doc.body || "") }} />
      </article>)}
    </div>
  );
}
