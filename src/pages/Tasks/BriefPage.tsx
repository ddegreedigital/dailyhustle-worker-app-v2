import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import { ask } from "../../utils/dialog";

/**
 * A creative brief, for workers: read it, make your entry (record or upload
 * a voice-over, upload a video, photo or design, or write text), agree to the
 * terms and send it. You're paid only if the employer chooses your entry.
 * Rules match the backend (src/utils/creative.js).
 */
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG", Number(n) % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {})}`;
const errText = (e, d) => e?.response?.data?.message || d;
const day = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const MEDIA = { online: "online and social media", radio: "radio", tv: "TV", instore: "in-store and events", internal: "internal use only", podcast: "podcasts", phone: "phone menus" };
const TERMS = { "1_year": "1 year", "2_years": "2 years", perpetual: "forever" };
const KIND = {
  voice_over: { entry: "audio", accept: "audio/*", label: "voice-over", tips: ["Record in a quiet room, away from fans, traffic and echo.", "Hold the phone about a hand's width from your mouth.", "Read the script exactly as written, at the pace asked.", "No music or sound effects unless the brief asks for them."] },
  video_ad: { entry: "video", accept: "video/*", capture: "user", label: "video", tips: ["Film in good light, facing a window if you can.", "Hold the phone steady, upright unless the brief says otherwise.", "Up to 90 seconds. Speak clearly.", "Only you on camera, unless everyone shown has agreed."] },
  photo: { entry: "image", accept: "image/*", capture: "environment", label: "photo", tips: ["Use natural light and a clean background.", "Keep the product sharp and the whole frame tidy.", "No other brands' logos in the picture.", "Only people who have agreed to be photographed."] },
  design: { entry: "image", accept: "image/png,image/jpeg,image/webp", label: "design", tips: ["Export as PNG or JPG.", "Use only fonts, images and icons you have the right to use.", "Follow the sizes and colours in the brief.", "Original work only: no copied designs."] },
  writing: { entry: "text", label: "entry", tips: ["Original words only: never copy from the internet.", "Keep to the length the brief asks for.", "Check spelling and names carefully."] },
  translation: { entry: "text", label: "translation", tips: ["Translate the meaning, not word for word.", "Keep names, prices and numbers exactly as written.", "Use the spelling and accents the language normally uses."] },
};

export default function BriefPage({ task, notify }) {
  const c = task.creative || {};
  const K = KIND[c.kind] || KIND.writing;
  const likeness = c.kind === "voice_over" || c.kind === "video_ad";
  const [mine, setMine] = useState(null);
  const [file, setFile] = useState(null); // { blob, url, name, secs }
  const [text, setText] = useState("");
  const [consent, setConsent] = useState({ own_work: false, rights: false, not_ai: false, share: false });
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const rec = useRef(null);
  const started = useRef(0);

  const load = useCallback(() => api.get(`/tasks/${task._id}/creative/mine`).then((r) => setMine(r.data?.data)).catch(() => setMine({ open: false, reason: "Couldn't load this brief.", entry: null })), [task._id]);
  useEffect(() => { load(); }, [load]);

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true } });
      const mr = new MediaRecorder(stream);
      const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: (mr.mimeType || "audio/webm").split(";")[0] });
        setFile({ blob, url: URL.createObjectURL(blob), name: "voice-over.webm", secs: Math.round((Date.now() - started.current) / 100) / 10 });
      };
      rec.current = mr; started.current = Date.now(); mr.start(); setRecording(true);
      setTimeout(() => { if (mr.state === "recording") { mr.stop(); setRecording(false); } }, 180000);
    } catch { notify?.("Allow the microphone to record, or upload a recording instead.", "error"); }
  };
  const stopRec = () => { if (rec.current?.state === "recording") rec.current.stop(); setRecording(false); };
  const pickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile({ blob: f, url: URL.createObjectURL(f), name: f.name, secs: null });
  };

  const needed = ["own_work", "rights", ...(likeness ? ["not_ai", "share"] : [])];
  const ready = needed.every((k) => consent[k]) && (K.entry === "text" ? text.trim().length > 1 : Boolean(file));

  const send = async (path = "entry") => {
    setBusy(true);
    try {
      let body;
      if (K.entry === "text") body = path === "entry" ? { text, consent } : { text };
      else {
        body = new FormData();
        body.append("file", file.blob instanceof File ? file.blob : new File([file.blob], file.name, { type: file.blob.type }));
        if (path === "entry") body.append("consent", JSON.stringify(consent));
      }
      await api.post(`/tasks/${task._id}/creative/${path}`, body);
      notify?.(path === "entry" ? "Entry sent. You'll hear when the employer chooses." : "Revision sent.", "success");
      setFile(null); setText(""); setReplacing(false);
      await load();
    } catch (e) { notify?.(errText(e, "Couldn't send it. Check your connection and try again."), "error"); } finally { setBusy(false); }
  };
  const withdraw = async () => {
    if (!(await ask("Withdraw your entry? You can send a new one while entries are open."))) return;
    setBusy(true);
    try { await api.post(`/tasks/${task._id}/creative/withdraw`); notify?.("Entry withdrawn.", "success"); await load(); } catch (e) { notify?.(errText(e, "Couldn't withdraw it."), "error"); } finally { setBusy(false); }
  };

  const card = { background: "var(--dh-card-bg)", border: "none", borderRadius: 12 };
  const e = mine?.entry;
  const [misuse, setMisuse] = useState(null); // { note, link } while the form is open
  const keep = async (mode) => {
    if (mode === "delete" && !(await ask("Delete your entry now? This can't be undone, and the employer can no longer buy it."))) return;
    setBusy(true);
    try {
      await api.post(`/tasks/${task._id}/creative/keep`, { mode });
      notify?.({ private: "Kept in your private portfolio.", public: "Shown in your public portfolio.", none: "It will be deleted on the date shown.", delete: "Entry deleted." }[mode], "success");
      await load();
    } catch (x) { notify?.(errText(x, "That didn't work. Try again."), "error"); } finally { setBusy(false); }
  };
  const sendMisuse = async () => {
    setBusy(true);
    try { await api.post(`/tasks/${task._id}/creative/misuse`, misuse); setMisuse(null); notify?.("Report sent. DailyHustle will look into it.", "success"); await load(); } catch (x) { notify?.(errText(x, "Couldn't send the report."), "error"); } finally { setBusy(false); }
  };
  const openReport = e && (e.misuse || []).find((m) => m.status === "open");
  const lastDecision = e && (e.misuse || []).filter((m) => m.status !== "open").pop();
  const afterClose = e && ["chosen", "not_chosen"].includes(e.status) && (
    <div className="mt-3 p-3" style={{ background: "rgba(0,0,0,0.03)", borderRadius: 12 }}>
      <h3 className="h6 fw-bold mb-1">{e.status === "chosen" ? "Your portfolio" : "Your entry is still yours"}</h3>
      {e.files_deleted ? <p className="small text-muted mb-0">This entry has been deleted.</p> : (
        <>
          <p className="small mb-2">
            {e.status === "not_chosen"
              ? <>The employer can no longer hear or see it{e.late_until && new Date(e.late_until) > new Date() ? <>, except to buy it before {day(e.late_until)} (you'd be paid {naira(mine.fee)})</> : null}. {e.keep ? <>It's kept in your {e.keep} portfolio and won't be deleted.</> : e.delete_after ? <>It will be deleted on {day(e.delete_after)} unless you keep it.</> : null}</>
              : <>You may show chosen work in your portfolio{e.can_public ? "" : " (privately: the employer asked for confidentiality)"}.</>}
          </p>
          <div className="d-flex flex-wrap gap-2">
            {e.url && <a className="btn btn-sm btn-outline-secondary" href={e.url} target="_blank" rel="noopener noreferrer" download>Download my file</a>}
            <button type="button" className={`btn btn-sm ${e.keep === "private" ? "btn-dark" : "btn-outline-secondary"}`} disabled={busy} aria-pressed={e.keep === "private"} onClick={() => keep(e.keep === "private" ? "none" : "private")}>{e.keep === "private" ? "✓ In my private portfolio" : "Keep privately"}</button>
            <button type="button" className={`btn btn-sm ${e.keep === "public" ? "btn-dark" : "btn-outline-secondary"}`} disabled={busy || !e.can_public} aria-pressed={e.keep === "public"} title={e.can_public ? "Employers can see it on your profile, without the brief or brand name" : "This brief is confidential"} onClick={() => keep(e.keep === "public" ? "none" : "public")}>{e.keep === "public" ? "✓ In my public portfolio" : "Show in my public portfolio"}</button>
            {e.status === "not_chosen" && <button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={() => keep("delete")}>Delete now</button>}
            <Link className="btn btn-sm btn-link" to="/dashboard/portfolio">My portfolio →</Link>
          </div>
          {!e.can_public && <p className="small text-muted mt-2 mb-0">The employer marked this brief confidential, so it can't be shown publicly.</p>}
        </>
      )}
      {e.status === "not_chosen" && (
        <div className="mt-3">
          {openReport ? <p className="small mb-0"><span className="badge bg-warning text-dark me-1">Report open</span> DailyHustle is looking into your report from {day(openReport.at)}.</p>
            : lastDecision ? <p className="small mb-0"><span className={`badge me-1 ${lastDecision.status === "confirmed" ? "bg-success" : "bg-secondary"}`}>{lastDecision.status === "confirmed" ? "Report upheld" : "Report closed"}</span> {lastDecision.decision_note}{lastDecision.charged ? ` You were paid ${naira(lastDecision.charged)}.` : ""}</p>
            : misuse ? (
              <div className="small">
                <label htmlFor="bm-n" className="form-label fw-bold mb-1">Where did you see or hear your work?</label>
                <textarea id="bm-n" className="form-control form-control-sm mb-2" rows={3} maxLength={1000} value={misuse.note} onChange={(x) => setMisuse({ ...misuse, note: x.target.value })} placeholder="e.g. On Cool FM at 8am on Monday, the jollof spice ad used my recording." />
                <label htmlFor="bm-l" className="form-label mb-1">Link (optional)</label>
                <input id="bm-l" type="url" className="form-control form-control-sm mb-2" value={misuse.link} onChange={(x) => setMisuse({ ...misuse, link: x.target.value })} placeholder="https://" />
                <div className="d-flex gap-2"><button type="button" className="btn btn-sm btn-danger" disabled={busy || misuse.note.trim().length < 10} onClick={sendMisuse}>Send report</button><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setMisuse(null)}>Cancel</button></div>
                <p className="text-muted mt-2 mb-0">If DailyHustle confirms it, the employer pays you the fee plus 50%.</p>
              </div>
            ) : <button type="button" className="btn btn-sm btn-link p-0 text-danger" onClick={() => setMisuse({ note: "", link: "" })}>Is your work being used without payment? Report it</button>}
        </div>
      )}
    </div>
  );
  const usage = `${(c.usage?.media || []).map((m) => MEDIA[m]).join(", ")}, for ${TERMS[c.usage?.term] || "1 year"}`;

  const entryForm = (forRevision) => (
    <div>
      {K.entry === "audio" && (
        <div className="mb-3">
          {!file && !recording && <div className="d-flex flex-wrap gap-2 align-items-center"><button type="button" className="btn btn-danger fw-bold" onClick={startRec}>● Record now</button><span className="small text-muted">or</span><label className="btn btn-outline-secondary mb-0">Upload a recording<input type="file" accept={K.accept} hidden onChange={pickFile} /></label></div>}
          {recording && <button type="button" className="btn btn-dark" onClick={stopRec}>■ Stop recording</button>}
          {file && <div className="d-flex flex-wrap gap-2 align-items-center"><audio controls src={file.url} /><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setFile(null)}>Record again</button></div>}
        </div>
      )}
      {(K.entry === "video" || K.entry === "image") && (
        <div className="mb-3">
          <label className="btn btn-outline-danger mb-2">{file ? "Choose a different file" : K.entry === "video" ? "Film or upload your video" : `Take or upload your ${K.label}`}<input type="file" accept={K.accept} capture={K.capture} hidden onChange={pickFile} /></label>
          {file && (K.entry === "video" ? <video src={file.url} controls className="w-100 rounded" style={{ maxHeight: 320, background: "#000" }} /> : <img src={file.url} alt="Your entry" className="img-fluid rounded d-block" style={{ maxHeight: 280 }} />)}
        </div>
      )}
      {K.entry === "text" && (
        <div className="mb-3"><label htmlFor="br-text" className="form-label">Your {K.label}</label><textarea id="br-text" className="form-control" rows={c.kind === "translation" ? 8 : 4} value={text} onChange={(ev) => setText(ev.target.value)} maxLength={c.kind === "translation" ? 6000 : 3000} /></div>
      )}
      {!forRevision && (
        <fieldset className="mb-3">
          <legend className="small fw-semibold">Before you send</legend>
          {[
            ["own_work", "This is my own work, made for this brief."],
            ...(likeness ? [["not_ai", `It's my own natural voice${c.kind === "video_ad" ? " and face" : ""}, not AI-generated or copied from anyone.`]] : []),
            ["rights", `If my entry is chosen and paid for, the employer may use it for ${usage}.`],
            ...(likeness ? [["share", "I agree my entry is shared with this employer for review. If it isn't chosen, it's deleted 30 days after the brief closes."]] : []),
          ].map(([k, l]) => (
            <div className="form-check" key={k}><input id={`br-${k}`} type="checkbox" className="form-check-input" checked={consent[k]} onChange={(ev) => setConsent({ ...consent, [k]: ev.target.checked })} /><label htmlFor={`br-${k}`} className="form-check-label small">{l}</label></div>
          ))}
        </fieldset>
      )}
      <button type="button" className="btn btn-danger fw-bold" disabled={busy || (forRevision ? !(K.entry === "text" ? text.trim() : file) : !ready)} onClick={() => send(forRevision ? "revision" : "entry")}>{busy ? "Sending…" : forRevision ? "Send revision" : e ? "Replace my entry" : "Send my entry"}</button>
    </div>
  );

  return (
    <>
      <div className="card p-4 mb-3" style={card}>
        <div className="d-flex flex-wrap gap-3 small mb-3">
          <span><b>{naira(task.reward?.amount_per_worker)}</b> if your entry is chosen</span>
          <span>· up to {task.slots?.max} chosen</span>
          {mine && <span>· {mine.entries} of {mine.max_entries} entries</span>}
          {c.deadline_at && <span>· entries close {day(c.deadline_at)}</span>}
          {c.guaranteed && <span className="text-success fw-semibold">· Guaranteed: at least one entry will be paid</span>}
        </div>
        <h2 className="h6 fw-bold">The brief</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{c.brief}</p>
        {c.script && (
          <>
            <h2 className="h6 fw-bold">{c.kind === "translation" ? `Translate into ${c.language}` : "Script"}</h2>
            <div className="p-3 mb-3" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 10, whiteSpace: "pre-wrap", fontSize: c.kind === "voice_over" ? "1.15rem" : undefined, lineHeight: 1.6 }}>{c.script}</div>
          </>
        )}
        {c.kind === "voice_over" && c.voice && (
          <ul className="small mb-3 ps-3">
            {c.voice.gender !== "any" && <li>Voice: {c.voice.gender}</li>}
            {c.voice.age !== "any" && <li>Age: {c.voice.age}</li>}
            {c.voice.accent && <li>Accent: {c.voice.accent}</li>}
            {c.voice.tone && <li>Tone: {c.voice.tone}</li>}
            <li>Pace: {c.voice.pace}; about {c.target_seconds} seconds</li>
          </ul>
        )}
        <p className="small mb-0"><b>How it will be used if chosen:</b> {usage}.{c.revision ? " Chosen entries include one free revision if the employer asks." : ""}</p>
      </div>

      <div className="card p-4 mb-3" style={card}>
        <h2 className="h6 fw-bold">Your entry</h2>
        {!mine && <p className="mb-0">Loading…</p>}
        {mine && e && (
          <div className="mb-3">
            <span className={`badge me-2 ${e.status === "chosen" ? "bg-success" : e.status === "not_chosen" ? "bg-secondary" : "bg-warning text-dark"}`}>{{ submitted: "Sent", shortlisted: "Shortlisted", chosen: "Chosen", not_chosen: "Not chosen" }[e.status] || e.status}</span>
            <span className="small">{e.status === "chosen" ? `The employer chose your entry. ${naira(e.amount)} was added to your wallet.` : e.status === "shortlisted" ? "The employer shortlisted your entry. Fingers crossed!" : e.status === "not_chosen" ? (e.shared_pay ? `The brief closed without a pick, so the fee was shared. You got ${naira(e.amount)}.` : (e.shortlisted ? "Not chosen this time, but the employer shortlisted it. That counts towards your Rising talent badge." : "Not chosen this time. Keep going: every entry is practice.")) : `Entry #${e.n} sent. You'll hear if it's chosen.`}</span>
            {e.text && <div className="p-2 mt-2 small" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 8, whiteSpace: "pre-wrap" }}>{e.text}</div>}
            {e.url && String(e.mime).startsWith("audio") && <audio controls src={e.url} className="d-block mt-2" />}
            {e.url && String(e.mime).startsWith("video") && <video controls src={e.url} className="d-block mt-2 w-100 rounded" style={{ maxHeight: 280 }} />}
            {e.url && String(e.mime).startsWith("image") && <img src={e.url} alt="Your entry" className="d-block mt-2 img-fluid rounded" style={{ maxHeight: 240 }} />}
            {e.revision && !e.revision.delivered && (
              <div className="alert alert-warning mt-3 small"><b>Revision requested:</b> {e.revision.note} Please send it by {day(e.revision.due_at)}.<div className="mt-2">{entryForm(true)}</div></div>
            )}
            {e.revision?.delivered && <p className="small text-success mt-2 mb-0">Revision delivered.</p>}
            {e.status === "chosen" && e.late_pick && <p className="small text-success mt-2 mb-0">The employer bought your entry after the brief closed.</p>}
            {afterClose}
            {e.status === "submitted" && mine.open && !replacing && (
              <div className="d-flex gap-2 mt-3"><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setReplacing(true)}>Replace my entry</button><button type="button" className="btn btn-sm btn-outline-danger" disabled={busy} onClick={withdraw}>Withdraw</button></div>
            )}
          </div>
        )}
        {mine && (!e || replacing) && (mine.open ? (
          <>
            <ul className="small mb-3 ps-3">{K.tips.map((t) => <li key={t}>{t}</li>)}</ul>
            {entryForm(false)}
            <p className="small text-muted mt-3 mb-0">You're paid only if the employer chooses your entry. The employer hears or sees a watermarked preview until they pay. If it isn't chosen it stays yours: download it, keep it in your portfolio, or it's deleted 30 days after the brief closes. The employer can still buy it for 7 days after closing.</p>
          </>
        ) : <p className="mb-0 text-muted">{mine.reason}</p>)}
      </div>
    </>
  );
}
