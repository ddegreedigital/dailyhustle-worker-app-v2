import React, { useState, useEffect } from "react";
import { useTheme } from "../../hooks/useThemeContext";
import { useAppData } from "../../hooks/AppDataContext";
import { toast } from "react-toastify";
import { getReferralHistory, getReferralStats, getUser, requestReferralCode, getReferralCode, getAvailableTasks } from "../../services/services";
import { DATE_PRESETS, inDateRange, useViewMode } from "../../utils/listView";
import { ListView, ViewSwitch } from "../../components/common/ListTools";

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
  const { theme } = useTheme();
  const { userData, addNotification, recordTaskHistory } = useAppData();

  const [copied, setCopied] = useState(false);
  const [view, setView] = useViewMode("worker.referrals");
  const [copying, setCopying] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [referralData, setReferralData] = useState<{ data: ReferralItem[]; metadata: ReferralMetadata }>({ data: [], metadata: {} });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [refDate, setRefDate] = useState("");
  const [refEarned, setRefEarned] = useState("");
  const [refSort, setRefSort] = useState<"new" | "old" | "earn">("new");
  const [stats, setStats] = useState({
    total_referrals: 0,
    total_referral_earnings: 0,
  });

  // Goal referral code (returned by API after goal is set)
  const [goalReferralCode, setGoalReferralCode] = useState(null);
  const [userInfo, setUserInfo] = useState<ReferralUserInfo>({});

  // Special tasks the worker can share as standalone links
  const [specialTasks, setSpecialTasks] = useState([]);
  const [loadingSpecialTasks, setLoadingSpecialTasks] = useState(false);
  const [copiedTaskId, setCopiedTaskId] = useState(null);

  // Goal state
  const [targetGoal, setTargetGoal] = useState(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [editingGoal, setEditingGoal] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  const isDark = theme === "dark";
  const cardBg = isDark ? "#1c1c1e" : "#ffffff";
  const containerBg = isDark ? "#121212" : "#f8f9fa";
  const textColor = isDark ? "#f8f9fa" : "#212529";
  const labelColor = isDark ? "#adb5bd" : "#5f6670";
  const borderColor = isDark ? "#333" : "#dee2e6";
  const primary = "var(--dh-red)";
  const gradientBg = isDark
    ? "linear-gradient(135deg, #7f1d1d, #240046)"
    : "linear-gradient(135deg, var(--dh-red), #ff4d4d)";

  const { username = userInfo.username || "User" } = userData || {};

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
      ? Math.min((currentReferrals / targetGoal) * 100, 100)
      : 0;

  // Fetch referral data
  const fetchReferrals = async (page = 1) => {
    setLoading(true);
    try {
      const response = await getReferralHistory(
        page,
        itemsPerPage,
        "",
        "",
        searchTerm
      );
      setReferralData(response.data.data);
    } catch (error) {
      toast.error("Failed to load referral history");
      console.error(error);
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
      }
    } catch (error) {
      // 404 or no code yet — silently ignore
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
        list.filter((t) => String(t.category || "").toLowerCase().includes("special"))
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

  // Standalone link for one special task. Whoever opens it completes the task
  // themselves; the worker who shared it is rewarded once it's approved.
  const specialTaskLink = (task) =>
    `${window.location.origin}/dashboard/tasks/${task._id}?ref=${userInfo._id}`;

  const copyTaskLink = async (task) => {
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

  const shareTaskLink = async (task) => {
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
      } catch (error) {
        if (error.name !== "AbortError") copyTaskLink(task);
      }
    } else {
      copyTaskLink(task);
    }
  };

  useEffect(() => {
    fetchReferrals(currentPage);
  }, [currentPage, searchTerm]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  // Copy code handler
  const copyToClipboard = () => {
    if (copying) return;
    const textToCopy = goalReferralCode || "";
    if (!textToCopy) {
      toast.info("Set a referral goal first to get your code.");
      return;
    }
    setCopying(true);
    navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        setCopied(true);
        toast.success("✅ Referral code copied!");
        setTimeout(() => setCopied(false), 2000);
        addNotification({
          title: "Referral Code Copied!",
          message: "Share your code with friends to earn rewards!",
          type: "success",
          category: "referral",
        });
        recordTaskHistory(
          "referral",
          "code_copied",
          `Referral code copied: ${textToCopy}`
        );
      })
      .catch(() => {
        toast.error("❌ Failed to copy referral link!");
      })
      .finally(() => {
        setCopying(false);
      });
  };

  // Share handler
  const shareReferral = async () => {
    const textToShare = goalReferralCode || "";
    recordTaskHistory(
      "referral",
      "shared",
      `Referral code shared via device options`
    );
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${username}'s Daily Hustle!`,
          text: `Earn ₦500 daily with me on Daily Hustle! Use my referral code: ${textToShare}`,
          url: "https://workers.dailyhustle.fun/signup",
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          copyToClipboard();
        }
      }
    } else {
      copyToClipboard();
    }
  };

  // Goal form handlers
  const handleOpenGoalForm = () => {
    setGoalInput(targetGoal ? String(targetGoal) : "");
    setEditingGoal(!!targetGoal);
    setShowGoalForm(true);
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
      setShowGoalForm(false);
      setGoalInput("");
      toast.success(`🎯 Referral goal set! Your code is ready.`);
    } catch (error) {
      const msg = error?.response?.data?.message || "Failed to save referral goal.";
      toast.error(msg);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleCancelGoal = () => {
    setShowGoalForm(false);
    setGoalInput("");
  };

  return (
    <div
      className="p-4"
      style={{
        backgroundColor: containerBg,
        color: textColor,
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <div className="d-flex justify-content-between align-items-start mb-4">
        <div>
          <h1 className="fw-bold mb-1" style={{ fontSize: "1.6rem" }}>
            Referral Goals
          </h1>
          <p style={{ color: labelColor, margin: 0 }}>
            Track your referral progress and share your link with friends
          </p>
        </div>
        <button
          className="btn fw-bold text-white rounded-3 d-flex align-items-center gap-2"
          style={{ background: gradientBg, whiteSpace: "nowrap" }}
          onClick={handleOpenGoalForm}
        >
          <i className="bi bi-people-fill"></i>
          Do you want to refer?
        </button>
      </div>

      {/* Inline Goal Form */}
      {showGoalForm && (
        <div
          className="rounded-4 p-4 mb-4 shadow-sm"
          style={{ backgroundColor: cardBg, border: `1px solid ${borderColor}` }}
        >
          <h5 className="fw-bold mb-3">
            {editingGoal ? "Update Referral Goal" : "Set a Referral Goal"}
          </h5>
          <div className="mb-2">
            <label className="form-label" style={{ color: labelColor }}>
              Target Number of Referrals
            </label>
            <input
              type="number"
              className="form-control"
              placeholder="e.g. 10"
              value={goalInput}
              min={1}
              onChange={(e) => setGoalInput(e.target.value)}
              style={{
                backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
                color: textColor,
                border: `1px solid ${borderColor}`,
              }}
              id="goal-input"
            />
            <small style={{ color: labelColor }}>
              Set how many friends you want to refer.
            </small>
          </div>
          <div className="d-flex gap-2 mt-3">
            <button
              className="btn fw-bold text-white rounded-3"
              style={{ background: gradientBg }}
              onClick={handleSaveGoal}
              disabled={savingGoal}
            >
              {savingGoal ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                  Saving...
                </>
              ) : (
                editingGoal ? "Update Goal" : "Set Goal"
              )}
            </button>
            <button
              className="btn btn-secondary rounded-3"
              onClick={handleCancelGoal}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Target Referrals Card */}
      <div
        className="rounded-4 p-4 mb-4 shadow-sm"
        style={{ backgroundColor: cardBg }}
      >
        <div className="row align-items-stretch g-4">
          {/* Left: Goal Progress */}
          <div className="col-md-4 border-end" style={{ borderColor }}>
            <p className="mb-1" style={{ color: labelColor, fontSize: "0.85rem" }}>
              Target Referrals
            </p>
            <h2 className="fw-bold mb-1">
              {targetGoal !== null ? targetGoal : "—"}
            </h2>
            <p className="mb-2" style={{ color: labelColor, fontSize: "0.85rem" }}>
              Current: {currentReferrals}
            </p>
            {targetGoal !== null ? (
              <>
                <div
                  className="rounded-pill overflow-hidden mb-1"
                  style={{ height: 8, background: isDark ? "#333" : "#e9ecef" }}
                >
                  <div
                    className="rounded-pill h-100"
                    style={{
                      width: `${goalProgress}%`,
                      background: gradientBg,
                      transition: "width 0.5s ease",
                    }}
                  />
                </div>
                <small style={{ color: labelColor }}>
                  {Math.round(goalProgress)}% complete
                </small>
              </>
            ) : (
              <small style={{ color: labelColor }}>No goal set</small>
            )}
            <div className="mt-3">
              <button
                className="btn btn-sm rounded-3"
                style={{
                  border: `1px solid ${primary}`,
                  color: primary,
                  fontSize: "0.8rem",
                }}
                onClick={handleOpenGoalForm}
              >
                <i className="bi bi-pencil me-1"></i>
                {targetGoal !== null ? "Update Goal" : "Set Goal"}
              </button>
            </div>
          </div>

          {/* Middle: Stats */}
          <div className="col-md-4 border-end" style={{ borderColor }}>
            <p className="mb-1" style={{ color: labelColor, fontSize: "0.85rem" }}>
              Friends Referred
            </p>
            <h2 className="fw-bold mb-3">{stats.total_referrals}</h2>
            <p className="mb-1" style={{ color: labelColor, fontSize: "0.85rem" }}>
              Total Earned
            </p>
            <h4 className="fw-bold" style={{ color: primary }}>
              ₦{stats.total_referral_earnings.toLocaleString()}
            </h4>
          </div>

          {/* Right: Referral Code */}
          <div className="col-md-4">
            <h6 className="fw-bold mb-2" style={{ color: primary }}>
              <i className="bi bi-upc me-1"></i>Your Referral Code
            </h6>
            {goalReferralCode ? (
              <>
                <div className="input-group mb-2">
                  <input
                    type="text"
                    value={goalReferralCode}
                    readOnly
                    className="form-control fw-bold"
                    style={{
                      background: isDark ? "#2a2a2d" : "#f8f9fa",
                      color: textColor,
                      border: `1px solid ${borderColor}`,
                      letterSpacing: "0.05em",
                    }}
                  />
                  <button
                    className="btn btn-outline-secondary"
                    onClick={copyToClipboard}
                    disabled={copying}
                  >
                    {copied ? (
                      <i className="bi bi-check-lg text-success"></i>
                    ) : (
                      <i className="bi bi-copy"></i>
                    )}
                  </button>
                </div>
                <div
                  className="rounded-3 p-2 d-flex gap-2 align-items-start"
                  style={{
                    background: isDark ? "#2a1a00" : "#fff8e1",
                    border: "1px solid #ffc107",
                  }}
                >
                  <i className="bi bi-exclamation-triangle-fill text-warning mt-1" style={{ fontSize: "0.85rem" }}></i>
                  <small style={{ color: isDark ? "#ffd97a" : "#856404", lineHeight: 1.4 }}>
                    <strong>Important:</strong> Make sure the person you're referring enters this code during sign-up to earn your rewards.
                  </small>
                </div>
                <div className="mt-3">
                  <button
                    className="btn fw-bold text-white w-100 rounded-3"
                    style={{ background: gradientBg }}
                    onClick={shareReferral}
                  >
                    <i className="bi bi-send me-2"></i>Share via Device
                  </button>
                </div>
              </>
            ) : (
              <div
                className="rounded-3 p-3 text-center"
                style={{
                  background: isDark ? "#2a2a2d" : "#f8f9fa",
                  border: `1px dashed ${borderColor}`,
                }}
              >
                <i className="bi bi-upc fs-3 mb-2" style={{ color: labelColor, display: "block" }}></i>
                <small style={{ color: labelColor }}>
                  Set a referral goal to generate your unique referral code.
                </small>
              </div>
            )}
          </div>
        </div>
      </div>


      {/* Special Task Links */}
      <div
        className="rounded-4 p-4 mb-4 shadow-sm"
        style={{ backgroundColor: cardBg }}
      >
        <h5 className="fw-bold mb-1" style={{ color: primary }}>
          <i className="bi bi-link-45deg me-1"></i>Share a Special Task
        </h5>
        <p className="mb-3" style={{ color: labelColor, fontSize: "0.9rem" }}>
          Each special task has its own link. Share it — anyone who completes the
          task through your link gets paid for their work, and you earn a
          referral reward once their submission is approved.
        </p>
        {loadingSpecialTasks ? (
          <div className="text-center p-3">
            <div className="spinner-border spinner-border-sm" style={{ color: primary }}></div>
          </div>
        ) : specialTasks.length === 0 ? (
          <div
            className="rounded-3 p-3 text-center"
            style={{ background: isDark ? "#2a2a2d" : "#f8f9fa", border: `1px dashed ${borderColor}` }}
          >
            <small style={{ color: labelColor }}>
              No special tasks are available to share right now.
            </small>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {specialTasks.map((task) => (
              <div
                key={task._id}
                className="rounded-3 p-3"
                style={{ border: `1px solid ${borderColor}` }}
              >
                <div className="fw-bold">{task.title}</div>
                <small className="text-uppercase" style={{ color: labelColor }}>
                  {task.category}
                </small>
                <div className="input-group input-group-sm mt-2">
                  <input
                    type="text"
                    readOnly
                    className="form-control"
                    value={userInfo._id ? specialTaskLink(task) : "Loading..."}
                    onFocus={(e) => e.target.select()}
                    style={{
                      background: isDark ? "#2a2a2d" : "#f8f9fa",
                      color: textColor,
                      border: `1px solid ${borderColor}`,
                    }}
                  />
                  <button
                    className="btn btn-outline-secondary"
                    onClick={() => copyTaskLink(task)}
                    title="Copy link"
                  >
                    {copiedTaskId === task._id ? (
                      <i className="bi bi-check-lg text-success"></i>
                    ) : (
                      <i className="bi bi-copy"></i>
                    )}
                  </button>
                  <button
                    className="btn text-white"
                    style={{ background: gradientBg }}
                    onClick={() => shareTaskLink(task)}
                    title="Share link"
                  >
                    <i className="bi bi-send"></i>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Referral History */}
      <div>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="fw-bold" style={{ color: primary }}>
            Referral History
          </h5>
          <small style={{ color: labelColor }}>
            {metadata.total || 0} referrals
          </small>
        </div>

        {/* Search Filter */}
        <div className="mb-3">
          <input
            type="text"
            className="form-control"
            placeholder="Search by name or email"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
              color: textColor,
              border: `1px solid ${borderColor}`,
              maxWidth: 360,
            }}
          />
        </div>
        <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
          <select
            aria-label="Joined"
            className="form-select"
            style={{
              backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
              color: textColor,
              border: `1px solid ${borderColor}`,
              minHeight: 40,
              maxWidth: 190,
            }}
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
            aria-label="Earnings"
            className="form-select"
            style={{
              backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
              color: textColor,
              border: `1px solid ${borderColor}`,
              minHeight: 40,
              maxWidth: 210,
            }}
            value={refEarned}
            onChange={(e) => setRefEarned(e.target.value)}
          >
            <option value="">All referrals</option>
            <option value="yes">Earning for me</option>
            <option value="no">Not earning yet</option>
          </select>
          <select
            aria-label="Sort"
            className="form-select"
            style={{
              backgroundColor: isDark ? "#2a2a2d" : "#f8f9fa",
              color: textColor,
              border: `1px solid ${borderColor}`,
              minHeight: 40,
              maxWidth: 190,
            }}
            value={refSort}
            onChange={(e) => setRefSort(e.target.value as "new" | "old" | "earn")}
          >
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
            <option value="earn">Most earned</option>
          </select>
          {(refDate || refEarned || searchTerm) && (
            <button
              type="button"
              className="btn btn-link btn-sm"
              onClick={() => {
                setRefDate("");
                setRefEarned("");
                setSearchTerm("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <div
          className="rounded-4 shadow-sm"
          style={{ backgroundColor: cardBg }}
        >
          {loading ? (
            <div className="text-center p-4">
              <div className="spinner-border" style={{ color: primary }}></div>
              <p className="mt-2" style={{ color: labelColor }}>
                Loading referrals...
              </p>
            </div>
          ) : (
            <>
              <div className="d-flex justify-content-end mb-2 p-2 pb-0">
                <ViewSwitch view={view} setView={setView} />
              </div>
              <ListView view={view}>
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th style={{ color: textColor }}>Name</th>
                        <th style={{ color: textColor }}>Email</th>
                        <th style={{ color: textColor }}>Date</th>
                        <th style={{ color: textColor }}>Earnings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {referralHistory.length > 0 ? (
                        referralHistory.map((referral) => (
                          <tr key={referral._id}>
                            <td style={{ color: textColor }}>
                              <i className="bi bi-person-circle me-2"></i>
                              {referral.first_name} {referral.last_name}
                            </td>
                            <td style={{ color: labelColor }}>{referral.email}</td>
                            <td style={{ color: labelColor }}>
                              {new Date(referral.date || 0).toLocaleDateString()}
                            </td>
                            <td className="fw-bold" style={{ color: primary }}>
                              +{referral.earnings?.currency || "NGN"}
                              {(referral.earnings?.amount || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={4}
                            className="text-center p-4"
                            style={{ color: labelColor }}
                          >
                            No referrals found
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ListView>
            </>
          )}

          {/* Pagination */}
          {!loading && (
            <div
              className="p-3 border-top d-flex justify-content-between align-items-center"
              style={{ borderTopColor: borderColor }}
            >
              <span style={{ color: labelColor, fontSize: "0.9rem" }}>
                Page {currentPage} of {totalPages} ({metadata.total} total)
              </span>
              <div className="d-flex gap-2">
                <button
                  className="btn btn-outline-secondary btn-sm"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  Previous
                </button>
                <span
                  className="btn btn-sm"
                  style={{ backgroundColor: primary, color: "white" }}
                >
                  {currentPage}
                </span>
                <button
                  className="btn btn-outline-secondary btn-sm"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
