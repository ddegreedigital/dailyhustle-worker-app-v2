import React, { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import { ask } from "../../utils/dialog";

/**
 * A UGC campaign, for creators: read the brief, apply with a pitch, and if
 * you're hired, work through the steps: get the product, send your concept,
 * your draft (and a revision if asked), then the final files. You're paid
 * when the employer accepts. Rules match the backend (src/utils/ugc.js).
 */
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", Number(n) % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {})}`;
const errText = (e, d) => e?.response?.data?.message || d;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "");
const STYLE = { testimonial: "Testimonial", unboxing: "Unboxing", how_to: "How to use it", demo: "Product demo", problem_solution: "Problem and solution", before_after: "Before and after", day_in_life: "A day with the product", review: "Honest review", lifestyle: "Lifestyle photos", flat_lay: "Flat lay or product shots" };
const USES = { organic: "the employer's own pages and website", paid_ads: "the employer's pages, website and paid ads" };
const TERMS = { "3_months": "3 months", "6_months": "6 months", "12_months": "12 months", perpetual: "forever" };
const WHERE = { nigeria: "Nigeria", africa: "Africa", worldwide: "worldwide" };
const HANDLING = { none: "No product needed: it's an app, website or service you can try.", owned: "Only for people who already use this product.", ship: "The employer sends you the product after hiring you.", reimburse: "You buy the product and are paid back, with a receipt." };
// Where each status sits in the creator's steps (utils/ugc.js STEPS).
const STEP_OF = { applied: 0, declined: 0, expired: 0, withdrawn: 0, hired: 1, awaiting_product: 2, concept: 3, concept_review: 3, drafting: 4, draft_review: 4, revising: 5, final: 6, final_review: 6, accepted: 7, dispute: 6, resolved: 7, cancelled: 1, released: 1 };
const TIPS = ["Film in daylight, facing a window, phone steady and upright unless the brief says otherwise.", "Show the product clearly and say the key messages in your own words.", "Only you, or people who have agreed, on camera. No other brands, no music you don't own.", "Be honest: say what you really think. If you post it, label it #ad or “Paid partnership”."];

export default function UgcJob({ task, notify }) {
  const b = task.ugc || {};
  const pay = task.reward?.amount_per_worker || 0;
  const [data, setData] = useState(null);
  const [f, setF] = useState({ pitch: "", portfolio: "", honest: false, rights: false, deadline: false, disclose: false, address: "", phone: "", amount: "", concept: "", note: "", caption: "", raw_link: "", post_link: "" });
  const [files, setFiles] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const say = (m, t) => notify?.(m, t);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const load = useCallback(() => api.get(`/tasks/${task._id}/ugc/mine`).then((r) => {
    const d = r.data?.data;
    setData(d);
    if (d?.job?.concept?.text) {
      setF((p) => (p.concept ? p : { ...p, concept: d.job.concept.text }));
    }
  }).catch(() => setData({ job: null, steps: [] })), [task._id]);
  useEffect(() => { load(); }, [load]);

  const send = async (path: string, body: Record<string, unknown> | FormData, okMsg?: string, multipart?: boolean) => {
    setBusy(true);
    try {
      const r = multipart ? await api.post(`/tasks/${task._id}/ugc/${path}`, body, { headers: { "Content-Type": "multipart/form-data" } }) : await api.post(`/tasks/${task._id}/ugc/${path}`, body);
      say(okMsg || r.data?.message || "Done.", "success");
      setFiles([]); setReceipt(null);
      await load();
    } catch (e) { say(errText(e, "That didn't work. Try again."), "error"); } finally { setBusy(false); }
  };
  const withFiles = (extra) => {
    const fd = new FormData();
    files.forEach((x) => fd.append("files", x));
    Object.entries(extra).forEach(([k, v]) => fd.append(k, v != null ? String(v) : ""));
    return fd;
  };

  const job = data?.job;
  const steps = data?.steps || [];
  const step = job ? STEP_OF[job.status] ?? 0 : -1;
  const hasVideo = b.format !== "photo";
  const accept = b.format === "video" ? "video/*" : b.format === "photo" ? "image/*" : "video/*,image/*";
  const need = b.format === "video" ? "1 video" : b.format === "photo" ? `${b.photos} photo${b.photos === 1 ? "" : "s"}` : `1 video and ${b.photos} photo${b.photos === 1 ? "" : "s"}`;
  const filePicker = (
    <div className="mb-2">
      <label className="form-label small fw-semibold" htmlFor="ugc-files">Your files ({need})</label>
      <input id="ugc-files" type="file" className="form-control" accept={accept} multiple={b.format !== "video"} onChange={(e) => setFiles(Array.from(e.target.files || []))} />
      <div className="form-text">{hasVideo ? `Video up to ${b.seconds} seconds, ${b.ratio}. ` : `${b.ratio}. `}The employer sees a watermarked copy until they accept and pay.</div>
      {files.length > 0 && <div className="small mt-1">{files.length} file{files.length === 1 ? "" : "s"} chosen: {files.map((x) => x.name).join(", ")}</div>}
    </div>
  );

  return (
    <div>
      <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
        <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
          <div><span className="badge text-bg-danger me-1">UGC</span><span className="small text-muted">{STYLE[b.style] || "UGC"} · {b.format === "video" ? `video up to ${b.seconds}s` : b.format === "photo" ? `${b.photos} photos` : `video + ${b.photos} photos`} · {b.ratio}</span></div>
          <b className="text-danger">{naira(pay)}</b>
        </div>
        <h2 className="h6 fw-bold mb-1">{b.product?.name}</h2>
        {b.product?.about && <p className="small mb-1">{b.product.about}</p>}
        <p className="small mb-2" style={{ whiteSpace: "pre-wrap" }}>{b.brief}</p>
        <div className="small mb-1"><b>Key messages:</b></div>
        <ul className="small mb-2">{(b.messages || []).map((m) => <li key={m}>{m}</li>)}</ul>
        {b.must_show && <div className="small"><b>Must show:</b> {b.must_show}</div>}
        {b.must_avoid && <div className="small"><b>Avoid:</b> {b.must_avoid}</div>}
        {b.script && <details className="small mt-1"><summary>{b.script_mode === "script" ? "Script to read" : "Talking points"}</summary><div className="mt-1" style={{ whiteSpace: "pre-wrap" }}>{b.script}</div></details>}
        {(b.references || []).length > 0 && <div className="small mt-1">Examples the employer likes: {b.references.map((r, i) => <a key={r} href={r} target="_blank" rel="noopener noreferrer nofollow" className="me-2">Example {i + 1}</a>)}</div>}
        <hr className="my-2" />
        <div className="small"><b>Product:</b> {HANDLING[b.handling]}{b.handling === "reimburse" ? ` Up to ${naira(b.reimburse_cap)}.` : ""}</div>
        <div className="small"><b>Licence you'd give:</b> {USES[b.rights?.use]}, {WHERE[b.rights?.territory]}, for {TERMS[b.rights?.term]}{b.raw_footage ? ", plus your raw footage" : ""}.</div>
        {b.creator_post && <div className="small"><b>Also:</b> post it on your own account, labelled as an ad.</div>}
        <div className="small"><b>Time:</b> {b.deliver_days} days to deliver once you have what you need · {b.revisions} revision{b.revisions === 1 ? "" : "s"} included</div>
        {(b.requirements?.languages?.length > 0 || b.requirements?.location || b.requirements?.niche) && <div className="small"><b>Looking for:</b> {[b.requirements.languages?.join(", "), b.requirements.location, b.requirements.niche].filter(Boolean).join(" · ")}{b.requirements.on_camera === false ? " · faceless or hands-only is fine" : ""}</div>}
      </div>

      {steps.length > 0 && (
        <ol className="list-unstyled d-flex flex-wrap gap-1 mb-3" aria-label="Your steps">
          {steps.map((s, i) => <li key={s} className={`badge rounded-pill fw-normal ${i < step ? "text-bg-success" : i === step ? "text-bg-danger" : "text-bg-light border"}`} aria-current={i === step ? "step" : undefined}>{i < step ? "✓ " : `${i + 1}. `}{s}</li>)}
        </ol>
      )}

      {data && job && (
        <div className={`alert ${["accepted", "resolved"].includes(job.status) ? "alert-success" : ["declined", "expired", "cancelled", "released", "withdrawn"].includes(job.status) ? "alert-secondary" : job.late ? "alert-warning" : "alert-info"} py-2 small`}>
          <b>{job.next}</b>{job.due_at && !["accepted", "resolved", "final_review"].includes(job.status) ? ` Deadline: ${day(job.due_at)}.` : ""}{job.late ? " Your deadline has passed; deliver as soon as you can." : ""}
          {job.decline_note && <div className="mt-1">Employer's note: {job.decline_note}</div>}
          {job.end_note && <div className="mt-1">Reason: {job.end_note}</div>}
          {job.paid > 0 && <div className="mt-1">Paid: {naira(job.paid)}{job.product?.reimbursed ? ` + ${naira(job.product.reimbursed)} for the product` : ""}.</div>}
          {job.licence?.text && <div className="mt-1">You licensed this work: {job.licence.text}.</div>}
        </div>
      )}

      {data && !job && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">Apply for this job</h3>
          <label className="form-label small" htmlFor="ugc-pitch">Why are you right for it? (a few sentences)</label>
          <textarea id="ugc-pitch" className="form-control mb-2" rows={3} maxLength={600} value={f.pitch} onChange={set("pitch")} placeholder="I make bright, honest food videos for a Lagos audience and I already love mango juice." />
          <label className="form-label small" htmlFor="ugc-pf">Links to your past photos or videos (one per line, up to 3){b.requirements?.portfolio !== false ? "" : " (optional)"}</label>
          <textarea id="ugc-pf" className="form-control mb-2" rows={2} value={f.portfolio} onChange={set("portfolio")} placeholder="https://www.tiktok.com/@you/video/…" />
          {[["honest", "I'll give my honest view of the product."], ["rights", `If I'm paid, I license the final work for ${USES[b.rights?.use]}, ${WHERE[b.rights?.territory]}, for ${TERMS[b.rights?.term]}.`], ["deadline", `I can deliver within ${b.deliver_days} days of getting what I need.`], ...(b.creator_post ? [["disclose", "I'll label my post as an ad (#ad or “Paid partnership”)."]] : [])].map(([k, l]) => (
            <div className="form-check" key={k}><input id={`ugc-${k}`} type="checkbox" className="form-check-input" checked={f[k]} onChange={set(k)} /><label className="form-check-label small" htmlFor={`ugc-${k}`}>{l}</label></div>
          ))}
          <button type="button" className="btn btn-danger mt-2" disabled={busy} onClick={() => send("apply", { pitch: f.pitch, portfolio: f.portfolio.split("\n").map((x) => x.trim()).filter(Boolean), consent: { honest: f.honest, rights: f.rights, deadline: f.deadline, disclose: f.disclose } }, "Application sent. You'll hear if you're hired.")}>{busy ? "Sending…" : "Apply"}</button>
          <p className="small text-muted mt-2 mb-0">Applying is free. You're paid {naira(pay)} only if you're hired and the employer accepts your final files. If they cancel after hiring you, you keep a kill fee.</p>
        </div>
      )}

      {job?.status === "awaiting_product" && b.handling === "ship" && !job.product?.address && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">Where should the product go?</h3>
          <label className="form-label small" htmlFor="ugc-addr">Delivery address</label>
          <textarea id="ugc-addr" className="form-control mb-2" rows={2} maxLength={300} value={f.address} onChange={set("address")} placeholder="House number, street, area, city, state" />
          <label className="form-label small" htmlFor="ugc-ph">Phone for the courier (optional)</label>
          <input id="ugc-ph" className="form-control mb-2" inputMode="tel" value={f.phone} onChange={set("phone")} />
          <p className="small text-muted">Only this employer sees it, only while they need it. It's deleted 30 days after the job ends.</p>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => send("address", { address: f.address, phone: f.phone }, "Address saved. The employer will send the product.")}>Save address</button>
        </div>
      )}
      {job?.status === "awaiting_product" && b.handling === "ship" && job.product?.shipped_at && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <p className="small mb-2">Sent on {day(job.product.shipped_at)}{job.product.tracking ? ` · ${job.product.tracking}` : ""}. Your {b.deliver_days} days start when it arrives.</p>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => send("received", {})}>It's arrived</button>
        </div>
      )}
      {job?.status === "awaiting_product" && b.handling === "reimburse" && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">Buy the product and upload your receipt</h3>
          <label className="form-label small" htmlFor="ugc-amt">What you paid (₦)</label>
          <input id="ugc-amt" className="form-control mb-2" inputMode="numeric" value={f.amount} onChange={set("amount")} />
          <label className="form-label small" htmlFor="ugc-rc">Receipt (photo or PDF)</label>
          <input id="ugc-rc" type="file" className="form-control mb-2" accept="image/*,application/pdf" onChange={(e) => setReceipt(e.target.files?.[0] || null)} />
          <p className="small text-muted">Up to {naira(b.reimburse_cap)} is paid back with your pay when your work is accepted.</p>
          <button type="button" className="btn btn-danger" disabled={busy || !receipt} onClick={() => { const fd = new FormData(); fd.append("file", receipt); fd.append("amount", f.amount); send("receipt", fd, "Receipt saved. Your delivery time has started.", true); }}>Send receipt</button>
        </div>
      )}

      {job?.status === "concept" && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">Your concept</h3>
          {job.concept?.decision === "changes" && <div className="alert alert-warning py-2 small">Employer's notes: {job.concept.note}</div>}
          <label className="form-label small" htmlFor="ugc-con">Your hook, what you'll show and how you'll get the key messages across</label>
          <textarea id="ugc-con" className="form-control mb-2" rows={4} maxLength={1500} value={f.concept} onChange={set("concept")} placeholder={"Hook: “I stopped buying sugary drinks…”\nThen: close-up of the pack, I pour a glass, first sip, honest reaction.\nMessages: no added sugar; Nigerian mangoes."} />
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => send("concept", { text: f.concept }, "Concept sent.")}>Send concept</button>
        </div>
      )}

      {(job?.status === "drafting" || job?.status === "revising") && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">{job.status === "revising" ? "Send your revised draft" : "Send your draft"}</h3>
          {job.status === "revising" && job.draft?.feedback && <div className="alert alert-warning py-2 small">What to change: {job.draft.feedback}</div>}
          {job.concept?.note && job.status === "drafting" && <div className="small text-muted mb-2">Note on your concept: {job.concept.note}</div>}
          <ul className="small mb-2">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
          {filePicker}
          <label className="form-label small" htmlFor="ugc-note">Note for the employer (optional)</label>
          <input id="ugc-note" className="form-control mb-2" maxLength={500} value={f.note} onChange={set("note")} />
          <button type="button" className="btn btn-danger" disabled={busy || !files.length} onClick={() => send("draft", withFiles({ note: f.note }), "Draft sent.", true)}>{busy ? "Uploading…" : "Send draft"}</button>
        </div>
      )}

      {job?.status === "final" && (
        <div className="card p-3 mb-3" style={{ border: "none", borderRadius: 12 }}>
          <h3 className="h6 fw-bold">Send the final files</h3>
          {job.draft?.feedback && <div className="small text-muted mb-2">Note on your draft: {job.draft.feedback}</div>}
          {filePicker}
          <label className="form-label small" htmlFor="ugc-cap">Suggested caption (optional)</label>
          <input id="ugc-cap" className="form-control mb-2" maxLength={1000} value={f.caption} onChange={set("caption")} />
          {b.raw_footage && <><label className="form-label small" htmlFor="ugc-raw">Link to your raw footage (Google Drive, Dropbox…)</label><input id="ugc-raw" className="form-control mb-2" inputMode="url" value={f.raw_link} onChange={set("raw_link")} placeholder="https://" /></>}
          {b.creator_post && <><label className="form-label small" htmlFor="ugc-post">Link to your post, labelled as an ad</label><input id="ugc-post" className="form-control mb-2" inputMode="url" value={f.post_link} onChange={set("post_link")} placeholder="https://" /></>}
          <button type="button" className="btn btn-danger" disabled={busy || !files.length} onClick={() => send("final", withFiles({ caption: f.caption, raw_link: f.raw_link, post_link: f.post_link }), "Final files sent.", true)}>{busy ? "Uploading…" : "Send final files"}</button>
          <p className="small text-muted mt-2 mb-0">If the employer doesn't answer within 3 days, your work is accepted and paid automatically.</p>
        </div>
      )}

      {job?.draft?.files?.length > 0 && ["draft_review", "final", "final_review"].includes(job.status) && (
        <details className="small mb-3"><summary>Your latest draft</summary>
          <div className="row g-2 mt-1">{job.draft.files.map((x, i) => <div className="col-6" key={i}>{String(x.mime).startsWith("video") ? <video src={x.preview} controls preload="none" className="w-100 rounded" /> : <img src={x.preview} alt={`Draft ${i + 1}`} className="img-fluid rounded" />}</div>)}</div>
        </details>
      )}

      {job && ["applied", "awaiting_product", "concept", "concept_review", "drafting", "draft_review", "revising", "final"].includes(job.status) && (
        <button type="button" className="btn btn-link btn-sm text-muted px-0" disabled={busy} onClick={async () => { if ((await ask(job.status === "applied" ? "Withdraw your application?" : "Withdraw from this job? You won't be paid for it."))) send("withdraw", {}, "Withdrawn."); }}>
          {job.status === "applied" ? "Withdraw my application" : "Withdraw from this job"}
        </button>
      )}
    </div>
  );
}
