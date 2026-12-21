import React, { useEffect, useRef, useState } from "react";
import { isValidPassword } from "../utils/passwordPolicy";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { FiUser, FiMail, FiPhone, FiEye, FiEyeOff } from "react-icons/fi";
import { register, fetchAuth } from "../redux/slices/authSlice";
import { toast } from "../Components/Common/StateToast";
import { SAAS_NAME, SAAS_LOGO } from "../config/brand";
import "./Login.css";
import "./Signup.css";

/**
 * Create-account screen.
 *
 * Uses the exact same split-card auth design as /login (Login.css).
 * Credentials are created exactly once here. The organization setup wizard
 * later binds this authenticated account as the permanent founding OWNER and
 * never asks for a password again.
 */
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const FULL_NAME_REGEX = /^(?=.*[a-zA-Z\u00C0-\u024F])[a-zA-Z\u00C0-\u024F\s.'-]+$/;

const validateSignupField = (key, value, formState = {}) => {
  const raw = String(value ?? "");
  const trimmed = raw.trim();

  if (key === "fullName") {
    if (!trimmed) return "Full name is required (e.g. John Doe)";
    if (trimmed.length < 2) return "Full name must be at least 2 characters";
    if (!FULL_NAME_REGEX.test(trimmed)) return "Enter a valid full name using letters (e.g. John Doe)";
    return "";
  }

  if (key === "email") {
    if (!trimmed) return "Email address is required (e.g. name@company.com)";
    if (trimmed.includes("..") || !EMAIL_REGEX.test(trimmed)) {
      return "Enter a valid email address (e.g. name@company.com)";
    }
    return "";
  }

  if (key === "phoneNumber") {
    if (!trimmed) return "Phone number is required (e.g. +91 9876543210)";
    if (!/^\+?[\d\s()-]+$/.test(trimmed)) {
      return "Use digits only (optional +, spaces, or -), e.g. +91 9876543210";
    }
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return "Enter a valid 10-digit phone number (e.g. +91 9876543210)";
    }
    if (/^(\d)\1{9,}$/.test(digits)) {
      return "Enter a valid phone number";
    }
    return "";
  }

  if (key === "password") {
    if (!raw) return "Password is required (min 8 characters)";
    if (!isValidPassword(raw) || raw.length > 64) {
      return "Use 8-64 characters with at least one letter and one number";
    }
    return "";
  }

  if (key === "confirmPassword") {
    if (!raw) return "Confirm password is required";
    if (raw !== (formState.password || "")) {
      return "Passwords do not match";
    }
    return "";
  }

  return "";
};

export default function Signup() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const nameInputRef = useRef(null);

  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [focused, setFocused] = useState("fullName");
  const [autoFocusDone, setAutoFocusDone] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  // Page-level registration errors use the global unified StateToast system.
  useEffect(() => {
    if (generalError) toast.error("Registration failed", generalError);
  }, [generalError]);

  const blurField = (key) => {
    setFocused(null);
    setAutoFocusDone(false);
    if (!key) return;
    setTouched((prev) => ({ ...prev, [key]: true }));
    const fieldError = validateSignupField(key, form[key], form);
    setErrors((prev) => ({ ...prev, [key]: fieldError }));
  };

  const updateField = (key, value) => {
    const nextForm = { ...form, [key]: value };
    setForm(nextForm);
    const immediateInvalidPhone =
      key === "phoneNumber" &&
      Boolean(value) &&
      (!/^\+?[\d\s()-]*$/.test(value) || value.replace(/\D/g, "").length > 15);
    if (immediateInvalidPhone) {
      setTouched((prev) => ({ ...prev, phoneNumber: true }));
    }
    setErrors((prev) => {
      const next = { ...prev };
      if (touched[key] || prev[key] || immediateInvalidPhone) {
        next[key] = validateSignupField(key, value, nextForm);
      }
      if (key === "password" && (touched.confirmPassword || prev.confirmPassword || nextForm.confirmPassword)) {
        next.confirmPassword = validateSignupField("confirmPassword", nextForm.confirmPassword, nextForm);
      }
      return next;
    });
  };

  const validate = () => {
    const allKeys = ["fullName", "email", "phoneNumber", "password", "confirmPassword"];
    const next = {};
    const allTouched = {};
    allKeys.forEach((key) => {
      allTouched[key] = true;
      const err = validateSignupField(key, form[key], form);
      if (err) next[key] = err;
    });
    setTouched(allTouched);
    setErrors(next);
    const messages = Object.values(next).filter(Boolean);
    if (messages.length > 0) {
      const summary =
        messages.slice(0, 2).join(" · ") +
        (messages.length > 2 ? ` (+${messages.length - 2} more)` : "");
      toast.error("Please check your details", summary, { id: "signup-form-validation" });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validate()) return;
    setLoading(true);
    setGeneralError("");
    try {
      const result = await dispatch(
        register({
          name: form.fullName.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phoneNumber: form.phoneNumber.trim(),
          password: form.password,
        })
      );
      if (!register.fulfilled.match(result)) {
        setGeneralError(result.payload || "Registration failed. Please check your details and try again.");
        return;
      }
      await dispatch(fetchAuth({ force: true }));
      const nextAction = result.payload?.nextAction || "SETUP_ORGANIZATION";
      if (nextAction === "RENEW_SUBSCRIPTION") navigate("/subscription-renewal", { replace: true });
      else navigate("/setup", { replace: true });
    } catch (err) {
      setGeneralError("Unable to reach the registration server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Ambient background noise — identical to /login */}
      <div className="auth-bg-noise" aria-hidden="true" />

      {/* The same 880x580 split card, diagonal seam and cream/dark panels */}
      <div className="auth-card signup-auth-card" data-mode="signup" data-phase="idle">
        {/* ── Dark editorial panel (left in signup mode) ── */}
        <div className="auth-layer-wrapper auth-layer-wrapper-dark">
          <div className="auth-layer auth-layer-dark">
            <div className="auth-brand-content is-left">
              <div className="auth-brand-badge-row">
                <img src={SAAS_LOGO} alt={SAAS_NAME} className="auth-brand-logo-img" />
                <span className="auth-brand-tag">{SAAS_NAME}</span>
              </div>
              <div className="auth-brand-headline">
                <span>Start your</span>
                <br />
                <span className="auth-italic-gold">organization.</span>
              </div>
              <p className="auth-brand-body">
                One account for every person, process and policy. Your credentials are created here only — setup never asks for a password again.
              </p>
            </div>
          </div>
        </div>

        {/* ── Cream form panel (right in signup mode) ── */}
        <div className="auth-layer-wrapper auth-layer-wrapper-cream">
          <div className="auth-layer auth-layer-cream">
            <div className="auth-form-container is-right">
              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <div className="auth-form-header auth-stagger-item stagger-form-0">
                  <h2 className="auth-form-title">Create account</h2>
                  <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                </div>

                {/* Full name */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-2 ${focused === "fullName" ? `is-active${autoFocusDone ? " is-autofocused" : ""}` : ""} ${form.fullName ? "has-value" : ""} ${errors.fullName ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-name" className="auth-floating-label">Full name</label>
                    <input
                      ref={nameInputRef}
                      id="signup-name"
                      type="text"
                      className="auth-input"
                      aria-invalid={Boolean(errors.fullName)}
                      value={form.fullName}
                      onChange={(e) => updateField("fullName", e.target.value)}
                      onFocus={() => setFocused("fullName")}
                      onBlur={() => blurField("fullName")}
                      autoComplete="name"
                    />
                    <FiUser className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.fullName && <span className="auth-error-msg" role="alert">{errors.fullName}</span>}
                </div>

                {/* Email address */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-3 ${focused === "email" ? "is-active" : ""} ${form.email ? "has-value" : ""} ${errors.email ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-email" className="auth-floating-label">Email address</label>
                    <input
                      id="signup-email"
                      type="email"
                      className="auth-input"
                      aria-invalid={Boolean(errors.email)}
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      onFocus={() => setFocused("email")}
                      onBlur={() => blurField("email")}
                      autoComplete="email"
                    />
                    <FiMail className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.email && <span className="auth-error-msg" role="alert">{errors.email}</span>}
                </div>

                {/* Phone number */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-4 ${focused === "phoneNumber" ? "is-active" : ""} ${form.phoneNumber ? "has-value" : ""} ${errors.phoneNumber ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-phone" className="auth-floating-label">Phone number</label>
                    <input
                      id="signup-phone"
                      type="tel"
                      inputMode="tel"
                      maxLength={18}
                      className="auth-input"
                      aria-invalid={Boolean(errors.phoneNumber)}
                      value={form.phoneNumber}
                      onChange={(e) => updateField("phoneNumber", e.target.value)}
                      onFocus={() => setFocused("phoneNumber")}
                      onBlur={() => blurField("phoneNumber")}
                      autoComplete="tel"
                    />
                    <FiPhone className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.phoneNumber && <span className="auth-error-msg" role="alert">{errors.phoneNumber}</span>}
                </div>

                {/* Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-5 ${focused === "password" ? "is-active" : ""} ${form.password ? "has-value" : ""} ${errors.password ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-password" className="auth-floating-label">Password</label>
                    <input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      className="auth-input"
                      aria-invalid={Boolean(errors.password)}
                      minLength={8}
                      maxLength={64}
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                      onFocus={() => setFocused("password")}
                      onBlur={() => blurField("password")}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="auth-eye-btn"
                      onClick={() => setShowPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <FiEyeOff /> : <FiEye />}
                    </button>
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.password && <span className="auth-error-msg" role="alert">{errors.password}</span>}
                </div>

                {/* Confirm password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-5 ${focused === "confirmPassword" ? "is-active" : ""} ${form.confirmPassword ? "has-value" : ""} ${errors.confirmPassword ? "has-error" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-confirm" className="auth-floating-label">Confirm password</label>
                    <input
                      id="signup-confirm"
                      type={showConfirmPassword ? "text" : "password"}
                      className="auth-input"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      minLength={8}
                      maxLength={64}
                      value={form.confirmPassword}
                      onChange={(e) => updateField("confirmPassword", e.target.value)}
                      onFocus={() => setFocused("confirmPassword")}
                      onBlur={() => blurField("confirmPassword")}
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
                  {errors.confirmPassword && <span className="auth-error-msg" role="alert">{errors.confirmPassword}</span>}
                </div>

                {/* Rounded gold pill button — identical to /login */}
                <div className="auth-stagger-item stagger-form-6">
                  <button type="submit" className="auth-submit-btn" disabled={loading}>
                    {loading ? "Creating account…" : "Create account"}
                  </button>
                </div>

                <p className="signup-auth-note auth-stagger-item stagger-form-6">
                  {"Your account becomes the permanent Owner — setup won't ask for a password again."}
                </p>

                <div className="auth-footer-text auth-stagger-item stagger-form-7">
                  <span>Already have an account? </span>
                  <Link className="auth-mode-link" to="/login">Sign in</Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
