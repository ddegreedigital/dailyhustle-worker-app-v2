import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useAppData } from "../../hooks/AppDataContext";
import { useTheme } from "../../hooks/useThemeContext";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { getTaskStats, getRollingJacket } from "../../services/services";
import VerificationBadge from "../../components/VerificationBadge";
import BalloonGame from "../../components/BalloonGame/BalloonGame";
import BonusEarningsCard from "../../components/BonusEarningsCard/BonusEarningsCard";
import RollingJacketCard from "../../components/RollingJacket/RollingJacketCard";
import TaskCategoriesRewards from "../../components/TaskCategoriesRewards/TaskCategoriesRewards";
import "bootstrap-icons/font/bootstrap-icons.css";
import AlertsCard from "../../components/AlertsCard";
import StartedTasks from "../../components/StartedTasks";



export default function Dashboard() {
  const { userData, tasks = [], notifications = [] } = useAppData();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const [showBalance, setShowBalance] = useState(false);
  const [showGame, setShowGame] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [taskStats, setTaskStats] = useState({
    completedJobs: 0,
    pendingJobs: 0,
    availableJobs: 0
  });
  const [rollingJacket, setRollingJacket] = useState(null);
  const [jacketLoading, setJacketLoading] = useState(true);

  const isDark = theme === "dark";

  // Fetch task stats and user profile
  useEffect(() => {
    const fetchData = async () => {
      try {
        const baseURL = import.meta.env.VITE_API_BASE_URL || "https://daily-hustle-backend-05mi.onrender.com/api/v1";
        
        // Fetch task stats
        const taskStatsRes = await fetch(`${baseURL}/tasks/stats/users`, {
          credentials: "include",
          headers: { "x-dh-app": "user" }
        });
        const taskStatsData = await taskStatsRes.json();
        if (taskStatsData?.data) {
          setTaskStats({
            completedJobs: taskStatsData.data.completed_jobs || 0,
            pendingJobs: taskStatsData.data.pending_jobs || 0,
            availableJobs: taskStatsData.data.available_jobs || 0
          });
        }
        
        // Fetch user profile
        const userRes = await fetch(`${baseURL}/users/me`, {
          credentials: "include",
          headers: { "x-dh-app": "user" }
        });
        const userData = await userRes.json();
        if (userData?.data) {
          setUserProfile(userData.data);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      }
    };
    fetchData();
  }, []);

  // Rolling jacket progress — kept separate so a failure here leaves the rest
  // of the dashboard intact.
  useEffect(() => {
    const fetchJacket = async () => {
      try {
        const res = await getRollingJacket();
        setRollingJacket(res.data?.data || null);
      } catch (error) {
        console.error("Failed to fetch rolling jacket status:", error);
        setRollingJacket(null);
      } finally {
        setJacketLoading(false);
      }
    };
    fetchJacket();
  }, []);

  const {
    username = "User",
    balance = 0,
    currency = "₦",
    tasks: userTasks = [],
  } = userData || {};

  // Calculate stats
  const stats = useMemo(() => {
    const safeTasks = Array.isArray(tasks) ? tasks : [];
    const safeUserTasks = Array.isArray(userTasks) ? userTasks : [];

    return {
      pending: safeUserTasks.filter((t) => t.status === "pending").length,
      available: safeTasks.filter(
        (t) => !safeUserTasks.some((ut) => ut.id === t.id)
      ).length,
      completed: safeUserTasks.filter((t) =>
        ["verified", "completed", "approved"].includes(t.status)
      ).length,
    };
  }, [tasks, userTasks]);

  // Calculate earnings data
  const earningsData = useMemo(() => {
    const safeUserTasks = Array.isArray(userTasks) ? userTasks : [];
    return {
      totalEarned: balance,
      thisMonth: 0,
      referralBonus: 0,
      tasksCompleted: safeUserTasks.filter((t) =>
        ["verified", "completed", "approved"].includes(t.status)
      ).length,
    };
  }, [balance, userTasks]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Navigate helper
  const go = useCallback((p) => () => navigate(p), [navigate]);

  const toggleBalance = () => setShowBalance((s) => !s);

  // Handle balloon game click
  const handleBalloonClick = () => {
    console.log('Button clicked. UserProfile:', userProfile);
    console.log('is_bonus_claimed value:', userProfile?.is_bonus_claimed);
    
    // Check if bonus is already claimed
    if (userProfile?.is_bonus_claimed === true) {
      console.log('Bonus already claimed, showing error toast');
      // Show toast error message
      toast.error('Complete your current bonus to claim another');
      return;
    }
    
    console.log('Showing balloon game');
    // Show the game if bonus not claimed or field doesn't exist
    setShowGame(true);
  };

  return (
    <>
      {/* Global Styles with DH Red */}
      <style jsx>{`
        :root {
          --dh-red: #c62828;
          --dh-red-hov: #e03e00;
          --dh-red-light: #ff6a33;
        }

        .dh-dash {
          --bg: ${isDark ? "#121212" : "#f8f9fa"};
          --card: ${isDark ? "#1c1c1e" : "#ffffff"};
          --text: ${isDark ? "#f8f9fa" : "#212529"};
          --muted: ${isDark ? "#adb5bd" : "#5f6670"};
          --border: ${isDark ? "#343a40" : "#dee2e6"};
          --shadow: 0 8px 24px rgba(0, 0, 0, ${isDark ? "0.3" : "0.1"});

          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
          padding: 1rem;
          font-family: "Poppins", system-ui, sans-serif;
        }

        /* Header */
        .dh-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #c62828;
          color: #fff;
          padding: 0.9rem 1.2rem;
          border-radius: 1rem;
          margin-bottom: 1.5rem;
          cursor: pointer;
          box-shadow: var(--shadow);
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .dh-header:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 28px rgba(255, 69, 0, 0.3);
        }
        .dh-bell {
          position: relative;
          font-size: 1.35rem;
        }
        .dh-badge {
          position: absolute;
          top: -6px;
          right: -8px;
          background: #fff;
          color: var(--dh-red);
          font-size: 0.65rem;
          font-weight: 700;
          min-width: 18px;
          height: 18px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* Balance Card */
        .dh-balance {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          background: var(--card);
          border-radius: 1.2rem;
          padding: 1.5rem;
          margin-bottom: 1.5rem;
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }
        .dh-balance-label {
          font-size: 0.9rem;
          color: var(--muted);
        }
        .dh-balance-amt {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.9rem;
          font-weight: 700;
        }
        .dh-balance-hidden {
          font-family: monospace;
          letter-spacing: 2px;
          color: var(--muted);
        }
        .dh-eye {
          background: none;
          border: none;
          color: var(--dh-red);
          font-size: 1.3rem;
          cursor: pointer;
          padding: 4px;
          border-radius: 8px;
          transition: 0.2s;
        }
        .dh-eye:hover {
          background: rgba(255, 69, 0, 0.1);
          transform: scale(1.1);
        }
        .dh-btn {
          background: var(--dh-red);
          color: #fff;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 12px;
          font-weight: 600;
          cursor: pointer;
          align-self: flex-start;
          transition: 0.2s;
        }
        .dh-btn:hover {
          background: var(--dh-red-hov);
          transform: translateY(-2px);
        }

        /* Stats */
        .dh-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .dh-stat {
          background: var(--card);
          border-radius: 1rem;
          padding: 1rem;
          text-align: center;
          border: 1px solid var(--border);
          transition: transform 0.2s;
        }
        .dh-stat:hover {
          transform: scale(1.04);
        }
        .dh-stat i {
          font-size: 1.6rem;
          margin-bottom: 0.4rem;
          display: block;
        }
        .dh-stat.pending i {
          color: #ffa726;
        }
        .dh-stat.available i {
          color: #4caf50;
        }
        .dh-stat.completed i {
          color: var(--dh-red);
        }
        .dh-stat-label {
          font-size: 0.85rem;
          color: var(--muted);
        }
        .dh-stat-value {
          font-size: 1.4rem;
          font-weight: 700;
        }

        /* Earnings Cards */
        .dh-earnings {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
        }
        .dh-earning-card {
          background: var(--card);
          border-radius: 1rem;
          padding: 1.2rem;
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          transition: transform 0.2s;
        }
        .dh-earning-card:hover {
          transform: translateY(-2px);
        }
        .dh-earning-header {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 0.5rem;
        }
        .dh-earning-icon {
          width: 2.2rem;
          height: 2.2rem;
          border-radius: 0.7rem;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          color: #fff;
        }
        .dh-earning-icon.total {
          background: var(--dh-red);
        }
        .dh-earning-icon.month {
          background: #4caf50;
        }
        .dh-earning-icon.referral {
          background: #2196f3;
        }
        .dh-earning-icon.tasks {
          background: #9c27b0;
        }
        .dh-earning-label {
          font-size: 0.85rem;
          color: var(--muted);
          font-weight: 500;
        }
        .dh-earning-value {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--text);
        }

        @media (max-width: 640px) {
          .dh-stats,
          .dh-earnings {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Dashboard Content */}
      <section className="dh-dash">
        <AlertsCard text="Get an alert when new tasks go live and when your work is approved or paid." />
        <StartedTasks />
        {/* Dashboard Title */}
        <h1 style={{
          fontSize: '1.8rem',
          fontWeight: 700,
          marginBottom: '1.5rem',
          color: 'var(--text)'
        }}>
          Worker Dashboard
        </h1>

        {/* Welcome Header */}
        <header
          className="dh-header"
          onClick={go("/dashboard/notifications")}
          role="button"
          tabIndex={0}
        >
          <div className="dh-bell">
            <i className="bi bi-bell" />
            {unreadCount > 0 && <span className="dh-badge">{unreadCount}</span>}
          </div>
          <div>
            Welcome, <strong>{username}</strong> 👋
          </div>
        </header>

        {/* Balance */}
        <div className="dh-balance">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div className="dh-balance-label">Wallet Balance</div>
              <div className="dh-balance-amt" aria-live="polite">
                <i className="bi bi-wallet2" />
                {showBalance ? (
                  <strong>
                    {currency}
                    {balance.toLocaleString()}
                  </strong>
                ) : (
                  <span className="dh-balance-hidden">{currency}•••••</span>
                )}
                <button
                  className="dh-eye"
                  onClick={toggleBalance}
                  aria-label={showBalance ? "Hide balance" : "Show balance"}
                >
                  <i
                    className={`bi ${showBalance ? "bi-eye-slash" : "bi-eye"}`}
                  />
                </button>
              </div>
            </div>
            
            <button 
              className="dh-btn"
              onClick={handleBalloonClick}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'linear-gradient(135deg, #c62828, #ff6a33)' }}
            >
              <span>🎈</span> Earn more bonus
            </button>
          </div>
        </div>



        {/* Rolling Jacket */}
        <RollingJacketCard status={rollingJacket} loading={jacketLoading} />

        {/* Tasks Overview Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <i className="bi bi-briefcase-fill" style={{ color: 'var(--dh-red)', fontSize: '1.2rem' }}></i>
          <h2 className="h3" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Tasks Overview</h2>
        </div>

        {/* Task Cards */}
        <div className="dh-earnings" style={{ marginBottom: '2rem' }}>
          <div
            className="dh-earning-card"
            onClick={() => {
              localStorage.setItem("tasksActiveTab", "completed");
              navigate('/dashboard/tasks');
            }}
            style={{ cursor: 'pointer' }}
          >
            <div className="dh-earning-header">
              <div className="dh-earning-icon tasks">
                <i className="bi bi-check2-all" />
              </div>
              <div className="dh-earning-label">Tasks Completed</div>
            </div>
            <div className="dh-earning-value">
              {taskStats.completedJobs}
            </div>
          </div>

          <div
            className="dh-earning-card"
            onClick={() => {
              localStorage.setItem("tasksActiveTab", "ongoing");
              navigate('/dashboard/tasks');
            }}
            style={{ cursor: 'pointer' }}
          >
            <div className="dh-earning-header">
              <div className="dh-earning-icon" style={{ background: '#ffa726' }}>
                <i className="bi bi-clock-history" />
              </div>
              <div className="dh-earning-label">Tasks Pending</div>
            </div>
            <div className="dh-earning-value">
              {taskStats.pendingJobs}
            </div>
          </div>

          <div
            className="dh-earning-card"
            onClick={() => {
              localStorage.setItem("tasksActiveTab", "available");
              navigate('/dashboard/tasks');
            }}
            style={{ cursor: 'pointer' }}
          >
            <div className="dh-earning-header">
              <div className="dh-earning-icon" style={{ background: '#4caf50' }}>
                <i className="bi bi-check2-circle" />
              </div>
              <div className="dh-earning-label">Tasks Available</div>
            </div>
            <div className="dh-earning-value">
              {taskStats.availableJobs}
            </div>
          </div>
        </div>

        {/* Earnings Overview Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <i className="bi bi-graph-up-arrow" style={{ color: 'var(--dh-red)', fontSize: '1.2rem' }}></i>
          <h2 className="h3" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Earnings Overview</h2>
          <span style={{ background: 'var(--dh-red)', color: '#fff', fontSize: '0.75rem', fontWeight: 600, padding: '0.25rem 0.6rem', borderRadius: '0.8rem', marginLeft: 'auto' }}>This Month</span>
        </div>

        {/* Earnings Cards */}
        <div className="dh-earnings">
          <div className="dh-earning-card">
            <div className="dh-earning-header">
              <div className="dh-earning-icon total">
                <i className="bi bi-wallet2" />
              </div>
              <div className="dh-earning-label">Total Earned</div>
            </div>
            <div className="dh-earning-value">
              ₦{earningsData.totalEarned.toLocaleString()}
            </div>
          </div>

          <BonusEarningsCard isDark={isDark} />

          <div className="dh-earning-card">
            <div className="dh-earning-header">
              <div className="dh-earning-icon month">
                <i className="bi bi-calendar3" />
              </div>
              <div className="dh-earning-label">This Month</div>
            </div>
            <div className="dh-earning-value">
              ₦{earningsData.thisMonth.toLocaleString()}
            </div>
          </div>

          <div className="dh-earning-card">
            <div className="dh-earning-header">
              <div className="dh-earning-icon referral">
                <i className="bi bi-people" />
              </div>
              <div className="dh-earning-label">Referral Bonus</div>
            </div>
            <div className="dh-earning-value">
              ₦{earningsData.referralBonus.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Task Categories & Rewards Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '2rem 0 1rem' }}>
          <i className="bi bi-tags-fill" style={{ color: 'var(--dh-red)', fontSize: '1.2rem' }}></i>
          <h2 className="h3" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>Task Categories &amp; Rewards</h2>
          <span style={{ color: 'var(--muted)', fontSize: '0.8rem', marginLeft: 'auto' }}>What each task pays</span>
        </div>

        <TaskCategoriesRewards />
      </section>

      {/* 🎈 Balloon Game — fixed full-screen overlay */}
      {showGame && (
        <BalloonGame
          isDark={isDark}
          onDismiss={() => setShowGame(false)}
        />
      )}
    </>
  );
}