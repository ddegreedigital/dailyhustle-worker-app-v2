import React from "react";
import { useNavigate } from "react-router-dom";

const money = (n) => `₦${Number(n || 0).toLocaleString()}`;

/**
 * Shows how far the worker is through their rolling jacket run and what the
 * jacket buys them: one withdrawal of any amount, no minimum.
 *
 * `status` is the payload from GET /users/me/rolling-jacket.
 */
export default function RollingJacketCard({ status, loading }) {
  const navigate = useNavigate();

  // Render nothing until the status is known. An admin can switch the jacket
  // off entirely, so showing a placeholder first would flash a card that then
  // vanishes and read as a bug.
  if (loading) return null;

  // Nothing to show if an admin has switched the promotion off, or if the
  // status could not be loaded at all.
  if (!status || status.is_enabled === false) return null;

  const {
    current_rolls = 0,
    target_rolls = 0,
    rolls_remaining = 0,
    progress_percent = 0,
    is_unlocked = false,
    best_streak = 0,
    jackets_hit = 0,
    minimum_withdrawal = 0,
  } = status;

  return (
    <div className={`dh-jacket ${is_unlocked ? "unlocked" : ""}`}>
      <style>{jacketStyles}</style>

      <div className="dh-jacket-head">
        <div className="dh-jacket-title">
          <span className="dh-jacket-emoji">{is_unlocked ? "🏆" : "🎽"}</span>
          <div>
            <div className="dh-jacket-name">Rolling Jacket</div>
            <div className="dh-jacket-sub">
              {is_unlocked
                ? "You hit it — withdraw any amount, no minimum."
                : `Get ${target_rolls} tasks approved in a row to withdraw any amount.`}
            </div>
          </div>
        </div>
        <div className="dh-jacket-count">
          {current_rolls}
          <span>/{target_rolls}</span>
        </div>
      </div>

      {/* One pip per roll, so the streak reads at a glance. */}
      <div className="dh-jacket-pips" role="img"
        aria-label={`${current_rolls} of ${target_rolls} rolls completed`}>
        {Array.from({ length: target_rolls }, (_, i) => (
          <span
            key={i}
            className={`dh-jacket-pip ${i < current_rolls ? "filled" : ""}`}
          />
        ))}
      </div>

      <div className="dh-jacket-bar">
        <div
          className="dh-jacket-bar-fill"
          style={{ width: `${Math.min(progress_percent, 100)}%` }}
        />
      </div>

      <div className="dh-jacket-msg">
        {is_unlocked ? (
          <>
            Your next withdrawal ignores the {money(minimum_withdrawal)}{" "}
            minimum. After it, the run starts again from zero.
          </>
        ) : rolls_remaining === 0 ? (
          <>Get a task approved to start your run.</>
        ) : (
          <>
            <strong>{rolls_remaining}</strong> more approved task
            {rolls_remaining === 1 ? "" : "s"} in a row and the{" "}
            {money(minimum_withdrawal)} minimum is waived for one withdrawal. A
            rejected task resets the run.
          </>
        )}
      </div>

      <div className="dh-jacket-foot">
        <span className="dh-jacket-stat">
          Best run: <strong>{best_streak}</strong>
        </span>
        <span className="dh-jacket-stat">
          Jackets hit: <strong>{jackets_hit}</strong>
        </span>
        <button
          className="dh-jacket-btn"
          onClick={() => {
            if (is_unlocked) {
              navigate("/dashboard/wallet");
            } else {
              localStorage.setItem("tasksActiveTab", "available");
              navigate("/dashboard/tasks");
            }
          }}
        >
          {is_unlocked ? "Withdraw now" : "Keep rolling"}
          <i className="bi bi-arrow-right" />
        </button>
      </div>
    </div>
  );
}

const jacketStyles = `
  .dh-jacket {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 1rem;
    padding: 1.2rem;
    box-shadow: var(--shadow);
    margin-bottom: 1.5rem;
  }
  .dh-jacket.unlocked {
    border-color: #f5a524;
    background:
      linear-gradient(135deg, rgba(245, 165, 36, 0.12), transparent 60%),
      var(--card);
  }
  .dh-jacket-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 0.9rem;
  }
  .dh-jacket-title {
    display: flex;
    align-items: flex-start;
    gap: 0.7rem;
  }
  .dh-jacket-emoji {
    font-size: 1.6rem;
    line-height: 1;
  }
  .dh-jacket-name {
    font-size: 1.05rem;
    font-weight: 700;
  }
  .dh-jacket-sub {
    font-size: 0.82rem;
    color: var(--muted);
    margin-top: 0.15rem;
  }
  .dh-jacket-count {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--dh-red);
    white-space: nowrap;
  }
  .dh-jacket-count span {
    font-size: 0.95rem;
    color: var(--muted);
    font-weight: 500;
  }
  .dh-jacket-pips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-bottom: 0.6rem;
  }
  .dh-jacket-pip {
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: transparent;
  }
  .dh-jacket-pip.filled {
    background: var(--dh-red);
    border-color: var(--dh-red);
  }
  .dh-jacket.unlocked .dh-jacket-pip.filled {
    background: #f5a524;
    border-color: #f5a524;
  }
  .dh-jacket-bar {
    height: 8px;
    border-radius: 999px;
    background: var(--border);
    overflow: hidden;
    margin-bottom: 0.75rem;
  }
  .dh-jacket-bar-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #e53e3e, #ff6a33);
    transition: width 0.4s ease;
  }
  .dh-jacket.unlocked .dh-jacket-bar-fill {
    background: linear-gradient(90deg, #f5a524, #ffd166);
  }
  .dh-jacket-msg {
    font-size: 0.85rem;
    color: var(--muted);
    line-height: 1.5;
  }
  .dh-jacket-msg strong {
    color: var(--text);
  }
  .dh-jacket-foot {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
    margin-top: 0.9rem;
    padding-top: 0.8rem;
    border-top: 1px solid var(--border);
  }
  .dh-jacket-stat {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .dh-jacket-stat strong {
    color: var(--text);
  }
  .dh-jacket-btn {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--dh-red);
    color: #fff;
    border: none;
    border-radius: 0.7rem;
    padding: 0.5rem 1rem;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: 0.2s;
  }
  .dh-jacket-btn:hover {
    transform: translateY(-1px);
    filter: brightness(1.05);
  }
  .dh-jacket.unlocked .dh-jacket-btn {
    background: #f5a524;
    color: #1a1a1a;
  }
`;
