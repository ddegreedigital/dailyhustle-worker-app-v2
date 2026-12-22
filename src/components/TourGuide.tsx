import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

interface TourStep {
  to: string;
  title: string;
  text: string;
  bullets: string[];
  tip: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    to: "/dashboard",
    title: "Getting started",
    text: "Your DailyHustle home screen — balance, tasks and bonuses at a glance.",
    bullets: [
      "Check your wallet balance with one-tap privacy toggle",
      "Jump straight into available, ongoing or completed tasks",
      "Track your Rolling Jacket streak and bonus progress",
    ],
    tip: "Complete KYC early so withdrawals go through without being held.",
  },
  {
    to: "/dashboard/tasks",
    title: "Find & do tasks",
    text: "Browse available jobs, follow instructions, and submit your proof.",
    bullets: [
      "Filter between Available, Ongoing and Completed tasks",
      "See exact worker pay and remaining slots before applying",
      "Rate employers or appeal a rejected submission directly",
    ],
    tip: "Read every instruction carefully before uploading proof to keep your approval rate high.",
  },
  {
    to: "/dashboard/wallet",
    title: "Wallet & withdrawals",
    text: "Withdraw your earnings or spend them on airtime, data and bills.",
    bullets: [
      "Request bank payouts when you meet the minimum — or unlock Rolling Jacket",
      "Use Other options for airtime, data and bill cashouts",
      "Track held withdrawals awaiting ID verification",
    ],
    tip: "Hit your Rolling Jacket streak to waive the minimum withdrawal once.",
  },
  {
    to: "/dashboard/stats",
    title: "My stats",
    text: "See what you earned over time and how your work is reviewed.",
    bullets: [
      "Switch between 7, 30 and 90 day windows",
      "Check your approval rate and current worker level",
      "See which task categories pay you the most",
    ],
    tip: "Keeping your approval rate above 90% unlocks higher levels.",
  },
  {
    to: "/dashboard/portfolio",
    title: "My portfolio",
    text: "Showcase your best creative briefs — private or public.",
    bullets: [
      "Track submitted, shortlisted and chosen entries",
      "Earn badges as employers select your work",
      "Control which entries employers can preview",
    ],
    tip: "Public previews are watermarked and never show the brief or brand name.",
  },
  {
    to: "/dashboard/transactions",
    title: "Transactions",
    text: "A full history of every credit and debit on your wallet.",
    bullets: [
      "Search by reference or description",
      "Filter by All, Credit or Debit",
      "Tap any row to inspect the full receipt details",
    ],
    tip: "Keep your transaction reference handy if you contact support about a payout.",
  },
  {
    to: "/dashboard/notifications",
    title: "Notifications",
    text: "Stay up to date on task approvals, bonuses and wallet activity.",
    bullets: [
      "Search past alerts quickly",
      "Unread badge stays live in your navigation bar",
    ],
    tip: "Turn on device alerts in Settings so you never miss a high-paying task.",
  },
  {
    to: "/dashboard/referrals",
    title: "Referrals",
    text: "Invite friends and share special tasks to earn referral rewards.",
    bullets: [
      "Set a referral goal to unlock your unique referral code",
      "Share standalone special task links for extra rewards",
      "Track every friend who signed up and what you earned",
    ],
    tip: "Remind friends to enter your code during sign-up so you get credited.",
  },
  {
    to: "/dashboard/support",
    title: "Support",
    text: "Get help whenever you need it.",
    bullets: [
      "Search common answers in the FAQ",
      "Submit a support ticket right inside the app",
      "Reach the team directly on WhatsApp or email",
    ],
    tip: "Include the task title or transaction reference for faster help.",
  },
  {
    to: "/dashboard/settings",
    title: "Settings & KYC",
    text: "Manage your profile, security, verification and bank accounts.",
    bullets: [
      "Update your name and profile picture",
      "Complete KYC verification to unlock all withdrawals",
      "Add or manage verified bank accounts for payouts",
    ],
    tip: "Make sure your bank account name matches your DailyHustle profile.",
  },
];

interface TourGuideProps {
  open: boolean;
  onClose: () => void;
}

export default function TourGuide({ open, onClose }: TourGuideProps) {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [ringStyle, setRingStyle] = useState<React.CSSProperties | null>(null);

  const step = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    setIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    navigate(step.to);

    const updateRing = () => {
      const target =
        Array.from(document.querySelectorAll(`.side a[href="${step.to}"], .tabbar a[href="${step.to}"]`)).find(
          (el) => (el as HTMLElement).offsetParent !== null
        ) || document.querySelector(".dh-main .ph");
      if (!target) {
        setRingStyle(null);
        return;
      }
      const r = target.getBoundingClientRect();
      setRingStyle({
        left: Math.max(4, r.left - 6),
        top: Math.max(4, r.top - 6),
        width: Math.min(window.innerWidth - 8, r.width + 12),
        height: r.height + 12,
      });
    };

    const t = setTimeout(updateRing, 120);
    window.addEventListener("resize", updateRing);
    window.addEventListener("scroll", updateRing, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", updateRing);
      window.removeEventListener("scroll", updateRing, true);
    };
  }, [open, index, navigate, step.to]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {ringStyle && <div className="tg-ring" style={ringStyle} aria-hidden="true" />}
      <div className="tg-card" role="dialog" aria-modal="false" aria-labelledby="dh-tour-title">
        <div className="tg-k">
          Tour guide · {index + 1} of {TOUR_STEPS.length}
        </div>
        <h3 id="dh-tour-title">{step.title}</h3>
        <p>{step.text}</p>
        <ul className="tg-list">
          {step.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <p className="tg-tip">
          <b>Tip:</b> {step.tip}
        </p>
        <div className="tg-bar" aria-hidden="true">
          <i style={{ width: `${Math.round(((index + 1) / TOUR_STEPS.length) * 100)}%` }} />
        </div>
        <div className="tg-row">
          <select
            className="tg-jump"
            aria-label="Jump to a module"
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          >
            {TOUR_STEPS.map((st, k) => (
              <option key={st.to} value={k}>
                {k + 1}. {st.title}
              </option>
            ))}
          </select>
        </div>
        <div className="tg-row" style={{ marginTop: 8 }}>
          <button type="button" className="dh-btn s" onClick={onClose}>
            {isLast ? "Close" : "Skip tour"}
          </button>
          <span className="sp" />
          {index > 0 && (
            <button type="button" className="dh-btn s" onClick={() => setIndex((i) => i - 1)}>
              Back
            </button>
          )}
          <button
            type="button"
            className="dh-btn p s"
            onClick={() => (isLast ? onClose() : setIndex((i) => i + 1))}
          >
            {isLast ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}
