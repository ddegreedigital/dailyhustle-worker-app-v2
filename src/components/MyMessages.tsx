import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../services/api";
import type { ApiErrorShape } from "../types";
import "./MyMessages.css";

interface MessageSummary {
  _id: string;
  subject: string;
  unread: number;
  last_from?: string;
  last?: string;
  last_at?: string;
}

interface MessageItem {
  _id: string;
  from: "party" | "staff" | string;
  at?: string;
  text: string;
}

interface Conversation {
  _id: string;
  subject: string;
  messages: MessageItem[];
}

interface LocationState {
  open?: string;
}

/**
 * Messages with DailyHustle. Workers and employers write to DailyHustle here
 * and read its replies; nobody else can message them directly.
 */
const BASE = "/users/me/messages";
const when = (d?: string) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
const errText = (e: unknown): string => {
  const err = e as ApiErrorShape;
  return err?.response?.data?.message || "That didn't send. Please try again.";
};

export default function MyMessages() {
  const [rows, setRows] = useState<MessageSummary[] | null>(null);
  const location = useLocation();
  const state = (location.state as LocationState | null) || null;
  const [open, setOpen] = useState<string | null>(state?.open || null);
  const [c, setC] = useState<Conversation | null | false>(null);
  const [reply, setReply] = useState("");
  const [form, setForm] = useState({ subject: "", text: "" });
  const [composing, setComposing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const end = useRef<HTMLLIElement | null>(null);

  const load = useCallback(
    () =>
      api
        .get<{ data?: { rows?: MessageSummary[] } }>(BASE)
        .then((r) => setRows(r.data?.data?.rows || []))
        .catch(() => setRows([])),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) {
      setC(null);
      return;
    }
    api
      .get<{ data?: Conversation }>(`${BASE}/${open}`)
      .then((r) => {
        setC(r.data?.data || null);
        load();
      })
      .catch(() => setC(false));
  }, [open, load]);

  useEffect(() => {
    if (end.current) end.current.scrollIntoView({ block: "nearest" });
  }, [c]);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote("");
    try {
      const r = await api.post<{ data?: { _id?: string } }>(BASE, {
        subject: form.subject.trim(),
        text: form.text.trim(),
      });
      setForm({ subject: "", text: "" });
      setComposing(false);
      await load();
      setOpen(r.data?.data?._id || null);
      setNote("Message sent. DailyHustle will reply here.");
    } catch (er: unknown) {
      setNote(errText(er));
    } finally {
      setBusy(false);
    }
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!open) return;
    setBusy(true);
    setNote("");
    try {
      const r = await api.post<{ data?: Conversation }>(`${BASE}/${open}/replies`, {
        text: reply.trim(),
      });
      setC(r.data?.data || null);
      setReply("");
      load();
    } catch (er: unknown) {
      setNote(errText(er));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mym">
      <div className="mym-head">
        <div>
          <h1 className="mym-title">Messages</h1>
          <p className="mym-sub">
            Talk to DailyHustle. Only DailyHustle can message you directly; we&apos;ll never ask
            for your password, PIN or card details.
          </p>
        </div>
        <button
          type="button"
          className="mym-btn mym-main"
          onClick={() => {
            setComposing(true);
            setOpen(null);
          }}
        >
          New message
        </button>
      </div>
      <p className="mym-note" role="status" aria-live="polite">
        {note}
      </p>
      <div className="mym-grid">
        <div className="mym-card mym-index">
          {rows === null ? (
            <p className="mym-muted">Loading…</p>
          ) : !rows.length ? (
            <p className="mym-muted">No messages yet.</p>
          ) : (
            <ul>
              {rows.map((r) => (
                <li key={r._id}>
                  <button
                    type="button"
                    className={open === r._id ? "on" : ""}
                    onClick={() => {
                      setOpen(r._id);
                      setComposing(false);
                    }}
                  >
                    <b>{r.subject}</b>
                    {r.unread > 0 && (
                      <span className="mym-badge" aria-label={`${r.unread} new`}>
                        {r.unread}
                      </span>
                    )}
                    <span className="mym-muted mym-line">
                      {r.last_from === "staff" ? "DailyHustle: " : "You: "}
                      {r.last}
                    </span>
                    <span className="mym-muted">{when(r.last_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mym-card">
          {composing ? (
            <form onSubmit={start} className="mym-form">
              <h2 className="mym-h">Write to DailyHustle</h2>
              <label htmlFor="mymSub">Subject</label>
              <input
                id="mymSub"
                maxLength={120}
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="e.g. My withdrawal"
              />
              <label htmlFor="mymText">Message</label>
              <textarea
                id="mymText"
                rows={5}
                maxLength={2000}
                value={form.text}
                onChange={(e) => setForm({ ...form, text: e.target.value })}
                placeholder="Tell us what happened. Add the task name or payment reference if you have it."
              />
              <div className="mym-row">
                <button type="button" className="mym-btn" onClick={() => setComposing(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="mym-btn mym-main"
                  disabled={busy || form.subject.trim().length < 3 || form.text.trim().length < 2}
                >
                  Send
                </button>
              </div>
            </form>
          ) : c ? (
            <div>
              <h2 className="mym-h">{c.subject}</h2>
              <ol className="mym-list" aria-label="Messages">
                {c.messages.map((m) => (
                  <li key={m._id} className={m.from === "party" ? "me" : "them"}>
                    <div className="mym-meta">
                      {m.from === "party" ? "You" : "DailyHustle"} · {when(m.at)}
                    </div>
                    <div className="mym-text">{m.text}</div>
                  </li>
                ))}
                <li ref={end} aria-hidden="true" className="mym-end" />
              </ol>
              <form onSubmit={send} className="mym-form">
                <label htmlFor="mymReply" className="mym-sr">
                  Reply
                </label>
                <textarea
                  id="mymReply"
                  rows={3}
                  maxLength={2000}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply"
                />
                <div className="mym-row">
                  <button
                    type="submit"
                    className="mym-btn mym-main"
                    disabled={busy || reply.trim().length < 2}
                  >
                    Send reply
                  </button>
                </div>
              </form>
            </div>
          ) : c === false ? (
            <p className="mym-muted">This conversation couldn&apos;t be loaded.</p>
          ) : (
            <p className="mym-muted">Choose a conversation, or write a new message.</p>
          )}
        </div>
      </div>
    </div>
  );
}
