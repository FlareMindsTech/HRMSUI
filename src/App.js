import React, { useEffect, useState, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { BranchProvider } from './context/BranchContext';
import { SocketProvider } from './context/SocketContext';
import {
  selectIsAuthenticated,
  selectAuthNextAction,
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
  fetchAuth,
  clearAuth,
  clearLocalSession,
  logout,
} from './redux/slices/authSlice';
import { buildAccessContext, getFirstAccessiblePath } from './config/accessRules';
import { getAuthToken, setUnauthorizedHandler, setTenantHeaderProvider } from './config/api';
import { SAAS_NAME, SAAS_LOGO } from './config/brand';
import { store, tenantSessionReset } from './redux/store';
import Layout from './Layout/Layout';
import AccessBoundary, { NoAccessPage } from './Components/Common/AccessBoundary';
import Login from './view/Login';
import Signup from './view/Signup';
import ForgotPassword from './view/ForgotPassword';
import ResetPassword from './view/ResetPassword';
import ChangePassword from './view/ChangePassword';
import NetworkStatusListener from './Components/Common/NetworkStatusListener';
import './Components/Common/AppModal.css';

const NoNetworkPage = lazy(() => import('./Pages/Errors/NoNetworkPage'));
const ServerDownPage = lazy(() => import('./Pages/Errors/ServerDownPage'));

// Route-level code-splitting with React.lazy
const Dashboard = lazy(() => import('./Pages/Dashboard/Dashboard'));
const ProjectReports = lazy(() => import('./Pages/Dashboard/Projects/insights/ProjectReports'));
const ProjectTimesheets = lazy(() => import('./Pages/Dashboard/Projects/insights/Timesheets'));
const ProjectDailyReports = lazy(() => import('./Pages/Dashboard/Projects/insights/DailyReports'));
const ProjectSprints = lazy(() => import('./Pages/Dashboard/Projects/insights/SprintsPage'));
const Organisation = lazy(() => import('./Pages/Dashboard/Organisation'));
const BranchesPage = lazy(() => import('./Pages/Dashboard/BranchesPage'));
const HrOnboarding = lazy(() => import('./Pages/Dashboard/HrOnboarding'));
const CandidateWorkspacePage = lazy(() => import('./Pages/Dashboard/CandidateWorkspacePage'));
const LeaveHomeRoute = lazy(() => import('./Pages/Leave/LeaveHomeRoute'));
const LeaveApprovals = lazy(() => import('./Pages/Leave/LeaveApprovals'));
const LeaveCalendar = lazy(() => import('./Pages/Leave/LeaveCalendar'));
const CompanyLeaves = lazy(() => import('./Pages/Leave/CompanyLeaves'));
const Mis = lazy(() => import('./Pages/Dashboard/Mis'));
const Payslip = lazy(() => import('./Pages/Dashboard/Payslip'));
const UserManagement = lazy(() => import('./Pages/Dashboard/UserManagement'));
const Attendance = lazy(() => import('./Pages/Dashboard/Attendance'));
const Epfo = lazy(() => import('./Pages/Dashboard/Epfo'));
const ProjectManagement = lazy(() => import('./Pages/Dashboard/ProjectManagement'));
const TasksPage = lazy(() => import('./Pages/Dashboard/TasksPage'));
const AssetManagement = lazy(() => import('./Pages/Dashboard/AssetManagement'));
const InitialSetupPage = lazy(() => import('./Pages/Dashboard/InitialSetupPage'));
const SubscriptionRenewalPage = lazy(() => import('./Pages/Dashboard/SubscriptionRenewalPage'));
const LifecycleManagement = lazy(() => import('./Pages/Dashboard/LifecycleManagement'));
const MyAccount = lazy(() => import('./Pages/Account/MyAccount'));
const SettingsGuide = lazy(() => import('./Pages/Help/SettingsGuide'));
const Announcements = lazy(() => import('./Pages/Dashboard/Announcements'));
const MyResignationPage = lazy(() => import('./Pages/Resignation/MyResignationPage'));
const ReimbursementManagement = lazy(() => import('./Pages/Dashboard/ReimbursementManagement'));
const ApprovalWorkflows = lazy(() => import('./Pages/Dashboard/ApprovalWorkflows'));
const AuditLogs = lazy(() => import('./Pages/Dashboard/AuditLogs'));
const PlatformDashboard = lazy(() => import('./Pages/Platform/PlatformDashboard'));
const PlatformOrganizations = lazy(() => import('./Pages/Platform/PlatformOrganizations'));
const PlatformOrganizationDetail = lazy(() => import('./Pages/Platform/PlatformOrganizationDetail'));
const PlatformPlans = lazy(() => import('./Pages/Platform/PlatformPlans'));
const PlatformPlanRequests = lazy(() => import('./Pages/Platform/PlatformPlanRequests'));
const PlatformAuditLogs = lazy(() => import('./Pages/Platform/PlatformAuditLogs'));
const SettingsPage = lazy(() => import('./Pages/Dashboard/SettingsPage'));
const PeopleTeamsPage = lazy(() => import('./Pages/Dashboard/PeopleTeamsPage'));
const PeopleHierarchyPage = lazy(() => import('./Pages/Dashboard/PeopleHierarchyPage'));
const MemberProfilePage = lazy(() => import('./Pages/Dashboard/MemberProfilePage'));
const RoleBuilder = lazy(() => import('./Pages/Dashboard/RoleBuilder'));

const isAuthError = (payload) => {
  // 401 only — a 403 (AccessDenied with required* keys) must never bounce to
  // login. Legacy string payloads ('No token') still count as auth errors.
  if (typeof payload === 'string') return true;
  if (payload && typeof payload === 'object') {
    if (payload.status && payload.status !== 401) return false;
    const msg = payload.message;
    return (
      typeof msg === 'string' &&
      (msg.includes('User account not found') ||
        msg.includes('token') ||
        msg.includes('Authentication'))
    );
  }
  return false;
};

function App() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const nextAction = useSelector(selectAuthNextAction);
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const [booted, setBooted] = useState(false);
  const mustChangePassword = Boolean(isAuthenticated && user?.mustChangePassword === true);

  // Central runtime-401 recovery & dynamic SaaS branding on mount.
  useEffect(() => {
    document.title = SAAS_NAME;
    const ensureLink = (rel) => {
      let el = document.querySelector(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement('link');
        el.rel = rel;
        document.head.appendChild(el);
      }
      el.href = SAAS_LOGO;
    };
    ensureLink('icon');
    ensureLink('apple-touch-icon');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      try {
        const st = store.getState();
        if (!st.auth?.user && !getAuthToken()) return;
        dispatch(logout());
      } catch {
        // Recovery must never break the app shell.
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [dispatch]);

  // Header provider: tenant identity comes from the authenticated Redux state.
  useEffect(() => {
    setTenantHeaderProvider(() => {
      const st = store.getState();
      if (!getAuthToken()) return null;
      let cachedUser = null;
      if (!st.auth?.user) {
        try {
          cachedUser = JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          cachedUser = null;
        }
      }
      const user = st.auth?.user || cachedUser || {};
      const branchId = user.branchId?._id || user.branchId || null;
      return {
        organizationId:
          user.organizationId ||
          user.tenantId ||
          user.tenant?._id ||
          st.auth?.tenant?._id ||
          st.auth?.tenant?.organizationId ||
          null,
        branchId: user.selectedBranchId || branchId,
      };
    });
    return () => setTenantHeaderProvider(null);
  }, []);

  // Cross-tab logout: another tab removing the token must clear this tab too.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'token' && !event.newValue) {
        clearLocalSession();
        dispatch(tenantSessionReset());
        dispatch(clearAuth());
        if (window.location.pathname !== '/login') {
          window.location.assign('/login');
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [dispatch]);

  // Boot: validate any stored token via Redux.
  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      try {
        if (!getAuthToken()) {
          clearLocalSession();
          dispatch(tenantSessionReset());
          dispatch(clearAuth());
          return;
        }
        const result = await dispatch(fetchAuth());
        if (!cancelled && fetchAuth.rejected.match(result) && isAuthError(result.payload)) {
          clearLocalSession();
          dispatch(tenantSessionReset());
          dispatch(clearAuth());
          window.location.href = '/login';
          return;
        }
      } finally {
        if (!cancelled) setBooted(true);
      }
    };
    boot();
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  const handleLogin = () => {
    // Auth context loaded through Redux
  };

  // Helper to determine destination for authenticated user. Use the same
  // centralized rules as the route boundary so roles without a DASHBOARD menu
  // (Chairman) and platform-only identities land directly on their workspace
  // instead of bouncing through an inaccessible /dashboard first.
  const getAuthenticatedRedirect = () => {
    if (nextAction === 'SETUP_ORGANIZATION') return '/setup';
    if (nextAction === 'RENEW_SUBSCRIPTION') return '/subscription-renewal';
    const access = buildAccessContext(user, menus, permissions);
    // Platform administrators always land in their own monitoring workspace.
    if (access.isPlatform) return '/platform';
    return getFirstAccessiblePath(access) || '/no-access';
  };

  // Boot splash only while initial token validation is outstanding.
  if (!booted) {
    return (
      <div
        className="app-boot-splash"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          color: '#77736B',
        }}
      >
        Loading HRMS…
      </div>
    );
  }

  return (
    <BranchProvider>
      <BrowserRouter>
        <SocketProvider>
          <NetworkStatusListener />
          <Routes>
          {/* Organization Setup Route — owner onboarding only, not a general page */}
          <Route
            path="/setup"
            element={
              isAuthenticated ? (
                mustChangePassword ? (
                  <Navigate to="/change-password" replace />
                ) : nextAction === 'SETUP_ORGANIZATION' ? (
                  <Suspense fallback={<div className="p-5 text-center text-muted">Loading setup...</div>}>
                    <InitialSetupPage />
                  </Suspense>
                ) : nextAction === 'RENEW_SUBSCRIPTION' ? (
                  <Navigate to="/subscription-renewal" replace />
                ) : (
                  <Navigate to={getAuthenticatedRedirect()} replace />
                )
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          {/* Subscription Renewal Route — billing interstitial for expiring orgs only */}
          <Route
            path="/subscription-renewal"
            element={
              isAuthenticated ? (
                mustChangePassword ? (
                  <Navigate to="/change-password" replace />
                ) : nextAction === 'RENEW_SUBSCRIPTION' ? (
                  <Suspense fallback={<div className="p-5 text-center text-muted">Loading renewal...</div>}>
                    <SubscriptionRenewalPage />
                  </Suspense>
                ) : (
                  <Navigate to={getAuthenticatedRedirect()} replace />
                )
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          {/* Forced first-login / admin-reset password change */}
          <Route
            path="/change-password"
            element={
              isAuthenticated ? (
                <ChangePassword />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          {/* Public Login & Signup Routes - Always default for unauthenticated users */}
          <Route
            path="/login"
            element={
              isAuthenticated ? (
                <Navigate to={mustChangePassword ? '/change-password' : getAuthenticatedRedirect()} replace />
              ) : (
                <Login onLogin={() => handleLogin(true)} initialMode="signin" />
              )
            }
          />
          {/* Company registration (new owner only). Staff get their login from HR. */}
          <Route path="/signup" element={<Navigate to="/register-company" replace />} />
          <Route
            path="/register-company"
            element={
              isAuthenticated ? (
                <Navigate to={mustChangePassword ? '/change-password' : getAuthenticatedRedirect()} replace />
              ) : (
                <Signup />
              )
            }
          />
          <Route
            path="/forgot-password"
            element={mustChangePassword ? <Navigate to="/change-password" replace /> : <ForgotPassword />}
          />
          <Route
            path="/reset-password"
            element={mustChangePassword ? <Navigate to="/change-password" replace /> : <ResetPassword />}
          />
          <Route
            path="/no-access"
            element={isAuthenticated ? <NoAccessPage /> : <Navigate to="/login" replace />}
          />

          {/* Dedicated Network & Server Error Pages (Publicly accessible) */}
          <Route
            path="/no-network"
            element={
              <Suspense fallback={<div className="p-5 text-center text-muted">Checking network status...</div>}>
                <NoNetworkPage />
              </Suspense>
            }
          />
          <Route path="/offline" element={<Navigate to="/no-network" replace />} />
          <Route
            path="/server-down"
            element={
              <Suspense fallback={<div className="p-5 text-center text-muted">Checking server health...</div>}>
                <ServerDownPage />
              </Suspense>
            }
          />
          <Route path="/server-error" element={<Navigate to="/server-down" replace />} />
          <Route path="/500" element={<Navigate to="/server-down" replace />} />

          {/* Protected Dashboard Routes */}
          {isAuthenticated ? (
            mustChangePassword ? (
              <Route path="*" element={<Navigate to="/change-password" replace />} />
            ) : (
            <Route path="/" element={<AccessBoundary><Layout /></AccessBoundary>}>
              <Route index element={<Navigate to={getAuthenticatedRedirect()} replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/organisation" element={<Organisation />} />
              <Route path="/billing" element={<Navigate to="/organisation/subscription" replace />} />
              <Route path="/organisation/branches" element={<BranchesPage />} />
              <Route path="/branches" element={<Navigate to="/organisation/branches" replace />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/:subtab" element={<SettingsPage />} />
              <Route path="/organisation/settings" element={<Navigate to="/settings/organization" replace />} />
              <Route path="/organisation/branch-settings" element={<Navigate to="/settings/branches" replace />} />
              <Route path="/organisation/teams" element={<Navigate to="/people/teams" replace />} />
              <Route path="/organisation/hierarchy" element={<Navigate to="/people/hierarchy" replace />} />
              <Route path="/organisation/reporting" element={<Navigate to="/people/hierarchy" replace />} />
              <Route path="/organisation/reporting-hierarchy" element={<Navigate to="/people/hierarchy" replace />} />
              <Route path="/organisation/:section" element={<Organisation />} />
              <Route path="/hr-onboarding" element={<HrOnboarding />} />
              <Route path="/hr-onboarding/candidate/:id" element={<CandidateWorkspacePage />} />
              <Route path="/onboarding" element={<HrOnboarding />} />
              <Route path="/leave" element={<LeaveHomeRoute />} />
              <Route path="/leave/approvals" element={<LeaveApprovals />} />
              <Route path="/leave/calendar" element={<LeaveCalendar />} />
              <Route path="/leave/all" element={<CompanyLeaves />} />
              <Route path="/notifications" element={<Navigate to="/my-account?tab=notifications" replace />} />
              <Route path="/mis" element={<Mis />} />
              <Route path="/payslip" element={<Payslip />} />
              <Route path="/users" element={<UserManagement initialTab="users" />} />
              <Route path="/people" element={<UserManagement initialTab="users" />} />
              <Route path="/people/teams" element={<PeopleTeamsPage />} />
              <Route path="/people/hierarchy" element={<PeopleHierarchyPage />} />
              <Route path="/people/:id" element={<MemberProfilePage />} />
              <Route path="/roles" element={<UserManagement initialTab="roles" />} />
          <Route path="/roles/create" element={isAuthenticated ? (
            <Suspense fallback={<div className="p-5 text-center text-muted">Loading role...</div>}>
              <RoleBuilder mode="create" />
            </Suspense>
          ) : <Navigate to="/login" replace />} />
          <Route path="/roles/edit/:id" element={isAuthenticated ? (
            <Suspense fallback={<div className="p-5 text-center text-muted">Loading role...</div>}>
              <RoleBuilder mode="edit" />
            </Suspense>
          ) : <Navigate to="/login" replace />} />
              <Route path="/password-governance" element={<UserManagement initialTab="security" />} />
              <Route path="/assets" element={<AssetManagement />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/projects" element={<ProjectManagement />} />
              <Route path="/projects/tasks" element={<TasksPage />} />
              <Route path="/projects/sprints" element={<ProjectSprints />} />
              <Route path="/projects/daily-reports" element={<ProjectDailyReports />} />
              <Route path="/projects/timesheets" element={<ProjectTimesheets />} />
              <Route path="/projects/reports" element={<ProjectReports />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/epfo" element={<Epfo />} />
              <Route path="/lifecycle" element={<LifecycleManagement />} />
              <Route path="/resignation" element={<LifecycleManagement />} />
              <Route path="/my-account" element={<MyAccount />} />
              <Route path="/help/settings-guide" element={<SettingsGuide />} />
              {/* Old link: approvals live in the Attendance menu (Leave / Resignation Approvals). */}
              <Route path="/my-approvals" element={<Navigate to="/resignation-approvals" replace />} />
              <Route path="/my-resignation" element={<MyResignationPage />} />
              <Route
                path="/claim-approvals"
                element={
                  <ApprovalWorkflows
                    inboxMode
                    moduleFilter="REIMBURSEMENT"
                    inboxTitle="Claim Approvals"
                    inboxSubtitle="Expense claims from your team waiting for your decision."
                  />
                }
              />
              <Route
                path="/resignation-approvals"
                element={
                  <ApprovalWorkflows
                    inboxMode
                    moduleFilter="RESIGNATION"
                    inboxTitle="Resignation Approvals"
                    inboxSubtitle="Resignations from your team waiting for your decision."
                  />
                }
              />
              <Route path="/offboarding" element={<LifecycleManagement />} />
              <Route path="/reimbursement" element={<ReimbursementManagement />} />
              <Route path="/reimbursements" element={<ReimbursementManagement />} />
              <Route path="/approval-workflows" element={<ApprovalWorkflows />} />
              <Route path="/approvals" element={<ApprovalWorkflows />} />
              <Route path="/audit-logs" element={<AuditLogs />} />
              <Route path="/announcements" element={<Announcements />} />
              <Route path="/audit" element={<AuditLogs />} />
              <Route path="/platform" element={<PlatformDashboard />} />
              <Route path="/platform/organizations" element={<PlatformOrganizations />} />
              <Route path="/platform/organizations/:id" element={<PlatformOrganizationDetail />} />
              <Route path="/platform/plans" element={<PlatformPlans />} />
              <Route path="/platform/plan-requests" element={<PlatformPlanRequests />} />
              <Route path="/platform/audit-logs" element={<PlatformAuditLogs />} />
              <Route path="/platform/*" element={<Navigate to="/platform" replace />} />
              <Route path="/my-settings" element={<Navigate to="/my-account" replace />} />
              {/* Unknown URL inside the app: send to the dashboard instead of a blank page. */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
            )
          ) : (
            <Route path="*" element={<Navigate to="/login" replace />} />
          )}
        </Routes>
        </SocketProvider>
      </BrowserRouter>
    </BranchProvider>
  );
}

export default App;
