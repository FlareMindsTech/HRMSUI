import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  MdDashboard,
  MdAccessTime,
  MdWork,
  MdBusiness,
  MdDomain,
  MdGroups,
  MdEventNote,
  MdPayments,
  MdAdminPanelSettings,
  MdAccountTree,
  MdDevices,
  MdReceipt,
  MdAccountBalance,
  MdAssessment,
  MdSettings,
  MdDns,
  MdChevronLeft,
  MdBadge,
  MdPeople,
  MdPersonAdd,
  MdAttachMoney,
  MdRule,
  MdLocationOn,
  MdLayers,
  MdDateRange,
  MdSchedule,
  MdEvent,
  MdTune,
  MdLan,
  MdAssignmentInd,
  MdInsights,
  MdFactCheck,
  MdMoreTime,
  MdEventAvailable,
  MdChecklist,
  MdDescription,
  MdRequestQuote,
  MdApproval,
  MdHistory,
  MdVpnKey,
  MdExitToApp,
  MdHowToReg,
  MdManageAccounts,
} from 'react-icons/md';
import { useSelector } from 'react-redux';
import { selectAuthUser, selectAuthMenus, selectAuthPermissions } from '../../redux/slices/authSlice';
import { selectPipelineList, selectPipelineStatus } from '../../redux/slices/onboardingSlice';
import { resolveOnboardingStage } from '../../utils/onboardingStage';
import {
  buildAccessContext,
  canSeeNavItem,
  canSeeSection,
  canUseApprovalInbox,
  SECTION_NAV_ITEMS,
} from '../../config/accessRules';
import { useBranch } from '../../context/BranchContext';
import { SAAS_NAME, resolveMediaUrl } from '../../config/brand';
import { fetchPendingApprovalLeavesApi } from '../../Api/leave/leave';
import { getPendingApprovals } from '../../services/approvalWorkflowService';
import './Sidebar.css';

/* ==========================================================================
   NAVIGATION SCHEMA — High Fidelity, Clean Enterprise
   ========================================================================== */

const NAV_SECTIONS = {
  platform: {
    tag: 'PLATFORM',
    title: 'Platform',
    subtitle: 'SaaS organizations & tenant monitoring',
    icon: MdDns,
    theme: 'amber',
    groups: [
      {
        header: 'PLATFORM ADMINISTRATION',
        items: [
          { name: 'Overview', path: '/platform', icon: MdDashboard, exact: true },
          { name: 'Organizations', path: '/platform/organizations', icon: MdBusiness },
          { name: 'Plans & Pricing', path: '/platform/plans', icon: MdRequestQuote },
          { name: 'Audit Logs', path: '/platform/audit-logs', icon: MdHistory },
        ],
      },
    ],
  },
  home: {
    tag: 'DASHBOARD',
    title: 'Dashboard',
    subtitle: 'Workspace metrics & activity',
    icon: MdDashboard,
    theme: 'amber',
    groups: [
      {
        header: 'WORKSPACES',
        items: [
          { name: 'Dashboard Overview', path: '/dashboard', icon: MdDashboard, exact: true },
          { name: 'Daily Attendance', path: '/attendance', icon: MdAccessTime },
          { name: 'Projects & Tasks', path: '/projects', icon: MdWork },
          { name: 'My Account', path: '/my-account', icon: MdManageAccounts },
        ],
      },
    ],
  },
  organization: {
    tag: 'ORGANIZATION',
    title: 'Organization',
    subtitle: 'Company & branches, structure, policies and finance',
    icon: MdBusiness,
    theme: 'amber',
    groups: [
      {
        header: 'COMPANY & BRANCHES',
        items: [
          { name: 'Organisation', path: '/organisation', exact: true, icon: MdBusiness },
          { name: 'Locations & Branches', path: '/organisation/branches', icon: MdLocationOn, exact: true, badge: '0' },
        ],
      },
      {
        header: 'ORG STRUCTURE',
        items: [
          { name: 'Departments', path: '/organisation/departments', icon: MdAccountTree },
          { name: 'Designations', path: '/organisation/designations', icon: MdBadge },
          { name: 'Job Grades', path: '/organisation/job-grades', icon: MdLayers },
        ],
      },
      {
        header: 'POLICIES & SCHEDULES',
        items: [
          { name: 'Work Calendars', path: '/organisation/work-calendars', icon: MdDateRange },
          { name: 'Shifts', path: '/organisation/shifts', icon: MdSchedule },
          { name: 'Holiday Calendars', path: '/organisation/holidays', icon: MdEvent },
          { name: 'Leave Settings', path: '/organisation/leave-settings', icon: MdTune },
        ],
      },
      {
        header: 'FINANCE MASTERS',
        badge: 'Optional',
        items: [
          { name: 'Cost Centers', path: '/organisation/cost-centers', icon: MdAttachMoney },
          { name: 'Financial Years', path: '/organisation/financial-years', icon: MdAccountBalance },
        ],
      },
    ],
  },
  people: {
    tag: 'STAFF & ROLES',
    title: 'Staff & Roles',
    subtitle: 'Members, onboarding, teams & roles',
    icon: MdPeople,
    theme: 'amber',
    groups: [
      {
        header: 'WORKFORCE',
        items: [
          { name: 'Role Management', path: '/roles', icon: MdAdminPanelSettings },
          { name: 'Onboarding', path: '/hr-onboarding', icon: MdPersonAdd },
          { name: 'Members & Staff', path: '/people', icon: MdPeople },
          { name: 'Teams', path: '/people/teams', icon: MdGroups },
          { name: 'Reporting Hierarchy', path: '/people/hierarchy', icon: MdAccountTree },
          { name: 'Password Reset Governance', path: '/password-governance', icon: MdVpnKey },
        ],
      },
      {
        header: 'LIFECYCLE & ASSETS',
        items: [
          { name: 'Asset Management', path: '/assets', icon: MdDevices },
          { name: 'Lifecycle & Separation', path: '/lifecycle', icon: MdAssignmentInd },
        ],
      },
    ],
  },
  time: {
    tag: 'TIME & ATTENDANCE',
    title: 'Attendance',
    subtitle: 'Hours, roster and leave requests',
    icon: MdAccessTime,
    theme: 'amber',
    groups: [
      {
        header: 'TIME TRACKING',
        items: [
          { name: 'Attendance Overview', path: '/attendance?tab=overview', icon: MdInsights },
          { name: 'Daily Logs', path: '/attendance?tab=daily', icon: MdFactCheck },
          { name: 'My Attendance', path: '/attendance?tab=my-attendance', icon: MdAccessTime },
          { name: 'Regularization & Exceptions', path: '/attendance?tab=regularization', icon: MdRule },
          { name: 'Overtime', path: '/attendance?tab=overtime', icon: MdMoreTime },
        ],
        divider: true,
      },
      {
        header: 'LEAVE & HOLIDAYS',
        items: [
          { name: 'My Leave', path: '/leave', icon: MdEventAvailable },
          { name: 'Leave Approvals', path: '/leave/approvals', icon: MdApproval },
          { name: 'Leave Calendar', path: '/leave/calendar', icon: MdDateRange },
          { name: 'Company Leaves', path: '/leave/all', icon: MdGroups },
          { name: 'Holiday List', path: '/attendance?tab=holiday_list', icon: MdEventNote },
        ],
      },
      {
        header: 'RESIGNATION',
        items: [
          { name: 'My Resignation', path: '/my-resignation', icon: MdExitToApp },
          { name: 'Resignation Approvals', path: '/resignation-approvals', icon: MdHowToReg },
        ],
      },
    ],
  },
  project: {
    tag: 'PROJECTS & DELIVERY',
    title: 'Project',
    subtitle: 'Sprints, tasks and delivery',
    icon: MdWork,
    theme: 'amber',
    groups: [
      {
        header: 'DELIVERY',
        items: [
          { name: 'Projects Overview', path: '/projects', icon: MdWork, exact: true },
          { name: 'Tasks & Sprints', path: '/tasks', icon: MdChecklist },
        ],
      },
    ],
  },
  finance: {
    tag: 'FINANCE',
    title: 'Finance',
    subtitle: 'Payroll, claims and statutory',
    icon: MdReceipt,
    theme: 'amber',
    groups: [
      {
        header: 'PAYROLL & STATUTORY',
        items: [
          { name: 'Payslip', path: '/payslip', icon: MdReceipt },
          { name: 'EPFO', path: '/epfo', icon: MdAccountBalance },
          { name: 'Tax Declarations', path: '/payslip?tab=tax', icon: MdDescription },
        ],
      },
      {
        header: 'CLAIMS & REPORTS',
        items: [
          { name: 'Reimbursements', path: '/reimbursement', icon: MdRequestQuote },
          { name: 'Advance Requests', path: '/reimbursement?tab=advances', icon: MdPayments },
        ],
      },
      {
        header: 'REPORTS',
        items: [
          { name: 'MIS Reporting', path: '/mis', icon: MdAssessment },
        ],
      },
    ],
  },
  control: {
    tag: 'CONTROL',
    title: 'Control',
    subtitle: 'Approvals, audits and security',
    icon: MdAccountTree,
    theme: 'amber',
    groups: [
      {
        header: 'ACCESS & GOVERNANCE',
        items: [
          { name: 'Approval Workflows', path: '/approval-workflows', icon: MdApproval, badge: 14, badgeBrand: true },
          { name: 'Audit Logs', path: '/audit-logs', icon: MdHistory },
        ],
      },
      {
        header: 'SYSTEM',
        items: [
          { name: 'Settings', path: '/settings', icon: MdSettings },
          { name: 'Platform Admin', path: '/platform', icon: MdDns, isPlatformOnly: true },
        ],
      },
    ],
  },
};

const ROUTE_ICON_MAP = {
  '/dashboard': MdDashboard,
  '/organisation': MdBusiness,
  '/organisation/branches': MdLocationOn,
  '/organisation/departments': MdAccountTree,
  '/organisation/designations': MdBadge,
  '/organisation/job-grades': MdLayers,
  '/organisation/work-calendars': MdDateRange,
  '/organisation/shifts': MdSchedule,
  '/organisation/holidays': MdEvent,
  '/organisation/holiday-calendars': MdEvent,
  '/organisation/leave-settings': MdTune,
  '/organisation/cost-centers': MdAttachMoney,
  '/organisation/financial-years': MdAccountBalance,
  '/people': MdPeople,
  '/hr-onboarding': MdPersonAdd,
  '/onboarding': MdPersonAdd,
  '/users': MdPeople,
  '/password-governance': MdVpnKey,
  '/people/teams': MdGroups,
  '/people/hierarchy': MdAccountTree,
  '/organisation/teams': MdGroups,
  '/organisation/hierarchy': MdLan,
  '/assets': MdDevices,
  '/lifecycle': MdAssignmentInd,
  '/attendance': MdAccessTime,
  '/attendance?tab=overview': MdInsights,
  '/attendance?tab=daily': MdFactCheck,
  '/attendance?tab=logs': MdFactCheck,
  '/attendance?tab=my-today': MdAccessTime,
  '/attendance?tab=my-attendance': MdAccessTime,
  '/attendance?tab=regularization': MdRule,
  '/attendance?tab=overtime': MdMoreTime,
  '/leave': MdEventAvailable,
  '/leave/approvals': MdApproval,
  '/leave/calendar': MdDateRange,
  '/leave/all': MdGroups,
  '/attendance?tab=holiday_list': MdEventNote,
  '/my-resignation': MdExitToApp,
  '/my-account': MdManageAccounts,
  '/resignation-approvals': MdHowToReg,
  '/projects': MdWork,
  '/projects/tasks': MdChecklist,
  '/tasks': MdChecklist,
  '/payslip': MdReceipt,
  '/epfo': MdAccountBalance,
  '/payslip?tab=tax': MdDescription,
  '/reimbursement': MdRequestQuote,
  '/reimbursement?tab=advances': MdPayments,
  '/mis': MdAssessment,
  '/roles': MdAdminPanelSettings,
  '/approval-workflows': MdApproval,
  '/audit-logs': MdHistory,
  '/settings': MdSettings,
  '/platform': MdDashboard,
  '/platform/organizations': MdBusiness,
  '/platform/plans': MdRequestQuote,
  '/platform/audit-logs': MdHistory,
};

const TAB_KEY_ICON_MAP = {
  overview: MdDomain,
  members: MdPeople,
  departments: MdAccountTree,
  teams: MdGroups,
  reporting: MdLan,
  locations: MdLocationOn,
  'work-calendars': MdDateRange,
  shifts: MdSchedule,
  holidays: MdEvent,
  'leave-settings': MdTune,
  'job-grades': MdLayers,
  'cost-centers': MdAttachMoney,
  'financial-years': MdAccountBalance,
  settings: MdSettings,
};

const getItemIconComponent = (item) => {
  if (!item) return MdDashboard;
  if (item.tabKey && TAB_KEY_ICON_MAP[item.tabKey]) {
    return TAB_KEY_ICON_MAP[item.tabKey];
  }
  const routeKey = String(item.path || '').trim();
  if (ROUTE_ICON_MAP[routeKey]) {
    return ROUTE_ICON_MAP[routeKey];
  }
  return item.icon || MdDashboard;
};

// Helper: map path to top nav section
// Domain priority: people > organization > attendance > projects > finance > control > dashboard
const getSectionFromPath = (pathname) => {
  // 0. platform: dedicated SaaS monitoring workspace
  if (pathname === '/platform' || pathname.startsWith('/platform/')) return 'platform';
  // 1. people (Staff & Roles): /hr-onboarding, /onboarding, /people, /people/teams, /people/hierarchy, /users, /roles, /password-governance, /organisation/teams, /organisation/hierarchy, /assets, /lifecycle
  if (pathname === '/people' || pathname.startsWith('/people/') || pathname === '/hr-onboarding' || pathname.startsWith('/hr-onboarding/') || pathname === '/onboarding' || pathname.startsWith('/onboarding/') || pathname === '/users' || pathname === '/roles' || pathname.startsWith('/roles/') || pathname === '/password-governance' || pathname.startsWith('/password-governance/') || pathname.startsWith('/organisation/teams') || pathname.startsWith('/organisation/hierarchy') || pathname === '/assets' || pathname === '/lifecycle') return 'people';
  // 2. organization: /organisation (and /organisation/branches, /organisation/departments, etc.)
  if (pathname === '/organisation' || pathname.startsWith('/organisation/branches') || pathname.startsWith('/organisation/departments') || pathname.startsWith('/organisation/designations') || pathname.startsWith('/organisation/job-grades') || pathname.startsWith('/organisation/work-calendars') || pathname.startsWith('/organisation/shifts') || pathname.startsWith('/organisation/holidays') || pathname.startsWith('/organisation/holiday-calendars') || pathname.startsWith('/organisation/leave-settings') || pathname.startsWith('/organisation/cost-centers') || pathname.startsWith('/organisation/financial-years')) return 'organization';
  // 3. attendance: /attendance, /leave
  if (pathname === '/attendance' || pathname.startsWith('/leave') || pathname === '/my-resignation' || pathname === '/resignation-approvals') return 'time';
  // 4. projects: /projects, /tasks
  if (pathname.startsWith('/projects') || pathname === '/tasks') return 'project';
  // 5. finance: /payslip, /epfo, /mis, /reimbursement, /finance
  if (['/payslip', '/epfo', '/mis', '/reimbursement', '/finance'].some((p) => pathname.startsWith(p))) return 'finance';
  // 6. control: /approval-workflows, /audit-logs, /settings, /control
  if (['/approval-workflows', '/audit-logs', '/settings', '/control'].some((p) => pathname.startsWith(p))) return 'control';
  // 7. dashboard
  if (pathname === '/dashboard' || pathname === '/') return 'home';
  return 'home';
};

export default function Sidebar({
  isHovered = false,
  isPinned = false,
  isMobileOpen = false,
  onClose,
}) {
  const location = useLocation();
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const pipelineList = useSelector(selectPipelineList);
  const pipelineStatus = useSelector(selectPipelineStatus);
  const access = useMemo(() => buildAccessContext(user, menus, permissions), [user, menus, permissions]);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);
  const [pendingResignationCount, setPendingResignationCount] = useState(0);

  const openOnboardingCount = useMemo(() => {
    if (pipelineStatus !== 'succeeded' || !Array.isArray(pipelineList)) return 0;
    return pipelineList.reduce((count, item) => {
      const emp = item?.employeeId && typeof item.employeeId === 'object' ? item.employeeId : {};
      const stage = resolveOnboardingStage({
        status: item?.status,
        lifecycleStatus: emp?.lifecycleStatus,
        mandatorySectionsPassed:
          typeof item?.mandatorySectionsPassed === 'boolean'
            ? item.mandatorySectionsPassed
            : undefined,
        mandatoryValidCount: item?.mandatoryValidCount ?? 0,
        mandatoryTotalCount: item?.mandatoryTotalCount ?? 0,
        validationPassed: Boolean(item?.validationPassed),
        checklistCompletedCount: item?.checklistCompletedCount ?? 0,
        checklistTotalCount: item?.checklistTotalCount ?? 0,
        requireHrChecklistBeforeComplete: item?.requireHrChecklistBeforeComplete !== false,
        hasLogin: Boolean(item?.hasLogin ?? emp?.hasLoginAccess),
        isFastTrack: Boolean(item?.isFastTrack ?? emp?.isFastTrack),
      });
      return stage.stageKey !== 'COMPLETED' ? count + 1 : count;
    }, 0);
  }, [pipelineList, pipelineStatus]);

  useEffect(() => {
    const canViewPending =
      access.isOwner ||
      access.isPlatform ||
      permissions.some((permission) =>
        ['leave.approve', 'leave.reject'].includes(String(permission).toLowerCase())
      );
    if (!canViewPending) {
      setPendingLeaveCount(0);
      return undefined;
    }

    let active = true;
    fetchPendingApprovalLeavesApi()
      .then((response) => {
        if (active) setPendingLeaveCount(Array.isArray(response?.data) ? response.data.length : 0);
      })
      .catch((error) => {
        console.warn('Could not load pending leave count:', error.message);
      });

    return () => {
      active = false;
    };
  }, [access.isOwner, access.isPlatform, permissions, user?.id]);

  // Pending resignation decisions routed to this person (badge on the menu).
  const canApproveResignations = canUseApprovalInbox(access) && !access.isPlatform;
  useEffect(() => {
    if (!canApproveResignations) {
      setPendingResignationCount(0);
      return undefined;
    }
    let active = true;
    const load = () =>
      getPendingApprovals()
        .then((response) => {
          const list = Array.isArray(response?.data) ? response.data : response?.data?.data || [];
          const count = list.filter((r) => String(r?.module || '').toUpperCase() === 'RESIGNATION').length;
          if (active) setPendingResignationCount(count);
        })
        .catch(() => {});
    load();
    window.addEventListener('teamhub:approvals-updated', load);
    return () => {
      active = false;
      window.removeEventListener('teamhub:approvals-updated', load);
    };
  }, [canApproveResignations, user?.id, location.pathname]);

  // Active top-nav section
  const [activeSection, setActiveSection] = useState(() => getSectionFromPath(location.pathname));

  const isExpanded = isHovered || isPinned || isMobileOpen;

  // Track route changes
  useEffect(() => {
    setActiveSection(getSectionFromPath(location.pathname));
  }, [location.pathname]);

  // Listen for top nav explicit section click events
  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.section) setActiveSection(e.detail.section);
    };
    window.addEventListener('teamhub:nav-section', handler);
    return () => window.removeEventListener('teamhub:nav-section', handler);
  }, []);

  const { branches, organization: activeOrganization } = useBranch();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const branchId = searchParams.get('branchId');
  const isBranchActive = location.pathname.startsWith('/organisation/branches') && Boolean(branchId);
  const currentBranch = useMemo(() => {
    if (!branchId || !Array.isArray(branches)) return null;
    return branches.find((b) => String(b._id || b.id) === String(branchId)) || null;
  }, [branches, branchId]);
  const branchName = currentBranch?.branchName || 'Branch Hub';

  const branchSection = useMemo(() => {
    if (!branchId) return null;
    return {
      tag: 'BRANCH WORKSPACE',
      title: branchName,
      subtitle: currentBranch?.branchCode ? `Branch Code: ${currentBranch.branchCode}` : 'Facility & local operations',
      icon: MdDomain,
      theme: 'amber',
      backLink: { label: 'Back to All Branches', path: '/organisation/branches' },
      groups: [
        {
          header: 'BRANCH OVERVIEW',
          items: [
            {
              name: 'Branch Overview',
              path: `/organisation/branches?branchId=${branchId}`,
              tabKey: 'overview',
              icon: MdDomain,
            },
            {
              name: 'Branch Members & Staff',
              path: `/organisation/branches?branchId=${branchId}&tab=members`,
              tabKey: 'members',
              icon: MdPeople,
            },
            {
              name: 'Departments',
              path: `/organisation/branches?branchId=${branchId}&tab=departments`,
              tabKey: 'departments',
              icon: MdAccountTree,
            },
            {
              name: 'Teams',
              path: `/organisation/branches?branchId=${branchId}&tab=teams`,
              tabKey: 'teams',
              icon: MdGroups,
            },
            {
              name: 'Reporting Hierarchy',
              path: `/organisation/branches?branchId=${branchId}&tab=reporting`,
              tabKey: 'reporting',
              icon: MdLan,
            },
            {
              name: 'Locations',
              path: `/organisation/branches?branchId=${branchId}&tab=locations`,
              tabKey: 'locations',
              icon: MdLocationOn,
            },
            {
              name: 'Work Calendar',
              path: `/organisation/branches?branchId=${branchId}&tab=work-calendars`,
              tabKey: 'work-calendars',
              icon: MdDateRange,
            },
            {
              name: 'Shifts',
              path: `/organisation/branches?branchId=${branchId}&tab=shifts`,
              tabKey: 'shifts',
              icon: MdSchedule,
            },
            {
              name: 'Holiday Calendars',
              path: `/organisation/branches?branchId=${branchId}&tab=holidays`,
              tabKey: 'holidays',
              icon: MdEvent,
            },
            {
              name: 'Leave Settings',
              path: `/organisation/branches?branchId=${branchId}&tab=leave-settings`,
              tabKey: 'leave-settings',
              icon: MdTune,
            },
            {
              name: 'Job Grades',
              path: `/organisation/branches?branchId=${branchId}&tab=job-grades`,
              tabKey: 'job-grades',
              icon: MdLayers,
            },
            {
              name: 'Cost Centers',
              path: `/organisation/branches?branchId=${branchId}&tab=cost-centers`,
              tabKey: 'cost-centers',
              icon: MdAttachMoney,
            },
            {
              name: 'Financial Years',
              path: `/organisation/branches?branchId=${branchId}&tab=financial-years`,
              tabKey: 'financial-years',
              icon: MdAccountBalance,
            },
            {
              name: 'Branch Settings',
              path: `/organisation/branches?branchId=${branchId}&tab=settings`,
              tabKey: 'settings',
              icon: MdSettings,
            },
          ],
        },
        ...(Array.isArray(branches) && branches.length > 1
          ? [
              {
                header: 'BRANCHES',
                items: [
                  {
                    name: 'Switch Branch',
                    path: '/organisation/branches',
                    icon: MdLocationOn,
                  },
                ],
              },
            ]
          : []),
      ],
    };
  }, [branchId, branchName, currentBranch, branches]);

  const effectiveSection = access.isPlatform
    ? 'platform'
    : canSeeSection(access, activeSection)
    ? activeSection
    : Object.keys(SECTION_NAV_ITEMS).find((key) => canSeeSection(access, key)) || 'home';
  const currentSection =
    isBranchActive && canSeeNavItem(access, { path: '/organisation' }) && branchSection
      ? branchSection
      : effectiveSection === 'platform'
      ? NAV_SECTIONS.platform
      : effectiveSection === 'people'
      ? NAV_SECTIONS.people
      : effectiveSection === 'organization'
      ? NAV_SECTIONS.organization
      : NAV_SECTIONS[effectiveSection] || NAV_SECTIONS.home;

  // Drop unauthorized items and any group that becomes empty.
  const visibleGroups = useMemo(() => {
    return (currentSection.groups || [])
      .map((group) => ({
        ...group,
        items: (group.items || []).filter((item) => {
          if (item.isPlatformOnly) return Boolean(access.isPlatform);
          return canSeeNavItem(access, item);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [currentSection, access]);

  const sidebarNavLinks = useMemo(() => {
    const links = [];
    visibleGroups.forEach((group) => {
      if (group.header) {
        links.push({
          name: group.header,
          badge: group.badge || null,
          isSectionHeader: true,
        });
      }
      group.items.forEach((item) => {
        if (item.path) {
          links.push({
            name: item.name,
            path: item.path,
            icon: item.icon,
            exact: item.exact,
            tabKey: item.tabKey,
            isPlatformOnly: item.isPlatformOnly,
            badge:
              item.path === '/hr-onboarding' && openOnboardingCount > 0
                ? openOnboardingCount
                : item.path === '/leave/approvals' && pendingLeaveCount > 0
                  ? pendingLeaveCount
                : item.path === '/resignation-approvals' && pendingResignationCount > 0
                  ? pendingResignationCount
                : item.badge || null,
          });
        }
      });
    });
    return links;
  }, [visibleGroups, openOnboardingCount, pendingLeaveCount, pendingResignationCount]);

  const isLinkActive = (link) => {
    const [rawTargetPath, rawTargetSearch = ''] = String(link.path || '').split('?');
    const targetPath = rawTargetPath.replace(/\/+$/, '') || '/';
    const targetSearch = rawTargetSearch ? `?${rawTargetSearch}` : '';
    const currentPath = location.pathname.replace(/\/+$/, '') || '/';

    if (targetSearch) {
      if (currentPath !== targetPath) return false;
      if (location.search === targetSearch) return true;
      if (
        (targetSearch === '?tab=my-attendance' || targetSearch === '?tab=my-today') &&
        (location.search === '?tab=my-attendance' || location.search === '?tab=my-today')
      ) {
        return true;
      }
      if (
        (targetSearch === '?tab=daily' || targetSearch === '?tab=logs') &&
        (location.search === '?tab=daily' || location.search === '?tab=logs')
      ) {
        return true;
      }
      if (
        (targetSearch === '?tab=holiday_list' || targetSearch === '?tab=optional-holidays') &&
        (location.search === '?tab=holiday_list' || location.search === '?tab=optional-holidays')
      ) {
        return true;
      }
      if (targetSearch === '?tab=overview' && currentPath === '/attendance' && !location.search) {
        return true;
      }
      return false;
    }

    if (targetPath === '/people' && currentPath === '/users') return true;
    if (targetPath === '/hr-onboarding' && currentPath === '/onboarding') return true;
    if (
      (targetPath === '/tasks' || targetPath === '/projects/tasks') &&
      (currentPath === '/tasks' || currentPath === '/projects/tasks')
    ) {
      return true;
    }
    if ((targetPath === '/payslip' || targetPath === '/reimbursement') && location.search) {
      return false;
    }
    if (targetPath === '/organisation/holidays' && currentPath === '/organisation/holiday-calendars') {
      return true;
    }
    if (targetPath === '/organisation/branches' && branchId) {
      return false;
    }
    if (targetPath === '/settings' && currentPath.startsWith('/settings/')) {
      return true;
    }
    if (
      targetPath === '/platform/organizations' &&
      (currentPath === '/platform/organizations' ||
        currentPath.startsWith('/platform/organizations/'))
    ) {
      return true;
    }

    return currentPath === targetPath;
  };

  const activeLinkIndex = sidebarNavLinks.findIndex(
    (link) => !link.isSectionHeader && isLinkActive(link)
  );

  const orgDisplayName = access.isPlatform
    ? SAAS_NAME
    : activeOrganization?.displayName ||
      activeOrganization?.organizationName ||
      user?.organizationName ||
      'yasertech';
  const orgLogoSrc = resolveMediaUrl(
    activeOrganization?.logo ||
      activeOrganization?.logoUrl ||
      activeOrganization?.branding?.logo ||
      user?.organizationLogo ||
      user?.organization?.logo ||
      user?.organization?.logoUrl ||
      ''
  );
  const orgInitials =
    orgDisplayName
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'O';

  const [orgLogoError, setOrgLogoError] = useState(false);
  const [branchLogoError, setBranchLogoError] = useState(false);
  useEffect(() => {
    setOrgLogoError(false);
  }, [orgLogoSrc]);

  const assignedBranch = useMemo(() => {
    if (currentBranch) return currentBranch;
    const uBranchId =
      user?.branchId?._id || user?.branchId || user?.primaryBranchId?._id || user?.primaryBranchId;
    if (uBranchId && Array.isArray(branches) && branches.length > 0) {
      const match = branches.find((b) => String(b._id || b.id) === String(uBranchId));
      if (match) return match;
    }
    if (user?.branch && typeof user.branch === 'object') return user.branch;
    if (user?.branchId && typeof user.branchId === 'object') return user.branchId;
    if (!access.isOwner && Array.isArray(branches) && branches.length === 1) return branches[0];
    return null;
  }, [currentBranch, branches, user, access.isOwner]);

  const assignedBranchName = assignedBranch?.branchName || user?.branchName || '';
  const assignedBranchCode = assignedBranch?.branchCode || user?.branchCode || '';
  const isScopedBranchView = isBranchActive || (!access.isOwner && Boolean(assignedBranchName));
  const scopedBranchName = isBranchActive ? branchName : assignedBranchName;
  const scopedBranchCode = isBranchActive ? currentBranch?.branchCode || '' : assignedBranchCode;
  const scopedBranchLogoSrc = resolveMediaUrl(
    (isBranchActive ? currentBranch?.logo : assignedBranch?.logo) ||
      (!isBranchActive ? user?.branchLogo : '') ||
      ''
  );
  useEffect(() => {
    setBranchLogoError(false);
  }, [scopedBranchLogoSrc]);

  const sidebarSubtitle = access.isPlatform
    ? 'SaaS Platform Administration'
    : isScopedBranchView
    ? `${scopedBranchName}${scopedBranchCode ? ` · ${scopedBranchCode}` : ''}`
    : access.isOwner
    ? 'Org-Wide · All Branches'
    : 'HRMS Workspace';

  return (
    <nav className={`th-sidebar ${isExpanded ? 'is-expanded' : ''}`} aria-label="Main Navigation">
      {/* Stacked Workspace Header */}
      <div className="th-sb-header-block">
        <div className="th-sb-org-row" title={orgDisplayName}>
          <div className="th-sb-org-logo-wrap">
            {orgLogoSrc && !orgLogoError ? (
              <img
                src={orgLogoSrc}
                alt={`${orgDisplayName} logo`}
                className="th-sb-org-logo"
                onError={() => setOrgLogoError(true)}
              />
            ) : (
              <span className="th-sb-org-initials">{orgInitials}</span>
            )}
          </div>
          <div className="th-sb-brand-title">{orgDisplayName}</div>
        </div>
        <div className="th-sb-brand-subtitle" title={sidebarSubtitle}>
          {isScopedBranchView && (
            <span className="th-sb-branch-logo-wrap" aria-hidden="true">
              {scopedBranchLogoSrc && !branchLogoError ? (
                <img
                  src={scopedBranchLogoSrc}
                  alt=""
                  className="th-sb-branch-logo"
                  onError={() => setBranchLogoError(true)}
                />
              ) : (
                <MdAccountTree size={13} className="th-sb-branch-fallback-icon" />
              )}
            </span>
          )}
          <span className="th-sb-brand-subtitle-text">{sidebarSubtitle}</span>
        </div>
        {isBranchActive && currentSection.backLink && (
          <Link
            to={currentSection.backLink.path}
            className="th-sb-back-link"
            onClick={() => {
              if (isMobileOpen && onClose) onClose();
            }}
          >
            <MdChevronLeft size={14} />
            <span>{currentSection.backLink.label}</span>
          </Link>
        )}
      </div>

      <ul className="th-sidebar-nav">
        {sidebarNavLinks.map((link, index) => {
          if (link.isSectionHeader) {
            return (
              <li
                key={`section-${link.name}-${index}`}
                className="th-sb-section-label"
              >
                <span>{link.name}</span>
                {link.badge ? (
                  <span className="th-sb-section-badge">{link.badge}</span>
                ) : null}
              </li>
            );
          }

          const active = index === activeLinkIndex;
          const IconComponent = getItemIconComponent(link);

          return (
            <li key={link.path || `item-${index}`} className="th-sidebar-item">
              <Link
                to={link.path}
                className={`th-sb-link ${active ? 'is-active' : ''}`}
                title={!isExpanded ? link.name : undefined}
                onClick={() => {
                  if (isMobileOpen && onClose) onClose();
                }}
              >
                <span className="th-sb-link-icon" aria-hidden="true">
                  <IconComponent size={18} />
                </span>
                <span className="th-sb-link-text">{link.name}</span>
                {link.badge ? (
                  <span className="th-sb-link-badge">{link.badge}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
