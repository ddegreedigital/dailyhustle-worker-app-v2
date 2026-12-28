/**
 * DailyHustle dialogs: ask (yes / no), askText (a short answer) and tell
 * (a message), in place of the browser's confirm, prompt and alert. They
 * look like the app, read the question as the title and the rest as the
 * explanation, name the action on the button ("Remove", "Approve"), keep
 * the keyboard inside the dialog, close with Esc or the X (as "no"), return
 * focus to where it was, and become bottom sheets on phones.
 */
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

export interface DialogOptions {
  title?: string;
  confirm?: string;
  cancel?: string;
  danger?: boolean;
  initial?: string;
  label?: string;
  placeholder?: string;
  rows?: number;
  max?: number;
  required?: boolean;
}

type DialogKind = "ask" | "text" | "tell";

const DANGER = /^(delete|remove|revoke|block|suspend|withdraw|reject|cancel|discard|give up|log ?out|charge|overturn)/i;
const VERBS = /^(approve|publish|confirm|pay|put|delete|remove|revoke|block|suspend|withdraw|reject|discard|charge|overturn|send|launch|give up|log ?out|restore|reset)\b/i;

function split(message: string): [string, string] {
  const text = String(message || "").trim();
  const m = text.match(/^([\s\S]*?[?!.])(\s+[\s\S]*)?$/);
  if (m && m[1].length <= 140) return [m[1].trim(), (m[2] || "").trim()];
  return [text, ""];
}

interface DialogProps<T> {
  kind: DialogKind;
  message: string;
  opts: DialogOptions;
  done: (v: T | undefined) => void;
}

function Dialog<T>({ kind, message, opts, done }: DialogProps<T>) {
  const [title, body] = opts.title ? [opts.title, String(message || "")] : split(message);
  const verb = (title.match(VERBS) || [])[0];
  const danger = opts.danger ?? DANGER.test(title);
  const okLabel =
    opts.confirm ||
    (kind === "tell"
      ? "OK"
      : verb
        ? verb.replace(/^\w/, (c) => c.toUpperCase())
        : kind === "text"
          ? "Send"
          : "Yes, continue");
  const [value, setValue] = useState(opts.initial || "");
  const box = useRef<HTMLDivElement | null>(null);
  const ids = useRef(`dhd-${Math.random().toString(36).slice(2, 8)}`).current;

  const ok = () => {
    if (kind === "text") {
      done(opts.required && !value.trim() ? undefined : (value as unknown as T));
    } else {
      done(true as unknown as T);
    }
  };

  const no = () => {
    if (kind === "text") done(null as unknown as T);
    else if (kind === "tell") done(true as unknown as T);
    else done(false as unknown as T);
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const first = el.querySelector<HTMLElement>(
      kind === "text" ? "textarea, input" : danger ? "[data-no]" : "[data-ok]"
    );
    (first || el).focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        no();
        return;
      }
      if (e.key !== "Tab") return;
      const f = Array.from(
        el.querySelectorAll<HTMLElement>("button, input, textarea, [tabindex]:not([tabindex='-1'])")
      ).filter((x) => !(x as HTMLButtonElement).disabled);
      if (!f.length) return;
      const [a, z] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  return (
    <div
      className="dh-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && kind !== "text") no();
      }}
    >
      <div
        ref={box}
        className="dh-dialog"
        role={kind === "tell" ? "dialog" : "alertdialog"}
        aria-modal="true"
        aria-labelledby={`${ids}-t`}
        aria-describedby={body ? `${ids}-b` : undefined}
        tabIndex={-1}
      >
        <div className="dh-dialog-head">
          <h2 id={`${ids}-t`}>{title}</h2>
          <button type="button" className="dh-dialog-x" aria-label="Close" onClick={no}>
            ×
          </button>
        </div>
        {(body || kind === "text") && (
          <div className="dh-dialog-body" id={`${ids}-b`}>
            {body}
            {kind === "text" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ok();
                }}
              >
                <label className="visually-hidden" htmlFor={`${ids}-in`}>
                  {opts.label || title}
                </label>
                <textarea
                  id={`${ids}-in`}
                  className="form-control"
                  rows={opts.rows || 3}
                  maxLength={opts.max || 1000}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={opts.placeholder || ""}
                />
              </form>
            )}
          </div>
        )}
        <div className="dh-dialog-foot">
          {kind !== "tell" && (
            <button type="button" className="btn btn-outline-secondary" data-no onClick={no}>
              {opts.cancel || "Cancel"}
            </button>
          )}
          <button
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            data-ok
            onClick={ok}
            disabled={kind === "text" && Boolean(opts.required) && !value.trim()}
          >
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function open<T>(kind: DialogKind, message: string, opts: DialogOptions = {}): Promise<T> {
  return new Promise<T>((resolve) => {
    const back = document.activeElement as HTMLElement | null;
    const host = document.createElement("div");
    document.body.appendChild(host);
    document.body.classList.add("dh-noscroll");
    const root = createRoot(host);
    const done = (v: T | undefined) => {
      if (v === undefined) return; // required answer still empty
      root.unmount();
      host.remove();
      if (!document.querySelector(".dh-dialog-backdrop")) {
        document.body.classList.remove("dh-noscroll");
      }
      if (back && typeof back.focus === "function") back.focus();
      resolve(v);
    };
    root.render(<Dialog<T> kind={kind} message={message} opts={opts} done={done} />);
  });
}

export const ask = (message: string, opts?: DialogOptions): Promise<boolean> =>
  open<boolean>("ask", message, opts);

export const askText = (message: string, opts?: DialogOptions): Promise<string | null> =>
  open<string | null>("text", message, opts);

export const tell = (message: string, opts?: DialogOptions): Promise<boolean> =>
  open<boolean>("tell", message, opts);
