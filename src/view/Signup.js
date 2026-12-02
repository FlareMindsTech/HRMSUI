import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiEye,
  FiEyeOff,
  FiShield,
  FiArrowRight,
} from "react-icons/fi";
import { register, fetchAuth } from "../redux/slices/authSlice";
import Button from "../Components/Common/Button";
import FeedbackAlert from "../Components/Common/FeedbackAlert";
import "./Signup.css";

/**
 * Light-mode-only signup screen.
 *
 * Credentials are created exactly once here. The organization setup wizard
 * later binds this authenticated account as the permanent founding OWNER and
 * never asks for a password again.
 */
export default function Signup() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [form, setForm] = useState({ fullName: "", email: "", phoneNumber: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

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
    <main className="signup-light-page">
      <div className="signup-light-shell">
        <header className="signup-light-header">
          <div className="signup-light-brand">
            <span className="signup-light-brand-mark">HR</span>
            <span className="signup-light-brand-name">TeamHub HRMS</span>
          </div>
          <Link className="signup-light-text-link" to="/login">Already have an account? Sign in</Link>
        </header>

        <section className="signup-light-card">
          <div className="signup-light-intro">
            <span className="signup-light-tag">CREATE YOUR ACCOUNT</span>
            <h1>Start your organization setup</h1>
            <p>One account for every person, process and policy. Your credentials are created here only — the setup wizard will never ask for a password again.</p>
            <div className="signup-light-assurance">
              <FiShield size={16} />
              <span>The account you create becomes the permanent OWNER of your organization.</span>
            </div>
          </div>

          {generalError && (
            <FeedbackAlert variant="danger" message={generalError} onClose={() => setGeneralError("")} dismissible />
          )}

          <form className="signup-light-form" onSubmit={handleSubmit} noValidate>
            <label className="signup-light-label" htmlFor="signup-name">Full name</label>
            <div className="signup-light-input-wrap">
              <FiUser className="signup-light-icon" />
              <input
                id="signup-name"
                className={`signup-light-input ${errors.fullName ? "is-invalid" : ""}`}
                value={form.fullName}
                autoComplete="name"
                placeholder="e.g. Aarav Sharma"
                onChange={(e) => updateField("fullName", e.target.value)}
              />
            </div>
            {errors.fullName && <span className="signup-light-error">{errors.fullName}</span>}

            <label className="signup-light-label" htmlFor="signup-email">Email address</label>
            <div className="signup-light-input-wrap">
              <FiMail className="signup-light-icon" />
              <input
                id="signup-email"
                type="email"
                className={`signup-light-input ${errors.email ? "is-invalid" : ""}`}
                value={form.email}
                autoComplete="email"
                placeholder="you@company.com"
                onChange={(e) => updateField("email", e.target.value)}
              />
            </div>
            {errors.email && <span className="signup-light-error">{errors.email}</span>}

            <label className="signup-light-label" htmlFor="signup-phone">Phone number</label>
            <div className="signup-light-input-wrap">
              <FiPhone className="signup-light-icon" />
              <input
                id="signup-phone"
                type="tel"
                className={`signup-light-input ${errors.phoneNumber ? "is-invalid" : ""}`}
                value={form.phoneNumber}
                autoComplete="tel"
                placeholder="10-digit mobile number"
                onChange={(e) => updateField("phoneNumber", e.target.value)}
              />
            </div>
            {errors.phoneNumber && <span className="signup-light-error">{errors.phoneNumber}</span>}

            <div className="signup-light-row">
              <div>
                <label className="signup-light-label" htmlFor="signup-password">Password</label>
                <div className="signup-light-input-wrap">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    className={`signup-light-input ${errors.password ? "is-invalid" : ""}`}
                    value={form.password}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    onChange={(e) => updateField("password", e.target.value)}
                  />
                  <button type="button" className="signup-light-eye" onClick={() => setShowPassword((v) => !v)} aria-label="Toggle password visibility">
                    {showPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
                {errors.password && <span className="signup-light-error">{errors.password}</span>}
              </div>

              <div>
                <label className="signup-light-label" htmlFor="signup-confirm">Confirm password</label>
                <div className="signup-light-input-wrap">
                  <input
                    id="signup-confirm"
                    type={showConfirmPassword ? "text" : "password"}
                    className={`signup-light-input ${errors.confirmPassword ? "is-invalid" : ""}`}
                    value={form.confirmPassword}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    onChange={(e) => updateField("confirmPassword", e.target.value)}
                  />
                  <button type="button" className="signup-light-eye" onClick={() => setShowConfirmPassword((v) => !v)} aria-label="Toggle confirm password visibility">
                    {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                  </button>
                </div>
                {errors.confirmPassword && <span className="signup-light-error">{errors.confirmPassword}</span>}
              </div>
            </div>

            <Button type="submit" size="lg" fullWidth loading={loading} loadingText="Creating account…" icon={FiArrowRight} iconPosition="end">
              Create account
            </Button>
          </form>
        </section>

        <footer className="signup-light-footer">TeamHub HRMS · Light Mode · Secure account creation</footer>
      </div>
    </main>
  );
}
