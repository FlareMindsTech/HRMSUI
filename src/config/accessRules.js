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
  const isOwner = user?.isOwner === true;

  return {
    user,
    roleCode,
    priority: user?.priority,
    menus: menuCodes,
    permissions: perms,
    navigation: user?.navigation || null,
    isOwner,
    isPlatform:
      user?.scope === 'PLATFORM' ||
      user?.isPlatformAdmin === true,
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
  finance: { key: 'finance', label: 'Finance', title: 'Finance', path: '/payslip', matchPrefixes: ['/payslip', '/epfo', '/reimbursement', '/claim-approvals', '/mis', '/finance'] },
  control: { key: 'control', label: 'Control', title: 'Control', path: '/approval-workflows', matchPrefixes: ['/approval-workflows', '/audit-logs', '/announcements', '/settings', '/control', '/my-account'] },
};

export const hasPermission = (access, code) => {
  if (!access?.user) return false;
  if (access.isOwner) return true;
  if (!code) return true;
  return (access.permissions || []).some((p) => permEquals(p, code));
};

/**
 * Identity-only part of self-service. Owner and platform identities never see
 * "my" views, even though the seed grants them every permission. Everyone else
 * is eligible, independent of whether they can punch (leave is its own module).
 */
export const isSelfServiceIdentity = (access) => {
  if (!access?.user) return false;
  const roleCode = normalizeRoleCode(access.user);
  return !(
    access.isOwner ||
    access.isPlatform ||
    roleCode === 'OWNER' ||
    roleCode === 'SAAS_SUPER_ADMIN'
  );
};

/** Can open the shared "My Approvals" inbox (Owner/platform always can). */
export const canUseApprovalInbox = (access) => {
  if (!access?.user) return false;
  if (access.isOwner || access.isPlatform) return true;
  return isRuleAllowed(access, MY_APPROVALS_RULE);
};

/**
 * Separation notifications link to /lifecycle for HR, the approving manager
 * and the employee alike. For someone who cannot open the HR lifecycle page,
 * this is the page they can use instead (or null: show "Access denied").
 */
export const lifecycleFallbackPath = (access) => {
  if (!access?.user || access.isPlatform) return null;
  if (canUseApprovalInbox(access)) return '/resignation-approvals';
  if (isSelfServiceIdentity(access)) return '/my-resignation';
  return null;
};

/** Self-punch is permission-based: identity eligibility AND a punch permission. */
export const canSelfPunch = (access) => {
  if (!isSelfServiceIdentity(access)) return false;
  const perms = Array.isArray(access.permissions) ? access.permissions : [];
  return perms.some((p) => permEquals(p, 'attendance.punch_in') || permEquals(p, 'attendance.punch_out'));
};

export const hasMenu = (access, code) => {
  if (!access?.user) return false;
  if (access.isOwner) return true;
  return Boolean(code) && (access.menus || []).includes(code);
};

/** Evaluate a rule object: { menu, permission, anyPermissions, platformOnly }. */
export const isRuleAllowed = (access, rule = {}) => {
  if (!access?.user) return false;
  if (rule.platformOnly && !access.isPlatform) return false;
  if (rule.selfService && !isSelfServiceIdentity(access)) return false;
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
// Same check the server uses for GET /organization/plan-usage.
const PLAN_BILLING_RULE = {
  anyPermissions: ['organizationSettings.view', 'organization.view', 'finance.mis.view'],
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
// Approvers act on requests routed to them (resignation, reimbursement, ...).
// Mirrors the server's approval queue guard; the server still checks routing.
// approval.read alone is not an approver: employees hold it to follow their
// own requests. Only decision permissions open the approver pages.
const MY_APPROVALS_RULE = {
  anyPermissions: [
    'approval.process',
    'leave.approve',
    'leave.reject',
  ],
};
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
  { test: /^\/(?:audit-logs|audit)(?:\/|$)/, permission: 'control.audit_logs.view' },
  { test: /^\/announcements(?:\/|$)/, permission: 'announcement.manage' },
  { test: /^\/settings(?:\/|$)/, ...SETTINGS_RULE },
  { test: /^\/(?:approval-workflows|approvals)(?:\/|$)/, ...APPROVAL_RULE },
  { test: /^\/(?:lifecycle|resignation|offboarding)(?:\/|$)/, ...LIFECYCLE_RULE },
  { test: /^\/(?:my-approvals|resignation-approvals)(?:\/|$)/, ...MY_APPROVALS_RULE },
  { test: /^\/my-resignation(?:\/|$)/, selfService: true },
  { test: /^\/people\/teams(?:\/|$)/, anyPermissions: ['team.view'] },
  { test: /^\/people\/hierarchy(?:\/|$)/, anyPermissions: ['people.hierarchy.view', 'reportingHierarchy.view'] },
  { test: /^\/people\/[^/]+(?:\/|$)/, anyPermissions: ['people.members.view', 'user.read', 'user.read_own', 'onboarding.read'] },
  { test: /^\/people\/?$/, anyPermissions: ['people.members.view', 'user.read', 'onboarding.read'] },
  { test: /^\/users(?:\/|$)/, anyPermissions: ['user.read', 'user.manage_roles'] },
  { test: /^\/roles\/create(?:\/|$)/, anyPermissions: ['role.create'] },
  { test: /^\/roles\/edit\/([^/]+)?(?:\/|$)/, anyPermissions: ['role.update'] },
  { test: /^\/roles(?:\/|$)/, ...ROLE_MANAGEMENT_RULE },
  { test: /^\/password-governance(?:\/|$)/, ...PASSWORD_GOVERNANCE_RULE },
  { test: /^\/dashboard(?:\/|$)/, permission: 'dashboard.overview.view' },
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
  { test: /^\/organisation(?:\/|$)/, anyPermissions: ['organization.view', 'branch.view', 'department.view', 'designation.view', 'jobGrade.view', 'costCenter.view', 'workCalendar.view', 'shift.view', 'holidayCalendar.view', 'holiday.view', 'financialYear.view', 'leave.policy.read', 'leave.policy.manage'] },
  { test: /^\/attendance(?:\/|$)/, anyPermissions: ['attendance.read.own', 'attendance.read.team', 'attendance.read.all', 'attendance.overview.view', 'attendance.analytics'] },
  { test: /^\/(?:projects|tasks)(?:\/|$)/, permission: 'project.read' },
  { test: /^\/leave\/approvals(?:\/|$)/, anyPermissions: ['leave.approve', 'leave.reject', 'leave.read.team'] },
  { test: /^\/leave\/calendar(?:\/|$)/, anyPermissions: ['leave.read.team', 'leave.read.all'] },
  { test: /^\/leave\/all(?:\/|$)/, permission: 'leave.read.all' },
  { test: /^\/leave\/?$/, anyPermissions: ['leave.read.own', 'leave.approve', 'leave.reject', 'leave.read.team', 'leave.read.all'] },
  { test: /^\/leave(?:\/|$)/, anyPermissions: [] },
  { test: /^\/payslip(?:\/|$)/, anyPermissions: ['finance.payslips.view', 'finance.payroll.manage', 'finance.payroll.view'] },
  { test: /^\/epfo(?:\/|$)/, anyPermissions: ['finance.epfo.view', 'finance.payroll.manage'] },
  { test: /^\/mis(?:\/|$)/, anyPermissions: ['finance.mis.view', 'finance.payroll.manage'] },
  { test: /^\/assets(?:\/|$)/, permission: 'asset.read' },
  { test: /^\/reimbursements?(?:\/|$)/, anyPermissions: ['reimbursement.read', 'reimbursement.submit', 'finance.reimbursements.view', 'finance.reimbursements.create'] },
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
  { path: '/dashboard', permission: 'dashboard.overview.view' },
  { path: '/attendance', anyPermissions: ['attendance.read.own', 'attendance.read.team', 'attendance.read.all', 'attendance.overview.view', 'attendance.analytics'] },
  { path: '/projects', permission: 'project.read' },
  { path: '/hr-onboarding', ...ONBOARDING_RULE },
  { path: '/onboarding', ...ONBOARDING_RULE },
  { path: '/leave', permission: 'leave.read.own' },
  { path: '/leave/approvals', anyPermissions: ['leave.approve', 'leave.reject'] },
  { path: '/leave/calendar', anyPermissions: ['leave.read.team', 'leave.read.all'] },
  { path: '/leave/all', permission: 'leave.read.all' },
  { path: '/payslip', anyPermissions: ['finance.payslips.view', 'finance.payroll.manage', 'finance.payroll.view'] },
  { path: '/epfo', anyPermissions: ['finance.epfo.view', 'finance.payroll.manage'] },
  { path: '/mis', anyPermissions: ['finance.mis.view', 'finance.payroll.manage'] },
  { path: '/assets', permission: 'asset.read' },
  { path: '/reimbursement', anyPermissions: ['reimbursement.read', 'reimbursement.submit', 'finance.reimbursements.view', 'finance.reimbursements.create'] },
  // Claims routed to a reporting manager (the server needs approval.process).
  { path: '/claim-approvals', permission: 'approval.process' },
  { path: '/roles', ...ROLE_MANAGEMENT_RULE },
  { path: '/password-governance', ...PASSWORD_GOVERNANCE_RULE },
  { path: '/organisation', ...COMPANY_PROFILE_RULE },
  { path: '/organisation/departments', anyPermissions: ['organization.departments.view', 'department.view', 'org.departments.view'] },
  { path: '/approval-workflows', ...APPROVAL_RULE },
  { path: '/lifecycle', ...LIFECYCLE_RULE },
  { path: '/audit-logs', permission: 'control.audit_logs.view' },
  { path: '/settings/organization', ...SETTINGS_RULE },
  { path: '/platform', platformOnly: true },
];

export const getFirstAccessiblePath = (access) => {
  if (access?.isPlatform) return '/platform';
  const navigation = access?.navigation;
  const navigationItems = Array.isArray(navigation)
    ? navigation
    : Array.isArray(navigation?.items)
      ? navigation.items
      : Object.values(navigation?.modules || {});
  const navigationPaths = navigationItems.flatMap((module) => [
    module?.defaultRoute,
    module?.path,
    ...(Array.isArray(module?.sections)
      ? module.sections.flatMap((section) =>
          (section?.items || []).map((item) => item?.route)
        )
      : []),
  ]).filter(Boolean).map((path) => String(path).split('?')[0]);
  const candidate = LANDING_CANDIDATES.find((item) =>
    isRuleAllowed(access, item) &&
    (navigationPaths.length === 0 || navigationPaths.includes(item.path))
  );
  return candidate?.path || null;
};

// "My" views are hidden only for Owner/platform identities. Viewing own
// attendance or leave is decided by read permissions, not by punch permission.
const SELF_SERVICE_NAV_PATHS = new Set([
  '/attendance?tab=my-attendance',
  '/attendance?tab=my-today',
  '/leave',
  '/my-resignation',
]);
const SELF_SERVICE_ATTENDANCE_TABS = new Set([
  'my-today',
  'my-attendance',
  'my-calendar',
  'my-history',
]);

// Sidebar / top-nav item rules keyed by pathname (query strings stripped).
const NAV_RULES = {
  '/dashboard': { permission: 'dashboard.overview.view' },
  '/people/teams': { anyPermissions: ['team.view'] },
  '/people/hierarchy': { anyPermissions: ['people.hierarchy.view', 'reportingHierarchy.view'] },
  '/organisation': COMPANY_PROFILE_RULE,
  '/organisation/subscription': PLAN_BILLING_RULE,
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
  '/attendance': { anyPermissions: ['attendance.read.own', 'attendance.read.team', 'attendance.read.all', 'attendance.overview.view', 'attendance.analytics'] },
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
  '/attendance?tab=devices': {
    anyPermissions: ['attendance.modify'],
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
  '/my-resignation': { selfService: true },
  // Every signed-in workspace user has their own account page.
  '/my-account': { anyUser: true },
  '/resignation-approvals': MY_APPROVALS_RULE,
  '/leave': { permission: 'leave.read.own' },
  '/leave/approvals': { anyPermissions: ['leave.approve', 'leave.reject', 'leave.read.team'] },
  '/leave/calendar': { anyPermissions: ['leave.read.team', 'leave.read.all'] },
  '/leave/all': { permission: 'leave.read.all' },
  '/projects': { permission: 'project.read' },
  '/tasks': { permission: 'project.read' },
  '/projects/sprints': { permission: 'project.read' },
  '/projects/daily-reports': { permission: 'project.read' },
  '/projects/timesheets': { permission: 'project.read' },
  '/projects/reports': { permission: 'project.read' },
  '/payslip': { anyPermissions: ['finance.payslips.view', 'finance.payroll.manage', 'finance.payroll.view'] },
  '/epfo': { anyPermissions: ['finance.epfo.view', 'finance.payroll.manage'] },
  '/mis': { anyPermissions: ['finance.mis.view', 'finance.payroll.manage'] },
  '/assets': { permission: 'asset.read' },
  '/reimbursement': { anyPermissions: ['reimbursement.read', 'reimbursement.submit', 'finance.reimbursements.view', 'finance.reimbursements.create'] },
  '/claim-approvals': { permission: 'approval.process' },
  '/reimbursement?tab=advances': {
    anyPermissions: ['finance.advances.view', 'finance.advances.create', 'finance.advances.update'],
    fallbackMenu: 'REIMBURSEMENT',
  },
  '/approval-workflows': APPROVAL_RULE,
  '/audit-logs': { permission: 'control.audit_logs.view' },
  '/announcements': { permission: 'announcement.manage' },
  '/lifecycle': LIFECYCLE_RULE,
  '/settings': SETTINGS_RULE,
  '/platform': { platformOnly: true },
  '/platform/organizations': { platformOnly: true },
  '/platform/plans': { platformOnly: true },
  '/platform/plan-requests': { platformOnly: true },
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
  if (!isSelfServiceIdentity(access) && SELF_SERVICE_NAV_PATHS.has(String(item.path || ''))) return false;
  if (item.path === '/leave/approvals') {
    return isRuleAllowed(access, {
      anyPermissions: ['leave.approve', 'leave.reject'],
    });
  }
  const rule = item.explicitRule || getNavItemRule(item.path);
  return Object.keys(rule).length > 0 && isRuleAllowed(access, rule);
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
  if (SELF_SERVICE_ATTENDANCE_TABS.has(tabKey) && !isSelfServiceIdentity(access)) return false;
  const rule = ATTENDANCE_TAB_RULES[tabKey];
  // Unknown tabs default to hidden rather than silently exposing a page.
  return rule ? isRuleAllowed(access, rule) : false;
};

// Section-level visibility for the sidebar and top navbar. A section is shown
// only when at least one of its navigation items is visible.
export const SECTION_NAV_ITEMS = {
  platform: ['/platform', '/platform/organizations', '/platform/plans', '/platform/plan-requests', '/platform/audit-logs'],
  home: ['/dashboard', '/attendance', '/projects'],
  dashboard: ['/dashboard'],
  organization: [
    '/organisation',
    '/organisation/branches',
    '/organisation/subscription',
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
  // The people list comes first: it is what people open "Staff & Roles" for.
  people: [
    '/people',
    '/users',
    '/hr-onboarding',
    '/onboarding',
    '/roles',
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
    '/leave/approvals',
    '/leave/calendar',
    '/leave/all',
    '/attendance?tab=holiday_list',
    '/my-resignation',
    '/resignation-approvals',
  ],
  time: [
    '/attendance?tab=overview',
    '/attendance?tab=daily',
    '/attendance?tab=my-attendance',
    '/attendance?tab=regularization',
    '/attendance?tab=overtime',
    '/leave',
    '/leave/approvals',
    '/leave/calendar',
    '/leave/all',
    '/attendance?tab=holiday_list',
  ],
  projects: ['/projects', '/tasks'],
  project: ['/projects', '/tasks'],
  finance: ['/payslip', '/epfo', '/mis', '/reimbursement', '/claim-approvals'],
  control: ['/approval-workflows', '/audit-logs', '/announcements', '/settings', '/my-account'],
};

export const canAccessPath = (access, path = '') => {
  if (!access?.user || !path) return false;
  const cleanPath = String(path).split('?')[0] || '/';
  const navRule = getNavItemRule(path);
  return (
    Object.keys(navRule).length > 0 &&
    getRouteAccess(cleanPath, access).allowed &&
    isRuleAllowed(access, navRule)
  );
};

export const canSeeSection = (access, sectionKey, dynamicNav = null) => {
  if (!access?.user) return false;
  if (access.isPlatform) return sectionKey === 'platform';
  const paths = SECTION_NAV_ITEMS[sectionKey] || [];
  if (access.isOwner) return !paths.includes('/platform');
  if (paths.some((path) => canAccessPath(access, path))) {
    return true;
  }
  if (
    Array.isArray(dynamicNav) &&
    dynamicNav.some(
      (d) =>
        String(d?.key || '').toLowerCase() === String(sectionKey).toLowerCase() &&
        Array.isArray(d.sections) &&
        d.sections.some((s) =>
          Array.isArray(s.items) &&
          s.items.some((item) => canAccessPath(access, item.route))
        )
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
  canSelfPunch,
  isSelfServiceIdentity,
  canUseApprovalInbox,
  lifecycleFallbackPath,
  canSeeNavItem,
  canSeeAttendanceTab,
  canSeeSection,
  getSectionLandingPath,
};

export default accessRules;
