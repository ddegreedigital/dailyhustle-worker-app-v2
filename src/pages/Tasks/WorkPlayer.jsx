import React, { useCallback, useEffect, useRef, useState } from "react";
import api from "../../services/api";

/**
 * AI data work player. Workers answer items one at a time, inside the app:
 * pick a label, rate an AI answer, type what's said in a clip, or record a
 * sentence. Some items are hidden quality checks with known answers. A
 * worker's first 3 checks on a task aren't paid; after that every accepted
 * answer is. See the backend's utils/dataWork.js for the rules.
 */
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
const RATE = ["Poor", "Weak", "Okay", "Good", "Excellent"];
const KIND_TEXT = {
  label: "Look at each item and choose the label that fits best.",
  rate: "Read the question and the AI's answer, then score the answer from 1 (poor) to 5 (excellent).",
  transcribe: "Listen to each clip and type exactly what is said.",
  record: "Read each sentence aloud in a quiet place and record it.",
};
const errText = (e, dflt) => e?.response?.data?.message || dflt;

const choice = { border: "1.5px solid var(--dh-primary, #c62828)", color: "var(--dh-primary, #c62828)", background: "transparent", borderRadius: 10, minHeight: 48, flex: "1 1 40%", fontWeight: 600 };

export default function WorkPlayer({ task, notify }) {
  const d = task.data || {};
  const [stats, setStats] = useState(null);
  const [started, setStarted] = useState(false);
  const [item, setItem] = useState(null);
  const [state, setState] = useState("intro"); // intro | consent | working | done | blocked
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [text, setText] = useState("");
  const [shownAt, setShownAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [agree, setAgree] = useState(false);
  // recording
  const [rec, setRec] = useState(null); // { blob, url, secs }
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef(null);
  const chunks = useRef([]);
  const recStart = useRef(0);

  useEffect(() => {
    api.get(`/tasks/${task._id}/data/me`).then((r) => setStats(r.data?.data)).catch(() => null);
  }, [task._id]);
  useEffect(() => {
    if (state !== "working") return undefined;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [state]);

  const load = useCallback(async () => {
    setBusy(true);
    setText("");
    setRec(null);
    try {
      const r = await api.post(`/tasks/${task._id}/data/next`);
      const out = r.data?.data || {};
      if (out.stats) setStats(out.stats);
      if (out.needs_consent) { setState("consent"); return; }
      if (out.done) { setState("done"); setMessage(out.message); setItem(null); return; }
      setItem(out.item);
      setShownAt(Date.now());
      setState("working");
    } catch (e) {
      const m = errText(e, "Couldn't load the next item. Check your connection and try again.");
      if (e?.response?.status === 403) { setState("blocked"); setMessage(m); } else notify?.(m, "error");
    } finally {
      setBusy(false);
    }
  }, [task._id, notify]);

  const start = () => { setStarted(true); load(); };
  const giveConsent = async () => {
    setBusy(true);
    try {
      await api.post(`/tasks/${task._id}/data/consent`);
      await load();
    } catch (e) { notify?.(errText(e, "Couldn't save that."), "error"); } finally { setBusy(false); }
  };

  const wait = item ? Math.max(0, Math.ceil(((item.min_seconds || 0) * 1000 - (now - shownAt)) / 1000)) : 0;

  const send = async (value, extra = {}) => {
    if (!item || busy || wait > 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await api.post(`/tasks/${task._id}/data/answer`, { item_id: item.item_id, value, ms: Date.now() - shownAt, ...extra });
      const out = r.data?.data || {};
      if (out.stats) setStats(out.stats);
      if (out.feedback) setFeedback(out.feedback);
      if (out.stats?.status === "blocked") { setState("blocked"); setMessage(`Your quality-check score fell below ${out.stats.min_accuracy}%, so this task has closed for you. Your paid answers stay paid.`); return; }
      await load();
    } catch (e) {
      const m = errText(e, "Couldn't send that answer. Try again.");
      if (e?.response?.status === 409) { notify?.(m, "info"); await load(); } else if (e?.response?.status === 403) { setState("blocked"); setMessage(m); } else notify?.(m, "error");
    } finally {
      setBusy(false);
    }
  };

  // Keyboard: number keys pick a label or a score.
  useEffect(() => {
    if (state !== "working" || !item || !["label", "rate"].includes(item.kind)) return undefined;
    const onKey = (e) => {
      if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
      const n = Number(e.key);
      if (!n) return;
      if (item.kind === "label" && item.labels[n - 1]) send(item.labels[n - 1]);
      if (item.kind === "rate" && n <= 5) send(n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
        const secs = Math.round((Date.now() - recStart.current) / 100) / 10;
        setRec({ blob, url: URL.createObjectURL(blob), secs });
      };
      mediaRef.current = mr;
      recStart.current = Date.now();
      mr.start();
      setRecording(true);
      setTimeout(() => { if (mr.state === "recording") mr.stop(); setRecording(false); }, 60000);
    } catch {
      notify?.("Allow the microphone to record. Check your browser's site settings.", "error");
    }
  };
  const stopRec = () => { if (mediaRef.current?.state === "recording") mediaRef.current.stop(); setRecording(false); };
  const sendRec = async () => {
    if (!rec) return;
    if (rec.secs < 1) { notify?.("That recording is too short. Try again.", "error"); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", new File([rec.blob], "clip.webm", { type: rec.blob.type.split(";")[0] || "audio/webm" }));
      const up = await api.post(`/tasks/${task._id}/data/upload`, fd);
      setBusy(false);
      await send(up.data?.data?.key, { duration: Math.min(60, Math.max(1, rec.secs)) });
    } catch (e) {
      setBusy(false);
      notify?.(errText(e, "Couldn't upload the recording. Try again."), "error");
    }
  };

  const card = { background: "var(--dh-card-bg)", border: "none", borderRadius: 12 };
  const statBox = (label, value) => (
    <div className="col-6 col-md-3 mb-2" key={label}>
      <div className="small text-muted">{label}</div>
      <div className="fw-bold">{value}</div>
    </div>
  );

  const header = stats && (
    <div className="row text-center p-2 mb-3" style={{ background: "var(--dh-bg-soft, rgba(0,0,0,0.03))", borderRadius: 8 }} aria-live="polite">
      {statBox("Earned here", naira(stats.earned))}
      {statBox("Answered", stats.answered)}
      {d.kind === "record"
        ? statBox("Paid recordings", stats.paid)
        : statBox("Quality score", stats.accuracy === null || typeof stats.accuracy === "undefined" ? "—" : `${stats.accuracy}%`)}
      {d.kind === "record"
        ? statBox("Waiting for a check", Math.max(0, (stats.answered || 0) - (stats.paid || 0)))
        : statBox("Status", stats.status === "trusted" ? "Qualified" : stats.status === "blocked" ? "Stopped" : `${stats.tests_to_go} check${stats.tests_to_go === 1 ? "" : "s"} to go`)}
    </div>
  );

  if (state === "intro" || !started) {
    return (
      <div className="card p-4 mb-4" style={card}>
        <h2 className="h5 fw-bold mb-2">How this task works</h2>
        <p className="mb-2">{KIND_TEXT[d.kind]}</p>
        <p className="mb-2"><b>The question on each item:</b> {d.question}</p>
        <ul className="small mb-3 ps-3">
          <li>You earn <b>{naira(task.reward?.amount_per_worker)}</b> for each accepted answer{d.kind === "record" ? " (each recording is checked before it's paid)" : ""}.</li>
          {d.kind !== "record" && <li>Some items are quality checks with known answers. Your <b>first 3 on this task aren't paid</b>: they qualify you. After that every item is paid, including later checks.</li>}
          {d.kind !== "record" && <li>Keep your quality-check score at <b>{d.min_accuracy}% or more</b>, or the task closes for you.</li>}
          {d.overlap > 1 && <li>Each item goes to {d.overlap} workers. Answers that match what most workers chose are paid.</li>}
          <li>Take your time: answers faster than {d.min_seconds} second{d.min_seconds === 1 ? "" : "s"} don't count. Up to {d.max_per_worker} items per worker.</li>
          {d.language && <li>Language: {d.language}</li>}
        </ul>
        {header}
        <button type="button" className="btn btn-danger fw-bold px-4" onClick={start} disabled={busy}>{stats?.answered ? "Continue working" : "Start working"}</button>
      </div>
    );
  }

  if (state === "consent") {
    return (
      <div className="card p-4 mb-4" style={card}>
        <h2 className="h5 fw-bold mb-2">Before you record</h2>
        <p className="mb-2">Your recordings will be shared with the employer of this task to train or test voice and AI systems. Your voice is personal data: it's stored privately, only people checking this task can listen, and it isn't shown publicly.</p>
        <div className="form-check mb-3">
          <input id="dw-consent" type="checkbox" className="form-check-input" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <label htmlFor="dw-consent" className="form-check-label">I agree to share my voice recordings for this task, and I'll only record my own voice.</label>
        </div>
        <button type="button" className="btn btn-danger fw-bold" disabled={!agree || busy} onClick={giveConsent}>Agree and start</button>
      </div>
    );
  }

  if (state === "done" || state === "blocked") {
    return (
      <div className="card p-4 mb-4" style={card}>
        {header}
        <h2 className="h5 fw-bold mb-2">{state === "blocked" ? "This task has closed for you" : "All done for now"}</h2>
        <p className="mb-0">{message}</p>
      </div>
    );
  }

  const p = item?.payload || {};
  return (
    <div className="card p-3 p-md-4 mb-4" style={card}>
      {header}
      {feedback && <div className="alert alert-warning py-2 small" role="status">{feedback}</div>}
      {item && (
        <>
          <p className="fw-bold mb-2">{item.question}</p>
          {item.kind === "rate" && p.prompt && (
            <div className="mb-2 p-3 small" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 8 }}><div className="text-muted mb-1">Question asked</div>{p.prompt}</div>
          )}
          {p.image_url && <img src={p.image_url} alt="Item to label" className="img-fluid mb-3 rounded" style={{ maxHeight: 360, objectFit: "contain" }} referrerPolicy="no-referrer" />}
          {p.text && item.kind !== "record" && (
            <div className="mb-3 p-3" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 8, whiteSpace: "pre-wrap" }}>
              {item.kind === "rate" && <div className="small text-muted mb-1">AI's answer</div>}
              {p.text}
            </div>
          )}
          {p.audio_url && <audio controls src={p.audio_url} className="w-100 mb-3" preload="auto">Your browser can't play this clip.</audio>}

          {item.kind === "label" && (
            <div className="d-flex flex-wrap gap-2">
              {item.labels.map((l, i) => (
                <button type="button" key={l} className="btn" style={choice} disabled={busy || wait > 0} onClick={() => send(l)}>
                  <span className="text-muted small me-1">{i + 1}</span>{l}
                </button>
              ))}
            </div>
          )}
          {item.kind === "rate" && (
            <div className="d-flex flex-wrap gap-2" role="group" aria-label="Score from 1 to 5">
              {RATE.map((l, i) => (
                <button type="button" key={l} className="btn" style={{ ...choice, flex: "1 1 30%" }} disabled={busy || wait > 0} onClick={() => send(i + 1)}>
                  <b>{i + 1}</b> {l}
                </button>
              ))}
            </div>
          )}
          {item.kind === "transcribe" && (
            <>
              <label htmlFor="dw-text" className="form-label small">Type exactly what you hear</label>
              <textarea id="dw-text" className="form-control mb-2" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
              <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-danger" disabled={busy || wait > 0 || !text.trim()} onClick={() => send(text.trim())}>Send</button>
                <button type="button" className="btn btn-outline-secondary" disabled={busy || wait > 0} onClick={() => send("[no speech]")}>Nothing is said</button>
              </div>
            </>
          )}
          {item.kind === "record" && (
            <>
              <div className="mb-3 p-3 fs-5" style={{ background: "rgba(0,0,0,0.04)", borderRadius: 8 }}>{p.text}</div>
              {!rec && !recording && <button type="button" className="btn btn-danger" onClick={startRec} disabled={busy}>● Record</button>}
              {recording && <button type="button" className="btn btn-dark" onClick={stopRec}>■ Stop</button>}
              {rec && (
                <div className="d-flex flex-wrap gap-2 align-items-center">
                  <audio controls src={rec.url} />
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setRec(null)} disabled={busy}>Record again</button>
                  <button type="button" className="btn btn-danger" onClick={sendRec} disabled={busy || wait > 0}>Send recording</button>
                </div>
              )}
              <p className="small text-muted mt-2 mb-0">Read it once, clearly, in a quiet place. Up to 60 seconds.</p>
            </>
          )}
          {wait > 0 && item.kind !== "record" && <p className="small text-muted mt-2 mb-0">You can answer in {wait}s. Take your time.</p>}
          {["label", "rate"].includes(item.kind) && <p className="small text-muted mt-2 mb-0 d-none d-md-block">Tip: press the number keys to answer.</p>}
        </>
      )}
      {!item && busy && <p className="mb-0">Loading…</p>}
    </div>
  );
}
