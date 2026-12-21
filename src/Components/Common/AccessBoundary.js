import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
  selectAuthStatus,
  selectAuthNextAction,
} from '../../redux/slices/authSlice';
import {
  buildAccessContext,
  getRouteAccess,
  getFirstAccessiblePath,
  lifecycleFallbackPath,
} from '../../config/accessRules';
import LoadingSpinner from './LoadingSpinner';

export function NoAccessPage() {
  return (
    <div className="d-flex align-items-center justify-content-center vh-100">
      <div className="text-center">
        <h5 className="fw-bold mb-2">No workspace modules assigned</h5>
        <p className="text-muted small mb-0">
          Your account has no accessible modules. Please contact your administrator.
        </p>
      </div>
    </div>
  );
}

/**
 * Route-level authorization wrapper.
 *
 * Menus/permissions are loaded asynchronously after login via /auth/me. While
 * that context is unresolved we render a loader instead of redirecting, which
 * keeps forbidden pages from rendering or issuing protected API requests.
 */
export default function AccessBoundary({ children }) {
  const location = useLocation();
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const status = useSelector(selectAuthStatus);
  const nextAction = useSelector(selectAuthNextAction);
  const hasAccessData = menus.length > 0 || permissions.length > 0;

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Mandatory 5-step setup is a hard gate: no dashboard, onboarding or any
  // other workspace route is reachable until setupStatus is COMPLETED on the
  // server (which clears nextAction=SETUP_ORGANIZATION).
  if (nextAction === 'SETUP_ORGANIZATION' && location.pathname !== '/setup') {
    return <Navigate to="/setup" replace />;
  }

  // Show the full-page workspace loader only on first load while access data
  // (menus/permissions) has not resolved yet. Background refreshes keep the
  // active workspace mounted so forms and table state are preserved.
  if (!hasAccessData && status !== 'succeeded' && status !== 'failed') {
    return (
      <div
        className="d-flex align-items-center justify-content-center vh-100"
        style={{ background: 'var(--ink-bg-canvas, #f5f5f3)' }}
      >
        <LoadingSpinner variant="page" message="Loading your workspace…" />
      </div>
    );
  }

  const access = buildAccessContext(user, menus, permissions);
  const legacyLeaveTab = new URLSearchParams(location.search).get('tab');
  const legacyLeaveRoutes = {
    'my-leave': '/leave',
    approvals: '/leave/approvals',
    team: '/leave/approvals',
    all: '/leave/all',
    calendar: '/leave/calendar',
    workflow: '/approval-workflows',
  };
  const routeForAccess =
    location.pathname === '/leave' && legacyLeaveRoutes[legacyLeaveTab]
      ? legacyLeaveRoutes[legacyLeaveTab]
      : location.pathname;
  const { allowed } = getRouteAccess(routeForAccess, access);

  if (allowed) return children;

  if (location.pathname === '/lifecycle') {
    const fallback = lifecycleFallbackPath(access);
    if (fallback) return <Navigate to={fallback} replace />;
  }

  const landingPath = getFirstAccessiblePath(access);

  return (
    <div className="d-flex align-items-center justify-content-center vh-100">
      <div className="text-center">
        <h5 className="fw-bold mb-2">
          Access denied
        </h5>
        <p className="text-muted small mb-0">
          You don't have permission to open this page.
        </p>
        {landingPath && (
          <Link className="btn btn-primary btn-sm mt-3" to={landingPath}>
            Return to your workspace
          </Link>
        )}
      </div>
    </div>
  );
}
