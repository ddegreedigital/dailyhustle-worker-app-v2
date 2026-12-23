import React, { useState, useEffect, useMemo } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { useTheme } from "../../hooks/useThemeContext";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../services/api";
import {
  getRollingJacket,
  getAvailableTasks,
  getInsights,
  getNotifications,
  getTransactions,
} from "../../services/services";
import BalloonGame from "../../components/BalloonGame/BalloonGame";
import TaskCategoriesRewards from "../../components/TaskCategoriesRewards/TaskCategoriesRewards";
import AlertsCard from "../../components/AlertsCard";
import StartedTasks from "../../components/StartedTasks";

const money = (n: number | string | null | undefined, dec = 0) =>
  `₦${Number(n || 0).toLocaleString("en-NG", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;

const ini = (s: string) =>
  String(s || "T")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "T";

const relTime = (d?: string) => {
  if (!d) return "";
  const ms = Date.now() - new Date(d).getTime();
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const dy = Math.floor(hr / 24);
  return `${dy}d ago`;
};

export default function Dashboard() {
  const { userData } = useAppData();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const [showBalance, setShowBalance] = useState(true);
  const [showGame, setShowGame] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [taskStats, setTaskStats] = useState({
    completedJobs: 0,
    pendingJobs: 0,
    availableJobs: 0,
  });
  const [rollingJacket, setRollingJacket] = useState<any>(null);
  const [jacketLoading, setJacketLoading] = useState(true);
  const [availableTasks, setAvailableTasks] = useState<any[]>([]);
  const [ongoingTasks, setOngoingTasks] = useState<any[]>([]);
  const [insights, setInsights] = useState<any>(null);
  const [bonusData, setBonusData] = useState<any>(null);
  const [recentNotes, setRecentNotes] = useState<any[]>([]);
  const [heldTxs, setHeldTxs] = useState<any[]>([]);

  const isDark = theme === "dark";

  useEffect(() => {
    const baseURL =
      import.meta.env.VITE_API_BASE_URL ||
      "https://dailyhustle-backend-v2-1.onrender.com/api/v1";

    const loadAll = async () => {
      try {
        const [statsRes, userRes, bonusRes] = await Promise.allSettled([
          fetch(`${baseURL}/tasks/stats/users`, {
            credentials: "include",
            headers: { "x-dh-app": "user" },
          }).then((r) => r.json()),
          fetch(`${baseURL}/users/me`, {
            credentials: "include",
            headers: { "x-dh-app": "user" },
          }).then((r) => r.json()),
          fetch(`${baseURL}/users/me/bonus-balance`, {
            credentials: "include",
            headers: { "x-dh-app": "user" },
          }).then((r) => (r.ok ? r.json() : null)),
        ]);

        if (statsRes.status === "fulfilled" && statsRes.value?.data) {
          setTaskStats({
            completedJobs: statsRes.value.data.completed_jobs || 0,
            pendingJobs: statsRes.value.data.pending_jobs || 0,
            availableJobs: statsRes.value.data.available_jobs || 0,
          });
        }
        if (userRes.status === "fulfilled" && userRes.value?.data) {
          setUserProfile(userRes.value.data);
        }
        if (bonusRes.status === "fulfilled" && bonusRes.value?.data) {
          setBonusData(bonusRes.value.data);
        }
      } catch (e) {
        console.error("Dashboard profile/stats load error:", e);
      }
    };

    loadAll();

    getRollingJacket()
      .then((res) => setRollingJacket(res.data?.data || null))
      .catch(() => setRollingJacket(null))
      .finally(() => setJacketLoading(false));

    getAvailableTasks()
      .then((res) => setAvailableTasks(res.data?.data?.data || []))
      .catch(() => setAvailableTasks([]));

    api
      .get("/tasks/users?type=ongoing")
      .then((res) => setOngoingTasks(res.data?.data?.data || []))
      .catch(() => setOngoingTasks([]));

    getInsights(30)
      .then((res) => setInsights(res.data?.data || null))
      .catch(() => setInsights(null));

    getNotifications()
      .then((res) => setRecentNotes((res.data?.data?.data || []).slice(0, 5)))
      .catch(() => setRecentNotes([]));

    getTransactions(1, 10)
      .then((res) => {
        const list = res.data?.data?.data || [];
        setHeldTxs(list.filter((t: any) => t.status === "held_kyc"));
      })
      .catch(() => setHeldTxs([]));
  }, []);

  const user = (userData || {}) as Record<string, any>;
  const displayName = userProfile?.first_name || user.first_name || user.username || "Worker";
  const balance = Number(userProfile?.balance ?? user.balance ?? 0);
  const currency = !user.currency || user.currency === "NGN" ? "₦" : user.currency;
  const isVerified = Boolean(userProfile?.kyc?.is_approved ?? user.kyc?.is_approved);
  const kycStatus = userProfile?.kyc?.status ?? user.kyc?.status;

  // Derived ongoing / resubmit / pending review data matching WV.dash()
  const { todo, waitingProofs, pendingAmount, resubmitCount } = useMemo(() => {
    const todoList: any[] = [];
    const waitList: any[] = [];
    let pendSum = 0;
    let resub = 0;

    for (const item of ongoingTasks) {
      const status = String(item.approval_status || "").toUpperCase();
      const progress = String(item.progress_status || item.status || "").toUpperCase();
      const task = item.task || item;
      const amt = Number(task?.reward?.amount_per_worker ?? task?.reward?.amount ?? 0);

      if (status === "RESUBMIT") {
        resub += 1;
        todoList.push(item);
      } else if (progress === "STARTED" || (!status && item.proof_id)) {
        todoList.push(item);
      } else {
        waitList.push(item);
        pendSum += amt;
      }
    }

    return {
      todo: todoList,
      waitingProofs: waitList,
      pendingAmount: pendSum,
      resubmitCount: resub,
    };
  }, [ongoingTasks]);

  const minWithdraw = rollingJacket?.minimum_withdrawal ?? 1000;
  const jacketOn = rollingJacket?.is_enabled !== false;
  const jacketTarget = rollingJacket?.target_rolls ?? 5;
  const jacketCurrent = rollingJacket?.current_rolls ?? 0;
  const jacketUnlocked = rollingJacket?.can_withdraw_any_amount === true || rollingJacket?.is_unlocked === true;
  const jacketBest = rollingJacket?.best_streak ?? 0;
  const jacketHits = rollingJacket?.jackets_hit ?? 0;
  const toGo = Math.max(0, minWithdraw - balance);
  const heldTotal = heldTxs.reduce((s, t) => s + Number(t.amount || 0), 0);

  const bonusCurrent = Number(bonusData?.amount_claimed || 0);
  const bonusTarget = Number(bonusData?.amount || 0);
  const bonusPct = bonusTarget > 0 ? Math.min(100, Math.round((bonusCurrent / bonusTarget) * 100)) : 0;

  const openTasksTab = (tab: "available" | "ongoing" | "completed") => {
    localStorage.setItem("tasksActiveTab", tab);
    navigate("/dashboard/tasks");
  };

  const handleBalloonClick = () => {
    if (userProfile?.is_bonus_claimed === true) {
      toast.error("Complete your current bonus to claim another");
      return;
    }
    setShowGame(true);
  };

  const availCount = availableTasks.length || taskStats.availableJobs;

  return (
    <div className="dash">
      {/* Alerts prompt (matches prototype WV.dash order) */}
      <AlertsCard text="Get an alert when new tasks go live and when your work is approved or paid." />
      <StartedTasks />

      {/* 1. Prototype Page Header */}
      <div className="ph">
        <div>
          <h1>Hi {displayName}</h1>
          <p>
            {todo.length > 0
              ? "Finish what you started, then pick something new."
              : availCount > 0
                ? `${availCount} task${availCount === 1 ? "" : "s"} ${availCount === 1 ? "is" : "are"} open for you right now.`
                : "No new tasks right now. Check back soon."}
          </p>
        </div>
        <button
          type="button"
          className="dh-btn p"
          onClick={() => openTasksTab("available")}
        >
          Find tasks
        </button>
      </div>

      {/* 2. Needs your attention (.attn) */}
      {(heldTotal > 0 || !isVerified || resubmitCount > 0) && (
        <div className="attn">
          {heldTotal > 0 && (
            <div className="it">
              <div className="tx">
                <b>{money(heldTotal)} is waiting for your ID check</b>
                <span>It&apos;s sent as soon as your ID is approved.</span>
              </div>
              <Link to="/dashboard/settings?tab=verification" className="dh-btn p s">
                Verify my ID
              </Link>
            </div>
          )}

          {!isVerified && heldTotal === 0 && (
            <div className="it wa">
              <div className="tx">
                <b>Verify your ID to get paid</b>
                <span>
                  {kycStatus === "submitted"
                    ? "We're checking your documents now."
                    : "It takes about 2 minutes."}
                </span>
              </div>
              {kycStatus !== "submitted" && (
                <Link to="/dashboard/settings?tab=verification" className="dh-btn p s">
                  Verify now
                </Link>
              )}
            </div>
          )}

          {resubmitCount > 0 && (
            <div className="it wa">
              <div className="tx">
                <b>
                  {resubmitCount} task{resubmitCount === 1 ? " needs" : "s need"} new proof
                </b>
                <span>Fix it before the time runs out.</span>
              </div>
              <button
                type="button"
                className="dh-btn s"
                onClick={() => openTasksTab("ongoing")}
              >
                Fix now
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. Prototype 3-Column KPI Grid */}
      <div className="dh-grid g3" style={{ marginBottom: 14 }}>
        {/* Card 1: Red Hero Balance Card */}
        <div className="dh-card kpi hero">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <small>You can use now</small>
            <button
              type="button"
              className="hero-eye"
              style={{ width: 28, height: 28 }}
              onClick={() => setShowBalance((s) => !s)}
              aria-label={showBalance ? "Hide balance" : "Show balance"}
            >
              <i className={`bi ${showBalance ? "bi-eye-slash" : "bi-eye"}`} style={{ fontSize: 14 }} />
            </button>
          </div>
          <b aria-live="polite">
            {showBalance ? `${currency}${balance.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${currency}•••••`}
          </b>
          <span>
            {jacketOn && jacketUnlocked
              ? "Streak unlocked: withdraw any amount once."
              : toGo > 0
                ? `${money(toGo)} to go for a bank withdrawal.${
                    jacketOn && jacketTarget - jacketCurrent > 0 && jacketTarget - jacketCurrent <= 3
                      ? ` Or ${jacketTarget - jacketCurrent} more approval${jacketTarget - jacketCurrent === 1 ? "" : "s"} in a row unlocks any amount.`
                      : ""
                  }`
                : "Enough for a bank withdrawal."}
          </span>
          <div className="dh-row" style={{ marginTop: 12 }}>
            <Link to="/dashboard/wallet" className="dh-btn w s">
              Withdraw
            </Link>
            <Link to="/dashboard/wallet?cashout=1" className="dh-btn s hero-link-btn">
              Airtime or data
            </Link>
          </div>
        </div>

        {/* Card 2: Waiting for review */}
        <div className="dh-card kpi">
          <small>Waiting for review</small>
          <b>{money(pendingAmount)}</b>
          <span>
            {waitingProofs.length > 0 || taskStats.pendingJobs > 0
              ? `${waitingProofs.length || taskStats.pendingJobs} submission${(waitingProofs.length || taskStats.pendingJobs) === 1 ? "" : "s"} waiting. If nobody reviews in time, it is approved automatically.`
              : "Nothing waiting. Submit a task to earn."}
          </span>
        </div>

        {/* Card 3: Streak unlock (.jack exact prototype squares) */}
        <div className="dh-card">
          <div className="dh-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h3>Streak unlock</h3>
            {!jacketLoading && jacketOn ? (
              jacketUnlocked ? (
                <span className="bd ok">Unlocked</span>
              ) : (
                <span className="bd wa">
                  {Math.min(jacketCurrent, jacketTarget)} / {jacketTarget}
                </span>
              )
            ) : null}
          </div>

          {!jacketLoading && !jacketOn ? (
            <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
              Switched off by DailyHustle right now.
            </p>
          ) : (
            <>
              <div
                className="jack"
                aria-label={`${jacketCurrent} approvals in a row`}
              >
                {Array.from({ length: Math.max(1, jacketTarget) }, (_, i) => (
                  <i
                    key={i}
                    className={i < jacketCurrent || jacketUnlocked ? "on" : ""}
                  />
                ))}
              </div>
              <p className="dh-sm dh-mute" style={{ margin: 0 }}>
                {jacketUnlocked
                  ? "You can make one withdrawal of any amount, even below the minimum."
                  : jacketCurrent > 0
                    ? `Get ${Math.max(0, jacketTarget - jacketCurrent)} more task${jacketTarget - jacketCurrent === 1 ? "" : "s"} approved in a row to withdraw any amount once. A rejection resets the run.`
                    : "Get a task approved to start your run."}
              </p>
              <p className="dh-sm" style={{ margin: "6px 0 0" }}>
                Best run: {jacketBest} · Jackets hit: {jacketHits}
              </p>
            </>
          )}
        </div>
      </div>

      {/* 4. Quick Actions (.qa) — exact prototype placement below KPI row */}
      <div className="qa">
        <button type="button" onClick={() => openTasksTab("available")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4" y="3" width="16" height="18" rx="2" />
            <path d="M8 8h8M8 12h8M8 16h5" />
          </svg>
          <span>Find tasks</span>
        </button>
        <Link to="/dashboard/wallet">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="6" width="18" height="14" rx="2" />
            <path d="M3 10h18M16 15h2" />
            <path d="M6 6l9-3 2 3" />
          </svg>
          <span>Withdraw</span>
        </Link>
        <Link to="/dashboard/wallet?cashout=1">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="5" y="2" width="14" height="20" rx="2" />
            <path d="M12 18h.01" />
          </svg>
          <span>Airtime or data</span>
        </Link>
        <Link to="/dashboard/stats">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20V4M4 20h16" />
            <rect x="7" y="11" width="3" height="6" />
            <rect x="12" y="7" width="3" height="10" />
            <rect x="17" y="13" width="3" height="4" />
          </svg>
          <span>My stats</span>
        </Link>
        <Link to="/dashboard/referrals">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="9" cy="8" r="3.5" />
            <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" />
            <circle cx="17" cy="9" r="2.5" />
          </svg>
          <span>Invite friends</span>
        </Link>
        <button type="button" onClick={handleBalloonClick}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.5 6.4 20.4l1.1-6.3L3 9.7l6.2-.9z" />
          </svg>
          <span>Earn bonus</span>
        </button>
      </div>

      {/* 5. Section: Your work */}
      <div className="dsec">Your work</div>

      {todo.length > 0 && (
        <div className="dh-card accent" style={{ marginBottom: 14 }}>
          <div className="dh-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0 }}>Continue where you stopped</h2>
            {todo.length > 2 && (
              <button
                type="button"
                className="dh-btn s"
                onClick={() => openTasksTab("ongoing")}
              >
                View all ({todo.length})
              </button>
            )}
          </div>
          <div className="dh-list" style={{ marginTop: 8 }}>
            {todo.slice(0, 2).map((item, idx) => {
              const t = item.task || item;
              const isResub = String(item.approval_status || "").toUpperCase() === "RESUBMIT";
              const amt = Number(t?.reward?.amount_per_worker ?? t?.reward?.amount ?? 0);
              return (
                <div key={t?._id || idx}>
                  <div className="av rd">{isResub ? "!" : "▶"}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="dh-sm" style={{ display: "block" }}>
                      {t?.title || "Task"}
                    </b>
                    <div className="dh-sm dh-mute">
                      {isResub
                        ? `Resubmit: ${item.advertiser_rejection_reason || "Fix proof"}`
                        : "Upload your proof to get paid."}
                    </div>
                  </div>
                  <b>{money(amt)}</b>
                  <Link
                    to={`/dashboard/tasks/${t?._id}`}
                    className="dh-btn p s"
                  >
                    {isResub ? "Resubmit" : "Upload proof"}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="dh-grid g2" style={{ marginBottom: 14 }}>
        {/* Open for you */}
        <div className="dh-card">
          <div className="dh-row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>Open for you</h2>
            <button
              type="button"
              className="dh-btn s"
              onClick={() => openTasksTab("available")}
            >
              See all
            </button>
          </div>
          {availableTasks.length > 0 ? (
            <div className="dh-list">
              {availableTasks.slice(0, 5).map((t) => {
                const max = t.slots?.max ?? 0;
                const used = t.slots?.used ?? 0;
                const left = Math.max(0, max - used);
                const amt = Number(t.reward?.amount_per_worker ?? t.reward?.amount ?? 0);
                return (
                  <div key={t._id}>
                    <div className="av rd">{ini(t.category || "T")}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b className="dh-sm" style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {t.title}
                      </b>
                      <div className="dh-sm dh-mute">
                        {t.category || "Task"} · {left} slots left
                      </div>
                    </div>
                    <b style={{ whiteSpace: "nowrap" }}>{money(amt)}</b>
                    <Link to={`/dashboard/tasks/${t._id}`} className="dh-btn s">
                      View
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dh-empty" style={{ padding: "24px 10px" }}>
              No new tasks right now.
            </div>
          )}
        </div>

        {/* Your month */}
        <div className="dh-card">
          <h2>Your month</h2>
          <div className="stat3" style={{ marginTop: 12, marginBottom: 14 }}>
            <button type="button" onClick={() => openTasksTab("completed")}>
              <small>Approved</small>
              <b>{taskStats.completedJobs}</b>
            </button>
            <Link to="/dashboard/stats">
              <small>Total earned</small>
              <b>{money(insights?.earned ?? balance)}</b>
            </Link>
            <Link to="/dashboard/stats">
              <small>Approval rate</small>
              <b>
                {insights?.approval_rate != null ? `${insights.approval_rate}%` : "–"}
              </b>
            </Link>
          </div>

          {bonusTarget > 0 ? (
            <>
              <p className="dh-sm" style={{ margin: "0 0 6px" }}>
                <b>Welcome bonus:</b> earn {money(bonusTarget)} from tasks to unlock your bonus.
              </p>
              <div className="dh-bar">
                <i style={{ width: `${bonusPct}%` }} />
              </div>
              <p className="dh-sm dh-mute" style={{ margin: "6px 0 0" }}>
                {money(bonusCurrent)} of {money(bonusTarget)} earned
              </p>
            </>
          ) : (
            <p className="dh-sm dh-mute" style={{ margin: 0 }}>
              Complete tasks to grow your monthly earnings and unlock bonuses.
            </p>
          )}
        </div>
      </div>

      {/* 6. Section: Progress and activity */}
      <div className="dsec">Progress and activity</div>
      <div className="dh-grid g2" style={{ marginBottom: 18 }}>
        {/* Your level */}
        <div className="dh-card">
          <h2>Your level: {insights?.level?.name || "Starter"}</h2>
          {insights?.level?.next ? (
            <>
              <div className="dh-bar" aria-label={`Progress to ${insights.level.next.name}`}>
                <i
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(8, Math.round((taskStats.completedJobs / Math.max(1, taskStats.completedJobs + (insights.level.next.approved_needed || 0))) * 100))
                    )}%`,
                  }}
                />
              </div>
              <p className="dh-sm dh-mute" style={{ margin: "8px 0 0" }}>
                Next: {insights.level.next.name} —{" "}
                {insights.level.next.approved_needed > 0
                  ? `${insights.level.next.approved_needed} more approved tasks and `
                  : ""}
                an approval rate of {insights.level.next.rate_needed}% or more.
              </p>
            </>
          ) : (
            <p className="dh-sm dh-mute" style={{ margin: 0 }}>
              Keep completing tasks and keeping your approval rate high to level up.
            </p>
          )}
        </div>

        {/* Recent activity */}
        <div className="dh-card">
          <h2>Recent activity</h2>
          {recentNotes.length > 0 ? (
            <ul className="feed">
              {recentNotes.map((n: any, i: number) => (
                <li key={n._id || i}>
                  <span className={`dot ${n.read ? "r" : ""}`} aria-hidden="true" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="dh-sm" style={{ display: "block" }}>
                      {n.title}
                    </b>
                    <div className="dh-sm dh-mute">{n.description}</div>
                  </div>
                  <span className="dh-sm dh-mute" style={{ whiteSpace: "nowrap" }}>
                    {relTime(n.date)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dh-sm dh-mute" style={{ margin: 0 }}>
              Your approvals and payments will show here.
            </p>
          )}
        </div>
      </div>

      {/* 7. Preserved Task Categories & Rewards lookup */}
      <div className="dsec">Task categories &amp; rewards</div>
      <TaskCategoriesRewards />

      {/* Balloon Game overlay */}
      {showGame && (
        <BalloonGame
          isDark={isDark}
          onDismiss={() => setShowGame(false)}
        />
      )}
    </div>
  );
}
