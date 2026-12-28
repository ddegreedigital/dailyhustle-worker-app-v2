import api from "./api";
import type { UserData } from "../types";

export type RequestPayload = Record<string, unknown>;

/* ------------------- USER PROFILE ------------------- */
export const getUser = () => api.get("/users/me");
export const updateUser = (updates: RequestPayload) => api.patch("/users/me", updates);
export const getBalance = () => api.get("/users/me/wallet-balance");
// Rolling jacket progress + the withdrawal minimum it can waive.
export const getRollingJacket = () => api.get("/users/me/rolling-jacket");

/* ----------------------- TASKS ---------------------- */
export const allTasks = () => api.get("/tasks");
export const startTask = (payload: string | { task_id: string }) => {
  const body = { task_id: String(typeof payload === "string" ? payload : payload.task_id) };
  return api.post("/task-proof", body);
};
export const viewTask = (taskId: string) => api.get(`/tasks/${taskId}`);
export const myTasks = () => api.get("/task-proof/users");
export const submitTask = (taskId: string, data: RequestPayload) =>
  api.patch(`/task-proof/users/${taskId}`, data);

export const getTaskStats = () => api.get("/task-proof/users/stats");
export const getReferralStats = () => api.get("/referrals/stats");
export const getReferralHistory = (pageNo = 1, limitNo = 10, fromDate = '', toDate = '', search = '') => {
  const params = new URLSearchParams({ pageNo: String(pageNo), limitNo: String(limitNo) });
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (search) params.append('search', search);
  return api.get(`/referrals/history?${params}`);
};
export const requestReferralCode = (target: number | string) => api.post("/referrals/request-code", { target });
export const getReferralCode = () => api.get("/referrals/code");
export const getAvailableTasks = () => api.get("/tasks/users", { params: { type: "available" } });

/* ------------------- TRANSACTIONS ------------------- */
export const getTransactions = (pageNo = 1, limitNo = 10, order = '-1', search = '') => {
  const params = new URLSearchParams({ pageNo: String(pageNo), limitNo: String(limitNo), order: String(order) });
  if (search) params.append('search', search);
  return api.get(`/transactions/users?${params}`);
};

/* -------------------- FILE UPLOAD ------------------- */
export const uploadFile = (file: File | Blob) => {
  const formData = new FormData();
  formData.append("files", file); // keep the key that the backend expects
  return api.post("/files", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
/* You may alias if desired, but it's not required */
export const uploadImage = uploadFile;

/* ----------- PATCH USER WITH FILE URL ---------- */
export interface FileUrlUpdateParams {
  type?: string;
  fileUrl?: string;
  user?: UserData;
}

export const fileUrlUpdate = async ({ type, fileUrl, user }: FileUrlUpdateParams = {}) => {
  const body: RequestPayload = {};
  if (user?.firstname) body.first_name = user.firstname;
  if (user?.lastname) body.last_name = user.lastname;
  if (type === "photo") body.photo = fileUrl;
  if (user?.phone) {
    const normalized = user.phone.startsWith("+234")
      ? "0" + user.phone.slice(4)
      : user.phone;
    body.phone = normalized;
  }
  if (type && fileUrl) body[type] = fileUrl;
  if (Object.keys(body).length === 0) {
    return Promise.resolve({ data: {} });
  }
  return api.patch("/users/me", body).then((e) => console.log(e));
};

/* ------------------- NOTIFICATIONS ------------------- */
export const getNotifications = () => api.get("/notifications/users");
export const getUnreadCount = () => api.get("/notifications/users/unread-count");

/* ------------------- VERIFICATION ------------------- */

/* ------------------- SOCIAL AUTH ------------------- */
export const oauthLogin = (payload: RequestPayload) => api.post("/auths/users/oauth-login", payload);
export const verifyUsername = (username: string) => api.post("/auths/users/verify-username", { username });

/* ------------------- ONBOARDING ------------------- */
export const completeOnboarding = (payload: RequestPayload) => api.post("/auths/users/onboarding", payload);
export const claimBonus = (amount: number, percentage: number) => api.post("/auths/users/claim-bonus", { amount, percentage });
export const getBonusOptions = () => api.get("/auths/users/bonus-options");
export const getHeldPayouts = () => api.get("/users/me/held-payouts");

/* ------------------- BANK DETAILS ------------------- */
export const getBanks = () => api.get("/users/banks");
export const getBankAccounts = () => api.get("/users/me/bank-accounts");
export const verifyAccount = (payload: RequestPayload) => api.post("/users/verify-account", payload);
export const saveBankInfo = (payload: RequestPayload) => api.post("/users/me/bank-accounts", payload);
export const removeAccount = (payload: { accountId: string; password?: string }) => api.post(`/users/me/bank-accounts/${payload.accountId}`, { password: payload.password });

/* ------------------- GETTING PAID ------------------- */
// Currencies, minimums, rates and which cash-out options are switched on.
export const getPayoutOptions = () => api.get("/users/me/payout-options");
// Bank withdrawal. Before the ID is approved the money is set aside and sent on approval.
export const requestWithdrawal = (payload: RequestPayload) => api.post("/users/me/withdrawal", payload);
export const cancelHeldWithdrawal = (id: string) => api.post(`/users/me/withdrawals/${id}/cancel`);
// Airtime, data, electricity, cable TV or campaign credits.
export const cashout = (payload: RequestPayload) => api.post("/users/me/cashout", payload);
export const getCashoutPlans = (kind: string, provider: string) => api.get("/users/me/cashout-plans", { params: { kind, provider } });
// Earnings over time, by work type, and approval rate.
export const getInsights = (days = 30) => api.get("/tasks/insights/users", { params: { days } });

/** Appeal a rejection once, within 7 days. */
export const appealRejection = (proofId: string, reason: string) => api.post(`/task-proof/users/${proofId}/appeal`, { reason });

/** Screening questions an employer set on a task. */
export const getScreening = (taskId: string) => api.get(`/tasks/${taskId}/screening`);
export const submitScreening = (taskId: string, answers: unknown) => api.post(`/tasks/${taskId}/screening`, { answers });

// Ratings and personal data
export const rateEmployer = (proofId: string, stars: number, tags: string[]) => api.post(`/task-proof/users/${proofId}/rate`, { stars, tags });
export const downloadMyData = () => api.get("/privacy/me/export", { responseType: "blob" });
export const getMyDataRequests = () => api.get("/privacy/me/requests");
export const makeDataRequest = (kind: string, details?: string) => api.post("/privacy/me/requests", { kind, details });
