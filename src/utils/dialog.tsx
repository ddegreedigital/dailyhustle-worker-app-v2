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

const DANGER = /^(delete|remove|revoke|block|suspend|withdraw|reject|cancel|discard|give up|log ?out|charge|overturn)/i;
const VERBS = /^(approve|publish|confirm|pay|put|delete|remove|revoke|block|suspend|withdraw|reject|discard|charge|overturn|send|launch|give up|log ?out|restore|reset)\b/i;

function split(message: string): [string, string] {
  const text = String(message || "").trim();
  const m = text.match(/^([\s\S]*?[?!.])(\s+[\s\S]*)?$/);
  if (m && m[1].length <= 140) return [m[1].trim(), (m[2] || "").trim()];
  return [text, ""];
}

function Dialog({
  kind,
  message,
  opts,
  done,
}: {
  kind: "ask" | "text" | "tell";
  message: string;
  opts: DialogOptions;
  done: (v: any) => void;
}) {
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
  const finish = (v: any) => done(v);
  const ok = () => finish(kind === "text" ? (opts.required && !value.trim() ? undefined : value) : true);
  const no = () => finish(kind === "text" ? null : kind === "tell" ? true : false);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const first = el.querySelector<HTMLElement>(
      kind === "text" ? "textarea, input" : danger ? "[data-no]" : "[data-ok]",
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
        el.querySelectorAll<HTMLElement>("button, input, textarea, [tabindex]:not([tabindex='-1'])"),
      ).filter((x: any) => !x.disabled);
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
  }); // eslint-disable-line react-hooks/exhaustive-deps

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
            disabled={kind === "text" && opts.required && !value.trim()}
          >
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function open<T>(kind: "ask" | "text" | "tell", message: string, opts: DialogOptions = {}): Promise<T> {
  return new Promise((resolve) => {
    const back = document.activeElement as HTMLElement | null;
    const host = document.createElement("div");
    document.body.appendChild(host);
    document.body.classList.add("dh-noscroll");
    const root = createRoot(host);
    const done = (v: any) => {
      if (v === undefined) return;
      root.unmount();
      host.remove();
      if (!document.querySelector(".dh-dialog-backdrop")) {
        document.body.classList.remove("dh-noscroll");
      }
      if (back && typeof back.focus === "function") back.focus();
      resolve(v);
    };
    root.render(<Dialog kind={kind} message={message} opts={opts} done={done} />);
  });
}

export const ask = (message: string, opts?: DialogOptions) => open<boolean>("ask", message, opts);
export const askText = (message: string, opts?: DialogOptions) => open<string | null>("text", message, opts);
export const tell = (message: string, opts?: DialogOptions) => open<boolean>("tell", message, opts);
