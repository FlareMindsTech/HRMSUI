import React, { useEffect, useRef, useState } from "react";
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
export default function Signup() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const nameInputRef = useRef(null);

  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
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

  const blurField = () => {
    setFocused(null);
    setAutoFocusDone(false);
  };

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = "Full name is required";
    if (!form.email.trim()) next.email = "Email address is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address";
    if (!form.phoneNumber.trim()) next.phoneNumber = "Phone number is required";
    else if (!/^\+?[0-9\s-]{7,15}$/.test(form.phoneNumber.trim())) next.phoneNumber = "Enter a valid phone number";
    if (!form.password) next.password = "Password is required";
    else if (form.password.length < 6 || form.password.length > 64) next.password = "Password must be between 6 and 64 characters";
    if (!form.confirmPassword) next.confirmPassword = "Confirm password is required";
    else if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match";
    setErrors(next);
    return Object.keys(next).length === 0;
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
                  className={`auth-field auth-stagger-item stagger-form-2 ${focused === "fullName" ? `is-active${autoFocusDone ? " is-autofocused" : ""}` : ""} ${form.fullName ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-name" className="auth-floating-label">Full name</label>
                    <input
                      ref={nameInputRef}
                      id="signup-name"
                      type="text"
                      className="auth-input"
                      value={form.fullName}
                      onChange={(e) => updateField("fullName", e.target.value)}
                      onFocus={() => setFocused("fullName")}
                      onBlur={blurField}
                      autoComplete="name"
                    />
                    <FiUser className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.fullName && <span className="auth-error-msg">{errors.fullName}</span>}
                </div>

                {/* Email address */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-3 ${focused === "email" ? "is-active" : ""} ${form.email ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-email" className="auth-floating-label">Email address</label>
                    <input
                      id="signup-email"
                      type="email"
                      className="auth-input"
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      onFocus={() => setFocused("email")}
                      onBlur={blurField}
                      autoComplete="email"
                    />
                    <FiMail className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.email && <span className="auth-error-msg">{errors.email}</span>}
                </div>

                {/* Phone number */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-4 ${focused === "phoneNumber" ? "is-active" : ""} ${form.phoneNumber ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-phone" className="auth-floating-label">Phone number</label>
                    <input
                      id="signup-phone"
                      type="tel"
                      className="auth-input"
                      value={form.phoneNumber}
                      onChange={(e) => updateField("phoneNumber", e.target.value)}
                      onFocus={() => setFocused("phoneNumber")}
                      onBlur={blurField}
                      autoComplete="tel"
                    />
                    <FiPhone className="auth-input-icon" />
                    <div className="auth-focus-underline" />
                  </div>
                  {errors.phoneNumber && <span className="auth-error-msg">{errors.phoneNumber}</span>}
                </div>

                {/* Password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-5 ${focused === "password" ? "is-active" : ""} ${form.password ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-password" className="auth-floating-label">Password</label>
                    <input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      className="auth-input"
                      minLength={6}
                      maxLength={64}
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                      onFocus={() => setFocused("password")}
                      onBlur={blurField}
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
                  {errors.password && <span className="auth-error-msg">{errors.password}</span>}
                </div>

                {/* Confirm password */}
                <div
                  className={`auth-field auth-stagger-item stagger-form-5 ${focused === "confirmPassword" ? "is-active" : ""} ${form.confirmPassword ? "has-value" : ""}`}
                >
                  <div className="auth-input-line-wrap">
                    <label htmlFor="signup-confirm" className="auth-floating-label">Confirm password</label>
                    <input
                      id="signup-confirm"
                      type={showConfirmPassword ? "text" : "password"}
                      className="auth-input"
                      minLength={6}
                      maxLength={64}
                      value={form.confirmPassword}
                      onChange={(e) => updateField("confirmPassword", e.target.value)}
                      onFocus={() => setFocused("confirmPassword")}
                      onBlur={blurField}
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
                  {errors.confirmPassword && <span className="auth-error-msg">{errors.confirmPassword}</span>}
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
