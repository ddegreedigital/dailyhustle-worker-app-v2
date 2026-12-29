import React, { useState, useEffect } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import {
  getReferralHistory,
  getReferralStats,
  getUser,
  requestReferralCode,
  getReferralCode,
  getAvailableTasks,
} from "../../services/services";
import { DATE_PRESETS, inDateRange } from "../../utils/listView";

interface ReferralItem {
  _id?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  date?: string;
  status?: string;
  createdAt?: string;
  earnings?: { amount?: number; currency?: string };
  [key: string]: unknown;
}

interface ReferralMetadata {
  pages?: number;
  total?: number;
  page?: number;
  [key: string]: unknown;
}

interface ReferralUserInfo {
  _id?: string;
  username?: string;
  [key: string]: unknown;
}

export default function Referrals() {
  const { userData, addNotification, recordTaskHistory } = useAppData();

  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [referralData, setReferralData] = useState<{
    data: ReferralItem[];
    metadata: ReferralMetadata;
  }>({ data: [], metadata: {} });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [refDate, setRefDate] = useState("");
  const [refEarned, setRefEarned] = useState("");
  const [refSort] = useState<"new" | "old" | "earn">("new");
  const [stats, setStats] = useState({
    total_referrals: 0,
    total_referral_earnings: 0,
  });

  const [goalReferralCode, setGoalReferralCode] = useState<string | null>(null);
  const [userInfo, setUserInfo] = useState<ReferralUserInfo>({});
  const [specialTasks, setSpecialTasks] = useState<any[]>([]);
  const [loadingSpecialTasks, setLoadingSpecialTasks] = useState(false);
  const [copiedTaskId, setCopiedTaskId] = useState<string | null>(null);
  const [targetGoal, setTargetGoal] = useState<number | null>(null);
  const [goalInput, setGoalInput] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);

  const { username = userInfo.username || "User" } = (userData || {}) as Record<string, any>;

  const itemsPerPage = 10;
  const { data: referralPage = [], metadata = {} } = referralData;
  const referralHistory = referralPage
    .filter(
      (r) =>
        inDateRange(r.date, refDate) &&
        (!refEarned ||
          (refEarned === "yes"
            ? Number(r.earnings?.amount || 0) > 0
            : !Number(r.earnings?.amount || 0)))
    )
    .sort(
      refSort === "earn"
        ? (a, b) => Number(b.earnings?.amount || 0) - Number(a.earnings?.amount || 0)
        : refSort === "old"
          ? (a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
          : (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
  const totalPages = metadata.pages || 1;
  const currentReferrals = stats.total_referrals;
  const goalProgress =
    targetGoal && targetGoal > 0
      ? Math.min(Math.round((currentReferrals / targetGoal) * 100), 100)
      : 0;

  const fetchReferrals = async (page = 1) => {
    setLoading(true);
    try {
      const response = await getReferralHistory(page, itemsPerPage, "", "", searchTerm);
      setReferralData(response.data.data);
    } catch {
      toast.error("Failed to load referral history");
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const [statsResponse, userResponse] = await Promise.all([
        getReferralStats(),
        getUser(),
      ]);
      setStats(statsResponse.data.data);
      setUserInfo(userResponse.data.data);
    } catch (error) {
      console.error("Failed to load stats:", error);
    }
  };

  const fetchReferralCode = async () => {
    try {
      const res = await getReferralCode();
      const codeData = res.data?.data;
      if (codeData?.code) {
        setGoalReferralCode(codeData.code);
        setTargetGoal(codeData.target ?? null);
        setGoalInput(codeData.target ? String(codeData.target) : "");
      }
    } catch (error: any) {
      if (error?.response?.status !== 404) {
        console.error("Failed to load referral code:", error);
      }
    }
  };

  const fetchSpecialTasks = async () => {
    setLoadingSpecialTasks(true);
    try {
      const res = await getAvailableTasks();
      const list = res.data?.data?.data || [];
      setSpecialTasks(
        list.filter((t: any) => String(t.category || "").toLowerCase().includes("special"))
      );
    } catch (error) {
      console.error("Failed to load special tasks:", error);
    } finally {
      setLoadingSpecialTasks(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchReferralCode();
    fetchSpecialTasks();
  }, []);

  useEffect(() => {
    fetchReferrals(currentPage);
  }, [currentPage, searchTerm]);

  const specialTaskLink = (task: any) =>
    `${window.location.origin}/dashboard/tasks/${task._id}?ref=${userInfo._id}`;

  const copyTaskLink = async (task: any) => {
    if (!userInfo._id) {
      toast.info("Still loading your account — try again in a moment.");
      return;
    }
    try {
      await navigator.clipboard.writeText(specialTaskLink(task));
      setCopiedTaskId(task._id);
      toast.success("Task link copied!");
      setTimeout(() => setCopiedTaskId(null), 2000);
      recordTaskHistory("referral", "task_link_copied", `Special task link copied: ${task.title}`);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const shareTaskLink = async (task: any) => {
    if (!userInfo._id) {
      toast.info("Still loading your account — try again in a moment.");
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: task.title,
          text: `Complete this task on Daily Hustle and earn: ${task.title}`,
          url: specialTaskLink(task),
        });
        recordTaskHistory("referral", "task_link_shared", `Special task link shared: ${task.title}`);
      } catch (error: any) {
        if (error.name !== "AbortError") copyTaskLink(task);
      }
    } else {
      copyTaskLink(task);
    }
  };

  const copyToClipboard = () => {
    if (copying) return;
    if (!goalReferralCode) {
      toast.info("Set a referral goal first to get your code.");
      return;
    }
    setCopying(true);
    navigator.clipboard
      .writeText(goalReferralCode)
      .then(() => {
        setCopied(true);
        toast.success("Referral code copied!");
        setTimeout(() => setCopied(false), 2000);
        addNotification({
          title: "Referral Code Copied!",
          message: "Share your code with friends to earn rewards!",
          type: "success",
          category: "referral",
        });
        recordTaskHistory("referral", "code_copied", `Referral code copied: ${goalReferralCode}`);
      })
      .catch(() => toast.error("Failed to copy referral code"))
      .finally(() => setCopying(false));
  };

  const shareReferral = async () => {
    if (!goalReferralCode) {
      toast.info("Set a referral goal first to get your code.");
      return;
    }
    recordTaskHistory("referral", "shared", "Referral code shared via device options");
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${username}'s Daily Hustle!`,
          text: `Earn ₦500 daily with me on Daily Hustle! Use my referral code: ${goalReferralCode}`,
          url: "https://workers.dailyhustle.fun/signup",
        });
      } catch (error: any) {
        if (error.name !== "AbortError") copyToClipboard();
      }
    } else {
      copyToClipboard();
    }
  };

  const handleSaveGoal = async () => {
    const num = parseInt(goalInput, 10);
    if (!num || num <= 0) {
      toast.error("Please enter a valid goal number.");
      return;
    }
    setSavingGoal(true);
    try {
      const res = await requestReferralCode(num);
      const codeData = res.data?.data;
      setTargetGoal(codeData?.target ?? num);
      setGoalReferralCode(codeData?.code ?? null);
      toast.success("Referral goal saved! Your code is ready.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to save referral goal.");
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div>
      {/* Exact prototype header */}
      <div className="ph">
        <div>
          <h1>Referral goals</h1>
          <p>Track your referrals and share your link with friends.</p>
        </div>
      </div>

      {/* Exact prototype 4-KPI row */}
      <div className="dh-grid g4" style={{ marginBottom: 14 }}>
        <div className="dh-card kpi">
          <small>Target referrals</small>
          <b>{targetGoal !== null ? targetGoal : "No goal set"}</b>
        </div>
        <div className="dh-card kpi">
          <small>Friends referred</small>
          <b>{stats.total_referrals}</b>
          {targetGoal ? <span>{goalProgress}% of goal</span> : null}
        </div>
        <div className="dh-card kpi">
          <small>Total earned</small>
          <b>
            ₦
            {Number(stats.total_referral_earnings || 0).toLocaleString("en-NG", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </b>
        </div>
        <div className="dh-card kpi">
          <small>Goal progress</small>
          <b>{targetGoal ? `${goalProgress}%` : "–"}</b>
          <span>{targetGoal ? `${currentReferrals} of ${targetGoal}` : "Set a goal below"}</span>
        </div>
      </div>

      {/* Exact prototype 2-col row: Referral code + Share a special task */}
      <div className="dh-grid g2" style={{ marginBottom: 14 }}>
        <div className="dh-card">
          <h2>Your referral code</h2>
          {goalReferralCode ? (
            <div className="dh-row" style={{ flexWrap: "nowrap" }}>
              <input
                type="text"
                readOnly
                className="dh-inp"
                value={goalReferralCode}
                style={{ flex: 1, fontWeight: 600, letterSpacing: "0.04em" }}
              />
              <button
                type="button"
                className="dh-btn p s"
                onClick={copyToClipboard}
                disabled={copying}
              >
                {copied ? "Copied" : "Copy code"}
              </button>
              <button type="button" className="dh-btn s" onClick={shareReferral}>
                Share
              </button>
            </div>
          ) : (
            <p className="dh-sm dh-mute" style={{ margin: 0 }}>
              Set a target number of referrals below to generate your unique referral code.
            </p>
          )}
          <p className="dh-sm dh-mute" style={{ margin: "10px 0 0" }}>
            <b>Important:</b> make sure the person you&apos;re referring enters this code during sign-up to earn your rewards.
          </p>

          <div className="dh-field" style={{ marginTop: 14, marginBottom: 0 }}>
            <label htmlFor="goal">Target number of referrals</label>
            <div className="dh-row">
              <input
                id="goal"
                type="number"
                min={1}
                inputMode="numeric"
                className="dh-inp"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                style={{ maxWidth: 140 }}
                placeholder="e.g. 10"
              />
              <button
                type="button"
                className="dh-btn s"
                onClick={handleSaveGoal}
                disabled={savingGoal}
              >
                {savingGoal ? "Saving..." : "Save goal"}
              </button>
            </div>
          </div>
        </div>

        <div className="dh-card">
          <h2>Share a special task</h2>
          {loadingSpecialTasks ? (
            <div className="dh-empty" style={{ padding: 16 }}>
              <div className="spinner-border spinner-border-sm" style={{ color: "var(--act)" }} />
            </div>
          ) : specialTasks.length > 0 ? (
            <div className="dh-list">
              {specialTasks.map((task) => (
                <div key={task._id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="dh-sm" style={{ display: "block" }}>
                      {task.title}
                    </b>
                    <div className="dh-sm dh-mute">
                      Earn a referral reward when a friend&apos;s submission is approved
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dh-btn s"
                    onClick={() => copyTaskLink(task)}
                  >
                    {copiedTaskId === task._id ? "Copied" : "Copy link"}
                  </button>
                  <button
                    type="button"
                    className="dh-btn s"
                    onClick={() => shareTaskLink(task)}
                    aria-label="Share link"
                  >
                    Share
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="dh-mute" style={{ margin: 0 }}>
              No special tasks are available to share right now.
            </p>
          )}
        </div>
      </div>

      {/* Exact prototype flat Referral history table */}
      <div className="dh-card flat">
        <div className="card-head" style={{ flexWrap: "wrap", gap: 8 }}>
          <h2>Referral history</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <input
              type="search"
              className="dh-inp"
              placeholder="Search by name or email"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              style={{ maxWidth: 220, minHeight: 36, fontSize: 14 }}
            />
            <select
              className="form-select form-select-sm"
              style={{ width: "auto", minHeight: 36 }}
              aria-label="Filter referrals by join date"
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
            >
              {DATE_PRESETS.map(([v, l]) => (
                <option key={v} value={v}>
                  {v ? `Joined: ${l}` : "Joined: any time"}
                </option>
              ))}
            </select>
            <select
              className="form-select form-select-sm"
              style={{ width: "auto", minHeight: 36 }}
              aria-label="Filter referrals by earnings"
              value={refEarned}
              onChange={(e) => setRefEarned(e.target.value)}
            >
              <option value="">All earnings</option>
              <option value="yes">Earned</option>
              <option value="no">Not earned yet</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="dh-empty">
            <div className="spinner-border spinner-border-sm" style={{ color: "var(--act)" }} />
          </div>
        ) : (
          <div className="tw">
            <table className="dh-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Date</th>
                  <th className="r">Earnings</th>
                </tr>
              </thead>
              <tbody>
                {referralHistory.length > 0 ? (
                  referralHistory
                    .filter(
                      (r) =>
                        inDateRange(r.date || r.createdAt, refDate) &&
                        (!refEarned || (refEarned === "yes" ? Number(r.earnings?.amount || 0) > 0 : !Number(r.earnings?.amount || 0)))
                    )
                    .map((referral) => (
                    <tr key={referral._id}>
                      <td>
                        {referral.first_name} {referral.last_name}
                      </td>
                      <td className="dh-mute">{referral.email}</td>
                      <td className="dh-mute">
                        {referral.date ? new Date(referral.date).toLocaleDateString() : "—"}
                      </td>
                      <td className="r" style={{ fontWeight: 600 }}>
                        {!referral.earnings?.currency || referral.earnings.currency === "NGN" ? "₦" : referral.earnings.currency}
                        {(referral.earnings?.amount || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="dh-empty">
                      No referrals found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div
            className="dh-row"
            style={{
              justifyContent: "space-between",
              padding: "12px 18px",
              borderTop: "1px solid var(--line)",
            }}
          >
            <span className="dh-sm dh-mute">
              Page {currentPage} of {totalPages} ({metadata.total || 0} total)
            </span>
            <div className="dh-row">
              <button
                type="button"
                className="dh-btn s"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="dh-btn s"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
