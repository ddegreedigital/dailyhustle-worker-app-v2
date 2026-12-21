import axios from "axios";

// https://daily-hustle-backend-05mi.onrender.com/api/v1

// Create axios instance. The rest of the app already reads VITE_API_BASE_URL
// with this same fallback, so pointing at a local backend only needs a .env.
const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.PROD
      ? "/api/v1"
      : "https://daily-hustle-backend-05mi.onrender.com/api/v1"),
  timeout: 120000, // 120 seconds
  withCredentials: true,
  headers: {
    "x-dh-app": "user",
  },
});

type SessionExpiryHandler = (() => void) | null;

// Global session expiry handler
let sessionExpiryHandler: SessionExpiryHandler = null;

// Set the session expiry handler (will be called from AppDataContext)
export const setSessionExpiryHandler = (handler: SessionExpiryHandler): void => {
  sessionExpiryHandler = handler;
};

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
    // Check for session expiry / unauthenticated in error responses
    if (error.response) {
      const httpStatus = error.response.status;
      const { status, message } = error.response.data || {};
      const isLoggedIn = localStorage.getItem("userLoggedIn") === "true";
      if (
        (status === 440 && message === "Session Expired.") ||
        httpStatus === 440 ||
        (httpStatus === 401 && isLoggedIn)
      ) {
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
