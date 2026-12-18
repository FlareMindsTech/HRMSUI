import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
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
} from '../../config/accessRules';
import LoadingSpinner from './LoadingSpinner';

/**
 * Route-level authorization wrapper.
 *
 * Menus/permissions are loaded asynchronously after login via /auth/me. While
 * that context is unresolved we render a loader instead of redirecting, which
 * avoids bouncing legitimate users to a wrong landing page (or into a loop).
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
  const { allowed } = getRouteAccess(location.pathname, access);

  if (allowed) return children;

  const landingPath = getFirstAccessiblePath(access);
  const current = `${location.pathname}${location.search}`;
  if (landingPath && landingPath !== current) {
    return <Navigate to={landingPath} replace />;
  }

  // No accessible module at all: never bounce back into the same URL forever.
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
