import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiMail, FiHash, FiArrowRight } from "react-icons/fi";
import { requestPasswordReset } from "../services/passwordResetService";
import { toast } from "../Components/Common/StateToast";
import { SAAS_NAME, SAAS_LOGO } from "../config/brand";
import "./Login.css";
import "./Signup.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword = () => {
  const navigate = useNavigate();
  const emailInputRef = useRef(null);

  const [email, setEmail] = useState("");
  const [organizationCode, setOrganizationCode] = useState("");
  const [focused, setFocused] = useState("email");
  const [autoFocusDone, setAutoFocusDone] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    emailInputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (error) toast.error("Reset request failed", error);
  }, [error]);

  useEffect(() => {
    if (success) toast.success("Reset code requested", success);
  }, [success]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setFieldError("");
    setSuccess("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldError("Email address is required.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldError("Enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const response = await requestPasswordReset(
        trimmedEmail,
        organizationCode.trim()
      );

      if (response?.success === false) {
        setError(response.message || "Unable to process the reset request.");
        return;
      }

      setSuccess(
        response?.message ||
          "If an account matches this email, a one-time reset code has been sent."
      );

      navigate("/reset-password", {
        state: {
          email: trimmedEmail,
          organizationCode: organizationCode.trim(),
        },
      });
    } catch (err) {
      setError(err?.message || "Failed to submit password reset request.");
    } finally {
      setLoading(false);
    }
  };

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
                <span>Recover your</span>
                <br />
                <span className="auth-italic-gold">access.</span>
              </div>
              <p className="auth-brand-body auth-stagger-item stagger-brand-3">
                Verify with a one-time code to reset your credentials safely and return to your workspace.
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
                  <h2 className="auth-form-title">Forgot password</h2>
                  <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                  <p className="recovery-form-subtitle">
                    Enter your account email and we will send a one-time reset code if a matching profile exists.
                  </p>
                </div>

                {success && (
                  <div className="recovery-status-banner is-success auth-stagger-item stagger-form-2" role="status">
                    <div>{success}</div>
                    <button
                      type="button"
                      className="recovery-status-cta d-inline-flex align-items-center gap-1"
                      onClick={() => navigate("/reset-password")}
                    >
                      <span>Enter reset code</span>
                      <FiArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {error && (
                  <div className="recovery-status-banner is-error auth-stagger-item stagger-form-2" role="alert">
                    {error}
                  </div>
                )}

                {/* Email address */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-2 ${focused === "email" ? `is-active${autoFocusDone ? " is-autofocused" : ""}` : ""} ${email ? "has-value" : ""} ${fieldError ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="forgot-email" className="auth-floating-label">
                      Email address
                    </label>
                    <input
                      ref={emailInputRef}
                      id="forgot-email"
                      type="email"
                      className="auth-input"
                      aria-invalid={Boolean(fieldError)}
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (fieldError) setFieldError("");
                        if (error) setError("");
                      }}
                      onFocus={() => setFocused("email")}
                      onBlur={() => {
                        setFocused(null);
                        setAutoFocusDone(false);
                      }}
                      autoComplete="email"
                    />
                    <FiMail className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {fieldError && (
                    <span className="auth-error-msg" role="alert">
                      {fieldError}
                    </span>
                  )}
                </div>

                {/* Organization Code (optional) */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-3 ${focused === "organizationCode" ? "is-active" : ""} ${organizationCode ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="forgot-organization-code" className="auth-floating-label">
                      Organization code (optional)
                    </label>
                    <input
                      id="forgot-organization-code"
                      type="text"
                      className="auth-input"
                      value={organizationCode}
                      onChange={(event) =>
                        setOrganizationCode(event.target.value.toUpperCase())
                      }
                      onFocus={() => setFocused("organizationCode")}
                      onBlur={() => setFocused(null)}
                      autoComplete="organization"
                    />
                    <FiHash className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  <span className="recovery-field-help">
                    Add only if this email belongs to multiple organizations. The response stays identical whether or not an account exists.
                  </span>
                </div>

                <div className="auth-stagger-item stagger-form-4">
                  <button type="submit" className="auth-submit-btn" disabled={loading}>
                    {loading ? "Sending..." : "Send reset code"}
                  </button>
                </div>

                <div className="auth-footer-text auth-footer-links auth-stagger-item stagger-form-5">
                  <Link className="auth-mode-link" to="/login">
                    Back to sign in
                  </Link>
                  <span aria-hidden="true">·</span>
                  <Link className="auth-mode-link" to="/reset-password">
                    Have a reset code?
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

export default ForgotPassword;
