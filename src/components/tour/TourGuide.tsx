import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import STEPS, { TourStep } from "./steps";
import "./TourGuide.css";

/* Tour guide: one step for every page in the sidebar. Start it from the
   "Tour guide" item in the sidebar, or from the offer shown on the first visit. */
export const startTour = (): void => {
  window.dispatchEvent(new Event("dh:tour"));
};

const pathOf = (a: HTMLAnchorElement): string => {
  try {
    return new URL(a.href, window.location.origin).pathname;
  } catch {
    return "";
  }
};

const linksFor = (path: string): HTMLAnchorElement[] =>
  Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).filter(
    (a) => pathOf(a) === path
  );

const visible = (el: HTMLElement | undefined): el is HTMLElement =>
  Boolean(el && el.offsetParent !== null);

interface TourGuideProps {
  app: string;
}

export default function TourGuide({ app }: TourGuideProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const [i, setI] = useState(0);
  const [offer, setOffer] = useState(false);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const startedAt = useRef("/");
  const key = `dh_tour_seen_${app}`;

  const seen = useCallback(() => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return true;
    }
  }, [key]);

  const markSeen = useCallback(() => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* storage may be blocked */
    }
  }, [key]);

  const pick = useCallback(() => {
    const inNav = STEPS.filter((s) => linksFor(s.path).length > 0);
    if (inNav.length < 2) return STEPS.filter((s) => !s.perm);
    return STEPS.filter((s) => s.always || linksFor(s.path).length > 0);
  }, []);

  const start = useCallback(() => {
    setOffer(false);
    startedAt.current = window.location.pathname;
    setSteps(pick());
    setI(0);
  }, [pick]);

  const end = useCallback(
    (done: boolean) => {
      markSeen();
      setSteps(null);
      document.querySelectorAll(".tg-hl").forEach((e) => e.classList.remove("tg-hl"));
      if (!done && startedAt.current) navigate(startedAt.current);
    },
    [markSeen, navigate]
  );

  const move = useCallback(
    (d: number) => {
      if (!steps) return;
      const n = i + d;
      if (n < 0) return;
      if (n >= steps.length) {
        end(true);
        return;
      }
      setI(n);
    },
    [steps, i, end]
  );

  useEffect(() => {
    window.addEventListener("dh:tour", start);
    return () => window.removeEventListener("dh:tour", start);
  }, [start]);

  useEffect(() => {
    if (seen()) return undefined;
    const t = setTimeout(() => setOffer(true), 1200);
    return () => clearTimeout(t);
  }, [seen]);

  const step = steps ? steps[i] : null;

  useEffect(() => {
    if (!step) return;
    if (location.pathname !== step.path) navigate(step.path);
  }, [step, location.pathname, navigate]);

  useEffect(() => {
    if (!step) return undefined;
    const t = setTimeout(() => {
      document.querySelectorAll(".tg-hl").forEach((e) => e.classList.remove("tg-hl"));
      const link = linksFor(step.path).find(visible);
      if (link) {
        link.classList.add("tg-hl");
        link.scrollIntoView({ block: "nearest" });
      }
      if (nextRef.current) nextRef.current.focus({ preventScroll: true });
    }, 150);
    return () => clearTimeout(t);
  }, [step, location.pathname]);

  useEffect(() => {
    if (!steps) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end(false);
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [steps, move, end]);

  if (offer && !steps) {
    return (
      <div className="tg-offer" role="dialog" aria-labelledby="tgOfferT">
        <b id="tgOfferT">New here? Take the tour</b>
        <p>
          A short walk through every page in your menu: what it&apos;s for, what you can do there,
          the rules to know and, where money moves, each step in order.
        </p>
        <div className="tg-row">
          <button type="button" className="tg-btn tg-main" onClick={start}>
            Start the tour
          </button>
          <button
            type="button"
            className="tg-btn"
            onClick={() => {
              setOffer(false);
              markSeen();
            }}
          >
            Not now
          </button>
        </div>
        <small>
          You can start it any time from <b>Tour guide</b> in the menu.
        </small>
      </div>
    );
  }
  if (!step || !steps) return null;
  const n = steps.length;
  return (
    <div className="tg-card" role="dialog" aria-modal="false" aria-labelledby="tgTitle">
      <div className="tg-k" aria-live="polite">
        Tour guide · {i + 1} of {n}
      </div>
      <h3 id="tgTitle">{step.title}</h3>
      <p className="tg-what">{step.what}</p>
      {step.can.length > 0 && (
        <>
          <div className="tg-h">What you can do here</div>
          <ul>
            {step.can.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {step.rules.length > 0 && (
        <>
          <div className="tg-h">Good to know</div>
          <ul className="tg-rules">
            {step.rules.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
      {step.tip && (
        <p className="tg-tip">
          <b>Tip:</b> {step.tip}
        </p>
      )}
      {step.flows && step.flows.length > 0 && (
        <>
          <div className="tg-h">Step by step</div>
          {step.flows.map((f, k) => (
            <details className="tg-flow" key={f.title} open={k === 0}>
              <summary>{f.title}</summary>
              <ol>
                {f.steps.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ol>
            </details>
          ))}
        </>
      )}
      <div className="tg-bar" aria-hidden="true">
        <i style={{ width: `${Math.round(((i + 1) / n) * 100)}%` }} />
      </div>
      <div className="tg-row">
        <label className="tg-jump">
          <span className="tg-sr">Go to page</span>
          <select
            value={i}
            onChange={(e) => setI(Number(e.target.value))}
            aria-label="Go to page"
          >
            {steps.map((s, k) => (
              <option key={s.path} value={k}>
                {k + 1}. {s.title}
              </option>
            ))}
          </select>
        </label>
        <span className="tg-sp" />
        <button type="button" className="tg-btn" onClick={() => end(false)}>
          Close
        </button>
        <button type="button" className="tg-btn" onClick={() => move(-1)} disabled={i === 0}>
          Back
        </button>
        <button type="button" className="tg-btn tg-main" ref={nextRef} onClick={() => move(1)}>
          {i === n - 1 ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}
