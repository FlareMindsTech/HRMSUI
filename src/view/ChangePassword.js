import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { FiLock, FiEye, FiEyeOff } from "react-icons/fi";
import { changePassword, fetchAuth, logout } from "../redux/slices/authSlice";
import { buildAccessContext, getFirstAccessiblePath } from "../config/accessRules";
import { toast } from "../Components/Common/StateToast";
import { SAAS_NAME, SAAS_LOGO } from "../config/brand";
import "./Login.css";
import "./Signup.css";

const landingPathFor = (payload) => {
  const access = buildAccessContext(payload?.user, payload?.menus, payload?.permissions);
  if (access.isPlatform) return "/platform";
  return getFirstAccessiblePath(access) || "/dashboard";
};

const getPasswordStrengthScore = (value = "") => {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Za-z]/.test(value) && /[0-9]/.test(value)) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1;
  return score;
};

const ChangePassword = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentPasswordRef = useRef(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focused, setFocused] = useState("currentPassword");
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    currentPasswordRef.current?.focus();
  }, []);

  useEffect(() => {
    if (error) toast.error("Unable to change password", error);
  }, [error]);

  const validate = () => {
    if (!currentPassword) return "Current password is required.";
    if (!newPassword) return "New password is required.";
    if (newPassword.length < 8) {
      return "New password must be at least 8 characters long.";
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return "New password must include at least one letter and one number.";
    }
    if (newPassword === currentPassword) {
      return "New password must be different from your current password.";
    }
    if (newPassword !== confirmPassword) {
      return "New passwords do not match.";
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || signingOut) return;

    setError("");
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const result = await dispatch(changePassword({ currentPassword, newPassword }));
      if (!changePassword.fulfilled.match(result)) {
        setError(result.payload?.message || "Failed to change password. Please try again.");
        setLoading(false);
        return;
      }

      toast.success("Password changed", "Your password has been updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      const refreshed = await dispatch(fetchAuth({ force: true }));
      const authPayload =
        fetchAuth.fulfilled.match(refreshed) && refreshed.payload?.user
          ? refreshed.payload
          : result.payload;
      const nextAction = authPayload?.nextAction || result.payload?.nextAction || "OPEN_DASHBOARD";

      if (nextAction === "SETUP_ORGANIZATION") {
        navigate("/setup", { replace: true });
      } else if (nextAction === "RENEW_SUBSCRIPTION") {
        navigate("/subscription-renewal", { replace: true });
      } else {
        navigate(landingPathFor(authPayload), { replace: true });
      }
    } catch (err) {
      setError(err?.message || "Failed to change password.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (loading || signingOut) return;
    setSigningOut(true);
    await dispatch(logout());
    navigate("/login", { replace: true });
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
                <span>Choose a new</span>
                <br />
                <span className="auth-italic-gold">password.</span>
              </div>
              <p className="auth-brand-body auth-stagger-item stagger-brand-3">
                Your temporary password must be changed before you continue. Use at least 8
                characters with a letter and a number.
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
                  <h2 className="auth-form-title">Change password</h2>
                  <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                  <p className="recovery-form-subtitle">
                    Enter your current password and choose a new password to continue.
                  </p>
                </div>

                {error && (
                  <div className="recovery-status-banner is-error auth-stagger-item stagger-form-2" role="alert">
                    {error}
                  </div>
                )}

                {/* Current Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-2 ${focused === "currentPassword" ? "is-active" : ""} ${currentPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="change-current-password" className="auth-floating-label">
                      Current password
                    </label>
                    <input
                      ref={currentPasswordRef}
                      id="change-current-password"
                      type={showCurrentPassword ? "text" : "password"}
                      className="auth-input"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      onFocus={() => setFocused("currentPassword")}
                      onBlur={() => setFocused(null)}
                      autoComplete="current-password"
                    />
                    <FiLock className="auth-input-icon" />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowCurrentPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                    >
                      {showCurrentPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                    <div className="auth-focus-underline" />
                  </div>
                </div>

                {/* New Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-3 ${focused === "newPassword" ? "is-active" : ""} ${newPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="change-new-password" className="auth-floating-label">
                      New password
                    </label>
                    <input
                      id="change-new-password"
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
                      8+ chars · letter &amp; number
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

                {/* Confirm New Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-4 ${focused === "confirmPassword" ? "is-active" : ""} ${confirmPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="change-confirm-password" className="auth-floating-label">
                      Confirm new password
                    </label>
                    <input
                      id="change-confirm-password"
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
                  <button type="submit" className="auth-submit-btn" disabled={loading || signingOut}>
                    {loading ? "Updating..." : "Change password"}
                  </button>
                </div>

                <div className="auth-footer-text auth-footer-links auth-stagger-item stagger-form-6">
                  <button
                    type="button"
                    className="auth-mode-link"
                    onClick={handleSignOut}
                    disabled={loading || signingOut}
                  >
                    {signingOut ? "Signing out..." : "Sign out"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChangePassword;
