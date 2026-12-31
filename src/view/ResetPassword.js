import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FiKey, FiEye, FiEyeOff, FiArrowRight, FiMail } from "react-icons/fi";
import { resetPassword } from "../services/passwordResetService";
import { toast } from "../Components/Common/StateToast";
import { SAAS_NAME, SAAS_LOGO } from "../config/brand";
import "./Login.css";
import "./Signup.css";

const isStrongPassword = (value) =>
  typeof value === "string" &&
  value.length >= 10 &&
  value.length <= 64 &&
  /[A-Z]/.test(value) &&
  /[a-z]/.test(value) &&
  /[0-9]/.test(value) &&
  /[^A-Za-z0-9]/.test(value);

const getPasswordStrengthScore = (value = "") => {
  let score = 0;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
};

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const tokenInputRef = useRef(null);
  // Email from the Forgot password page. A 6-digit code is only accepted
  // together with the email or mobile it was sent to.
  const emailFromRequest = String(location.state?.email || "").trim();
  const [identifier, setIdentifier] = useState(emailFromRequest);

  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focused, setFocused] = useState("resetToken");
  const [autoFocusDone, setAutoFocusDone] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const isShortCode = /^\d{6}$/.test(resetToken.trim());
  // The email box shows when the email did not come from the Forgot password
  // page, unless a long code from the email button is filled in.
  const showIdentifier = !emailFromRequest && resetToken.trim().length <= 6;

  useEffect(() => {
    // The reset email links here as /reset-password#code=... . Read the code
    // from the fragment, fill it in, then remove it from the address bar.
    const match = (window.location.hash || "").match(/[#&]code=([^&]+)/);
    if (match) {
      let code = match[1];
      try {
        code = decodeURIComponent(code);
      } catch {
        // keep the raw value
      }
      setResetToken(code.trim());
      setFocused("newPassword");
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );
      return;
    }
    tokenInputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (error) toast.error("Unable to reset password", error);
  }, [error]);

  useEffect(() => {
    if (success) toast.success("Password reset", success);
  }, [success]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!resetToken.trim()) {
      setError("Reset code is required.");
      return;
    }
    if (isShortCode && !identifier.trim()) {
      setError("Enter the email or mobile number you used to request the reset.");
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setError(
        "Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a special character."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({
        resetToken: resetToken.trim(),
        newPassword,
        ...(isShortCode ? { identifier: identifier.trim() } : {}),
      });
      setSuccess(res?.message || "Password has been reset successfully.");
      setResetToken("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err?.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  const strengthScore = getPasswordStrengthScore(newPassword);
  const strengthClass =
    strengthScore >= 3
      ? "is-active-strong"
      : strengthScore === 2
        ? "is-active-good"
        : strengthScore === 1
          ? "is-active-warn"
          : "";

  return (
    <div className="auth-page">
      <div className="auth-bg-noise" aria-hidden="true" />

      <div
        className="auth-card signup-auth-card recovery-auth-card"
        data-mode="signin"
        data-phase="idle"
      >
        {/* Dark Editorial Brand Panel (Right on desktop) */}
        <div className="auth-layer-wrapper auth-layer-wrapper-dark">
          <div className="auth-layer auth-layer-dark">
            <div className="auth-brand-content is-right">
              <div className="auth-brand-badge-row auth-stagger-item stagger-brand-0">
                <img src={SAAS_LOGO} alt={SAAS_NAME} className="auth-brand-logo-img" />
                <span className="auth-brand-tag">{SAAS_NAME}</span>
              </div>
              <div className="auth-brand-headline auth-stagger-item stagger-brand-1">
                <span>Set a new</span>
                <br />
                <span className="auth-italic-gold">password.</span>
              </div>
              <p className="auth-brand-body auth-stagger-item stagger-brand-3">
                Choose a strong password of at least 10 characters with upper and lowercase letters, a number, and a symbol.
              </p>
            </div>
          </div>
        </div>

        {/* Cream Form Panel (Left on desktop) */}
        <div className="auth-layer-wrapper auth-layer-wrapper-cream">
          <div className="auth-layer auth-layer-cream">
            <div className="auth-form-container is-left">
              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <div className="auth-form-header auth-stagger-item stagger-form-0">
                  <h2 className="auth-form-title">Reset password</h2>
                  <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                  <p className="recovery-form-subtitle">
                    Enter the 6-digit code from your email and choose a new password.
                  </p>
                </div>

                {success && (
                  <div className="recovery-status-banner is-success auth-stagger-item stagger-form-2" role="status">
                    <div>{success}</div>
                    <button
                      type="button"
                      className="recovery-status-cta d-inline-flex align-items-center gap-1"
                      onClick={() => navigate("/login")}
                    >
                      <span>Continue to sign in</span>
                      <FiArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {error && (
                  <div className="recovery-status-banner is-error auth-stagger-item stagger-form-2" role="alert">
                    {error}
                  </div>
                )}

                {showIdentifier && (
                  <div
                    className={`auth-field auth-stagger-item stagger-form-2 ${focused === "identifier" ? "is-active" : ""} ${identifier ? "has-value" : ""}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="reset-identifier" className="auth-floating-label">
                        Email or mobile number
                      </label>
                      <input
                        id="reset-identifier"
                        type="text"
                        className="auth-input"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        onFocus={() => setFocused("identifier")}
                        onBlur={() => setFocused(null)}
                        autoComplete="username"
                      />
                      <FiMail className="auth-input-icon" />
                      <div className="auth-focus-underline" />
                    </div>
                  </div>
                )}

                {/* Reset Code / Token */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-2 ${focused === "resetToken" ? `is-active${autoFocusDone ? " is-autofocused" : ""}` : ""} ${resetToken ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="reset-token" className="auth-floating-label">
                      6-digit reset code
                    </label>
                    <input
                      ref={tokenInputRef}
                      id="reset-token"
                      type="text"
                      className="auth-input"
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      onFocus={() => setFocused("resetToken")}
                      onBlur={() => {
                        setFocused(null);
                        setAutoFocusDone(false);
                      }}
                      autoComplete="one-time-code"
                      inputMode={resetToken.length > 6 ? "text" : "numeric"}
                    />
                    <FiKey className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                </div>

                {/* New Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-3 ${focused === "newPassword" ? "is-active" : ""} ${newPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="reset-new-password" className="auth-floating-label">
                      New password
                    </label>
                    <input
                      id="reset-new-password"
                      type={showNewPassword ? "text" : "password"}
                      className="auth-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      onFocus={() => setFocused("newPassword")}
                      onBlur={() => setFocused(null)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowNewPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    >
                      {showNewPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                    <div className="auth-focus-underline" />
                  </div>
                  <div className="auth-password-hint-row">
                    <span className="auth-password-hint-text">
                      10+ chars · A-Z, a-z, 0-9 &amp; symbol
                    </span>
                    <div className="auth-strength-meter" aria-hidden="true">
                      {[1, 2, 3].map((step) => (
                        <span
                          key={step}
                          className={`auth-strength-bar ${strengthScore >= step ? strengthClass : ""}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Confirm Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-4 ${focused === "confirmPassword" ? "is-active" : ""} ${confirmPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="reset-confirm-password" className="auth-floating-label">
                      Confirm password
                    </label>
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      className="auth-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onFocus={() => setFocused("confirmPassword")}
                      onBlur={() => setFocused(null)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                    <div className="auth-focus-underline" />
                  </div>
                </div>

                <div className="auth-stagger-item stagger-form-5">
                  <button type="submit" className="auth-submit-btn" disabled={loading}>
                    {loading ? "Resetting..." : "Reset password"}
                  </button>
                </div>

                <div className="auth-footer-text auth-footer-links auth-stagger-item stagger-form-6">
                  <Link className="auth-mode-link" to="/forgot-password">
                    Request a new code
                  </Link>
                  <span aria-hidden="true">·</span>
                  <Link className="auth-mode-link" to="/login">
                    Back to sign in
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;