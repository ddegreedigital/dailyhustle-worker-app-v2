import React, { useState } from "react";
import api from "../services/api";

/**
 * Change the password while signed in: the current one, then a new one
 * (8 or more characters with upper and lower case, a number and a symbol,
 * the same rule as sign-up).
 */
const strong = (p) => p.length >= 8 && p.length <= 30 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p) && /[!@#$%^&*]/.test(p);
export default function ChangePassword({ onDone }: { onDone?: () => void }) {
  const [f, setF] = useState({ current_password: "", new_password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { ok, text }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    if (!strong(f.new_password)) return setMsg({ ok: false, text: "Use 8 to 30 characters with an upper-case letter, a lower-case letter, a number and one of ! @ # $ % ^ & *." });
    if (f.new_password !== f.confirm) return setMsg({ ok: false, text: "The two new passwords don't match." });
    if (f.new_password === f.current_password) return setMsg({ ok: false, text: "Choose a password you haven't used here." });
    setBusy(true);
    try {
      await api.post("/auths/change-password", { current_password: f.current_password, new_password: f.new_password });
      setF({ current_password: "", new_password: "", confirm: "" });
      setMsg({ ok: true, text: "Password changed." });
      onDone?.();
    } catch (x) { setMsg({ ok: false, text: x?.response?.data?.message || "Couldn't change your password." }); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="p-3 rounded-4 border mt-3" style={{ maxWidth: 460 }} aria-label="Change password">
      <h6 className="fw-bold mb-3">Change password</h6>
      {[["current_password", "Current password", "current-password"], ["new_password", "New password", "new-password"], ["confirm", "Confirm new password", "new-password"]].map(([k, l, ac]) => (
        <div className="mb-2" key={k}>
          <label htmlFor={"cp-" + k} className="form-label small mb-1">{l}</label>
          <input id={"cp-" + k} type="password" autoComplete={ac} className="form-control" value={f[k]} onChange={set(k)} required maxLength={100} />
        </div>
      ))}
      <div className="form-text mb-2">8 to 30 characters, with upper and lower case, a number and a symbol.</div>
      {msg && <div className={"small mb-2 " + (msg.ok ? "text-success" : "text-danger")} role={msg.ok ? "status" : "alert"}>{msg.text}</div>}
      <button type="submit" className="btn btn-danger" disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
    </form>
  );
}
