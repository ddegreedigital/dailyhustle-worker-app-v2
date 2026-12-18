import { matchPath, useLocation, useNavigate } from "react-router-dom";

/**
 * Back button shown above every page except home. rules: [[pattern, parent]]
 * where parent is where Back goes when there is no earlier page in this tab
 * (a shared link or a fresh PWA launch), or null when the page has its own Back.
 */
interface BackBarProps {
  home: string;
  rules?: Array<[string, string | null]>;
  fallback?: string;
}

export default function BackBar({ home, rules = [], fallback }: BackBarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === home) return null;
  const rule = rules.find(([p]) => matchPath({ path: p, end: true }, clean));
  if (rule && rule[1] === null) return null;
  const parent = rule ? rule[1] : (fallback || home);
  const go = () => {
    const idx = window.history.state && window.history.state.idx;
    if (typeof idx === "number" && idx > 0) navigate(-1);
    else navigate(parent);
  };
  return (
    <div className="dh-backbar">
      <button type="button" onClick={go} aria-label="Go back to the previous page">
        <span aria-hidden="true">←</span> Back
      </button>
    </div>
  );
}
