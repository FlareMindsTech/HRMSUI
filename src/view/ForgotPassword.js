import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { requestPasswordReset } from "../services/passwordResetService";
import { SAAS_NAME, SAAS_LOGO } from "../config/brand";
import "./Login.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [organizationCode, setOrganizationCode] = useState("");
  const [showOrganizationCode, setShowOrganizationCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSuccess("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Email is required.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (showOrganizationCode && !organizationCode.trim()) {
      setError("Organization Code is required.");
      return;
    }

    setLoading(true);
    try {
      const response = await requestPasswordReset(
        trimmedEmail,
        showOrganizationCode ? organizationCode.trim() : ""
      );

      if (response?.requiresOrganizationCode) {
        setShowOrganizationCode(true);
        setNotice(
          response.message ||
            "Multiple organizations found for this email. Please enter your Organization Code."
        );
        return;
      }

      if (response?.success === false) {
        setError(response.message || "Unable to process the reset request.");
        return;
      }

      setSuccess(
        response?.message ||
          "If an account matches this email, a one-time reset code has been sent."
      );
    } catch (err) {
      setError(err?.message || "Failed to submit password reset request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="d-flex align-items-center gap-2 mb-3">
          <img
            src={SAAS_LOGO}
            alt={SAAS_NAME}
            style={{ width: 28, height: 28, objectFit: "contain", borderRadius: 6 }}
          />
          <span className="fw-bold" style={{ fontSize: 14, letterSpacing: "0.02em" }}>
            {SAAS_NAME}
          </span>
        </div>

        <h2 className="auth-title">Forgot Password</h2>
        <p className="auth-subtitle">
          Enter the email associated with your account. If it matches an active
          account, we will send a one-time reset code.
        </p>

        {notice ? <div className="auth-info-msg">{notice}</div> : null}
        {success ? <div className="auth-success-msg">{success}</div> : null}
        {error ? <div className="auth-error-msg">{error}</div> : null}

        <form onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@organization.com"
            />
          </div>

          {showOrganizationCode ? (
            <div className="auth-field">
              <label htmlFor="forgot-organization-code">Organization Code</label>
              <input
                id="forgot-organization-code"
                type="text"
                value={organizationCode}
                onChange={(event) => setOrganizationCode(event.target.value)}
                autoComplete="organization"
                placeholder="e.g. ACME"
              />
              <span className="auth-help-text">
                Required only when the same email is registered with more than
                one organization.
              </span>
            </div>
          ) : null}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading
              ? "Sending..."
              : showOrganizationCode
              ? "Send Reset Code"
              : "Continue"}
          </button>
        </form>

        {success ? (
          <button
            type="button"
            className="auth-mode-link"
            onClick={() => navigate("/reset-password")}
          >
            Enter reset code
          </button>
        ) : null}

        <button
          type="button"
          className="auth-mode-link"
          onClick={() => navigate("/login")}
        >
          Back to login
        </button>
      </div>
    </div>
  );
};

export default ForgotPassword;
