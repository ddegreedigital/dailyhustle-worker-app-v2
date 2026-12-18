// src/context/AppDataProvider.jsx
import React, { useState, useCallback, useMemo, useEffect, ReactNode } from "react";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import {
  getUser,
  getBalance,
  allTasks,
  myTasks,
  startTask,
  submitTask,
} from "../../services/services";
import api, { setSessionExpiryHandler } from "../../services/api";
import { setFetchSessionExpiryHandler } from "../../services/fetchInterceptor";
import { AppDataContext } from "../../hooks/AppDataContext";
import type { ApiErrorShape, NotificationPayload, NotificationType, TaskItem, TaskProof, UserData } from "../../types";

const DEFAULT_USER_DATA: UserData = {
  username: "tester",
  balance: 0,
  currency: "NGN",
  isAuthenticated: false,
  kyc: { status: "verified", date: new Date().toISOString() },
  tasks: [],
  notifications: [],
  transactions: [],
  verifiedWorker: false,
  verifiedAdvertiser: false,
};

export default function AppDataProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  
  const [tasks, setTasks] = useState<TaskItem[]>(
    () => JSON.parse(localStorage.getItem("dh_tasks") || "null") || []
  );
  const [userData, setUserData] = useState<UserData>(
    () => JSON.parse(localStorage.getItem("dh_user") || "null") || DEFAULT_USER_DATA
  );
  const [userLoggedIn, setUserLoggedIn] = useState(
    () => !!JSON.parse(localStorage.getItem("userLoggedIn") || "false")
  );
  const [showKycModal, setShowKycModal] = useState(false);

  // Global session expiry handler
  const handleSessionExpiry = useCallback(() => {
    console.log('Session expired - logging out user');
    
    // Clear all auth data
    localStorage.clear();
    sessionStorage.clear();
    
    // Reset app state
    setUserLoggedIn(false);
    setUserData(DEFAULT_USER_DATA);
    setTasks([]);
    
    // Show notification
    toast.error("Session expired. Please log in again.", {
      autoClose: 4000,
      position: "top-right",
      theme: "colored",
    });
    
    // Redirect to login
    navigate("/login", { replace: true });
  }, [navigate]);

  // Set up interceptors on mount
  useEffect(() => {
    setSessionExpiryHandler(handleSessionExpiry);
    setFetchSessionExpiryHandler(handleSessionExpiry);
  }, [handleSessionExpiry]);

  useEffect(() => {
    localStorage.setItem("userLoggedIn", JSON.stringify(userLoggedIn));
  }, [userLoggedIn]);
  useEffect(() => {
    localStorage.setItem("dh_tasks", JSON.stringify(tasks));
  }, [tasks]);
  useEffect(() => {
    localStorage.setItem("dh_user", JSON.stringify(userData));
  }, [userData]);

  useEffect(() => {
    const fetchAllTasks = async () => {
      try {
        const res = await allTasks();
        setTasks(res.data?.data?.data || []);
      } catch (error) {
        console.error("Failed to fetch tasks", error);
      }
    };
    fetchAllTasks();
  }, []);

  useEffect(() => {
    if (!userLoggedIn || localStorage.getItem("userLoggedIn") !== "true") return;
    let mounted = true;
    const fetch = async () => {
      try {
        const [userRes, balRes] = await Promise.all([getUser(), getBalance()]);
        if (!mounted) return;
        const newUser = userRes.data?.data || {};
        const bal = balRes.data?.data?.balance ?? userData.balance;
        const currency = balRes.data?.data?.currency ?? "NGN";
        const merged = {
          ...userData,
          ...newUser,
          balance: bal,
          currency,
          isAuthenticated: true,
          kyc: newUser.kyc || userData.kyc || {
            status: "verified",
            date: new Date().toISOString(),
          },
          verifiedWorker: newUser.verifiedWorker || false,
          verifiedAdvertiser: newUser.verifiedAdvertiser || false,
        };
        setUserData(merged);
        
        await fetchMyTasks();
      } catch (e: unknown) {
        const err = e as ApiErrorShape;
        console.error(e);
        // Don't immediately log out on API failure - could be temporary
        // Only log out if it's an authentication error (401/403)
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          console.log('Authentication failed, logging out');
          setUserLoggedIn(false);
        } else {
          console.log('API call failed but keeping user logged in');
        }
      }
    };
    fetch();
    return () => { mounted = false; };
  }, [userLoggedIn]);



  const showNotification = useCallback((msg: string | NotificationPayload, type: NotificationType = "info") => {
    const text = typeof msg === "string" ? msg : msg?.message || msg?.title || "";
    toast[type](text, {
      autoClose: 2000,
      position: "top-right",
      theme: "colored",
    });
  }, []);

  const refetchUserData = useCallback(async () => {
    try {
      const userRes = await getUser();
      const newUser = userRes.data?.data || {};
      setUserData((prev) => ({
        ...prev,
        ...newUser,
        isAuthenticated: true,
        kyc: newUser.kyc || prev.kyc,
      }));
    } catch (e) {
      console.error(e);
      toast.error("Failed to refresh user data");
    }
  }, []);

  // CRITICAL FIX: Return res.data.data
  const onApplyFunc = useCallback(
    async (task: TaskItem): Promise<TaskProof> => {
      try {
        if (!task?._id) throw new Error("Invalid task");
        const res = await startTask({ task_id: task._id });
        const proof = res.data?.data;

        if (!proof?._id) {
          throw new Error("Failed to create task proof: missing ID");
        }

        return proof;
      } catch (error: unknown) {
        const err = error as ApiErrorShape;
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          "Failed to start task";
        showNotification(msg, "error");
        throw error;
      }
    },
    [showNotification]
  );

  const fetchAllTasks = useCallback(async () => {
    const res = await allTasks();
    const data = res.data?.data?.data || [];
    setTasks(data);
    return data;
  }, []);

  const fetchMyTasks = useCallback(async () => {
    try {
      const res = await myTasks();
      const raw = res.data?.data?.data || [];
      const transformed: TaskProof[] = raw.map((item: { _id: string; task: TaskItem; approval_status?: string; title?: string; src?: string | string[] }) => ({
        _id: item._id,
        task_id: item.task._id,
        submission_progress: item.approval_status?.toUpperCase() || "PENDING",
        approval_status: item.approval_status,
        task: item.task,
        title: item.title,
        src: item.src,
      }));
      setUserData((prev) => ({ ...prev, tasks: transformed }));
      return transformed;
    } catch (error) {
      console.error("Failed to fetch my tasks:", error);
      return [];
    }
  }, []);

  const submitTaskProof = useCallback(
    async (taskProofId: string, data: { title?: string; src?: string | string[] }) => {
      const payload: Record<string, unknown> = {};
      if (data.title?.trim()) payload.title = data.title.trim();
      if (data.src) payload.src = data.src;
      const res = await submitTask(taskProofId, payload);
      if (res.status === 200) {
        await refetchUserData();
        await fetchMyTasks();
        showNotification?.("Proof submitted successfully!", "success");
      }
      return res.data;
    },
    [refetchUserData, fetchMyTasks, showNotification]
  );

  const logout = useCallback(async () => {
    await api.post("/auths/users/logout").catch(() => {});
    // Clear all localStorage and sessionStorage
    localStorage.removeItem("userToken");
    localStorage.clear();
    sessionStorage.clear();
    
    setUserLoggedIn(false);
    setUserData(DEFAULT_USER_DATA);
    showNotification("Logged out successfully", "success");
  }, [showNotification]);

  const refreshUserData = useCallback(async () => {
    try {
      await Promise.all([
        refetchUserData(),
        fetchAllTasks(),
        fetchMyTasks()
      ]);
    } catch (error) {
      console.error('Failed to refresh data:', error);
    }
  }, [refetchUserData, fetchAllTasks, fetchMyTasks]);

  const value = useMemo(
    () => ({
      userLoggedIn,
      setUserLoggedIn,
      userData,
      setUserData,
      refetchUserData,
      refreshUserData,
      tasks,
      setTasks,
      onApplyFunc,
      showNotification,
      fetchAllTasks,
      fetchMyTasks,
      submitTaskProof,
      logout,
      updateUserData: setUserData,
      addNotification: showNotification,
      recordTaskHistory: () => {},
      updateUserImageUrl: () => {},
      showKycModal,
      setShowKycModal,
    }),
    [
      userLoggedIn,
      userData,
      tasks,
      onApplyFunc,
      showNotification,
      fetchAllTasks,
      fetchMyTasks,
      submitTaskProof,
      refetchUserData,
      refreshUserData,
      logout,
      showKycModal,
    ]
  );

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  );
}
