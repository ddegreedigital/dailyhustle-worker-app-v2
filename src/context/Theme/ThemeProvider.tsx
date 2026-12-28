// src/context/Theme/ThemeProvider.jsx
import { useEffect, useState, useCallback, useMemo, ReactNode } from "react";
import { ThemeContext } from "../../hooks/useThemeContext";
import type { ThemeMode } from "../../types";

/**
 * ════════════════════════════════════════════════════════════════════════════
 * 🔹 THEME PROVIDER - DARK/LIGHT MODE SYSTEM
 *
 * FEATURES:
 * ✅ Auto-detects system preference
 * ✅ Saves to localStorage ("dh_theme")
 * ✅ Updates HTML data-theme attribute
 * ✅ Adds/removes "dh-dark" body class
 * ✅ Toggle button ready
 * ✅ Mobile/Desktop perfect
 * ════════════════════════════════════════════════════════════════════════════
 */

export function ThemeProvider({ children }: { children: ReactNode }) {
  // ============================================================================
  // 🌙 STATE DECLARATION
  // ============================================================================
  /**
   * ✅ theme - "light" or "dark"
   * Loads from localStorage or defaults to system preference
   */
  const [theme, setTheme] = useState<ThemeMode>(() => {
    // 1. Check localStorage first; default strictly to light mode
    const saved = localStorage.getItem("dh_theme");
    return saved === "dark" ? "dark" : "light";
  });

  // ============================================================================
  // 🚀 THEME CHANGE EFFECT
  // ============================================================================
  /**
   * ✅ useEffect - Runs on theme change
   * 1. Sets HTML data-theme="dark/light"
   * 2. Saves to localStorage
   * 3. Adds/removes "dh-dark" body class
   * 4. Logs theme change (debug only)
   */
  useEffect(() => {
    // STEP 1: HTML Attributes (for CSS :root & Bootstrap)
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("data-bs-theme", theme);

    // STEP 2: Save to localStorage
    localStorage.setItem("dh_theme", theme);

    // STEP 3: Body Class (for legacy CSS)
    if (theme === "dark") {
      document.body.classList.add("dh-dark");
    } else {
      document.body.classList.remove("dh-dark");
    }

    // STEP 4: Debug log (comment out in production)
    console.log(`🌙 Theme set to: ${theme} (Saved to localStorage)`);
  }, [theme]);

  // ============================================================================
  // 🔄 TOGGLE FUNCTION
  // ============================================================================
  /**
   * ✅ toggleTheme - Switches light ↔ dark
   * Memoized for stability
   */
  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  // ============================================================================
  // 🔍 INITIALIZATION LOG (DEBUG ONLY)
  // ============================================================================
  /**
   * ✅ useEffect - Runs once on mount to log initial state
   * Comment out in production
   */
  useEffect(() => {
    console.log("🌙 ThemeProvider initialized with theme:", theme);
    console.log("💾 localStorage:", localStorage.getItem("dh_theme"));
    console.log(
      "📱 System Prefers:",
      window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Intentionally empty; runs only on mount

  // ============================================================================
  // 🎯 PROVIDER VALUE - EXPORTS
  // ============================================================================
  /**
   * ✅ Memoized context value to prevent unnecessary re-renders
   */
  const contextValue = useMemo(
    () => ({
      theme, // "light" | "dark"
      toggleTheme, // () => void
    }),
    [theme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}
