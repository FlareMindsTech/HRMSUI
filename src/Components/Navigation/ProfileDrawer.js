import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  MdClose,
  MdBadge,
  MdPhone,
  MdApartment,
  MdWorkOutline,
  MdBusiness,
  MdAccountTree,
  MdPublic,
  MdVpnKey,
  MdSettings,
  MdChevronRight,
  MdLogout,
  MdVerifiedUser,
  MdHelpOutline,
  MdMenuBook,
} from 'react-icons/md';
import { LuClock, LuLogIn, LuLogOut, LuMapPin, LuUserCog } from 'react-icons/lu';
import {
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
  selectAuthTenant,
} from '../../redux/slices/authSlice';
import { buildAccessContext, canAccessPath, canSelfPunch } from '../../config/accessRules';
import { useSelfPunch } from '../../hooks/useSelfPunch';
import SelfieCaptureModal from '../Attendance/SelfieCaptureModal';
import { useBranch } from '../../context/BranchContext';
import { resolveMediaUrl } from '../../config/brand';
import './ProfileDrawer.css';

const ROLE_DISPLAY_MAP = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  CHAIRMAN: 'Chairman',
  HR: 'HR',
  PROJECT_MANAGER: 'Project Manager',
  EMPLOYEE: 'Employee',
  SAAS_SUPER_ADMIN: 'Platform Admin',
};

const formatRoleBadgeLabel = (user, roleCode) => {
  const code = String(roleCode || user?.roleCode || '').toUpperCase();
  if (ROLE_DISPLAY_MAP[code]) return ROLE_DISPLAY_MAP[code];
  if (user?.roleName) return user.roleName;
  if (user?.role && typeof user.role === 'string') return user.role;
  if (user?.role?.roleName) return user.role.roleName;
  return 'Member';
};

const formatClockTime = (value) => {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDuration = (minutes) => {
  const total = Math.max(0, Math.round(minutes || 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
};

/** Quick punch card. Calls the shared hook; the drawer itself stays static. */
function DrawerPunchCard({ onClose }) {
  const navigate = useNavigate();
  const {
    today,
    status,
    workingMinutes,
    canPunchIn,
    canPunchOut,
    punch,
    loading,
    message,
    disabledReason,
    attendanceMode,
    needsSelfie,
    cancelSelfie,
  } = useSelfPunch();
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!message?.text) return undefined;
    setNotice(message);
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const isCheckedIn = status === 'checked_in';
  const mayPunch = isCheckedIn ? canPunchOut : canPunchIn;
  const PunchIcon = isCheckedIn ? LuLogOut : LuLogIn;
  const statusText =
    status === 'not_checked_in'
      ? 'Not checked in'
      : status === 'checked_in'
        ? `Checked in at ${formatClockTime(today?.loginTime)}`
        : `Checked out at ${formatClockTime(today?.logoutTime)}`;
  const dotClass =
    status === 'checked_in'
      ? 'is-active'
      : status === 'checked_out'
        ? 'is-complete'
        : 'is-idle';
  const locationText =
    today?.officeName || today?.branchName || today?.locationName || 'Office';
  const locationStatus =
    today?.locationStatus || (attendanceMode === 'NONE' ? 'REMOTE_UNRESTRICTED' : '');

  return (
    <section className="th-profile-drawer-section" aria-label="Today's Attendance">
      <div className="th-profile-drawer-section-title">Today&apos;s Attendance</div>
      <div className="th-profile-drawer-card th-profile-drawer-punch-card">
        <div className="th-profile-drawer-info-row">
          <span className="th-profile-drawer-info-icon">
            <LuClock size={16} aria-hidden="true" />
          </span>
          <div className="th-profile-drawer-info-content">
            <div className="th-profile-drawer-info-label">Status</div>
            <div className="th-profile-drawer-info-value d-flex align-items-center gap-2">
              <span className={`th-profile-drawer-punch-dot ${dotClass}`} aria-hidden="true" />
              {statusText}
            </div>
          </div>
        </div>
        <div className="th-profile-drawer-info-row">
          <span className="th-profile-drawer-info-icon">
            <LuClock size={16} aria-hidden="true" />
          </span>
          <div className="th-profile-drawer-info-content">
            <div className="th-profile-drawer-info-label">Working time today</div>
            <div className="th-profile-drawer-info-value">{formatDuration(workingMinutes)}</div>
          </div>
        </div>
        <div className="th-profile-drawer-info-row">
          <span className="th-profile-drawer-info-icon">
            <LuMapPin size={16} aria-hidden="true" />
          </span>
          <div className="th-profile-drawer-info-content">
            <div className="th-profile-drawer-info-label">Location</div>
            <div className="th-profile-drawer-info-value">
              {locationText}
              {locationStatus && (
                <span className="th-profile-drawer-punch-location-status">
                  {' '}
                  · {String(locationStatus).replace(/_/g, ' ').toLowerCase()}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="th-profile-drawer-punch-actions">
          <button
            type="button"
            className="th-profile-drawer-punch-btn"
            onClick={punch}
            disabled={loading || !mayPunch || Boolean(disabledReason)}
            title={disabledReason || undefined}
          >
            {loading ? (
              'Working...'
            ) : (
              <>
                <PunchIcon size={16} aria-hidden="true" />
                {isCheckedIn ? 'Punch out' : status === 'checked_out' ? 'Punch in again' : 'Punch in'}
              </>
            )}
          </button>
          <SelfieCaptureModal
            show={needsSelfie}
            busy={loading}
            punchLabel={isCheckedIn ? 'Punch out' : 'Punch in'}
            onCancel={cancelSelfie}
            onCapture={(selfie) => punch({ selfie })}
          />
          {notice?.text && (
            <div className={`th-profile-drawer-punch-notice is-${notice.type || 'info'}`}>
              {notice.text}
            </div>
          )}
          <button
            type="button"
            className="th-profile-drawer-punch-link"
            onClick={() => {
              onClose();
              navigate('/attendance?tab=my-attendance');
            }}
          >
            View my attendance
          </button>
        </div>
      </div>
    </section>
  );
}

export default function ProfileDrawer({ isOpen, onClose, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const closeBtnRef = useRef(null);
  const [avatarError, setAvatarError] = useState(false);
  const [orgLogoError, setOrgLogoError] = useState(false);
  const [branchLogoError, setBranchLogoError] = useState(false);

  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const tenant = useSelector(selectAuthTenant);
  const { organization: activeOrganization, branches } = useBranch();

  const access = buildAccessContext(user, menus, permissions);
  const roleCode = String(access.roleCode || user?.roleCode || '').toUpperCase();
  const isOwnerUser =
    access.isOwner ||
    user?.isOwner === true ||
    roleCode === 'OWNER' ||
    user?.priority === 1;
  const isChairman = roleCode === 'CHAIRMAN';

  // Reset broken-image flags if user, org logo, or branch logo changes
  const rawAvatarUrl =
    user?.avatarUrl || user?.profilePic || user?.avatar || user?.photoUrl || '';
  const avatarSrc = resolveMediaUrl(rawAvatarUrl);

  const uBranchId =
    user?.branchId?._id ||
    user?.branchId ||
    user?.primaryBranchId?._id ||
    user?.primaryBranchId;
  const matchedBranch =
    (uBranchId &&
      Array.isArray(branches) &&
      branches.find((b) => String(b._id || b.id) === String(uBranchId))) ||
    (typeof user?.branch === 'object' && user.branch) ||
    (typeof user?.branchId === 'object' && user.branchId) ||
    (!isOwnerUser && !isChairman && Array.isArray(branches) && branches.length === 1
      ? branches[0]
      : null);
  const activeBranchName = matchedBranch?.branchName || user?.branchName || '';
  const activeBranchCode = matchedBranch?.branchCode || user?.branchCode || '';
  const orgLogoSrc = resolveMediaUrl(
    activeOrganization?.logo ||
      activeOrganization?.logoUrl ||
      activeOrganization?.branding?.logo ||
      user?.organizationLogo ||
      user?.organization?.logo ||
      tenant?.logo ||
      ''
  );
  const branchLogoSrc = resolveMediaUrl(matchedBranch?.logo || user?.branchLogo || '');

  useEffect(() => {
    setAvatarError(false);
  }, [avatarSrc]);

  useEffect(() => {
    setOrgLogoError(false);
  }, [orgLogoSrc]);

  useEffect(() => {
    setBranchLogoError(false);
  }, [branchLogoSrc]);

  // Close drawer on route changes
  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      if (isOpen) {
        onClose();
      }
    }
  }, [location.pathname, isOpen, onClose]);

  // Close on Escape key + focus close button when opened + lock background scroll without layout shift
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Focus close button for keyboard accessibility
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    // Lock body and scrollable workspace container without scrollbar width jump
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;
    const docScrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (docScrollbarWidth > 0) {
      document.body.style.paddingRight = `${docScrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    const workspaceEl = document.querySelector('.th-workspace-content');
    const prevWsOverflow = workspaceEl ? workspaceEl.style.overflowY : '';
    const prevWsPaddingRight = workspaceEl ? workspaceEl.style.paddingRight : '';
    if (workspaceEl) {
      const wsScrollbarWidth = workspaceEl.offsetWidth - workspaceEl.clientWidth;
      if (wsScrollbarWidth > 0) {
        workspaceEl.style.paddingRight = `${wsScrollbarWidth}px`;
      }
      workspaceEl.style.overflowY = 'hidden';
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      if (workspaceEl) {
        workspaceEl.style.overflowY = prevWsOverflow;
        workspaceEl.style.paddingRight = prevWsPaddingRight;
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const displayName =
    user?.name ||
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.email?.split('@')[0] ||
    'User';
  const workEmail = user?.email || '';
  const roleLabel = formatRoleBadgeLabel(user, roleCode);
  const nameParts = displayName.trim().split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length >= 2
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : (displayName.charAt(0) || 'U').toUpperCase();

  // Dynamic personal metadata (only shown when non-empty; excludes salary/bank/docs)
  const employeeId = user?.employeeCode || user?.empId || '';
  const phoneNumber =
    user?.mobileNo || user?.phoneNumber || user?.phone || user?.mobile || '';
  const departmentName =
    user?.departmentName ||
    user?.department?.departmentName ||
    user?.department?.name ||
    (typeof user?.department === 'string' ? user.department : '');
  const designationName =
    user?.designationName ||
    user?.designation?.designationName ||
    user?.designation?.name ||
    (typeof user?.designation === 'string' ? user.designation : '');

  const personalRows = [
    employeeId && {
      key: 'employeeId',
      icon: MdBadge,
      label: 'Employee ID',
      value: employeeId,
    },
    phoneNumber && {
      key: 'phone',
      icon: MdPhone,
      label: 'Phone Number',
      value: phoneNumber,
    },
    departmentName && {
      key: 'department',
      icon: MdApartment,
      label: 'Department',
      value: departmentName,
    },
    designationName && {
      key: 'designation',
      icon: MdWorkOutline,
      label: 'Designation',
      value: designationName,
    },
  ].filter(Boolean);

  // Dynamic Organization & Branch / Scope context
  const organizationName =
    activeOrganization?.displayName ||
    activeOrganization?.organizationName ||
    user?.organizationName ||
    user?.organization?.displayName ||
    user?.organization?.organizationName ||
    user?.organizationId?.displayName ||
    user?.organizationId?.organizationName ||
    user?.organizationId?.name ||
    tenant?.displayName ||
    tenant?.organizationName ||
    '';

  const branchScopeDisplay = isOwnerUser
    ? 'All Branches · Org-Wide'
    : activeBranchName
    ? `${activeBranchName}${activeBranchCode ? ` · ${activeBranchCode}` : ''}`
    : isChairman || String(user?.scope || '').toUpperCase() === 'ORGANIZATION'
    ? 'Organization-Wide (Read-Only)'
    : '';

  // Role- & permission-gated actions using existing App.js routes and accessRules.js helpers.
  // CHAIRMAN receives read-only identity/workspace details and logout only (zero edit/admin shortcuts).
  const actionItems = [];

  if (!isChairman && canAccessPath(access, '/password-governance')) {
    actionItems.push({
      key: 'password-governance',
      icon: MdVpnKey,
      title: 'Password & Security',
      subtitle: 'Password governance & reset approvals',
      path: '/password-governance',
    });
  }

  if (!isChairman && canAccessPath(access, '/settings')) {
    actionItems.push({
      key: 'workspace-settings',
      icon: MdSettings,
      title: 'Workspace Settings',
      subtitle: 'Organization & global configuration',
      path: '/settings',
    });
  }

  // Every role has its own account page (profile, password).
  actionItems.unshift({
    key: 'my-account',
    icon: LuUserCog,
    title: 'My Settings',
    subtitle: 'Profile and password',
    path: '/my-account',
  });

  if (!user?.mustChangePassword) {
    actionItems.push({
      key: 'settings-guide',
      icon: MdMenuBook,
      title: 'Settings guide',
      subtitle: 'What each setting does, with examples',
      path: '/help/settings-guide',
    });
  }

  if (
    !isChairman &&
    !user?.mustChangePassword &&
    (isOwnerUser || roleCode === 'ADMIN' || roleCode === 'SYSTEM_ADMIN')
  ) {
    actionItems.push({
      key: 'product-tour',
      icon: MdHelpOutline,
      title: 'Product tour',
      subtitle: 'Walk through modules, sidebar & setup checklist',
      action: () => {
        onClose();
        try {
          sessionStorage.setItem('teamhub_open_welcome_tour', '1');
        } catch {
          // ignore storage failures
        }
        window.dispatchEvent(new CustomEvent('teamhub:open-welcome-tour'));
        if (location.pathname !== '/dashboard') {
          navigate('/dashboard');
        }
      },
    });
  }

  const handleActionNavigate = (item) => {
    if (typeof item?.action === 'function') {
      item.action();
      return;
    }
    onClose();
    navigate(item.path);
  };

  return createPortal(
    <div
      className="th-profile-drawer-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <aside
        className="th-profile-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="th-profile-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Drawer Header ── */}
        <div className="th-profile-drawer-header">
          <div className="th-profile-drawer-header-meta">
            <span className="th-profile-drawer-eyebrow">Account</span>
            <h2 id="th-profile-drawer-title" className="th-profile-drawer-heading">
              Profile &amp; Workspace
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="th-profile-drawer-close"
            onClick={onClose}
            aria-label="Close profile drawer"
            title="Close (Esc)"
          >
            <MdClose size={18} />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <div className="th-profile-drawer-body">
          {/* 1. Profile Hero */}
          <div className="th-profile-drawer-hero">
            <div className="th-profile-drawer-avatar-wrap">
              <div className="th-profile-drawer-avatar">
                {avatarSrc && !avatarError ? (
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    className="th-profile-drawer-avatar-img"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <span
                className="th-profile-drawer-status-dot"
                title="Active session"
                aria-hidden="true"
              />
            </div>

            <div className="th-profile-drawer-identity">
              <div className="th-profile-drawer-name" title={displayName}>
                {displayName}
              </div>
              {workEmail && (
                <div className="th-profile-drawer-email" title={workEmail}>
                  {workEmail}
                </div>
              )}
              <div className="th-profile-drawer-badges">
                <span className="th-profile-drawer-role-badge">
                  <MdVerifiedUser size={12} aria-hidden="true" />
                  <span>{roleLabel}</span>
                </span>
              </div>
            </div>
          </div>

          {/* 1b. Quick self-punch (permission-based; Owner/platform excluded) */}
          {canSelfPunch(access) && <DrawerPunchCard onClose={onClose} />}

          {/* 2. Personal Information (only rendered for populated attributes) */}
          {personalRows.length > 0 && (
            <section
              className="th-profile-drawer-section"
              aria-label="Personal Information"
            >
              <div className="th-profile-drawer-section-title">
                Personal Information
              </div>
              <div className="th-profile-drawer-card">
                {personalRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <div key={row.key} className="th-profile-drawer-info-row">
                      <span className="th-profile-drawer-info-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div className="th-profile-drawer-info-content">
                        <span className="th-profile-drawer-info-label">{row.label}</span>
                        <span className="th-profile-drawer-info-value" title={String(row.value)}>
                          {row.value}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Organization & Workspace */}
          {(organizationName || branchScopeDisplay) && (
            <section
              className="th-profile-drawer-section"
              aria-label="Organization and Workspace"
            >
              <div className="th-profile-drawer-section-title">
                Organization &amp; Workspace
              </div>
              <div className="th-profile-drawer-card">
                {organizationName && (
                  <div className="th-profile-drawer-info-row">
                    <span className="th-profile-drawer-info-icon" aria-hidden="true">
                      {orgLogoSrc && !orgLogoError ? (
                        <img
                          src={orgLogoSrc}
                          alt={organizationName}
                          className="th-profile-drawer-org-logo"
                          onError={() => setOrgLogoError(true)}
                        />
                      ) : (
                        <MdBusiness size={16} />
                      )}
                    </span>
                    <div className="th-profile-drawer-info-content">
                      <span className="th-profile-drawer-info-label">Organization</span>
                      <span
                        className="th-profile-drawer-info-value"
                        title={organizationName}
                      >
                        {organizationName}
                      </span>
                    </div>
                  </div>
                )}

                {branchScopeDisplay && (
                  <div className="th-profile-drawer-info-row">
                    <span className="th-profile-drawer-info-icon" aria-hidden="true">
                      {!isOwnerUser && branchLogoSrc && !branchLogoError ? (
                        <img
                          src={branchLogoSrc}
                          alt={activeBranchName || 'Branch'}
                          className="th-profile-drawer-branch-logo"
                          onError={() => setBranchLogoError(true)}
                        />
                      ) : isOwnerUser ? (
                        <MdPublic size={16} />
                      ) : (
                        <MdAccountTree size={16} />
                      )}
                    </span>
                    <div className="th-profile-drawer-info-content">
                      <span className="th-profile-drawer-info-label">
                        {isOwnerUser ? 'Access Scope' : 'Current Branch'}
                      </span>
                      <span
                        className="th-profile-drawer-info-value"
                        title={branchScopeDisplay}
                      >
                        {branchScopeDisplay}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 4. Permission-Gated Account & Workspace Shortcuts */}
          {actionItems.length > 0 && (
            <section
              className="th-profile-drawer-section"
              aria-label="Account Actions"
            >
              <div className="th-profile-drawer-section-title">
                Quick Controls
              </div>
              <div className="th-profile-drawer-actions-list">
                {actionItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className="th-profile-drawer-action-item"
                      onClick={() => handleActionNavigate(item)}
                    >
                      <span className="th-profile-drawer-action-icon" aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className="th-profile-drawer-action-text">
                        <span className="th-profile-drawer-action-title">
                          {item.title}
                        </span>
                        <span className="th-profile-drawer-action-subtitle">
                          {item.subtitle}
                        </span>
                      </span>
                      <MdChevronRight
                        size={18}
                        className="th-profile-drawer-action-arrow"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* ── Drawer Footer: Sign Out ── */}
        <div className="th-profile-drawer-footer">
          <button
            type="button"
            className="th-profile-drawer-logout-btn"
            onClick={onLogout}
          >
            <MdLogout size={17} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </div>,
    document.body
  );
}
