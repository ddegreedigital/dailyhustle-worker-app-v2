import api from "./api";

/* ------------------- USER PROFILE ------------------- */
export const getUser = () => api.get("/users/me");
export const updateUser = (updates) => api.patch("/users/me", updates);
export const getBalance = () => api.get("/users/me/wallet-balance");
// Rolling jacket progress + the withdrawal minimum it can waive.
export const getRollingJacket = () => api.get("/users/me/rolling-jacket");

/* ----------------------- TASKS ---------------------- */
export const allTasks = () => api.get("/tasks");
export const startTask = (payload) => {
  const body = { task_id: String(payload.task_id || payload) };
  return api.post("/task-proof", body);
};
export const viewTask = (taskId) => api.get(`/tasks/${taskId}`);
export const myTasks = () => api.get("/task-proof/users");
export const submitTask = (taskId, data) =>
  api.patch(`/task-proof/users/${taskId}`, data);

export const getTaskStats = () => api.get("/task-proof/users/stats");
export const getReferralStats = () => api.get("/referrals/stats");
export const getReferralHistory = (pageNo = 1, limitNo = 10, fromDate = '', toDate = '', search = '') => {
  const params = new URLSearchParams({ pageNo, limitNo });
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  if (search) params.append('search', search);
  return api.get(`/referrals/history?${params}`);
};
export const requestReferralCode = (target) => api.post("/referrals/request-code", { target });
export const getReferralCode = () => api.get("/referrals/code");
export const getAvailableTasks = () => api.get("/tasks/users", { params: { type: "available" } });

/* ------------------- TRANSACTIONS ------------------- */
export const getTransactions = (pageNo = 1, limitNo = 10, order = '-1', search = '') => {
  const params = new URLSearchParams({ pageNo, limitNo, order });
  if (search) params.append('search', search);
  return api.get(`/transactions/users?${params}`);
};

/* -------------------- FILE UPLOAD ------------------- */
export const uploadFile = (file) => {
  const formData = new FormData();
  formData.append("files", file); // keep the key that the backend expects
  return api.post("/files", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
/* You may alias if desired, but it's not required */
export const uploadImage = uploadFile;

/* ----------- PATCH USER WITH FILE URL ---------- */
export const fileUrlUpdate = async ({ type, fileUrl, user } = {}) => {
  const body = {};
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
export const oauthLogin = (payload) => api.post("/auths/users/oauth-login", payload);
export const verifyUsername = (username) => api.post("/auths/users/verify-username", { username });

/* ------------------- ONBOARDING ------------------- */
export const completeOnboarding = (payload) => api.post("/auths/users/onboarding", payload);
export const claimBonus = (amount, percentage) => api.post("/auths/users/claim-bonus", { amount, percentage });

/* ------------------- BANK DETAILS ------------------- */
export const getBanks = () => api.get("/users/banks");
export const getBankAccounts = () => api.get("/users/me/bank-accounts");
export const verifyAccount = (payload) => api.post("/users/verify-account", payload);
export const saveBankInfo = (payload) => api.post("/users/me/bank-accounts", payload);
export const removeAccount = (payload) => api.post(`/users/me/bank-accounts/${payload.accountId}`, { password: payload.password });

/* ------------------- GETTING PAID ------------------- */
// Currencies, minimums, rates and which cash-out options are switched on.
export const getPayoutOptions = () => api.get("/users/me/payout-options");
// Bank withdrawal. Before the ID is approved the money is set aside and sent on approval.
export const requestWithdrawal = (payload) => api.post("/users/me/withdrawal", payload);
export const cancelHeldWithdrawal = (id) => api.post(`/users/me/withdrawals/${id}/cancel`);
// Airtime, data, electricity, cable TV or campaign credits.
export const cashout = (payload) => api.post("/users/me/cashout", payload);
// Earnings over time, by work type, and approval rate.
export const getInsights = (days = 30) => api.get("/tasks/insights/users", { params: { days } });

/** Appeal a rejection once, within 7 days. */
export const appealRejection = (proofId, reason) => api.post(`/task-proof/users/${proofId}/appeal`, { reason });

/** Screening questions an employer set on a task. */
export const getScreening = (taskId) => api.get(`/tasks/${taskId}/screening`);
export const submitScreening = (taskId, answers) => api.post(`/tasks/${taskId}/screening`, { answers });

// Ratings and personal data
export const rateEmployer = (proofId, stars, tags) => api.post(`/task-proof/users/${proofId}/rate`, { stars, tags });
export const downloadMyData = () => api.get("/privacy/me/export", { responseType: "blob" });
export const getMyDataRequests = () => api.get("/privacy/me/requests");
export const makeDataRequest = (kind, details) => api.post("/privacy/me/requests", { kind, details });
