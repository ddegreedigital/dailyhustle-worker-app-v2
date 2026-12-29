import { useEffect } from "react";

/**
 * Makes every hand-built pop-up behave like a proper dialog, the way
 * React-Bootstrap's modals already do (WCAG 2.2: focus order, no keyboard
 * trap outside, Esc to close, name and role).
 * Mounted once per app. Spinners and chat bubbles are left alone.
 */
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const CLOSE = /^(×|✕|x|close|cancel|no|not now|keep it|dismiss|back)$/i;

interface OpenOverlay {
  back: HTMLElement | null;
  panel: HTMLElement;
}

function isOverlay(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement) || el.closest(".modal, .dh-dialog-backdrop, .offcanvas")) {
    return false;
  }
  const cs = getComputedStyle(el);
  if (cs.position !== "fixed" || cs.display === "none" || cs.visibility === "hidden") {
    return false;
  }
  const r = el.getBoundingClientRect();
  if (r.width < window.innerWidth * 0.9 || r.height < window.innerHeight * 0.9) {
    return false;
  }
  return el.querySelector("button, input, select, textarea, a[href]") !== null;
}

function panelOf(ov: HTMLElement): HTMLElement {
  const kids = Array.from(ov.children).filter(
    (c): c is HTMLElement => c instanceof HTMLElement && c.getBoundingClientRect().width > 0
  );
  return kids.length === 1 && kids[0].getBoundingClientRect().width < ov.getBoundingClientRect().width
    ? kids[0]
    : ov;
}
function closer(panel: HTMLElement): HTMLElement | undefined {
  const btns = Array.from(panel.querySelectorAll<HTMLElement>("button, [role=button]"));
  return (
    btns.find(
      (b) =>
        CLOSE.test((b.getAttribute("aria-label") || "").trim()) ||
        CLOSE.test((b.textContent || "").trim())
    ) ||
    btns.find(
      (b) =>
        /close|cancel/i.test(b.getAttribute("aria-label") || "") ||
        b.classList.contains("btn-close")
    )
  );
}

export default function DialogGuard() {
  useEffect(() => {
    const open = new Map<HTMLElement, OpenOverlay>();
    const setup = (ov: HTMLElement) => {
      if (open.has(ov)) return;
      const panel = panelOf(ov);
      open.set(ov, { back: document.activeElement as HTMLElement | null, panel });
      if (!panel.getAttribute("role")) panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      const h = panel.querySelector("h1, h2, h3, h4, h5, h6, .modal-title");
      if (h && !panel.getAttribute("aria-labelledby") && !panel.getAttribute("aria-label")) {
        if (!h.id) h.id = `dlg-${Math.random().toString(36).slice(2, 8)}`;
        panel.setAttribute("aria-labelledby", h.id);
      }
      document.body.classList.add("dh-noscroll");
      requestAnimationFrame(() => {
        if (panel.contains(document.activeElement)) return;
        const first =
          panel.querySelector<HTMLElement>("[autofocus]") ||
          panel.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select") ||
          panel.querySelector<HTMLElement>(FOCUSABLE);
        if (first) first.focus();
        else {
          panel.setAttribute("tabindex", "-1");
          panel.focus();
        }
      });
    };
    const teardown = (ov: HTMLElement) => {
      const s = open.get(ov);
      open.delete(ov);
      if (!open.size) document.body.classList.remove("dh-noscroll");
      if (s && s.back && document.contains(s.back) && typeof s.back.focus === "function") {
        s.back.focus();
      }
    };

    const scan = () => {
      document
        .querySelectorAll(
          '[style*="position: fixed"], [style*="position:fixed"], [class*="overlay"], [class*="backdrop"], [class*="modal"], [class*="drawer"], [class*="Overlay"], [class*="Modal"]'
        )
        .forEach((el) => {
          if (el instanceof HTMLElement && !open.has(el) && isOverlay(el)) setup(el);
        });
      Array.from(open.keys()).forEach((ov) => {
        if (!document.contains(ov) || !isOverlay(ov)) teardown(ov);
      });
    };

    let t: ReturnType<typeof setTimeout> | undefined;
    const mo = new MutationObserver(() => {
      if (t) clearTimeout(t);
      t = setTimeout(scan, 30);
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });

    const onKey = (e: KeyboardEvent) => {
      if (!open.size) return;
      const ov = Array.from(open.keys()).pop();
      if (!ov) return;
      const entry = open.get(ov);
      if (!entry) return;
      const { panel } = entry;
      if (e.key === "Escape") {
        const c = closer(panel);
        if (c) {
          e.preventDefault();
          c.click();
        } else {
          e.preventDefault();
          ov.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          ov.click();
        }
      } else if (e.key === "Tab") {
        const f = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
          (x) => x.offsetParent !== null
        );
        if (!f.length) return;
        const a = f[0];
        const z = f[f.length - 1];
        if (!panel.contains(document.activeElement)) {
          e.preventDefault();
          a.focus();
        } else if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    scan();
    return () => {
      mo.disconnect();
      document.removeEventListener("keydown", onKey);
      if (t) clearTimeout(t);
    };
  }, []);

  return null;
}
  return null;
}
