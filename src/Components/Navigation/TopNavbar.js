import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  MdNotificationsNone,
  MdMenu,
  MdClose,
  MdPublic,
  MdAccountTree,
  MdEventNote,
  MdOutlineWork,
  MdOutlineTask,
  MdDescription,
  MdOutlinePerson,
} from 'react-icons/md';
import { useSelector, useDispatch } from 'react-redux';
import { LuPanelLeft } from 'react-icons/lu';
import { selectAuthUser, selectAuthMenus, selectAuthPermissions, selectAuthNavigation, selectIsSystemAdmin, logout, clearLocalSession } from '../../redux/slices/authSlice';
import {
  MODULE_META,
  buildAccessContext,
  isRuleAllowed,
  getFirstAccessiblePath,
  canSeeSection,
  getSectionLandingPath,
} from '../../config/accessRules';
import { useBranch } from '../../context/BranchContext';
import useOrgBrand from '../../hooks/useOrgBrand';
import { useSocket } from '../../context/SocketContext';
import { SAAS_NAME, SAAS_LOGO, resolveMediaUrl } from '../../config/brand';
import ProfileDrawer from './ProfileDrawer';
import './TopNavbar.css';

/* ── Navigation Schema ── */
/* 
   Top Menubar: 7 clean domains driven from auth.user.navigation 
   (returned by /api/auth/me via navigationRegistry.js). 
   Fall back to MODULE_META if navigation is still loading. 
*/

const notificationIcon = (module) => {
  const key = String(module || '').toUpperCase();
  if (key === 'LEAVE' || key === 'ATTENDANCE') return <MdEventNote aria-hidden="true" />;
  if (key === 'TASKS' || key === 'PROJECTS') return <MdOutlineTask aria-hidden="true" />;
  if (key === 'DOCUMENTS' || key === 'ONBOARDING') return <MdDescription aria-hidden="true" />;
  if (key === 'ACCOUNT') return <MdOutlinePerson aria-hidden="true" />;
  if (key === 'RESIGNATION' || key === 'OFFBOARDING') return <MdOutlineWork aria-hidden="true" />;
  return <MdNotificationsNone aria-hidden="true" />;
};

const formatNotificationTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

export default function TopNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  // Normalized navigation from selectAuthNavigation: { items: [...], modules: {...} }.
  // Use .items for the top-menu render; fall back to [] when nothing is available.
  const navigationResult = useSelector(selectAuthNavigation);
  // Only use dynamicNav when it's a non-empty array; otherwise fall back to
  // the canonical 7-module list filtered by buildAccessContext(user).
  const dynamicNav = Array.isArray(navigationResult) && navigationResult.length > 0
    ? navigationResult
    : null;

  const isSuperAdmin = useSelector(selectIsSystemAdmin);
  const { branches } = useBranch();
  const orgBrand = useOrgBrand();
  const [orgLogoFailed, setOrgLogoFailed] = useState(false);
  useEffect(() => setOrgLogoFailed(false), [orgBrand.logo]);
  const {
    unreadCount,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useSocket();

  /* ----------------------------------------------------------------------
   * 1. Build the canonical 7-module navigation, guaranteeing dashboard is ALWAYS
   *    key: "dashboard", label: "Dashboard", title: "Dashboard", path: "/dashboard"
   *    for ALL roles.  Use MODULE_META as the immutable baseline, then safely
   *    overlay any dynamic items — but never let a dynamic item replace dashboard
   *    with "Staff & Roles" or control with /roles.
   * ---------------------------------------------------------------------- */
  const normalizedNavItems = [
    { ...MODULE_META.dashboard, guaranteeDashboard: true },
    { ...MODULE_META.organization },
    { ...MODULE_META.people },
    { ...MODULE_META.attendance },
    { ...MODULE_META.projects },
    { ...MODULE_META.finance },
    { ...MODULE_META.control },
  ];

  const access = buildAccessContext(user, menus, permissions);
  // Tenant users see their own company; only platform admins see the product brand.
  const showOrgBrand = !access.isPlatform && Boolean(orgBrand.name);

  /* ----------------------------------------------------------------------
   * 2. If we have valid dynamic navigation, merge it while preserving the
   *    MODULE_META guarantees.  Otherwise fall back to the canonical list.
   *    Crucially: deduplicate by canonical key so no module tab can render twice.
   * ---------------------------------------------------------------------- */
  /* ----------------------------------------------------------------------
   * 2. Build the top menubar across all 7 canonical modules, showing every
   *    module where the user is permitted (`key === 'dashboard'` or
   *    `canSeeSection(access, key)`), even if `dynamicNav` is stale/incomplete.
   *    Resolve each module's landing route cleanly via getSectionLandingPath.
   * ---------------------------------------------------------------------- */
  const dynamicByKey = new Map();
  if (dynamicNav && Array.isArray(dynamicNav) && dynamicNav.length > 0) {
    dynamicNav.forEach((dynItem) => {
      const rawKey = String(dynItem?.key || '').toLowerCase();
      const canonicalKey =
        rawKey === 'home'
          ? 'dashboard'
          : rawKey === 'time'
          ? 'attendance'
          : rawKey === 'project'
          ? 'projects'
          : rawKey;
      if (canonicalKey && !dynamicByKey.has(canonicalKey)) {
        dynamicByKey.set(canonicalKey, dynItem);
      }
    });
  }

  let topNavItems = access.isPlatform
    ? [
        {
          key: 'platform',
          label: 'Overview',
          title: 'Overview',
          path: '/platform',
          resolvedPath: '/platform',
          exact: true,
        },
        {
          key: 'platform-organizations',
          label: 'Organizations',
          title: 'Organizations',
          path: '/platform/organizations',
          resolvedPath: '/platform/organizations',
          exact: false,
        },
        {
          key: 'platform-plans',
          label: 'Plans & Pricing',
          title: 'Plans & Pricing',
          path: '/platform/plans',
          resolvedPath: '/platform/plans',
          exact: false,
        },
        {
          key: 'platform-plan-requests',
          label: 'Plan Requests',
          title: 'Plan Requests',
          path: '/platform/plan-requests',
          resolvedPath: '/platform/plan-requests',
          exact: false,
        },
        {
          key: 'platform-audit',
          label: 'Audit Logs',
          title: 'Audit Logs',
          path: '/platform/audit-logs',
          resolvedPath: '/platform/audit-logs',
          exact: false,
        },
      ]
    : normalizedNavItems.reduce((acc, meta) => {
    const canonicalKey = meta.key;
    const dynItem = dynamicByKey.get(canonicalKey);
    const isPermitted = canSeeSection(access, canonicalKey, dynamicNav);

    if (!isPermitted) return acc;
    if (acc.some((x) => x.key === canonicalKey)) return acc;

    if (canonicalKey === 'dashboard') {
      acc.push({
        key: 'dashboard',
        label: 'Dashboard',
        title: 'Dashboard',
        path: '/dashboard',
        resolvedPath: '/dashboard',
      });
      return acc;
    }

    const base = { ...MODULE_META[canonicalKey] };
    if (dynItem) {
      if (canonicalKey !== 'people' && dynItem.label) {
        base.label = dynItem.label;
      } else if (canonicalKey !== 'people' && dynItem.title && !dynItem.label) {
        base.label = dynItem.title;
      }
      if (dynItem.path && !(canonicalKey === 'control' && dynItem.path === '/roles')) {
        base.path = dynItem.path;
      }
    }

    let resolvedPath = getSectionLandingPath(access, canonicalKey) || base.path;
    if (!access.isOwner && canonicalKey === 'organization' && resolvedPath === '/organisation') {
      const hasOrgView = isRuleAllowed(access, {
        anyPermissions: ['organization.company.view', 'organization.view'],
      });
      if (!hasOrgView) resolvedPath = '/organisation/departments';
    }
    base.resolvedPath = resolvedPath;

    acc.push(base);
    return acc;
  }, []);

  /* ----------------------------------------------------------------------
   * 3. Normalize every item: ensure key, label, title, path, resolvedPath exist.
   *    Fall back to MODULE_META for any missing values.
   * ---------------------------------------------------------------------- */
  topNavItems = topNavItems.map((item) => {
    const key = item.key || (item.guaranteeDashboard ? 'dashboard' : null);
    if (!key) return null;
    const meta = MODULE_META[key];
    return {
      key,
      label: item.label || meta?.label || key,
      title: item.title || meta?.title || key,
      path: item.path || meta?.path || '/dashboard',
      // resolvedPath is the landing route that respects the user's permissions
      resolvedPath: item.resolvedPath || item.path || meta?.path || '/dashboard',
      exact: Boolean(item.exact),
    };
  }).filter((item) => item !== null);

  /* ----------------------------------------------------------------------
   * 4. Final deduplication pass: keep only the first occurrence of each key.
   * ---------------------------------------------------------------------- */
  const seenKeys = new Set();
  const dedupedTopNavItems = topNavItems.filter((item) => {
    if (seenKeys.has(item.key)) return false;
    seenKeys.add(item.key);
    return true;
  });

  /* ----------------------------------------------------------------------
   * 5. Path resolver used by NavLinks.
   * ---------------------------------------------------------------------- */
  const navItemPath = (item) => item.resolvedPath || item.path;

  /* ----------------------------------------------------------------------
   * 6. Brand path: first reachable workspace for this user.
   * ---------------------------------------------------------------------- */
  const brandPath = getFirstAccessiblePath(access) || '/no-access';

  /* ----------------------------------------------------------------------
   * 7. Mobile drawer state / profile drawer state.
   * ---------------------------------------------------------------------- */
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  useEffect(() => {
    setIsNotificationOpen(false);
  }, [location.pathname]);
  const closeProfileDrawer = useCallback(() => setIsProfileDrawerOpen(false), []);

  /* ----------------------------------------------------------------------
   * 8. Close on route change / close mobile top drawer if sidebar toggled.
   * ---------------------------------------------------------------------- */
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClose = () => setIsMobileMenuOpen(false);
    window.addEventListener('teamhub:toggle-sidebar', handleClose);
    return () => window.removeEventListener('teamhub:toggle-sidebar', handleClose);
  }, []);

  /* ----------------------------------------------------------------------
   * 9. Active module key determination.
   *    ACTIVE_MODULE_ORDER starts with 'people', ends with 'dashboard'.
   *    Each key's matchPrefixes (defined in MODULE_META) decides active state.
   * ---------------------------------------------------------------------- */
  const ACTIVE_MODULE_ORDER = ['people', 'organization', 'attendance', 'projects', 'finance', 'control', 'dashboard'];
  const currentPathname = location.pathname.split('?')[0];
  const activeModuleKey = access.isPlatform
    ? 'platform'
    : ACTIVE_MODULE_ORDER.find((key) => {
    const meta = MODULE_META[key];
    if (!meta) return false;
    if (
      key === 'people' &&
      (currentPathname === '/organisation/teams' ||
        currentPathname.startsWith('/organisation/teams/') ||
        currentPathname === '/organisation/hierarchy' ||
        currentPathname.startsWith('/organisation/hierarchy/'))
    ) {
      return true;
    }
    return meta.matchPrefixes.some(
      (prefix) => currentPathname === prefix || currentPathname.startsWith(prefix + '/')
    );
  });

  const isNavItemActive = (item) => {
    // Guard: never match undefined routes
    if (!item?.path && !item?.key) return false;
    if (access.isPlatform) {
      const path = (item.resolvedPath || item.path || '').replace(/\/+$/, '') || '/';
      const normalizedCurrent = (currentPathname || '/').replace(/\/+$/, '') || '/';
      if (item.exact || path === '/platform') return normalizedCurrent === '/platform';
      return normalizedCurrent === path || normalizedCurrent.startsWith(`${path}/`);
    }
    return item.key === activeModuleKey;
  };

  /* ----------------------------------------------------------------------
   * 9. Logout handler.
   * ---------------------------------------------------------------------- */
  const handleConfirmLogout = useCallback(() => {
    setIsProfileDrawerOpen(false);
    clearLocalSession();
    dispatch(logout());
    navigate('/login', { replace: true });
  }, [dispatch, navigate]);

  /* ----------------------------------------------------------------------
   * 10. User display data.
   * ---------------------------------------------------------------------- */
  const displayName =
    user?.name ||
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.email?.split('@')[0] ||
    'User';
  const displayRole = user?.roleName || user?.roleCode || user?.role || 'Owner';
  const initials = (displayName.charAt(0) || 'U').toUpperCase();
  const userAvatarSrc = resolveMediaUrl(
    user?.avatarUrl || user?.profilePic || user?.avatar || user?.photoUrl || ''
  );
  useEffect(() => {
    setAvatarLoadError(false);
  }, [userAvatarSrc]);
  const isOwnerUser =
    !access.isPlatform &&
    (access.isOwner ||
      user?.isOwner === true ||
      String(user?.roleCode || '').toUpperCase() === 'OWNER');
  const uBranchId =
    user?.branchId?._id || user?.branchId || user?.primaryBranchId?._id || user?.primaryBranchId;
  const matchedBranch =
    (uBranchId && Array.isArray(branches) && branches.find((b) => String(b._id || b.id) === String(uBranchId))) ||
    (typeof user?.branch === 'object' && user.branch) ||
    (typeof user?.branchId === 'object' && user.branchId) ||
    (!isOwnerUser && Array.isArray(branches) && branches.length === 1 ? branches[0] : null);
  const activeBranchName = matchedBranch?.branchName || user?.branchName || '';
  const activeBranchCode = matchedBranch?.branchCode || user?.branchCode || '';
  const activeBranchLogo = resolveMediaUrl(matchedBranch?.logo || user?.branchLogo || '');
  const isDashboard = location.pathname === '/dashboard' || location.pathname === '/';

  /* ----------------------------------------------------------------------
   * 11. Render the UI.
   * ---------------------------------------------------------------------- */
  return (
    <>
      <header className="th-top-navbar" role="banner">
        {/* ── Brand & Sidebar Toggle ── */}
        <div className="th-topnav-brand-section">
          {!isDashboard && (
            <button
              type="button"
              className="th-topnav-sidebar-toggle-btn"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('teamhub:toggle-sidebar'));
              }}
              title="Toggle Sidebar Navigation"
              aria-label="Toggle Sidebar Navigation"
            >
              <LuPanelLeft size={19} />
            </button>
          )}
          {showOrgBrand ? (
            <Link to={brandPath} className="th-topnav-brand-link" title={orgBrand.name}>
              <div className="th-topnav-brand-badge th-topnav-org-badge">
                {orgBrand.logo && !orgLogoFailed ? (
                  <img
                    src={orgBrand.logo}
                    alt={`${orgBrand.name} logo`}
                    className="th-topnav-org-logo"
                    onError={() => setOrgLogoFailed(true)}
                  />
                ) : (
                  <span className="th-topnav-org-initials">{orgBrand.initials}</span>
                )}
              </div>
              <span className="th-topnav-brand-title">{orgBrand.name}</span>
            </Link>
          ) : (
            <Link to={brandPath} className="th-topnav-brand-link" title={SAAS_NAME}>
              <div className="th-topnav-brand-badge th-topnav-saas-badge">
                <img src={SAAS_LOGO} alt={SAAS_NAME} className="th-topnav-saas-logo" />
              </div>
              <span className="th-topnav-brand-title">{SAAS_NAME}</span>
            </Link>
          )}
        </div>

        {/* ── Center Nav ── */}
        <nav className="th-topnav-links" aria-label="Main Navigation">
          {dedupedTopNavItems.map((item) => {
            const isActive = isNavItemActive(item);
            return (
              <NavLink
                key={item.key}
                to={navItemPath(item)}
                end={item.exact}
                className={() => `th-topnav-item ${isActive ? 'is-active' : ''}`}
              >
                <span>{item.label || item.title}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* ── Right Actions ── */}
        <div className="th-topnav-actions">
          {/* Active Branch / Org Scope Chip */}
          {user && (isOwnerUser || activeBranchName) && (
            <div
              className="th-topnav-scope-pill d-none d-md-inline-flex"
              title={
                isOwnerUser
                  ? 'Organization-wide access across all branches'
                  : `Scoped to ${activeBranchName}${activeBranchCode ? ` (${activeBranchCode})` : ''}`
              }
            >
              {isOwnerUser ? (
                <>
                  <MdPublic size={14} aria-hidden="true" />
                  <span>All Branches</span>
                </>
              ) : (
                <>
                  {activeBranchLogo ? (
                    <img
                      src={activeBranchLogo}
                      alt={activeBranchName}
                      className="th-topnav-scope-logo"
                    />
                  ) : (
                    <MdAccountTree size={14} aria-hidden="true" />
                  )}
                  <span>
                    {activeBranchName}
                    {activeBranchCode ? ` · ${activeBranchCode}` : ''}
                  </span>
                </>
              )}
            </div>
          )}

          <div className={`th-notification-wrapper ${isNotificationOpen ? 'is-open' : ''}`}>
            <button
              type="button"
              className="th-topnav-btn th-icon-only-btn"
              title={
                unreadCount > 0
                  ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                  : 'Notifications'
              }
              aria-label={
                unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : 'Notifications, none unread'
              }
              aria-expanded={isNotificationOpen}
              aria-haspopup="true"
              onClick={() => setIsNotificationOpen((open) => !open)}
            >
              <MdNotificationsNone size={18} />
              {unreadCount > 0 && (
                <span className="th-topnav-notif-badge" aria-hidden="true">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            {isNotificationOpen && (
              <div className="th-notification-panel" role="region" aria-label="Notifications">
                <div className="th-notification-panel-header">
                  <strong>Notifications</strong>
                  <button
                    type="button"
                    className="th-notification-text-button"
                    disabled={unreadCount === 0}
                    onClick={async () => {
                      try {
                        await markAllNotificationsRead();
                      } catch (error) {
                        console.error('[Notifications] Mark all as read failed:', error);
                      }
                    }}
                  >
                    Mark all as read
                  </button>
                </div>
                <div className="th-notification-list">
                  {notifications.length === 0 ? (
                    <div className="th-notification-empty">You are all caught up.</div>
                  ) : notifications.slice(0, 10).map((notification) => (
                    <button
                      type="button"
                      key={notification._id || notification.id}
                      className={`th-notification-item ${notification.isRead ? '' : 'is-unread'}`}
                      onClick={async () => {
                        if (!notification.isRead && notification._id) {
                          try {
                            await markNotificationRead(notification._id);
                          } catch (error) {
                            console.error('[Notifications] Mark as read failed:', error);
                          }
                        }
                        const linkPath = typeof notification.link === 'string' &&
                          notification.link.startsWith('/') &&
                          !notification.link.startsWith('//')
                          ? notification.link
                          : '/my-account?tab=notifications';
                        setIsNotificationOpen(false);
                        navigate(linkPath);
                      }}
                    >
                      <span className="th-notification-module-icon">
                        {notificationIcon(notification.module)}
                      </span>
                      <span className="th-notification-item-content">
                        <span className="th-notification-item-title">{notification.title || 'Notification'}</span>
                        <span className="th-notification-item-message">{notification.message}</span>
                        <span className="th-notification-item-time">
                          {formatNotificationTime(notification.createdAt)}
                        </span>
                      </span>
                      {!notification.isRead && <span className="th-notification-unread-dot" aria-label="Unread" />}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="th-notification-view-all"
                  onClick={() => {
                    setIsNotificationOpen(false);
                    navigate('/my-account?tab=notifications');
                  }}
                >
                  View all notifications
                </button>
              </div>
            )}
          </div>

          {/* User Profile Trigger -> Right Profile Drawer */}
          <div
            className={`th-topnav-user-profile ${isProfileDrawerOpen ? 'is-open' : ''}`}
            title={`${displayName} (${displayRole}) — View profile & account`}
            role="button"
            tabIndex={0}
            aria-haspopup="dialog"
            aria-expanded={isProfileDrawerOpen}
            onClick={() => setIsProfileDrawerOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setIsProfileDrawerOpen(true);
              }
            }}
          >
            <div className="th-topnav-avatar">
              {userAvatarSrc && !avatarLoadError ? (
                <img
                  src={userAvatarSrc}
                  alt={displayName}
                  className="th-topnav-avatar-img"
                  onError={() => setAvatarLoadError(true)}
                />
              ) : (
                initials
              )}
              <span className="th-topnav-avatar-status" />
            </div>
            <div className="th-topnav-user-details d-none d-lg-flex">
              <span className="th-topnav-user-name">{displayName}</span>
              <span className="th-topnav-user-role">{displayRole}</span>
            </div>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="th-topnav-btn th-mobile-menu-trigger d-lg-none"
            onClick={() => {
              setIsMobileMenuOpen((prev) => {
                const next = !prev;
                if (next) {
                  window.dispatchEvent(new CustomEvent('teamhub:close-sidebar'));
                }
                return next;
              });
            }}
            aria-label="Toggle Navigation Menu"
          >
            {isMobileMenuOpen ? <MdClose size={18} /> : <MdMenu size={18} />}
          </button>
        </div>
      </header>

      {/* ── Mobile Responsive Drawer ── */}
      {isMobileMenuOpen && (
        <div className="th-mobile-nav-drawer" role="dialog" aria-modal="true">
          <div className="th-mobile-drawer-header">
            <span className="fw-bold">Navigation</span>
            <button
              type="button"
              className="th-topnav-exit-btn"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <MdClose size={18} />
            </button>
          </div>
          <div className="th-mobile-drawer-body">
            {dedupedTopNavItems.map((item) => (
              <div key={item.key}>
                <NavLink
                  to={navItemPath(item)}
                  className="th-mobile-nav-link"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {item.label || item.title}
                </NavLink>
                {item.dropdown?.map((group) =>
                  group.links
                    .filter((link) => !link.platformOnly || isSuperAdmin)
                    .map((link) => (
                      <NavLink
                        key={link.path}
                        to={link.path}
                        className="th-mobile-nav-sublink"
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        {link.label}
                        {link.badge && (
                          <span className={`th-nav-pill-badge ms-auto ${link.badgeBrand ? 'is-brand' : ''}`}>
                            {link.badge}
                          </span>
                        )}
                      </NavLink>
                    ))
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Unified Profile Side Drawer ── */}
      <ProfileDrawer
        isOpen={isProfileDrawerOpen}
        onClose={closeProfileDrawer}
        onLogout={handleConfirmLogout}
      />
    </>
  );
}