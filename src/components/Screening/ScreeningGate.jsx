import React, { useEffect, useState } from "react";
import { getScreening, submitScreening } from "../../services/services";

/**
 * Shows the employer's screening questions before a task can be started.
 * Renders children (the Start button) only once the worker has passed, or
 * when the task has no questions.
 */
export default function ScreeningGate({ taskId, children }) {
  const [s, setS] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const load = () => getScreening(taskId).then((r) => { const d = r.data?.data || { required: false }; setS(d); setAnswers((d.questions || []).map(() => null)); }).catch(() => setS({ required: false }));
  useEffect(() => { load(); }, [taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return null;
  if (!s.required || s.passed) return children;
  if (s.attempts_left <= 0) return <div className="alert alert-secondary small">You didn't pass this task's questions after two tries, so it isn't open to you. Plenty of other tasks are.</div>;

  const send = async () => {
    setBusy(true);
    try {
      const r = await submitScreening(taskId, answers);
      setResult(r.data?.data);
      if (r.data?.data?.passed) setS({ ...s, passed: true });
      else setS({ ...s, attempts_left: r.data?.data?.attempts_left ?? 0 });
    } catch (e) { setResult({ error: e?.response?.data?.message || "Couldn't send your answers." }); }
    finally { setBusy(false); }
  };

  return (
    <div className="card border-danger mb-4"><div className="card-body">
      <h4 className="h6 fw-bold mb-1">Answer these first</h4>
      <p className="small text-muted">The employer asks {s.questions.length} quick question{s.questions.length > 1 ? "s" : ""} to check you understand the task. You need {s.pass_pct}% to start. {s.attempts_left} {s.attempts_left === 1 ? "try" : "tries"} left.</p>
      {s.questions.map((q, i) => (
        <fieldset key={i} className="mb-3">
          <legend className="small fw-semibold mb-1">{i + 1}. {q.q}</legend>
          {q.options.map((o, j) => (
            <div className="form-check" key={j}>
              <input className="form-check-input" type="radio" name={`scr-${i}`} id={`scr-${i}-${j}`} checked={answers[i] === j} onChange={() => setAnswers(answers.map((a, k) => (k === i ? j : a)))} />
              <label className="form-check-label" htmlFor={`scr-${i}-${j}`}>{o}</label>
            </div>
          ))}
        </fieldset>
      ))}
      {result && !result.passed && <div className="alert alert-warning small py-2" role="status">{result.error || `You scored ${result.score}%. ${s.attempts_left > 0 ? "Read the task again and try once more." : ""}`}</div>}
      <button type="button" className="btn btn-danger fw-bold" style={{ minHeight: 44 }} disabled={busy || answers.some((a) => a === null)} onClick={send}>{busy ? "Checking…" : "Check my answers"}</button>
    </div></div>
  );
}
