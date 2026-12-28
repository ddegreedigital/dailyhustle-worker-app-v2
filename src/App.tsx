import React, { Suspense, lazy } from "react";
import "react-toastify/dist/ReactToastify.css";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { useAppData } from "./hooks/AppDataContext";
import KycModal from "./components/Modal/KycModal";
import LoadingSpinner from "./components/LoadingSpinner/LoadingSpinner";
import { useTheme } from "./hooks/useThemeContext";

const Dashboard = lazy(() => import("./pages/Dashboard/Dashboard"));
const Tasks = lazy(() => import("./pages/Tasks/Tasks"));
const TaskDetails = lazy(() => import("./pages/Tasks/TaskDetails"));
const Wallet = lazy(() => import("./pages/Wallet/Wallet"));
const Stats = lazy(() => import("./pages/Stats/Stats"));
const Portfolio = lazy(() => import("./pages/Portfolio/Portfolio"));
const Referrals = lazy(() => import("./pages/Referrals/Referrals"));
const Leaderboard = lazy(() => import("./pages/Leaderboard/Leaderboard"));
const Notifications = lazy(() => import("./pages/Notification/Notifications"));
const Transactions = lazy(() => import("./pages/Transactions/Transactions"));
const Support = lazy(() => import("./pages/Support/Support"));
const MyMessages = lazy(() => import("./components/MyMessages"));
const Settings = lazy(() => import("./pages/Settings/Settings"));
const Layout = lazy(() => import("./layouts/DashboardLayout"));
const Login = lazy(() => import("./pages/auth/Login/login"));
const Signup = lazy(() => import("./pages/auth/Signup/signup"));
const Onboarding = lazy(() => import("./pages/auth/Onboarding/onboarding"));
const KYCForm = lazy(() => import("./pages/auth/Kyc/kyc"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword/forgotPassword"));
const Landing = lazy(() => import("./pages/Landing/Landing"));
const LegalPage = lazy(() => import("./pages/Legal/LegalPage"));

// Shareable special-task links look like /dashboard/tasks/<id>?ref=<workerId>.
// The visitor may need to log in / sign up first, so remember the link and
// who shared it until they land back on the dashboard.
const TASK_LINK_PATH = /^\/dashboard\/tasks\/([^/]+)\/?$/;
const PENDING_TASK_LINK_KEY = "dh_pending_task_link";

function TaskLinkCapture() {
  const location = useLocation();
  const { userLoggedIn } = useAppData();

  React.useEffect(() => {
    const match = TASK_LINK_PATH.exec(location.pathname);
    if (!match) return;
    const ref = new URLSearchParams(location.search).get("ref");
    try {
      if (ref) localStorage.setItem(`dh_task_ref_${match[1]}`, ref);
      if (!userLoggedIn) {
        localStorage.setItem(
          PENDING_TASK_LINK_KEY,
          location.pathname + location.search,
        );
      }
    } catch {
      // storage unavailable — the link still works for already-signed-in users
    }
  }, [location, userLoggedIn]);

  return null;
}

function DashboardEntry() {
  const [pending] = React.useState(() => {
    try {
      return localStorage.getItem(PENDING_TASK_LINK_KEY);
    } catch {
      return null;
    }
  });

  React.useEffect(() => {
    try {
      localStorage.removeItem(PENDING_TASK_LINK_KEY);
    } catch {
      // ignore
    }
  }, []);

  if (pending && TASK_LINK_PATH.test(pending.split("?")[0])) {
    return <Navigate to={pending} replace />;
  }
  return <Dashboard />;
}

function OnboardingProtectedRoute({ children }: { children: React.ReactElement }) {
  const { userLoggedIn, setUserLoggedIn } = useAppData();
  const [user, setUser] = React.useState<{ account_status?: string } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [unauth, setUnauth] = React.useState(false);

  React.useEffect(() => {
    const checkUserProfile = async () => {
      if (userLoggedIn) {
        try {
          const response = await fetch(
            `${(import.meta.env.VITE_API_BASE_URL || "https://daily-hustle-backend-05mi.onrender.com/api/v1")}/users/me`,
            {
              credentials: "include",
              headers: {
                "x-dh-app": "user",
              },
            },
          );
          if (response.ok) {
            const data = await response.json();
            setUser(data.data);
          } else if (response.status === 401 || response.status === 440) {
            setUserLoggedIn(false);
            setUnauth(true);
          }
        } catch (error) {
          console.error("Error fetching user:", error);
        }
      }
      setLoading(false);
    };
    checkUserProfile();
  }, [userLoggedIn, setUserLoggedIn]);

  if (loading)
    return (
      <LoadingSpinner
        fullScreen
        message="Checking your profile..."
        variant="pulse"
      />
    );
  if (!userLoggedIn || unauth) return <Navigate to="/login" replace />;

  const needsOnboarding = user?.account_status === 'INCOMPLETE';
  if (needsOnboarding) return <Navigate to="/onboarding" replace />;

  return children;
}

export default function App() {
  const { userLoggedIn, showKycModal, setShowKycModal } = useAppData();
  const { theme } = useTheme();

  return (
    <>
      <TaskLinkCapture />
      <Suspense
        fallback={
          <LoadingSpinner
            fullScreen
            message="Loading..."
            variant="pulse"
          />
        }
      >
        <Routes>
        {/* Policies and terms, readable without logging in */}
        <Route path="/legal/:slug" element={<LegalPage />} />
        {/* Landing Page */}
        <Route
          path="/"
          element={
            userLoggedIn ? <Navigate to="/dashboard" replace /> : <Landing />
          }
        />

        {/* Dashboard Layout Routes - Protected */}
        <Route
          path="/dashboard"
          element={
            <OnboardingProtectedRoute>
              <Layout />
            </OnboardingProtectedRoute>
          }
        >
          <Route index element={<DashboardEntry />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="tasks/:taskId" element={<TaskDetails />} />
          <Route path="wallet" element={<Wallet />} />
          <Route path="stats" element={<Stats />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="referrals" element={<Referrals />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="support" element={<Support />} />
          <Route path="messages" element={<MyMessages />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* Auth Routes - Redirect to dashboard if already logged in */}
        <Route
          path="/login"
          element={
            userLoggedIn ? <Navigate to="/dashboard" replace /> : <Login />
          }
        />
        <Route
          path="/signup"
          element={
            userLoggedIn ? <Navigate to="/dashboard" replace /> : <Signup />
          }
        />
        <Route
          path="/onboarding"
          element={
            userLoggedIn ? <Onboarding /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="/kyc"
          element={
            userLoggedIn ? <KYCForm /> : <Navigate to="/login" replace />
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route
          path="*"
          element={<Navigate to={userLoggedIn ? "/dashboard" : "/"} replace />}
        />
      </Routes>
      </Suspense>

      {showKycModal && (
        <KycModal show={showKycModal} onClose={() => setShowKycModal(false)} />
      )}

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        toastClassName="custom-toast"
      />

      <style jsx global>{`
        .custom-toast {
          font-family: "Poppins", system-ui, sans-serif !important;
          border-radius: 12px !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
        }

        .custom-toast-body {
          font-family: "Poppins", system-ui, sans-serif !important;
          font-weight: 500;
        }

        .Toastify__toast--success {
          background: #146c43 !important;
          color: white !important;
        }

        .Toastify__toast--error {
          background: #dc3545 !important;
          color: white !important;
        }

        .Toastify__toast--success .Toastify__progress-bar {
          background: rgba(255, 255, 255, 0.3) !important;
        }

        .Toastify__toast--error .Toastify__progress-bar {
          background: rgba(255, 255, 255, 0.3) !important;
        }

        .Toastify__close-button {
          color: white !important;
          opacity: 0.8;
        }

        .Toastify__close-button:hover {
          opacity: 1;
        }

        .Toastify__toast--error .Toastify__toast-icon svg,
        .Toastify__toast--error .Toastify__toast-icon path {
          fill: white !important;
        }

        .Toastify__toast--success .Toastify__toast-icon svg,
        .Toastify__toast--success .Toastify__toast-icon path {
          fill: white !important;
        }
      `}</style>
    </>
  );
}
