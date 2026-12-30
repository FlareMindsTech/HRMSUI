import React, { useState, useEffect, useRef } from 'react';
import { isValidPassword } from '../utils/passwordPolicy';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiUser,
  FiMail,
  FiPhone,
  FiEye,
  FiEyeOff,
  FiCheck,
  FiBriefcase,
  FiShield,
} from 'react-icons/fi';
import { login, register, fetchAuth, selectAuthError } from '../redux/slices/authSlice';
import { buildAccessContext, getFirstAccessiblePath } from '../config/accessRules';
import { fetchTheme } from '../redux/slices/themeSlice';
import { toast } from '../Components/Common/StateToast';
import { SAAS_NAME, SAAS_LOGO } from '../config/brand';
import './Login.css';

/** First permitted workspace from the login payload (no /dashboard bounce). */
const landingPathFor = (payload) => {
  const access = buildAccessContext(payload?.user, payload?.menus, payload?.permissions);
  if (access.isPlatform) return '/platform';
  return getFirstAccessiblePath(access) || '/no-access';
};

/* ==========================================================================
   TRANSITION CONSTANTS
   ========================================================================== */
const COVER_DURATION_MS = 350;
const HOLD_DURATION_MS = 200;
const REVEAL_DURATION_MS = 350;
const TOTAL_DURATION_MS = COVER_DURATION_MS + HOLD_DURATION_MS + REVEAL_DURATION_MS; // 900ms

const Login = ({ onLogin, initialMode }) => {
  const dispatch = useDispatch();
  const authError = useSelector(selectAuthError);
  const location = useLocation();
  const navigate = useNavigate();

  // Determine initial mode from prop, location path, or default to signin
  const getStartingMode = () => {
    if (initialMode) return initialMode;
    if (location.pathname.includes('/signup')) return 'signup';
    return 'signin';
  };

  const [mode, setMode] = useState(getStartingMode);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'covering' | 'holding' | 'revealing'
  const [transitionType, setTransitionType] = useState('signup-to-signin');

  // Input refs for autofocus
  const signinUserInputRef = useRef(null);
  const signupNameInputRef = useRef(null);
  const timerRefs = useRef([]);

  // Query params
  const queryParams = new URLSearchParams(location.search);
  const registered = queryParams.get('registered') === 'true';
  const initialEmail = queryParams.get('email') || '';

  // Sign In Form State
  const [signinForm, setSigninForm] = useState({
    usernameOrEmail: initialEmail,
    password: '',
    organizationCode: '',
    rememberMe: true,
  });
  const [requiresOrganizationCode, setRequiresOrganizationCode] = useState(false);
  // Super Admin second step: set after the password is accepted and a code is emailed.
  const [twoFactor, setTwoFactor] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [signinErrors, setSigninErrors] = useState({});
  const [signinTouched, setSigninTouched] = useState({});
  const [showSigninPass, setShowSigninPass] = useState(false);
  const [signinFocused, setSigninFocused] = useState(initialMode === 'signup' ? null : 'usernameOrEmail');

  // Sign Up Form State
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [signupErrors, setSignupErrors] = useState({});
  const [signupTouched, setSignupTouched] = useState({});
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showSignupConfirmPass, setShowSignupConfirmPass] = useState(false);
  const [signupFocused, setSignupFocused] = useState(initialMode === 'signup' ? 'fullName' : null);

  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Clear pending timers on unmount
  useEffect(() => {
    const timers = timerRefs.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  // Load active theme on mount
  useEffect(() => {
    dispatch(fetchTheme());
  }, [dispatch]);

  // All page-level messages use the global unified StateToast system.
  useEffect(() => {
    if (generalError) toast.error('Action required', generalError);
  }, [generalError]);

  // Show a one-time notice after a revoked session / changed login access
  // sends the user back to sign in.
  useEffect(() => {
    let notice = '';
    try {
      notice = sessionStorage.getItem('hrms_login_notice') || '';
      if (notice) sessionStorage.removeItem('hrms_login_notice');
    } catch {
      // ignore storage errors
    }
    if (notice) setGeneralError(notice);

    const handleLoginNotice = (event) => {
      const message =
        event?.detail || 'Your login access was changed. Please sign in again.';
      try {
        sessionStorage.removeItem('hrms_login_notice');
      } catch {
        // ignore storage errors
      }
      setGeneralError(message);
    };
    window.addEventListener('hrms:login-notice', handleLoginNotice);
    return () => window.removeEventListener('hrms:login-notice', handleLoginNotice);
  }, []);

  useEffect(() => {
    if (infoMessage) toast.info('Information', infoMessage);
  }, [infoMessage]);

  useEffect(() => {
    if (registered) {
      toast.success('Setup complete', 'System Owner registered. Please sign in below.');
    }
  }, [registered]);

  // Autofocus input on mode switch & initial mount
  useEffect(() => {
    if (phase === 'idle') {
      const t = setTimeout(() => {
        if (mode === 'signin') {
          setSigninFocused('usernameOrEmail');
          signinUserInputRef.current?.focus();
        } else {
          setSignupFocused('fullName');
          signupNameInputRef.current?.focus();
        }
      }, 50);
      timerRefs.current.push(t);
    }
  }, [mode, phase]);

  // Sync mode with route changes if deep linked
  useEffect(() => {
    if (location.pathname.includes('/signup') && mode !== 'signup' && phase === 'idle') {
      setMode('signup');
    } else if (location.pathname.includes('/login') && mode !== 'signin' && phase === 'idle') {
      setMode('signin');
    }
  }, [location.pathname, mode, phase]);

  // Transition controller
  const switchMode = (targetMode) => {
    if (phase !== 'idle' || targetMode === mode) return;

    setGeneralError('');
    setInfoMessage('');
    const nextTransition = mode === 'signup' ? 'signup-to-signin' : 'signin-to-signup';
    setTransitionType(nextTransition);

    // Phase 1: COVER (0 to 350ms)
    setPhase('covering');

    // Phase 2: DARK HOLD (at 350ms to 550ms)
    const t1 = setTimeout(() => {
      setPhase('holding');
      const nextMode = targetMode || (mode === 'signup' ? 'signin' : 'signup');
      setMode(nextMode);

      // Deep link URL sync
      const targetUrl = nextMode === 'signup' ? '/signup' : '/login';
      navigate(targetUrl, { replace: true });
    }, COVER_DURATION_MS);

    // Phase 3: REVEAL (at 550ms to 900ms)
    const t2 = setTimeout(() => {
      setPhase('revealing');
    }, COVER_DURATION_MS + HOLD_DURATION_MS);

    // Finish (at 900ms)
    const t3 = setTimeout(() => {
      setPhase('idle');
    }, TOTAL_DURATION_MS);

    timerRefs.current.push(t1, t2, t3);
  };

  // Form Validation
  const validateSignin = () => {
    const errs = {};
    if (!signinForm.usernameOrEmail.trim()) {
      errs.usernameOrEmail = 'Username or email is required';
    }
    if (!signinForm.password) {
      errs.password = 'Password is required';
    } else if (signinForm.password.length < 6 || signinForm.password.length > 64) {
      errs.password = 'Password must be between 6 and 64 characters';
    }
    if (requiresOrganizationCode && !String(signinForm.organizationCode || '').trim()) {
      errs.organizationCode = 'Organization Code is required';
    }
    setSigninErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateSignup = () => {
    const errs = {};
    const trimmedName = signupForm.fullName.trim();
    const trimmedEmail = signupForm.email.trim();
    const trimmedPhone = signupForm.phoneNumber.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');

    if (!trimmedName) {
      errs.fullName = 'Full name is required (e.g. John Doe)';
    } else if (trimmedName.length < 2) {
      errs.fullName = 'Full name must be at least 2 characters';
    }
    if (!trimmedEmail) {
      errs.email = 'Email address is required (e.g. name@company.com)';
    } else if (trimmedEmail.includes('..') || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)) {
      errs.email = 'Enter a valid email address (e.g. name@company.com)';
    }
    if (!trimmedPhone) {
      errs.phoneNumber = 'Phone number is required (e.g. +91 9876543210)';
    } else if (!/^\+?[\d\s()-]+$/.test(trimmedPhone) || phoneDigits.length < 10 || phoneDigits.length > 15 || /^(\d)\1{9,}$/.test(phoneDigits)) {
      errs.phoneNumber = 'Enter a valid 10-digit phone number (e.g. +91 9876543210)';
    }
    if (!signupForm.password) {
      errs.password = 'Password is required (min 8 characters)';
    } else if (!isValidPassword(signupForm.password) || signupForm.password.length > 64) {
      errs.password = 'Use 8-64 characters with at least one letter and one number';
    }
    if (!signupForm.confirmPassword) {
      errs.confirmPassword = 'Confirm password is required';
    } else if (signupForm.confirmPassword !== signupForm.password) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setSignupErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit Handler for Sign In
  const handleSigninSubmit = async (e) => {
    e.preventDefault();
    if (loading || phase !== 'idle') return;

    setSigninTouched({
      usernameOrEmail: true,
      password: true,
      ...(requiresOrganizationCode ? { organizationCode: true } : {}),
    });
    setGeneralError('');
    setInfoMessage('');

    if (!validateSignin()) return;
    if (twoFactor && !/^\d{6}$/.test(twoFactorCode.replace(/\s+/g, ''))) {
      setGeneralError('Enter the 6-digit code from your email.');
      return;
    }

    setLoading(true);

    try {
      const result = await dispatch(
        login({
          identifier: signinForm.usernameOrEmail,
          password: signinForm.password,
          organizationCode: signinForm.organizationCode,
          ...(twoFactor ? { twoFactorChallengeId: twoFactor.challengeId, twoFactorCode } : {}),
        })
      );
      if (login.fulfilled.match(result)) {
        setLoading(false);
        setRequiresOrganizationCode(false);
        setTwoFactor(null);
        setTwoFactorCode('');
        onLogin && onLogin();
        // Resolve the real auth context (menus/permissions arrive with
        // /auth/me) before choosing the landing route, so roles without a
        // DASHBOARD menu never bounce through an inaccessible /dashboard.
        const refreshed = await dispatch(fetchAuth({ force: true }));
        const authPayload = fetchAuth.fulfilled.match(refreshed) && refreshed.payload?.user
          ? refreshed.payload
          : result.payload;

        const nextAction = authPayload?.nextAction || result.payload?.nextAction;
        if (nextAction === 'SETUP_ORGANIZATION') {
          navigate('/setup', { replace: true });
        } else if (nextAction === 'RENEW_SUBSCRIPTION') {
          navigate('/subscription-renewal', { replace: true });
        } else if (nextAction === 'OPEN_DASHBOARD' || !nextAction) {
          navigate(landingPathFor(authPayload), { replace: true });
        } else {
          setGeneralError(`Unknown access status (${nextAction}). Please contact system administrator.`);
        }
      } else {
        const payload = result.payload;
        if (payload?.twoFactorRequired) {
          const isNewCode = !twoFactor || twoFactor.challengeId !== payload.challengeId;
          setTwoFactor({ challengeId: payload.challengeId, emailHint: payload.emailHint || twoFactor?.emailHint || '' });
          if (isNewCode) {
            setTwoFactorCode('');
            setInfoMessage(payload.message);
          } else {
            setGeneralError(payload.message);
          }
        } else if (twoFactor) {
          // Expired or locked: start again from the password step.
          setTwoFactor(null);
          setTwoFactorCode('');
          setGeneralError(payload?.message || 'Sign in again to get a new code.');
        } else if (payload?.requiresOrganizationCode) {
          setRequiresOrganizationCode(true);
          setGeneralError(
            payload.message ||
              'This email or phone is linked to more than one organization. Enter your Organization Code to continue.'
          );
          setSigninTouched((prev) => ({ ...prev, organizationCode: true }));
          setSigninErrors((prev) => ({
            ...prev,
            organizationCode:
              prev.organizationCode || 'Organization Code is required',
          }));
        } else {
          setGeneralError(
            payload?.message || payload || authError || 'Login failed. Please check your credentials.'
          );
        }
        setLoading(false);
      }
    } catch (err) {
      setGeneralError('Unable to reach the server. Please try again.');
      setLoading(false);
    }
  };

  // Submit Handler for Sign Up / Create Account
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (loading || phase !== 'idle') return;

    setSignupTouched({
      fullName: true,
      email: true,
      phoneNumber: true,
      password: true,
    });
    setGeneralError('');
    setInfoMessage('');

    if (!validateSignup()) return;

    setLoading(true);

    try {
      const result = await dispatch(
        register({
          name: signupForm.fullName,
          fullName: signupForm.fullName,
          email: signupForm.email,
          phoneNumber: signupForm.phoneNumber,
          phone: signupForm.phoneNumber,
          password: signupForm.password,
        })
      );

      if (register.fulfilled.match(result)) {
        setLoading(false);
        const data = result.payload;

        if (data?.token) {
          onLogin && onLogin();
          void dispatch(fetchAuth({ force: true }));

          const nextAction = data?.nextAction || 'SETUP_ORGANIZATION';
          if (nextAction === 'SETUP_ORGANIZATION') {
            navigate('/setup', { replace: true });
          } else if (nextAction === 'RENEW_SUBSCRIPTION') {
            navigate('/subscription-renewal', { replace: true });
          } else {
            navigate(landingPathFor(data), { replace: true });
          }
        } else {
          // If backend requires sign in or email verification after registration
          setInfoMessage(data?.message || 'Account registered successfully! Please sign in.');
          setSigninForm((prev) => ({
            ...prev,
            usernameOrEmail: signupForm.email,
          }));
          switchMode('signin');
        }
      } else {
        setLoading(false);
        setGeneralError(result.payload || 'Registration failed. Please check your details and try again.');
      }
    } catch (err) {
      setLoading(false);
      setGeneralError('Unable to reach the registration server. Please check your internet connection.');
    }
  };

  return (
    <div className="auth-page">
      {/* Ambient background noise */}
      <div className="auth-bg-noise" aria-hidden="true" />

      {/* ---------------------------------------------------------------------
          THE AUTH CARD (880x570px, 20px radius, 1px dark green border)
          --------------------------------------------------------------------- */}
      <div
        className="auth-card"
        data-mode={mode}
        data-phase={phase}
        data-transition={transitionType}
      >
        {/* ===================================================================
            DARK LAYER (Holds Brand Text in both modes)
            =================================================================== */}
        <div className="auth-layer-wrapper auth-layer-wrapper-dark">
          <div className="auth-layer auth-layer-dark">
            {/* Brand content: Left side during signup, Right side during signin */}
            <div
              className={`auth-brand-content ${mode === 'signup' ? 'is-left' : 'is-right'
                }`}
            >
              {mode === 'signup' ? (
                /* State A Brand Text (Signup mode - Left side) */
                <>
                  <div className="auth-brand-badge-row auth-stagger-item stagger-brand-0">
                    <img src={SAAS_LOGO} alt={SAAS_NAME} className="auth-brand-logo-img" />
                    <span className="auth-brand-tag">{SAAS_NAME}</span>
                  </div>
                  <div className="auth-brand-headline auth-stagger-item stagger-brand-1">
                    <span>Start the</span>
                    <br />
                    <span className="auth-italic-gold">first page.</span>
                  </div>
                  <p className="auth-brand-body auth-stagger-item stagger-brand-3">
                    One account for every board, every draft and every device you own.
                  </p>
                </>
              ) : (
                /* State B Brand Text (Signin mode - Right side) */
                <>
                  <div className="auth-brand-badge-row auth-stagger-item stagger-brand-0">
                    <img src={SAAS_LOGO} alt={SAAS_NAME} className="auth-brand-logo-img" />
                    <span className="auth-brand-tag">{SAAS_NAME}</span>
                  </div>
                  <div className="auth-brand-headline auth-stagger-item stagger-brand-1">
                    <span>Welcome</span>
                    <br />
                    <span className="auth-italic-gold">back.</span>
                  </div>
                  <p className="auth-brand-body auth-stagger-item stagger-brand-3">
                    Your boards, your drafts and your people are exactly where you left them.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================
            CREAM LAYER (Holds Form in both modes)
            =================================================================== */}
        <div className="auth-layer-wrapper auth-layer-wrapper-cream">
          <div className="auth-layer auth-layer-cream">
            {/* Form Container: Right side during signup, Left side during signin */}
            <div
              className={`auth-form-container ${mode === 'signup' ? 'is-right' : 'is-left'
                }`}
            >
              {mode === 'signup' ? (
                /* ===========================================================
                   CREATE ACCOUNT FORM (SIGNUP)
                   =========================================================== */
                <form onSubmit={handleSignupSubmit} className="auth-form" noValidate>
                  {/* Heading & Gold bar */}
                  <div className="auth-form-header auth-stagger-item stagger-form-0">
                    <h2 className="auth-form-title">Create account</h2>
                    <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                  </div>

                  {/* Field 1: Full name */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-2 ${signupFocused === 'fullName' ? 'is-active is-autofocused' : ''
                      } ${signupForm.fullName ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signup-name" className="auth-floating-label">
                        Full name
                      </label>
                      <input
                        ref={signupNameInputRef}
                        id="auth-signup-name"
                        type="text"
                        className="auth-input"
                        value={signupForm.fullName}
                        onChange={(e) => {
                          setSignupForm({ ...signupForm, fullName: e.target.value });
                          if (signupErrors.fullName) setSignupErrors({ ...signupErrors, fullName: '' });
                        }}
                        onFocus={() => setSignupFocused('fullName')}
                        onBlur={() => {
                          setSignupFocused(null);
                          setSignupTouched((p) => ({ ...p, fullName: true }));
                          if (!signupForm.fullName.trim()) {
                            setSignupErrors((p) => ({ ...p, fullName: 'Full name is required' }));
                          }
                        }}
                        autoComplete="name"
                      />
                      <FiUser className="auth-input-icon" />
                      <div className="auth-focus-underline" />
                    </div>
                    {signupTouched.fullName && signupErrors.fullName && (
                      <span className="auth-error-msg">{signupErrors.fullName}</span>
                    )}
                  </div>

                  {/* Field 2: Email address */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-3 ${signupFocused === 'email' ? 'is-active' : ''
                      } ${signupForm.email ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signup-email" className="auth-floating-label">
                        Email address
                      </label>
                      <input
                        id="auth-signup-email"
                        type="email"
                        className="auth-input"
                        value={signupForm.email}
                        onChange={(e) => {
                          setSignupForm({ ...signupForm, email: e.target.value });
                          if (signupErrors.email) setSignupErrors({ ...signupErrors, email: '' });
                        }}
                        onFocus={() => setSignupFocused('email')}
                        onBlur={() => {
                          setSignupFocused(null);
                          setSignupTouched((p) => ({ ...p, email: true }));
                          if (!signupForm.email.trim()) {
                            setSignupErrors((p) => ({ ...p, email: 'Email address is required' }));
                          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupForm.email.trim())) {
                            setSignupErrors((p) => ({ ...p, email: 'Enter a valid email' }));
                          }
                        }}
                        autoComplete="email"
                      />
                      <FiMail className="auth-input-icon" />
                      <div className="auth-focus-underline" />
                    </div>
                    {signupTouched.email && signupErrors.email && (
                      <span className="auth-error-msg">{signupErrors.email}</span>
                    )}
                  </div>

                  {/* Field 3: Phone number */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-4 ${signupFocused === 'phoneNumber' ? 'is-active' : ''
                      } ${signupForm.phoneNumber ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signup-phone" className="auth-floating-label">
                        Phone number
                      </label>
                      <input
                        id="auth-signup-phone"
                        type="tel"
                        className="auth-input"
                        value={signupForm.phoneNumber}
                        onChange={(e) => {
                          setSignupForm({ ...signupForm, phoneNumber: e.target.value });
                          if (signupErrors.phoneNumber) setSignupErrors({ ...signupErrors, phoneNumber: '' });
                        }}
                        onFocus={() => setSignupFocused('phoneNumber')}
                        onBlur={() => {
                          setSignupFocused(null);
                          setSignupTouched((p) => ({ ...p, phoneNumber: true }));
                          if (!signupForm.phoneNumber.trim()) {
                            setSignupErrors((p) => ({ ...p, phoneNumber: 'Phone number is required' }));
                          } else if (!/^\+?[0-9\s-]{7,15}$/.test(signupForm.phoneNumber.trim())) {
                            setSignupErrors((p) => ({ ...p, phoneNumber: 'Enter a valid phone number' }));
                          }
                        }}
                        autoComplete="tel"
                      />
                      <FiPhone className="auth-input-icon" />
                      <div className="auth-focus-underline" />
                    </div>
                    {signupTouched.phoneNumber && signupErrors.phoneNumber && (
                      <span className="auth-error-msg">{signupErrors.phoneNumber}</span>
                    )}
                  </div>

                  {/* Field 4: Password */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-5 ${signupFocused === 'password' ? 'is-active' : ''
                      } ${signupForm.password ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signup-pass" className="auth-floating-label">
                        Password
                      </label>
                      <input
                        id="auth-signup-pass"
                        type={showSignupPass ? 'text' : 'password'}
                        className="auth-input"
                        minLength={8}
                        maxLength={64}
                        value={signupForm.password}
                        onChange={(e) => {
                          setSignupForm({ ...signupForm, password: e.target.value });
                          if (signupErrors.password) setSignupErrors({ ...signupErrors, password: '' });
                        }}
                        onFocus={() => setSignupFocused('password')}
                        onBlur={() => {
                          setSignupFocused(null);
                          setSignupTouched((p) => ({ ...p, password: true }));
                          if (!signupForm.password) {
                            setSignupErrors((p) => ({ ...p, password: 'Password is required' }));
                          } else if (!isValidPassword(signupForm.password) || signupForm.password.length > 64) {
                            setSignupErrors((p) => ({ ...p, password: 'Use 8-64 characters with at least one letter and one number' }));
                          }
                        }}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowSignupPass(!showSignupPass)}
                        tabIndex={-1}
                        aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                      >
                        {showSignupPass ? <FiEyeOff /> : <FiEye />}
                      </button>
                      <div className="auth-focus-underline" />
                    </div>
                    {signupTouched.password && signupErrors.password && (
                      <span className="auth-error-msg">{signupErrors.password}</span>
                    )}
                  </div>

                  {/* Field 5: Confirm Password */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-5 ${signupFocused === 'confirmPassword' ? 'is-active' : ''
                      } ${signupForm.confirmPassword ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signup-confpass" className="auth-floating-label">
                        Confirm password
                      </label>
                      <input
                        id="auth-signup-confpass"
                        type={showSignupConfirmPass ? 'text' : 'password'}
                        className="auth-input"
                        minLength={8}
                        maxLength={64}
                        value={signupForm.confirmPassword}
                        onChange={(e) => {
                          setSignupForm({ ...signupForm, confirmPassword: e.target.value });
                          if (signupErrors.confirmPassword) setSignupErrors({ ...signupErrors, confirmPassword: '' });
                        }}
                        onFocus={() => setSignupFocused('confirmPassword')}
                        onBlur={() => {
                          setSignupFocused(null);
                          setSignupTouched((p) => ({ ...p, confirmPassword: true }));
                          if (!signupForm.confirmPassword) {
                            setSignupErrors((p) => ({ ...p, confirmPassword: 'Confirm password is required' }));
                          } else if (signupForm.confirmPassword !== signupForm.password) {
                            setSignupErrors((p) => ({ ...p, confirmPassword: 'Passwords do not match' }));
                          }
                        }}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowSignupConfirmPass(!showSignupConfirmPass)}
                        tabIndex={-1}
                        aria-label={showSignupConfirmPass ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showSignupConfirmPass ? <FiEyeOff /> : <FiEye />}
                      </button>
                      <div className="auth-focus-underline" />
                    </div>
                    {signupTouched.confirmPassword && signupErrors.confirmPassword && (
                      <span className="auth-error-msg">{signupErrors.confirmPassword}</span>
                    )}
                  </div>

                  {/* Pill Button: Create account */}
                  <div className="auth-stagger-item stagger-form-6">
                    <button
                      type="submit"
                      className="auth-submit-btn"
                      disabled={loading || phase !== 'idle'}
                    >
                      {loading ? 'Creating account…' : 'Create account'}
                    </button>
                  </div>

                  {/* Footer Text */}
                  <div className="auth-footer-text auth-stagger-item stagger-form-7">
                    <span>Already have an account? </span>
                    <button
                      type="button"
                      className="auth-mode-link"
                      onClick={() => switchMode('signin')}
                      disabled={phase !== 'idle'}
                    >
                      Sign in
                    </button>
                  </div>
                </form>
              ) : (
                /* ===========================================================
                   SIGN IN FORM (LOGIN - MIRROR)
                   =========================================================== */
                <form onSubmit={handleSigninSubmit} className="auth-form" noValidate>
                  {/* Heading & Gold bar */}
                  <div className="auth-form-header auth-stagger-item stagger-form-0">
                    <h2 className="auth-form-title">Sign in</h2>
                    <div className="auth-form-bar auth-stagger-item stagger-form-1" />
                  </div>

                  {generalError && (
                    <div
                      className="auth-stagger-item stagger-form-2"
                      role="alert"
                      style={{
                        padding: '8px 12px',
                        borderRadius: '10px',
                        border: '1px solid rgba(200, 56, 56, 0.22)',
                        background: 'rgba(200, 56, 56, 0.08)',
                        color: '#B42318',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        lineHeight: 1.4,
                      }}
                    >
                      {generalError}
                    </div>
                  )}

                  {/* Field 1: Username or email */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-2 ${signinFocused === 'usernameOrEmail' ? 'is-active is-autofocused' : ''
                      } ${signinForm.usernameOrEmail ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signin-user" className="auth-floating-label">
                        Username or email
                      </label>
                      <input
                        ref={signinUserInputRef}
                        id="auth-signin-user"
                        type="text"
                        className="auth-input"
                        value={signinForm.usernameOrEmail}
                        onChange={(e) => {
                          setSigninForm((prev) => ({
                            ...prev,
                            usernameOrEmail: e.target.value,
                            organizationCode: requiresOrganizationCode
                              ? ''
                              : prev.organizationCode,
                          }));
                          if (requiresOrganizationCode) {
                            setRequiresOrganizationCode(false);
                            setGeneralError('');
                            setSigninErrors((prev) => ({
                              ...prev,
                              organizationCode: '',
                            }));
                          }
                          if (signinErrors.usernameOrEmail) {
                            setSigninErrors((prev) => ({
                              ...prev,
                              usernameOrEmail: '',
                            }));
                          }
                        }}
                        onFocus={() => setSigninFocused('usernameOrEmail')}
                        onBlur={() => {
                          setSigninFocused(null);
                          setSigninTouched((p) => ({ ...p, usernameOrEmail: true }));
                          if (!signinForm.usernameOrEmail.trim()) {
                            setSigninErrors((p) => ({
                              ...p,
                              usernameOrEmail: 'Username or email is required',
                            }));
                          }
                        }}
                        autoComplete="username"
                      />
                      <FiUser className="auth-input-icon" />
                      <div className="auth-focus-underline" />
                    </div>
                    {signinTouched.usernameOrEmail && signinErrors.usernameOrEmail && (
                      <span className="auth-error-msg">{signinErrors.usernameOrEmail}</span>
                    )}
                  </div>

                  {/* Field 2: Password */}
                  <div
                    className={`auth-field auth-stagger-item stagger-form-3 ${signinFocused === 'password' ? 'is-active' : ''
                      } ${signinForm.password ? 'has-value' : ''}`}
                  >
                    <div className="auth-input-line-wrap">
                      <label htmlFor="auth-signin-pass" className="auth-floating-label">
                        Password
                      </label>
                      <input
                        id="auth-signin-pass"
                        type={showSigninPass ? 'text' : 'password'}
                        className="auth-input"
                        minLength={6}
                        maxLength={64}
                        value={signinForm.password}
                        onChange={(e) => {
                          setSigninForm({ ...signinForm, password: e.target.value });
                          if (signinErrors.password) {
                            setSigninErrors({ ...signinErrors, password: '' });
                          }
                        }}
                        onFocus={() => setSigninFocused('password')}
                        onBlur={() => {
                          setSigninFocused(null);
                          setSigninTouched((p) => ({ ...p, password: true }));
                          if (!signinForm.password) {
                            setSigninErrors((p) => ({ ...p, password: 'Password is required' }));
                          } else if (signinForm.password.length < 6 || signinForm.password.length > 64) {
                            setSigninErrors((p) => ({ ...p, password: 'Password must be between 6 and 64 characters' }));
                          }
                        }}
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="auth-eye-btn"
                        onClick={() => setShowSigninPass(!showSigninPass)}
                        tabIndex={-1}
                        aria-label={showSigninPass ? 'Hide password' : 'Show password'}
                      >
                        {showSigninPass ? <FiEyeOff /> : <FiEye />}
                      </button>
                      <div className="auth-focus-underline" />
                    </div>
                    {signinTouched.password && signinErrors.password && (
                      <span className="auth-error-msg">{signinErrors.password}</span>
                    )}
                  </div>

                  {requiresOrganizationCode && (
                    <div
                      className={`auth-field auth-stagger-item stagger-form-4 ${signinFocused === 'organizationCode' ? 'is-active' : ''
                        } ${signinForm.organizationCode ? 'has-value' : ''}`}
                    >
                      <div className="auth-input-line-wrap">
                        <label htmlFor="auth-signin-org-code" className="auth-floating-label">
                          Organization Code
                        </label>
                        <input
                          id="auth-signin-org-code"
                          type="text"
                          className="auth-input"
                          value={signinForm.organizationCode}
                          onChange={(e) => {
                            setSigninForm((prev) => ({
                              ...prev,
                              organizationCode: e.target.value.toUpperCase(),
                            }));
                            setGeneralError('');
                            if (signinErrors.organizationCode) {
                              setSigninErrors((prev) => ({
                                ...prev,
                                organizationCode: '',
                              }));
                            }
                          }}
                          onFocus={() => setSigninFocused('organizationCode')}
                          onBlur={() => {
                            setSigninFocused(null);
                            setSigninTouched((p) => ({ ...p, organizationCode: true }));
                            if (!String(signinForm.organizationCode || '').trim()) {
                              setSigninErrors((p) => ({
                                ...p,
                                organizationCode: 'Organization Code is required',
                              }));
                            }
                          }}
                          autoComplete="organization"
                          placeholder="e.g. ACME"
                        />
                        <FiBriefcase className="auth-input-icon" />
                        <div className="auth-focus-underline" />
                      </div>
                      {signinTouched.organizationCode && signinErrors.organizationCode && (
                        <span className="auth-error-msg">{signinErrors.organizationCode}</span>
                      )}
                    </div>
                  )}

                  {twoFactor && (
                    <div className={`auth-field auth-stagger-item stagger-form-4 ${twoFactorCode ? 'has-value' : ''}`}>
                      <div className="auth-input-line-wrap">
                        <label htmlFor="auth-signin-2fa" className="auth-floating-label">
                          Login code
                        </label>
                        <input
                          id="auth-signin-2fa"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          className="auth-input"
                          value={twoFactorCode}
                          autoFocus
                          onChange={(e) => {
                            setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                            setGeneralError('');
                          }}
                        />
                        <FiShield className="auth-input-icon" />
                        <div className="auth-focus-underline" />
                      </div>
                      <span className="auth-hint-msg">
                        Enter the 6-digit code sent to {twoFactor.emailHint || 'your email'}. It expires in 10 minutes.{' '}
                        <button
                          type="button"
                          className="auth-forgot-btn"
                          disabled={loading}
                          onClick={() => {
                            setTwoFactor(null);
                            setTwoFactorCode('');
                            setGeneralError('');
                          }}
                        >
                          Start again
                        </button>
                      </span>
                    </div>
                  )}

                  {/* Row: Checkbox "Keep me signed in" & "Forgot password?" */}
                  <div className="auth-remember-row auth-stagger-item stagger-form-4">
                    <label
                      className="auth-checkbox-label"
                      onClick={() =>
                        setSigninForm({ ...signinForm, rememberMe: !signinForm.rememberMe })
                      }
                    >
                      <div
                        className={`auth-checkbox-box ${signinForm.rememberMe ? 'is-checked' : ''
                          }`}
                      >
                        {signinForm.rememberMe && <FiCheck style={{ strokeWidth: 3 }} />}
                      </div>
                      <span className="auth-checkbox-text">Keep me signed in</span>
                    </label>

                    <button
                      type="button"
                      className="auth-forgot-btn"
                      onClick={() => navigate('/forgot-password')}
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Pill Button: Sign In */}
                  <div className="auth-stagger-item stagger-form-5">
                    <button
                      type="submit"
                      className="auth-submit-btn"
                      disabled={loading || phase !== 'idle'}
                    >
                      {loading ? (twoFactor ? 'Checking code…' : 'Signing in…') : (twoFactor ? 'Verify code' : 'Sign in')}
                    </button>
                  </div>

                  {/* Footer Text */}
                  <div className="auth-footer-text auth-stagger-item stagger-form-6">
                    {/* Staff never self-register: HR creates their login.
                        Only a new company (its owner) registers, on its own page. */}
                    <span>New company? </span>
                    <button
                      type="button"
                      className="auth-mode-link"
                      onClick={() => navigate('/register-company')}
                      disabled={phase !== 'idle'}
                    >
                      Register your company
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================
            MIDPOINT HRMS FLASH (Active during Phase 2 Holding)
            =================================================================== */}
        <div className={`auth-HRMS-flash ${phase === 'holding' ? 'is-active' : ''}`}>
          <span className="auth-HRMS-flash-text">{SAAS_NAME}</span>
          <div className="auth-HRMS-flash-line" />
        </div>
      </div>
    </div>
  );
};

export default Login;