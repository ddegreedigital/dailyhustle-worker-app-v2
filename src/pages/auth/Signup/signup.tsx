import React, { useState, useRef, useEffect } from "react";
import { toast, ToastContainer } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../../../hooks/AppDataContext";
import { useTheme } from "../../../hooks/useThemeContext";
import { signInWithGoogle, signInWithFacebook } from "../../../services/auth";
import { oauthLogin } from "../../../services/services";
import api from "../../../services/api";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "react-toastify/dist/ReactToastify.css";

const getPasswordStrength = (pw) => {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(pw)) score++;
  return score;
};
const strengthLabels = ["Too Weak", "Weak", "Fair", "Good", "Strong"];
const strengthColors = ["#dc3545", "#fd7e14", "#ffc107", "#198754", "#146c43"];

export default function QuickSignup() {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { setUserLoggedIn } = useAppData();
  const isDark = theme === "dark";
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [otpVerified, setOtpVerified] = useState(false);

  const passwordStrength = getPasswordStrength(formData.password);
  const otpRefs = useRef([...Array(6)].map(() => React.createRef<HTMLInputElement>()));

  useEffect(() => {
    if (step === 1 && otpRefs.current[0].current) {
      otpRefs.current[0].current.focus();
    }
  }, [step]);

  const handleGoogleSignup = async () => {
    setLoading(true);
    try {
      const { provider, token } = await signInWithGoogle();
      const res = await oauthLogin({ provider, token });
      if (res.data?.data || res.data?.status === 200) {
        localStorage.removeItem("userToken");
        localStorage.setItem("userLoggedIn", "true");
        setUserLoggedIn(true);
        toast.success("Google signup successful!");
        setTimeout(() => navigate("/onboarding"), 1200);
      }
    } catch (error) {
      console.error('Google signup error:', error);
      toast.error(error?.response?.data?.message || 'Google signup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookSignup = async () => {
    setLoading(true);
    try {
      const { provider, token } = await signInWithFacebook();
      const res = await oauthLogin({ provider, token });
      if (res.data?.data || res.data?.status === 200) {
        localStorage.removeItem("userToken");
        localStorage.setItem("userLoggedIn", "true");
        setUserLoggedIn(true);
        toast.success("Facebook signup successful!");
        setTimeout(() => navigate("/onboarding"), 1200);
      }
    } catch (error) {
      console.error('Facebook signup error:', error);
      toast.error(error?.response?.data?.message || 'Facebook signup failed');
    } finally {
      setLoading(false);
    }
  };

  // Registration Step
  const handleRegister = async (e) => {
    e.preventDefault();
    if (passwordStrength < 3) {
      toast.error("Please choose a stronger password.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post("/auths/users/register", formData);
      toast.success("Registration successful! OTP sent to your email.");
      setTimeout(() => setStep(1), 600);
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || "Registration failed.";
      toast.error(errorMsg);
      console.error("Registration error:", err);
    } finally {
      setLoading(false);
    }
  };

  // OTP input handlers
  const handleOtpChange = (value, index) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1].current?.focus();
  };

  const handleOtpPaste = (e, index) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pastedData.length > 0) {
      const newOtp = [...otp];
      for (let i = 0; i < 6 && i < pastedData.length; i++) {
        newOtp[i] = pastedData[i] || '';
      }
      setOtp(newOtp);
      const focusIndex = Math.min(pastedData.length, 5);
      otpRefs.current[focusIndex].current?.focus();
    }
  };
  const handleOtpKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0)
      otpRefs.current[index - 1].current?.focus();
  };

  // OTP Verification & Auto Login
  const handleVerifyOtp = async () => {
    const otpCode = otp.join("");
    if (otpCode.length !== 6) {
      toast.error("Please enter all 6 digits.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post("/auths/users/register/validate-token", {
        verification_code: otpCode,
        email: formData.email,
      });

      if (response.data?.data || response.data?.status === 200) {
        localStorage.removeItem("userToken");
        localStorage.setItem("userLoggedIn", "true");
        setUserLoggedIn(true);

        toast.success("Account verified! Welcome aboard! 🎉");
        setOtpVerified(true);

        if (response.data.data?.requires_onboarding) {
          setTimeout(() => navigate("/onboarding"), 1200);
        } else {
          setTimeout(() => navigate("/dashboard"), 1200);
        }
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Invalid or expired OTP.";
      toast.error(errorMsg);
      console.error("OTP verification error:", err);
      setOtp(["", "", "", "", "", ""]);
      otpRefs.current[0].current?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style jsx>{`
        .dh-signup {
          --bg: ${isDark ? "#0a0a0a" : "#f9fafb"};
          --card: ${isDark ? "#141414" : "#fff"};
          --text: ${isDark ? "#f0f0f0" : "#111"};
          --muted: ${isDark ? "#aaa" : "#666"};
          --border: ${isDark ? "#2a2a2a" : "#e5e7eb"};
          --shadow: 0 8px 24px rgba(0, 0, 0, ${isDark ? "0.4" : "0.08"});
          --dh-red: #c62828;
          --dh-red-hov: #e64a19;
          --dh-red-light: #ff7043;

          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
          font-family: "Poppins", system-ui, sans-serif;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }

        .dh-signup-card {
          background: var(--card);
          border-radius: 1.2rem;
          padding: 3.5rem;
          width: 100%;
          max-width: 520px;
          min-height: 580px;
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
          position: relative;
          overflow: hidden;
        }

        .dh-signup-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, var(--dh-red), var(--dh-red-light));
        }

        .dh-step-badge {
          background: ${isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.05)"};
          color: var(--muted);
          padding: 0.5rem 1rem;
          border-radius: 2rem;
          font-size: 0.85rem;
          font-weight: 600;
          display: inline-block;
          margin-bottom: 1rem;
        }

        .dh-title {
          font-size: 1.8rem;
          font-weight: 700;
          text-align: center;
          margin-bottom: 2rem;
          color: var(--dh-red);
        }

        .dh-input {
          width: 100%;
          padding: 0.75rem 1rem;
          border: 2px solid var(--border);
          border-radius: 0.75rem;
          background: var(--card);
          color: var(--text);
          font-size: 1rem;
          transition: all 0.2s;
          outline: none;
          margin-bottom: 1rem;
          font-family: "Poppins", system-ui, sans-serif;
        }

        .dh-input:focus {
          border-color: var(--dh-red);
          box-shadow: 0 0 0 3px rgba(255, 87, 34, 0.1);
        }

        .dh-input::placeholder {
          color: var(--muted);
        }

        .dh-form-group {
          margin-bottom: 1rem;
        }

        .dh-label {
          display: block;
          font-weight: 600;
          margin-bottom: 0.5rem;
          color: var(--text);
          font-size: 0.9rem;
        }

        .dh-input-wrapper {
          position: relative;
          margin-bottom: 1rem;
        }

        .dh-eye-btn {
          position: absolute;
          right: 1rem;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: var(--muted);
          font-size: 1.2rem;
          cursor: pointer;
          padding: 0.25rem;
          border-radius: 0.5rem;
          transition: all 0.2s;
        }

        .dh-eye-btn:hover {
          color: var(--dh-red);
          background: rgba(255, 87, 34, 0.1);
        }

        .dh-progress {
          height: 6px;
          background: var(--border);
          border-radius: 3px;
          overflow: hidden;
          margin-top: 0.5rem;
        }

        .dh-progress-bar {
          height: 100%;
          transition: width 0.3s ease;
        }

        .dh-strength-label {
          font-size: 0.85rem;
          font-weight: 600;
          text-align: right;
          margin-top: 0.25rem;
        }

        .dh-submit-btn {
          width: 100%;
          padding: 0.875rem;
          background: #c62828;
          color: #fff;
          border: none;
          border-radius: 0.75rem;
          font-weight: 600;
          font-size: 1rem;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          margin-top: 1rem;
        }

        .dh-submit-btn:hover:not(:disabled) {
          background: #c53030;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(229, 62, 62, 0.3);
        }

        .dh-submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
          transform: none;
        }

        .dh-login-link {
          text-align: center;
          margin-top: 1.5rem;
          color: var(--muted);
        }

        .dh-login-btn {
          background: none;
          border: none;
          color: var(--dh-red);
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
          transition: color 0.2s;
        }

        .dh-login-btn:hover {
          color: var(--dh-red-hov);
          text-decoration: underline;
        }

        .dh-spinner {
          width: 1rem;
          height: 1rem;
          border: 2px solid transparent;
          border-top: 2px solid currentColor;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .dh-otp-container {
          display: flex;
          justify-content: center;
          gap: 0.5rem;
          margin: 1.5rem 0;
        }

        .dh-otp-input {
          width: 48px;
          height: 54px;
          text-align: center;
          font-size: 1.6rem;
          font-weight: bold;
          border: 2px solid var(--border);
          border-radius: 0.75rem;
          background: var(--card);
          color: var(--text);
          outline: none;
          transition: all 0.2s;
        }

        .dh-otp-input:focus {
          border-color: var(--dh-red);
          box-shadow: 0 0 0 3px rgba(255, 87, 34, 0.1);
        }

        .dh-otp-text {
          text-align: center;
          color: var(--muted);
          font-size: 0.9rem;
          margin-bottom: 1.5rem;
        }

        .dh-success-alert {
          background: rgba(40, 199, 111, 0.1);
          color: #28c76f;
          padding: 0.75rem;
          border-radius: 0.75rem;
          text-align: center;
          margin-top: 1rem;
          border: 1px solid rgba(40, 199, 111, 0.2);
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        .dh-social-btn {
          flex: 1;
          padding: 0.75rem;
          border: 2px solid var(--border);
          background: var(--card);
          color: var(--text);
          border-radius: 0.75rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }
        
        .dh-social-btn:hover:not(:disabled) {
          border-color: var(--dh-red);
          color: var(--dh-red);
          transform: translateY(-2px);
        }
        
        .dh-social-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>


      <div className="dh-signup">
        <div className="dh-signup-card">
          <div className="text-center">
            <span className="dh-step-badge">
              {step === 0 ? "Step 1 of 2" : "Step 2 of 2"}
            </span>
            <h1 className="dh-title">
              {step === 0 ? "Create Account" : "Verify OTP"}
            </h1>
          </div>
          {step === 0 && (
            <>
              <form onSubmit={handleRegister}>
                <div className="dh-form-group">
                  <label className="dh-label">Email Address</label>
                  <input
                    type="email"
                    className="dh-input"
                    placeholder="Enter your email address"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    required
                    disabled={loading}
                  />
                </div>
                <div className="dh-form-group">
                  <label className="dh-label">Password</label>
                  <div className="dh-input-wrapper">
                    <input
                      type={showPassword ? "text" : "password"}
                      className="dh-input"
                      placeholder="Create your password"
                      value={formData.password}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      required
                      disabled={loading}
                      style={{ paddingRight: "3rem", marginBottom: 0 }}
                    />
                    <button
                      type="button"
                      className="dh-eye-btn"
                      onClick={() => setShowPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide Password" : "Show Password"}
                    >
                      <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} />
                    </button>
                  </div>
                  <div>
                    {formData.password && (
                      <>
                        <div className="dh-progress">
                          <div
                            className="dh-progress-bar"
                            style={{
                              background: strengthColors[Math.min(passwordStrength, strengthColors.length - 1)],
                              width: `${(passwordStrength / 5) * 100}%`,
                            }}
                          />
                        </div>
                        <div
                          className="dh-strength-label"
                          style={{ color: strengthColors[Math.min(passwordStrength, strengthColors.length - 1)] }}
                        >
                          {strengthLabels[Math.min(passwordStrength, strengthLabels.length - 1)]}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="submit"
                  className="dh-submit-btn"
                  disabled={loading || passwordStrength < 3}
                >
                  {loading ? (
                    <>
                      <div className="dh-spinner" />
                      Creating Account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </button>
              </form>

              <div style={{ textAlign: 'center', margin: '1.5rem 0', color: 'var(--muted)', position: 'relative' }}>
                <span style={{ background: 'var(--card)', padding: '0 1rem' }}>or continue with</span>
                <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '1px', background: 'var(--border)', zIndex: -1 }}></div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
                <button
                  type="button"
                  className="dh-social-btn"
                  onClick={handleGoogleSignup}
                  disabled={loading}
                >
                  <i className="bi bi-google" />
                  Google
                </button>
                <button
                  type="button"
                  className="dh-social-btn"
                  onClick={handleFacebookSignup}
                  disabled={loading}
                >
                  <i className="bi bi-facebook" />
                  Facebook
                </button>
              </div>

              <div className="dh-login-link">
                Already have an account?{" "}
                <button
                  type="button"
                  className="dh-login-btn"
                  onClick={() => navigate('/login')}
                >
                  Sign In
                </button>
              </div>
            </>
          )}
          {step === 1 && (
            <div>
              <p className="dh-otp-text">
                Enter the 6-digit code sent to:{" "}
                <strong>{formData.email}</strong>
              </p>
              <div className="dh-otp-container">
                {otp.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={otpRefs.current[idx]}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(e.target.value, idx)}
                    onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                    onPaste={(e) => handleOtpPaste(e, idx)}
                    className="dh-otp-input"
                    disabled={loading}
                  />
                ))}
              </div>
              <button
                className="dh-submit-btn"
                onClick={handleVerifyOtp}
                disabled={loading || otp.join("").length !== 6}
                style={{ marginTop: 0 }}
              >
                {loading ? (
                  <>
                    <div className="dh-spinner" />
                    Verifying...
                  </>
                ) : (
                  "Verify OTP"
                )}
              </button>
              {otpVerified && (
                <div className="dh-success-alert">
                  <i className="bi bi-check-circle" /> Account created successfully!
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}