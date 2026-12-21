type FetchSessionExpiryHandler = (() => void) | null;

// Global fetch interceptor for session expiry handling
let sessionExpiryHandler: FetchSessionExpiryHandler = null;

// Set the session expiry handler (will be called from AppDataContext)
export const setFetchSessionExpiryHandler = (handler: FetchSessionExpiryHandler): void => {
  sessionExpiryHandler = handler;
};

// Check response for session expiry
const checkSessionExpiry = async (response: Response): Promise<Response> => {
  // Only check JSON responses
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      // Clone the response to avoid consuming the body
      const clonedResponse = response.clone();
      const data = await clonedResponse.json();

      const isLoggedIn = localStorage.getItem("userLoggedIn") === "true";
      if (
        (data && data.status === 440 && data.message === "Session Expired.") ||
        response.status === 440 ||
        (response.status === 401 && isLoggedIn)
      ) {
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

const PROD_API_BASE = "https://daily-hustle-backend-05mi.onrender.com/api/v1";
const ENV_API_BASE = import.meta.env.VITE_API_BASE_URL;

const isApiRequest = (input: RequestInfo | URL): boolean => {
  const url =
    typeof input === "string"
      ? input
      : input instanceof Request
        ? input.url
        : String(input || "");

  if (ENV_API_BASE && url.startsWith(ENV_API_BASE)) return true;
  if (url.startsWith(PROD_API_BASE)) return true;
  if (url.startsWith("/api/v1")) return true;
  return false;
};

// Override global fetch
window.fetch = async (input, init) => {
  if (isApiRequest(input)) {
    const headers = new Headers(
      input instanceof Request ? input.headers : undefined
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }
    if (!headers.has("x-dh-app")) {
      headers.set("x-dh-app", "user");
    }

    const nextInit: RequestInit = {
      ...(init || {}),
      credentials: "include",
      headers,
    };

    const response = await originalFetch(input, nextInit);
    return checkSessionExpiry(response);
  }

  const response = await originalFetch(input, init);
  return checkSessionExpiry(response);
};

// Export the original fetch in case it's needed
export { originalFetch };
