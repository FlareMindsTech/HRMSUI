/**
 * Centralized navigation / route authorization rules.
 *
 * The sidebar, top navigation and the route boundary all consult this module
 * so a menu that is hidden is also unreachable by typing its URL. Rules are
 * deliberately menu-first for top-level modules (custom roles may rely on
 * legacy menu assignments) and permission-first for sensitive sub-features.
 */

const normalizeRoleCode = (user) =>
  String(user?.roleCode || user?.roleName || user?.role || '').toUpperCase();

export const buildAccessContext = (user, menus = [], permissions = []) => {
  const roleCode = normalizeRoleCode(user);
  const perms = Array.isArray(permissions) ? permissions : [];
  const menuCodes = Array.isArray(menus) ? menus : [];
  const isOwner =
    user?.priority === 1 ||
    user?.isOwner === true ||
    roleCode === 'OWNER' ||
    perms.includes('*');

  // isAdminLevel is purely permission-derived (no hardcoded role-name fallback).
  const isAdminLevel =
    isOwner ||
    perms.some((p) => p.includes('admin') || p.includes('manage'));

  return {
    user,
    roleCode,
    priority: user?.priority,
    menus: menuCodes,
    permissions: perms,
    isOwner,
    isPlatform:
      roleCode === 'SAAS_SUPER_ADMIN' ||
      user?.scope === 'PLATFORM' ||
      user?.isPlatformAdmin === true ||
      perms.includes('platform.admin'),
    isAdminLevel,
  };
};

const permEquals = (stored, wanted) =>
  typeof stored === 'string' && typeof wanted === 'string'
    ? stored.toLowerCase() === wanted.toLowerCase()
    : stored === wanted;

// Canonical metadata for every top-nav module.
export const MODULE_META = {
  dashboard: { key: 'dashboard', label: 'Dashboard', title: 'Dashboard', path: '/dashboard', matchPrefixes: ['/dashboard'] },
  organization: { key: 'organization', label: 'Organization', title: 'Organization', path: '/organisation', matchPrefixes: ['/organisation'] },
  people: { key: 'people', label: 'Staff & Roles', title: 'Staff & Roles', path: '/roles', matchPrefixes: ['/roles', '/hr-onboarding', '/onboarding', '/people', '/users', '/password-governance', '/assets', '/lifecycle'] },
  attendance: { key: 'attendance', label: 'Attendance', title: 'Attendance', path: '/attendance?tab=overview', matchPrefixes: ['/attendance', '/leave'] },
  projects: { key: 'projects', label: 'Projects', title: 'Projects', path: '/projects', matchPrefixes: ['/projects'] },
  finance: { key: 'finance', label: 'Finance', title: 'Finance', path: '/payslip', matchPrefixes: ['/payslip', '/epfo', '/reimbursement', '/mis', '/finance'] },
  control: { key: 'control', label: 'Control', title: 'Control', path: '/approval-workflows', matchPrefixes: ['/approval-workflows', '/audit-logs', '/settings', '/control'] },
};

export const hasPermission = (access, code) => {
  if (!access?.user) return false;
  if (access.isOwner) return true;
  if (!code) return true;
  return (access.permissions || []).some((p) => permEquals(p, code));
};

export const hasMenu = (access, code) => {
  if (!access?.user) return false;
  if (access.isOwner) return true;
  return Boolean(code) && (access.menus || []).includes(code);
};

/** Evaluate a rule object: { menu, permission, anyPermissions, adminOnly, platformOnly }. */
export const isRuleAllowed = (access, rule = {}) => {
  if (!access?.user) return false;
  if (rule.platformOnly && !access.isPlatform) return false;
  if (rule.adminOnly && !access.isAdminLevel) return false;
  if (rule.menu && !hasMenu(access, rule.menu)) return false;
  if (rule.permission && !hasPermission(access, rule.permission)) return false;
  if (
    rule.anyPermissions &&
    Array.isArray(rule.anyPermissions) &&
    rule.anyPermissions.length > 0
  ) {
    const hasAnyPerm = rule.anyPermissions.some((p) => hasPermission(access, p));
    const hasFallbackMenu = Boolean(rule.fallbackMenu) && hasMenu(access, rule.fallbackMenu);
    if (!hasAnyPerm && !hasFallbackMenu) {
      return false;
    }
  }
  return true;
};

const COMPANY_PROFILE_RULE = {
  anyPermissions: ['organization.company.view', 'organization.view'],
};
const BRANCHES_RULE = {
  anyPermissions: ['organization.branches.view', 'branch.view'],
};
const ORG_DEPARTMENTS_RULE = {
  anyPermissions: ['organization.departments.view', 'department.view', 'org.departments.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_DESIGNATIONS_RULE = {
  anyPermissions: ['organization.designations.view', 'designation.view', 'org.designations.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_JOB_GRADES_RULE = {
  anyPermissions: ['organization.job_grades.view', 'jobGrade.view', 'org.grades.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_WORK_CALENDARS_RULE = {
  anyPermissions: ['organization.work_calendars.view', 'workCalendar.view', 'org.work_calendars.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_SHIFTS_RULE = {
  anyPermissions: ['organization.shifts.view', 'shift.view', 'org.shifts.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_HOLIDAYS_RULE = {
  anyPermissions: ['organization.holiday_calendars.view', 'holidayCalendar.view', 'holiday.view', 'org.holidays.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_LEAVE_SETTINGS_RULE = {
  anyPermissions: ['organization.leave_settings.view', 'leave.policy.read', 'leave.policy.manage', 'org.leave_policies.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_COST_CENTERS_RULE = {
  anyPermissions: ['organization.cost_centers.view', 'costCenter.view', 'org.cost_centers.view'],
  fallbackMenu: 'ORGANISATION',
};
const ORG_FINANCIAL_YEARS_RULE = {
  anyPermissions: ['organization.financial_years.view', 'financialYear.view', 'org.financial_years.view'],
  fallbackMenu: 'ORGANISATION',
};
const SETTINGS_RULE = {
  anyPermissions: ['control.settings.view', 'organizationSettings.view', 'orgSettings.view'],
  adminOnly: true,
};
const APPROVAL_RULE = {
  anyPermissions: [
    'control.approval_workflows.view',
    'control.workflows.view',
    'approval.configure',
    'approval.process',
  ],
};
const LIFECYCLE_RULE = { anyPermissions: ['user.manage_status'] };
const ROLE_MANAGEMENT_RULE = {
  anyPermissions: ['control.roles.view', 'people.roles.view', 'role.read'],
};
const PASSWORD_GOVERNANCE_RULE = {
  anyPermissions: ['people.password_governance.view', 'people.password_governance.update', 'user.manage_status'],
};
const ONBOARDING_RULE = {
  anyPermissions: [
    'people.onboarding.view',
    'people.onboarding.create',
    'people.members.create',
    'onboarding.read',
    'onboarding.view',
    'onboarding.create',
  ],
};

const ROUTE_RULES = [
  { test: /^\/platform(?:\/|$)/, platformOnly: true },
  { test: /^\/(?:audit-logs|audit)(?:\/|$)/, adminOnly: true },
  { test: /^\/settings(?:\/|$)/, ...SETTINGS_RULE },
  { test: /^\/(?:approval-workflows|approvals)(?:\/|$)/, ...APPROVAL_RULE },
  { test: /^\/(?:lifecycle|resignation|offboarding)(?:\/|$)/, ...LIFECYCLE_RULE },
  { test: /^\/people\/teams(?:\/|$)/, anyPermissions: ['team.view'] },
  { test: /^\/people\/hierarchy(?:\/|$)/, anyPermissions: ['people.hierarchy.view', 'reportingHierarchy.view'] },
  { test: /^\/people\/[^/]+(?:\/|$)/, anyPermissions: ['people.members.view', 'user.read', 'user.read_own', 'onboarding.read'] },
  { test: /^\/people\/?$/, anyPermissions: ['people.members.view', 'user.read', 'onboarding.read'] },
  { test: /^\/users(?:\/|$)/, menu: 'ROLE_MANAGEMENT' },
  { test: /^\/roles(?:\/|$)/, ...ROLE_MANAGEMENT_RULE },
  { test: /^\/roles\/create(?:\/|$)/, anyPermissions: ['role.create'] },
  { test: /^\/roles\/edit\/([^/]+)?(?:\/|$)/, anyPermissions: ['role.update'] },
  { test: /^\/password-governance(?:\/|$)/, ...PASSWORD_GOVERNANCE_RULE },
  { test: /^\/dashboard(?:\/|$)/, menu: 'DASHBOARD' },
  { test: /^\/hr-onboarding(?:\/|$)/, ...ONBOARDING_RULE },
  { test: /^\/onboarding(?:\/|$)/, ...ONBOARDING_RULE },
  { test: /^\/organisation\/branches(?:\/|$)/, ...BRANCHES_RULE },
  { test: /^\/branches(?:\/|$)/, ...BRANCHES_RULE },
  { test: /^\/organisation\/departments(?:\/|$)/, ...ORG_DEPARTMENTS_RULE },
  { test: /^\/organisation\/designations(?:\/|$)/, ...ORG_DESIGNATIONS_RULE },
  { test: /^\/organisation\/job-grades(?:\/|$)/, ...ORG_JOB_GRADES_RULE },
  { test: /^\/organisation\/work-calendars(?:\/|$)/, ...ORG_WORK_CALENDARS_RULE },
  { test: /^\/organisation\/shifts(?:\/|$)/, ...ORG_SHIFTS_RULE },
  { test: /^\/organisation\/(?:holidays|holiday-calendars)(?:\/|$)/, ...ORG_HOLIDAYS_RULE },
  { test: /^\/organisation\/leave-settings(?:\/|$)/, ...ORG_LEAVE_SETTINGS_RULE },
  { test: /^\/organisation\/cost-centers(?:\/|$)/, ...ORG_COST_CENTERS_RULE },
  { test: /^\/organisation\/financial-years(?:\/|$)/, ...ORG_FINANCIAL_YEARS_RULE },
  { test: /^\/organisation\/?$/, ...COMPANY_PROFILE_RULE },
  { test: /^\/organisation(?:\/|$)/, menu: 'ORGANISATION' },
  { test: /^\/attendance(?:\/|$)/, menu: 'ATTENDANCE' },
  { test: /^\/(?:projects|tasks)(?:\/|$)/, menu: 'PROJECTS' },
  { test: /^\/leave(?:\/|$)/, menu: 'LEAVE_MGMT' },
  { test: /^\/payslip(?:\/|$)/, menu: 'PAYSLIP' },
  { test: /^\/epfo(?:\/|$)/, menu: 'EPFO' },
  { test: /^\/mis(?:\/|$)/, menu: 'MIS' },
  { test: /^\/assets(?:\/|$)/, menu: 'ASSETS' },
  { test: /^\/reimbursements?(?:\/|$)/, menu: 'REIMBURSEMENT' },
];

/** Decide whether a pathname may render for this access context. */
export const getRouteAccess = (pathname, access) => {
  const path = pathname || '/';
  // The index route immediately redirects to /dashboard, which is checked next.
  if (path === '/' || path === '') return { allowed: true, rule: {} };
  // Platform identities are confined to the platform workspace. Every tenant
  // route is denied even when the platform role carries wildcard permissions.
  if (access?.isPlatform) {
    const isPlatformPath = /^\/platform(?:\/|$)/.test(path);
    return {
      allowed: isPlatformPath,
      rule: isPlatformPath ? { platformOnly: true } : { tenantOnly: true },
    };
  }
  const rule = ROUTE_RULES.find((r) => r.test.test(path));
  if (!rule) return { allowed: true, rule: {} };
  return { allowed: isRuleAllowed(access, rule), rule };
};

/** Ordered fallback paths used when a user requests a forbidden URL. */
export const LANDING_CANDIDATES = [
  { path: '/dashboard', menu: 'DASHBOARD' },
  { path: '/attendance', menu: 'ATTENDANCE' },
  { path: '/projects', menu: 'PROJECTS' },
  { path: '/hr-onboarding', ...ONBOARDING_RULE },
  { path: '/onboarding', ...ONBOARDING_RULE },
  { path: '/leave', menu: 'LEAVE_MGMT' },
  { path: '/payslip', menu: 'PAYSLIP' },
  { path: '/epfo', menu: 'EPFO' },
  { path: '/mis', menu: 'MIS' },
  { path: '/assets', menu: 'ASSETS' },
  { path: '/reimbursement', menu: 'REIMBURSEMENT' },
  { path: '/roles', ...ROLE_MANAGEMENT_RULE },
  { path: '/password-governance', ...PASSWORD_GOVERNANCE_RULE },
  { path: '/organisation', ...COMPANY_PROFILE_RULE },
  { path: '/organisation/departments', menu: 'ORGANISATION' },
  { path: '/approval-workflows', ...APPROVAL_RULE },
  { path: '/lifecycle', ...LIFECYCLE_RULE },
  { path: '/audit-logs', adminOnly: true },
  { path: '/settings/organization', ...SETTINGS_RULE },
  { path: '/platform', platformOnly: true },
];

export const getFirstAccessiblePath = (access) => {
  if (access?.isPlatform) return '/platform';
  const candidate = LANDING_CANDIDATES.find((item) =>
    isRuleAllowed(access, item)
  );
  return candidate?.path || null;
};

// Sidebar / top-nav item rules keyed by pathname (query strings stripped).
const NAV_RULES = {
  '/dashboard': { menu: 'DASHBOARD' },
  '/people/teams': { anyPermissions: ['team.view'] },
  '/people/hierarchy': { anyPermissions: ['people.hierarchy.view', 'reportingHierarchy.view'] },
  '/organisation': COMPANY_PROFILE_RULE,
  '/organisation/branches': BRANCHES_RULE,
  '/branches': BRANCHES_RULE,
  '/organisation/departments': ORG_DEPARTMENTS_RULE,
  '/organisation/designations': ORG_DESIGNATIONS_RULE,
  '/organisation/job-grades': ORG_JOB_GRADES_RULE,
  '/organisation/work-calendars': ORG_WORK_CALENDARS_RULE,
  '/organisation/shifts': ORG_SHIFTS_RULE,
  '/organisation/holidays': ORG_HOLIDAYS_RULE,
  '/organisation/holiday-calendars': ORG_HOLIDAYS_RULE,
  '/organisation/leave-settings': ORG_LEAVE_SETTINGS_RULE,
  '/organisation/cost-centers': ORG_COST_CENTERS_RULE,
  '/organisation/financial-years': ORG_FINANCIAL_YEARS_RULE,
  '/hr-onboarding': ONBOARDING_RULE,
  '/onboarding': ONBOARDING_RULE,
  '/people': { anyPermissions: ['people.members.view', 'user.read', 'onboarding.read'] },
  '/roles': ROLE_MANAGEMENT_RULE,
  '/password-governance': PASSWORD_GOVERNANCE_RULE,
  '/attendance': { menu: 'ATTENDANCE' },
  '/attendance?tab=overview': {
    anyPermissions: ['attendance.overview.view', 'attendance.analytics', 'attendance.read.all', 'attendance.read.team'],
  },
  '/attendance?tab=daily': {
    anyPermissions: ['attendance.logs.view', 'attendance.daily.view', 'attendance.read.all', 'attendance.read.team'],
  },
  '/attendance?tab=logs': {
    anyPermissions: ['attendance.logs.view', 'attendance.daily.view', 'attendance.read.all', 'attendance.read.team'],
  },
  '/attendance?tab=my-today': {
    anyPermissions: ['attendance.read.own', 'attendance.self.view'],
  },
  '/attendance?tab=my-attendance': {
    anyPermissions: ['attendance.read.own', 'attendance.self.view'],
  },
  '/attendance?tab=regularization': {
    anyPermissions: ['attendance.read.own', 'attendance.regularize.apply', 'attendance.modify'],
  },
  '/attendance?tab=overtime': {
    anyPermissions: ['attendance.read.team', 'attendance.overtime.view', 'attendance.read.own'],
  },
  '/attendance?tab=holiday_list': {
    anyPermissions: ['attendance.holiday_list.view', 'holiday.view', 'attendance.read.own', 'attendance.read.team', 'attendance.read.all'],
  },
  '/attendance?tab=optional-holidays': {
    anyPermissions: ['attendance.holiday_list.view', 'holiday.view', 'attendance.read.own', 'attendance.read.team', 'attendance.read.all'],
  },
  '/leave': { menu: 'LEAVE_MGMT' },
  '/projects': { menu: 'PROJECTS' },
  '/tasks': { menu: 'PROJECTS' },
  '/payslip': { menu: 'PAYSLIP' },
  '/epfo': { menu: 'EPFO' },
  '/mis': { menu: 'MIS' },
  '/assets': { menu: 'ASSETS' },
  '/reimbursement': { menu: 'REIMBURSEMENT' },
  '/reimbursement?tab=advances': {
    anyPermissions: ['finance.advances.view', 'finance.advances.create', 'finance.advances.update'],
    fallbackMenu: 'REIMBURSEMENT',
  },
  '/approval-workflows': APPROVAL_RULE,
  '/audit-logs': { adminOnly: true },
  '/lifecycle': LIFECYCLE_RULE,
  '/settings': SETTINGS_RULE,
  '/platform': { platformOnly: true },
  '/platform/organizations': { platformOnly: true },
  '/platform/plans': { platformOnly: true },
  '/platform/audit-logs': { platformOnly: true },
};

export const getNavItemRule = (path = '') => {
  const fullNormalized = String(path).trim().replace(/\/(?=\?|$)/, '');
  if (NAV_RULES[fullNormalized]) return NAV_RULES[fullNormalized];
  const base = fullNormalized.split('?')[0].replace(/\/$/, '');
  if (NAV_RULES[base]) return NAV_RULES[base];
  const match = Object.keys(NAV_RULES)
    .filter((prefix) => !prefix.includes('?'))
    .sort((a, b) => b.length - a.length)
    .find((prefix) => base.startsWith(`${prefix}/`));
  return match ? NAV_RULES[match] : {};
};

export const canSeeNavItem = (access, item = {}) => {
  if (!access?.user) return false;
  // Platform identities never see tenant navigation, regardless of wildcard
  // permissions inherited from their platform role.
  if (access.isPlatform && !String(item.path || '').startsWith('/platform')) return false;
  if (item.isPlatformOnly) return Boolean(access.isPlatform);
  if (item.explicitRule) return isRuleAllowed(access, item.explicitRule);
  return isRuleAllowed(access, getNavItemRule(item.path));
};

export const ATTENDANCE_TAB_RULES = {
  overview: {
    anyPermissions: ['attendance.overview.view', 'attendance.analytics', 'attendance.read.all', 'attendance.read.team'],
  },
  daily: {
    anyPermissions: ['attendance.logs.view', 'attendance.daily.view', 'attendance.read.all', 'attendance.read.team'],
  },
  logs: {
    anyPermissions: ['attendance.logs.view', 'attendance.daily.view', 'attendance.read.all', 'attendance.read.team'],
  },
  exceptions: { permission: 'attendance.read.team' },
  regularization: {
    anyPermissions: ['attendance.read.own', 'attendance.regularize.apply', 'attendance.modify'],
  },
  overtime: {
    anyPermissions: ['attendance.read.team', 'attendance.overtime.view', 'attendance.read.own'],
  },
  audit: { permission: 'attendance.audit' },
  'optional-holidays': {
    anyPermissions: ['attendance.holiday_list.view', 'holiday.view', 'attendance.read.own'],
  },
  holiday_list: {
    anyPermissions: ['attendance.holiday_list.view', 'holiday.view', 'attendance.read.own', 'attendance.read.team', 'attendance.read.all'],
  },
  'my-today': { anyPermissions: ['attendance.read.own', 'attendance.self.view'] },
  'my-attendance': { anyPermissions: ['attendance.read.own', 'attendance.self.view'] },
  'my-calendar': { anyPermissions: ['attendance.read.own', 'attendance.self.view'] },
  'my-history': { anyPermissions: ['attendance.read.own', 'attendance.self.view'] },
  'my-team': { permission: 'attendance.read.team' },
};

export const canSeeAttendanceTab = (access, tabKey = 'overview') => {
  if (!access?.user || !hasMenu(access, 'ATTENDANCE')) return false;
  const rule = ATTENDANCE_TAB_RULES[tabKey];
  // Unknown tabs default to hidden rather than silently exposing a page.
  return rule ? isRuleAllowed(access, rule) : false;
};

// Section-level visibility for the sidebar and top navbar. A section is shown
// only when at least one of its navigation items is visible.
export const SECTION_NAV_ITEMS = {
  platform: ['/platform', '/platform/organizations', '/platform/plans', '/platform/audit-logs'],
  home: ['/dashboard', '/attendance', '/leave', '/projects'],
  dashboard: ['/dashboard'],
  organization: [
    '/organisation',
    '/organisation/branches',
    '/organisation/departments',
    '/organisation/designations',
    '/organisation/job-grades',
    '/organisation/work-calendars',
    '/organisation/shifts',
    '/organisation/holidays',
    '/organisation/holiday-calendars',
    '/organisation/leave-settings',
    '/organisation/cost-centers',
    '/organisation/financial-years',
  ],
  people: [
    '/roles',
    '/hr-onboarding',
    '/onboarding',
    '/people',
    '/users',
    '/people/teams',
    '/people/hierarchy',
    '/password-governance',
    '/assets',
    '/lifecycle',
  ],
  attendance: [
    '/attendance?tab=overview',
    '/attendance?tab=daily',
    '/attendance?tab=my-attendance',
    '/attendance?tab=regularization',
    '/attendance?tab=overtime',
    '/leave',
    '/attendance?tab=holiday_list',
  ],
  time: [
    '/attendance?tab=overview',
    '/attendance?tab=daily',
    '/attendance?tab=my-attendance',
    '/attendance?tab=regularization',
    '/attendance?tab=overtime',
    '/leave',
    '/attendance?tab=holiday_list',
  ],
  projects: ['/projects', '/tasks'],
  project: ['/projects', '/tasks'],
  finance: ['/payslip', '/epfo', '/mis', '/reimbursement'],
  control: ['/approval-workflows', '/audit-logs', '/settings'],
};

export const canAccessPath = (access, path = '') => {
  if (!access?.user || !path) return false;
  const cleanPath = String(path).split('?')[0] || '/';
  return getRouteAccess(cleanPath, access).allowed && isRuleAllowed(access, getNavItemRule(path));
};

export const canSeeSection = (access, sectionKey, dynamicNav = null) => {
  if (!access?.user) return false;
  // Platform identities only operate the platform workspace. "control" stays
  // visible for backwards-compatible platform checks, but the sidebar/topbar
  // render the dedicated platform workspace for these users.
  if (access.isPlatform) return sectionKey === 'platform' || sectionKey === 'control';
  const paths = SECTION_NAV_ITEMS[sectionKey] || [];
  if (access.isOwner) return !paths.includes('/platform');
  if (sectionKey === 'control') {
    return (
      paths.some((path) => canAccessPath(access, path)) ||
      hasPermission(access, 'control.audit_logs.view') ||
      hasPermission(access, 'control.approval_workflows.view') ||
      hasPermission(access, 'control.settings.view')
    );
  }
  if (paths.some((path) => canAccessPath(access, path))) {
    return true;
  }
  if (
    Array.isArray(dynamicNav) &&
    dynamicNav.some(
      (d) =>
        String(d?.key || '').toLowerCase() === String(sectionKey).toLowerCase() &&
        (!Array.isArray(d.sections) ||
          d.sections.some((s) => Array.isArray(s.items) && s.items.length > 0))
    )
  ) {
    return true;
  }
  return false;
};

/** First accessible route inside a top-nav section (avoids dead links). */
export const getSectionLandingPath = (access, sectionKey) => {
  const paths = SECTION_NAV_ITEMS[sectionKey] || [];
  // Platform-only identities must not be routed into organization modules.
  if (access?.isPlatform && paths.includes('/platform')) return '/platform';
  return paths.find((path) => canAccessPath(access, path)) || null;
};

const accessRules = {
  buildAccessContext,
  getRouteAccess,
  getFirstAccessiblePath,
  getNavItemRule,
  canAccessPath,
  canSeeNavItem,
  canSeeAttendanceTab,
  canSeeSection,
  getSectionLandingPath,
};

export default accessRules;
