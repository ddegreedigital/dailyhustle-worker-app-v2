import React, { useEffect, useState } from "react";
import api from "../services/api";

/**
 * Asks once to turn on push alerts (only inside the installed app or a
 * browser that supports them). Hidden when alerts are on, blocked, not
 * supported, switched off on the server, or dismissed.
 */
const DISMISS = "dh-alerts-dismissed";
const toKey = (b64) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export default function AlertsCard({ text, compact = false }) {
  const [state, setState] = useState("checking"); // checking | ask | on | hidden | busy | error
  useEffect(() => {
    (async () => {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("hidden");
        if (Notification.permission === "denied") return setState("hidden");
        // The app registers its service worker just after loading; wait briefly.
        const reg = (await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 4000))])) as ServiceWorkerRegistration | null;
        if (!reg) return setState("hidden");
        const sub = await reg.pushManager.getSubscription();
        if (sub && Notification.permission === "granted") return setState(compact ? "on" : "hidden");
        const r = await api.get("/push/key");
        if (!r.data?.data?.enabled) return setState("hidden");
        if (!compact && localStorage.getItem(DISMISS)) return setState("hidden");
        setState("ask");
      } catch { setState("hidden"); }
    })();
  }, [compact]);

  const turnOn = async () => {
    setState("busy");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("hidden");
      const reg = await navigator.serviceWorker.ready;
      const key = (await api.get("/push/key")).data?.data?.key;
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }));
      await api.post("/push/subscribe", { subscription: sub.toJSON() });
      setState("on");
    } catch { setState("error"); }
  };
  const turnOff = async () => {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await api.post("/push/unsubscribe", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setState("ask");
    } catch { setState("error"); }
  };
  const dismiss = () => { try { localStorage.setItem(DISMISS, "1"); } catch { /* ignore */ } setState("hidden"); };

  if (state === "hidden" || state === "checking") return null;
  if (state === "on") {
    return compact ? (
      <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap"><span><i className="bi bi-bell-fill text-success me-1" aria-hidden="true" />Alerts are on for this device.</span><button type="button" className="btn btn-sm btn-outline-secondary" onClick={turnOff}>Turn off</button></div>
    ) : <div className="alert alert-success py-2 small" role="status"><i className="bi bi-bell-fill me-1" aria-hidden="true" />Alerts are on.</div>;
  }
  return (
    <div className={compact ? "" : "alert border d-flex align-items-center gap-2 flex-wrap mb-3"} style={compact ? {} : { background: "#fff5f5", borderColor: "#f3c4c4" }} role="region" aria-label="Alerts">
      <i className="bi bi-bell fs-4 text-danger" aria-hidden="true" />
      <div className="flex-grow-1 small">{state === "error" ? "Couldn't turn on alerts. Try again, or check your phone's notification settings." : text}</div>
      <button type="button" className="btn btn-danger btn-sm fw-bold" style={{ minHeight: 40 }} disabled={state === "busy"} onClick={turnOn}>{state === "busy" ? "Turning on…" : "Turn on alerts"}</button>
      {!compact && <button type="button" className="btn btn-sm btn-link text-muted" onClick={dismiss}>Not now</button>}
    </div>
  );
}
