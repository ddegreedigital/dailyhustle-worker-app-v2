import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { claimBonus, getBonusOptions } from "../../services/services";

// ─── Colours; the bonus tiers themselves come from DailyHustle (server) ──────
const COLOURS = [
  { color: "#FF6B6B", shade: "#c0392b", light: "#FFB3B3" },
  { color: "#FFA502", shade: "#e67e22", light: "#FFD68A" },
  { color: "#c62828", shade: "#a93226", light: "#ff8a80" },
  { color: "#ff6a33", shade: "#e03e00", light: "#ffab91" },
];

interface BonusTier {
  amount: number;
  percentage: number;
  bonus: number;
}

interface BalloonConfig extends BonusTier {
  percent: string;
  reward: number;
  color: string;
  shade: string;
  light: string;
}

interface BalloonItem extends BalloonConfig {
  id: number;
  x: number;
  size: number;
  speed: number;
  delay: number;
  wobble: number;
}

function rand(a: number, b: number) { return a + Math.random() * (b - a); }

// reward = the earnings target; bonus = what the worker gets when they reach it.
const toConfig = (tiers: BonusTier[]): BalloonConfig[] =>
  tiers.map((t, i) => ({
    ...t,
    percent: `${t.percentage}%`,
    reward: t.amount,
    ...COLOURS[i % COLOURS.length],
  }));

function makeBalloons(config: BalloonConfig[], count = 14): BalloonItem[] {
  if (!config.length) return [];
  return Array.from({ length: count }, (_, i) => {
    const cfg = config[Math.floor(Math.random() * config.length)];
    return {
      id: i,
      ...cfg,
      x: rand(3, 88),           // % from left of viewport
      size: rand(68, 105),       // px
      speed: rand(7, 15),        // float cycle seconds
      delay: rand(0, 5),         // stagger start
      wobble: rand(-14, 14),     // horizontal px wobble
    };
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
interface BalloonGameProps {
  isDark?: boolean;
  onDismiss?: () => void;
  onClose?: () => void;
}

export default function BalloonGame({ onDismiss, onClose }: BalloonGameProps) {
  const navigate = useNavigate();
  const [balloons, setBalloons] = useState<BalloonItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "full" | "claimed">("loading");
  const [popped, setPopped] = useState<BalloonItem | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    getBonusOptions()
      .then((r) => {
        const d = (r.data?.data || {}) as { claimed?: boolean; enabled?: boolean; tiers?: BonusTier[] };
        if (d.claimed) { setState("claimed"); return; }
        if (!d.enabled || !Array.isArray(d.tiers) || !d.tiers.length) { setState("full"); return; }
        setBalloons(makeBalloons(toConfig(d.tiers), 14));
        setState("ready");
      })
      .catch(() => setState("full"));
  }, []);

  async function handlePop(balloon: BalloonItem, e: React.MouseEvent) {
    if (popped || claiming) return;
    e.stopPropagation();

    setClaiming(true);
    setPopped(balloon);

    try {
      await claimBonus(balloon.reward, balloon.percentage);
      toast.success(`Bonus picked: earn ₦${balloon.reward.toLocaleString()} and get ₦${balloon.bonus.toLocaleString()}.`);
      setTimeout(() => setShowModal(true), 420);
    } catch (error: unknown) {
      console.error('Failed to claim bonus:', error);
      const err = error as { response?: { data?: { message?: string } } };
      const errorMsg = err.response?.data?.message || 'Failed to claim bonus. Please try again.';
      toast.error(errorMsg);
      setPopped(null);
      setClaiming(false);
    }
  }

  const handleClose = onDismiss || onClose;

  return (
    <>
      <style>{`
        /* ── Balloon float animation ── */
        @keyframes dh-float {
          0%   { transform: translateY(0) translateX(var(--w)); }
          25%  { transform: translateY(-30vh) translateX(calc(var(--w) * -1)); }
          50%  { transform: translateY(-60vh) translateX(var(--w)); }
          75%  { transform: translateY(-95vh) translateX(calc(var(--w) * -.5)); }
          100% { transform: translateY(-130vh) translateX(0); }
        }
        @keyframes dh-pop {
          0%  { transform: scale(1);   opacity: 1; }
          45% { transform: scale(1.9); opacity: .5; }
          100%{ transform: scale(0);   opacity: 0; }
        }
        @keyframes dh-modal-in {
          from { transform: scale(.75) translateY(20px); opacity: 0; }
          to   { transform: scale(1)  translateY(0);    opacity: 1; }
        }
        @keyframes dh-overlay-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes dh-pulse-btn {
          0%,100% { box-shadow: 0 0 0 0   rgba(229,62,62,.45); }
          50%     { box-shadow: 0 0 0 12px rgba(229,62,62,0);   }
        }
        @keyframes dh-shimmer {
          0%   { background-position: -200% center; }
          100% { background-position:  200% center; }
        }
        @keyframes dh-confetti {
          0%   { transform: translateY(0)   rotate(0deg);   opacity: 1; }
          100% { transform: translateY(55px) rotate(720deg); opacity: 0; }
        }
        @keyframes dh-balloon-entry {
          from { opacity: 0; transform: scale(.5) translateY(30px); }
          to   { opacity: 1; transform: scale(1)  translateY(0); }
        }

        /* ── Floating balloons layer — no background ── */
        .dh-balloons-layer {
          position: fixed;
          inset: 0;
          pointer-events: none;   /* clicks pass through by default */
          z-index: 9000;
          overflow: hidden;
        }

        /* Close button */
        .dh-balloons-close {
          position: absolute;
          top: 18px;
          right: 18px;
          width: 34px; height: 34px;
          border-radius: 50%;
          background: #c62828;
          border: 2px solid #fff;
          color: #fff;
          font-size: 1rem;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          pointer-events: all;
          box-shadow: 0 4px 14px rgba(229,62,62,.45);
          transition: transform .2s, background .2s;
          z-index: 9001;
        }
        .dh-balloons-close:hover { transform: scale(1.12); background: #c0392b; }

        /* Each balloon wrapper */
        .dh-balloon-item {
          position: absolute;
          bottom: -150px;
          pointer-events: auto;      /* balloons ARE clickable */
          cursor: pointer;
          user-select: none;
          animation: dh-float var(--spd) linear var(--dly) infinite;
          --w: var(--wobble);
          transform-origin: bottom center;
        }
        .dh-balloon-item:hover svg {
          filter: brightness(1.14) drop-shadow(0 0 12px rgba(229,62,62,.55));
        }
        .dh-balloon-item.is-popped {
          animation: dh-pop .42s ease-out forwards !important;
          pointer-events: none;
        }

        /* Percentage label on balloon */
        .dh-balloon-label {
          position: absolute;
          top: 50%; left: 50%;
          transform: translate(-50%, -56%);
          font-weight: 900;
          color: rgba(0,0,0,.72);
          pointer-events: none;
          line-height: 1;
          text-shadow: 0 1px 3px rgba(255,255,255,.55);
        }

        /* ── Congratulations modal overlay ── */
        .dh-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          background: rgba(0, 0, 0, .58);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          animation: dh-overlay-in .25s ease forwards;
        }

        /* The flying container */
        .dh-plane-wrapper {
          display: flex;
          align-items: center;
          animation: dh-plane-fly 1.8s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
          transform: translateX(120vw);
          will-change: transform;
        }

        @keyframes dh-plane-fly {
          0% { transform: translateX(120vw) rotate(-2deg); }
          60% { transform: translateX(-5vw) rotate(1.5deg); }
          85% { transform: translateX(2vw) rotate(-0.5deg); }
          100% { transform: translateX(0) rotate(0deg); }
        }

        /* The airplane emoji */
        .dh-plane-icon {
          font-size: 6.5rem;
          line-height: 1;
          filter: drop-shadow(-8px 15px 15px rgba(0,0,0,0.4));
          /* Flip so it points left, add slight rotation to align naturally */
          transform: scaleX(-1) rotate(15deg);
          margin-right: -45px;
          margin-top: 10px;
          z-index: 2;
          animation: dh-plane-bob 2.5s ease-in-out infinite;
        }

        @keyframes dh-plane-bob {
          0%, 100% { transform: scaleX(-1) rotate(15deg) translateY(0); }
          50% { transform: scaleX(-1) rotate(15deg) translateY(-12px); }
        }

        .dh-modal-card {
          position: relative;
          background: #fff;
          border-radius: 24px;
          padding: 3.5rem 3rem 3rem;
          text-align: center;
          max-width: 580px; /* Increased width */
          width: 95vw;
          min-height: 480px; /* Increased height */
          display: flex;
          flex-direction: column;
          justify-content: center;
          box-shadow:
            0 32px 70px rgba(0,0,0,.3),
            0 0 0 5px #fff,
            0 0 0 8px #c62828;
        }

        /* Banner ropes connecting to plane */
        .dh-modal-card::before, .dh-modal-card::after {
          content: '';
          position: absolute;
          left: -40px; /* Ropes now correctly on the left side */
          width: 45px;
          height: 3px;
          background: #fff;
          z-index: -1;
          box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        }
        .dh-modal-card::before { top: 35%; transform: rotate(18deg); }
        .dh-modal-card::after { bottom: 35%; transform: rotate(-18deg); }

        /* Confetti pieces inside modal */
        .dh-confetti-dot {
          position: absolute;
          width: 10px; height: 10px;
          border-radius: 2px;
          animation: dh-confetti var(--dur) ease-out var(--cdl) both;
          pointer-events: none;
        }

        .dh-modal-congrats {
          font-size: 1.8rem; font-weight: 900;
          color: #c62828; margin-bottom: .2rem;
        }

        .dh-modal-amount {
          font-size: 4.8rem; font-weight: 900; line-height: 1.1;
          background: linear-gradient(135deg, #c62828, #ff6a33);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin: .8rem 0 1rem;
        }

        .dh-modal-divider {
          width: 80px; height: 4px;
          background: linear-gradient(90deg, #c62828, #ff6a33);
          border-radius: 2px;
          margin: 0 auto 1.5rem;
        }

        .dh-modal-body {
          font-size: 1.15rem; color: #555; line-height: 1.6;
          margin-bottom: 2.5rem;
        }
        .dh-modal-body strong { color: #212529; }

        .dh-balloon-instruction {
          position: absolute;
          top: 12vh;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          padding: 1rem 3rem;
          border-radius: 100px;
          border: 1px solid rgba(255, 255, 255, 0.8);
          box-shadow: 
            0 20px 40px rgba(229,62,62,0.15), 
            inset 0 0 20px rgba(255,255,255,0.7);
          z-index: 100;
          pointer-events: none;
          animation: 
            dh-bounce-instr 3s infinite ease-in-out,
            dh-glow-pulse 2s infinite alternate;
          display: flex;
          align-items: center;
          gap: 12px;
          white-space: nowrap;
        }

        .dh-balloon-instruction .text {
          font-weight: 900;
          font-size: 1.5rem;
          background: linear-gradient(135deg, #c62828, #ff6a33);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          letter-spacing: -0.02em;
        }

        .dh-balloon-instruction .icon {
          font-size: 1.8rem;
          animation: dh-wiggle 2s infinite ease-in-out;
          filter: drop-shadow(0 4px 6px rgba(0,0,0,0.15));
        }

        @keyframes dh-bounce-instr {
          0%, 100% { transform: translateX(-50%) translateY(0); }
          50% { transform: translateX(-50%) translateY(-15px); }
        }

        @keyframes dh-glow-pulse {
          0% { box-shadow: 0 20px 40px rgba(229,62,62,0.15), inset 0 0 20px rgba(255,255,255,0.7); }
          100% { box-shadow: 0 25px 60px rgba(229,62,62,0.4), inset 0 0 20px rgba(255,255,255,0.9); }
        }

        @keyframes dh-wiggle {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-12deg) scale(1.15); }
          75% { transform: rotate(12deg) scale(1.15); }
        }

        .dh-buttons-row {
          display: flex;
          gap: 1rem;
        }

        .dh-modal-cta {
          flex: 1;
          background: linear-gradient(135deg, #c62828, #ff6a33);
          color: #fff; border: none;
          border-radius: 13px;
          padding: 1rem 1.2rem;
          font-size: 1.05rem; font-weight: 800;
          cursor: pointer;
          letter-spacing: .02em;
          transition: all .2s;
          animation: dh-pulse-btn 2s ease-in-out infinite;
        }
        .dh-modal-cta:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 28px rgba(229,62,62,.4);
        }

        .dh-modal-again {
          flex: 1;
          background: none;
          border: 2px solid #dee2e6;
          color: #666; border-radius: 12px;
          padding: 1rem 1.2rem;
          font-size: 1rem; font-weight: 700;
          cursor: pointer;
          transition: all .2s;
        }
        .dh-modal-again:hover { border-color: #c62828; color: #c62828; }

        @media (max-width: 500px) {
          .dh-modal-amount { font-size: 3rem; }
          .dh-modal-card   { padding: 2rem 1.5rem 1.8rem; }
          .dh-plane-icon { font-size: 3.5rem; margin-right: -15px; }
          .dh-buttons-row { flex-direction: column; }
        }
      `}</style>

      {/* ── Balloons float freely over the dashboard — no background ── */}
      <div className="dh-balloons-layer">
        {/* Close (dismiss) button */}
        <button className="dh-balloons-close" onClick={handleClose} title="Close">✕</button>

        {!popped && (
          <div className="dh-balloon-instruction">
            <span className="icon">👇</span>
            <span className="text">{state === "loading" ? "Loading bonuses…" : state === "claimed" ? "You've already picked your earning bonus. Keep earning to unlock it!" : state === "full" ? "Earning bonuses are full for this month. Check back next month!" : "Pop a balloon to pick your earning bonus!"}</span>
            <span className="icon">🎁</span>
          </div>
        )}

        {balloons.map((b, idx) => (
          <div
            key={b.id}
            className={`dh-balloon-item${popped?.id === b.id ? " is-popped" : ""}`}
            style={{
              left: `${b.x}%`,
              "--spd":         `${b.speed}s`,
              "--dly":         `${b.delay}s`,
              "--wobble":      `${b.wobble}px`,
              "--entry-delay": `${idx * 0.06}s`,
              opacity: popped && popped.id !== b.id ? 0.18 : 1,
              transition: "opacity .4s ease",
            } as React.CSSProperties}
            onClick={e => handlePop(b, e)}
          >
            {/* SVG Balloon */}
            <svg
              width={b.size}
              height={b.size * 1.25}
              viewBox="0 0 100 125"
              xmlns="http://www.w3.org/2000/svg"
              style={{ display: "block" }}
            >
              <defs>
                <radialGradient id={`rg-${b.id}`} cx="35%" cy="30%" r="60%">
                  <stop offset="0%"   stopColor={b.light} />
                  <stop offset="60%"  stopColor={b.color} />
                  <stop offset="100%" stopColor={b.shade} />
                </radialGradient>
                <radialGradient id={`sh-${b.id}`} cx="30%" cy="25%" r="35%">
                  <stop offset="0%"   stopColor="rgba(255,255,255,.55)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)"   />
                </radialGradient>
              </defs>
              {/* Body */}
              <ellipse cx="50" cy="48" rx="38" ry="46" fill={`url(#rg-${b.id})`} />
              {/* Shine */}
              <ellipse cx="37" cy="30" rx="13" ry="9"  fill={`url(#sh-${b.id})`} />
              {/* Knot */}
              <ellipse cx="50" cy="93" rx="5"  ry="4"  fill={b.shade} />
              {/* String */}
              <path
                d="M50 97 Q54 108 50 118 Q46 108 50 108"
                stroke={b.shade} strokeWidth="1.5"
                fill="none" strokeLinecap="round"
              />
            </svg>

            {/* Percentage label — no reward shown */}
            <div
              className="dh-balloon-label"
              style={{ fontSize: Math.max(10, b.size * 0.165) + "px" }}
            >
              {b.percent}
            </div>
          </div>
        ))}
      </div>

      {/* ── Congratulations modal — only after popping ── */}
      {showModal && popped && (
        <div className="dh-modal-overlay">
          <div className="dh-plane-wrapper">
            <div className="dh-plane-icon">✈️</div>
            <div className="dh-modal-card">
              {/* Confetti inside the card */}
              {["#c62828","#ff6a33","#FFD700","#7BED9F","#70A1FF","#FF69B4","#fff"].map((c, i) => (
                <div key={i} className="dh-confetti-dot" style={{
                  left:  rand(5, 90) + "%",
                  top:   rand(0, 8)  + "%",
                  background: c,
                  "--dur": rand(.9, 1.6) + "s",
                  "--cdl": rand(0, .45)  + "s",
                } as React.CSSProperties} />
              ))}

              <div className="dh-modal-congrats">Congratulations! 🎉</div>
              <div className="dh-modal-amount">₦{popped.bonus.toLocaleString()}</div>
              <div className="dh-modal-divider" />

              <p className="dh-modal-body">
                You unlocked a{" "}
                <strong>₦{popped.bonus.toLocaleString()} bonus</strong> ({popped.percent} of ₦{popped.reward.toLocaleString()}).<br />
                Earn ₦{popped.reward.toLocaleString()} from approved tasks and it&apos;s paid into your wallet automatically.
              </p>

              <div className="dh-buttons-row">
                <button
                  className="dh-modal-cta"
                  onClick={() => navigate("/dashboard/tasks")}
                  style={{ width: '100%' }}
                >
                  🚀 Start Earning Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
