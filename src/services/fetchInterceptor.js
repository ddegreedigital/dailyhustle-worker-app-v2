// Global fetch interceptor for session expiry handling
let sessionExpiryHandler = null;

// Set the session expiry handler (will be called from AppDataContext)
export const setFetchSessionExpiryHandler = (handler) => {
  sessionExpiryHandler = handler;
};

// Check response for session expiry
const checkSessionExpiry = async (response) => {
  // Only check JSON responses
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      // Clone the response to avoid consuming the body
      const clonedResponse = response.clone();
      const data = await clonedResponse.json();

      if (data && data.status === 440 && data.message === "Session Expired.") {
        console.log("🚨 Fetch interceptor: Session expiry detected");
        if (sessionExpiryHandler) {
          sessionExpiryHandler();
        }
        throw new Error("Session expired");
      }
    } catch (error) {
      // If it's our session expiry error, re-throw it
      if (error.message === "Session expired") {
        throw error;
      }
      // Otherwise, ignore JSON parsing errors and continue
    }
  }
  return response;
};

// Store the original fetch
const originalFetch = window.fetch;

// Override global fetch
window.fetch = async (...args) => {
  try {
    const response = await originalFetch(...args);
    return await checkSessionExpiry(response);
  } catch (error) {
    throw error;
  }
};

// Export the original fetch in case it's needed
export { originalFetch };
