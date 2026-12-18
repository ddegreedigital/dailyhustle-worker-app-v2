/* Installable app on phones: service worker, install prompt and update notice.
   Plain DOM so it works the same in all three apps. */
type BannerAction = [string, boolean, (() => void)?];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const BRAND = "#c62828";
const box = (): HTMLElement => {
  let el = document.getElementById("dh-pwa");
  if (!el) {
    el = document.createElement("div");
    el.id = "dh-pwa";
    el.setAttribute("role", "status");
    el.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;display:flex;justify-content:center;pointer-events:none";
    document.body.appendChild(el);
  }
  return el;
};
function banner(html: string, actions: BannerAction[]): HTMLDivElement {
  const host = box();
  const card = document.createElement("div");
  card.style.cssText = "pointer-events:auto;max-width:520px;width:100%;background:#1b2530;color:#fff;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.25);font:14px/1.4 system-ui,sans-serif;margin-top:8px";
  card.innerHTML = `<div style="flex:1">${html}</div>`;
  actions.forEach(([label, primary, fn]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = `border:0;border-radius:10px;padding:10px 14px;min-height:44px;font:600 14px system-ui;cursor:pointer;${primary ? `background:${BRAND};color:#fff` : "background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5)"}`;
    b.onclick = () => { card.remove(); if (fn) fn(); };
    card.appendChild(b);
  });
  host.appendChild(card);
  return card;
}

// 1. Service worker (production builds only, so local development is not cached)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      const offer = (w: ServiceWorker) => banner("A new version of DailyHustle is ready.", [["Later", false], ["Update", true, () => w.postMessage("SKIP_WAITING")]]);
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        if (w) w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded) { reloaded = true; location.reload(); } });
  });
}

// 2. Install prompt (Android and desktop Chrome/Edge); asks at most once a week
const KEY = "dh-install-dismissed";
const recentlyDismissed = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 864e5; } catch (e) { return false; } };
const dismiss = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* private mode */ } };
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
let deferred: BeforeInstallPromptEvent | null = null;
window.addEventListener("beforeinstallprompt", (e: Event) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  window.dispatchEvent(new Event("dh-installable"));
  if (recentlyDismissed() || standalone()) return;
  setTimeout(() => banner("Install DailyHustle on your phone for faster access and notifications.", [["Not now", false, dismiss], ["Install", true, () => window.dhInstall()]]), 4000);
});
window.dhInstall = async () => {
  if (!deferred) return false;
  deferred.prompt();
  const choice = await deferred.userChoice.catch(() => null);
  deferred = null;
  if (!choice || choice.outcome !== "accepted") dismiss();
  return true;
};
window.dhCanInstall = () => Boolean(deferred);

// 3. iPhone and iPad: Safari has no install prompt, so show how once
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
if (isIos && !standalone() && !recentlyDismissed()) {
  window.addEventListener("load", () => setTimeout(() => banner('Install: tap <b>Share</b> <span aria-hidden="true">⬆︎</span> then <b>Add to Home Screen</b>.', [["OK", true, dismiss]]), 5000));
}

// 4. Tell the person when the connection drops or returns
window.addEventListener("offline", () => banner("You're offline. Changes will need a connection to save.", [["OK", false]]));

// 5. Opened with no connection: a clear screen instead of a blank page; it clears itself when back online
function offlineScreen(show: boolean): void {
  let el = document.getElementById("dh-offline");
  if (!show) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement("div");
  el.id = "dh-offline";
  el.setAttribute("role", "alert");
  el.style.cssText = "position:fixed;inset:0;z-index:2147482000;background:#fff;color:#1b2530;display:grid;place-items:center;padding:24px;text-align:center;font:16px/1.5 system-ui,sans-serif";
  el.innerHTML = `<div style="max-width:360px"><img src="/icons/icon-192.png" alt="" style="width:72px;height:72px;border-radius:16px"><h1 style="font-size:22px;margin:16px 0 6px;color:${BRAND}">You're offline</h1><p style="color:#5d6b78;margin:0 0 18px">DailyHustle needs a connection to load your tasks and wallet. It will continue as soon as you're back online.</p><button style="background:${BRAND};color:#fff;border:0;border-radius:10px;padding:12px 22px;font:600 16px system-ui;min-height:48px;cursor:pointer" onclick="location.reload()">Try again</button></div>`;
  document.body.appendChild(el);
}
if (!navigator.onLine) offlineScreen(true);
window.addEventListener("online", () => { if (document.getElementById("dh-offline")) { offlineScreen(false); location.reload(); } });
