import axios from "axios";

// https://daily-hustle-backend-05mi.onrender.com/api/v1

// Create axios instance. The rest of the app already reads VITE_API_BASE_URL
// with this same fallback, so pointing at a local backend only needs a .env.
const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "https://daily-hustle-backend-05mi.onrender.com/api/v1",
  timeout: 120000, // 120 seconds
});

// Global session expiry handler
let sessionExpiryHandler = null;

// Set the session expiry handler (will be called from AppDataContext)
export const setSessionExpiryHandler = (handler) => {
  sessionExpiryHandler = handler;
};

// Add a request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("userToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`; // Attach token
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor for session expiry
api.interceptors.response.use(
  (response) => {
    // Check for session expiry in successful responses
    if (response.data && response.data.status === 440 && response.data.message === "Session Expired.") {
      if (sessionExpiryHandler) {
        sessionExpiryHandler();
      }
      return Promise.reject(new Error('Session expired'));
    }
    return response;
  },
  (error) => {
    // Check for session expiry in error responses
    if (error.response && error.response.data) {
      const { status, message } = error.response.data;
      if (status === 440 && message === "Session Expired.") {
        if (sessionExpiryHandler) {
          sessionExpiryHandler();
        }
        return Promise.reject(new Error('Session expired'));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
