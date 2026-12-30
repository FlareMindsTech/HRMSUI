import React, { useState, useEffect, useMemo, useCallback } from 'react';
import AnnouncementsCard from '../../Components/Announcements/AnnouncementsCard';
import PageShell from '../../Components/Common/PageShell';
import Button from '../../Components/Common/Button';
import { Container, Row, Col } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
  selectAuthNextAction,
  updateAuthUser,
  useHasMenu,
  useHasPermission,
} from '../../redux/slices/authSlice';
import { buildAccessContext, canSeeNavItem, canUseApprovalInbox } from '../../config/accessRules';
import { useBranch } from '../../context/BranchContext';
import {
  fetchTodayAttendance,
  fetchAttendanceByMonth,
  fetchTeamAttendanceToday,
} from '../../Api/Attendance/attendance';
import { fetchOnboardings } from '../../Api/Hr/hr';
import { fetchEmployeesDropdown } from '../../services/organizationService';
import SetupChecklist from '../../Components/Organisation/SetupChecklist';
import NoticePeriodCard from '../../Components/Common/NoticePeriodCard';
import { toast } from '../../Components/Common/StateToast';
import { useSelfPunch } from '../../hooks/useSelfPunch';
import WelcomeTourModal from '../../Components/Common/WelcomeTourModal';
import FastTrackAdminModal from '../../Components/Organisation/FastTrackAdminModal';
import AttendanceSetupModal from '../../Components/Organisation/AttendanceSetupModal';
import { markWelcomeTourSeen } from '../../services/rbacService';
import { fetchLeaveBalanceApi, fetchAllLeavesApi, fetchMyLeavesApi } from '../../Api/leave/leave';
import { getPendingApprovals } from '../../services/approvalWorkflowService';
import { getMyProjectsApi } from '../../Api/Project/project';
import {
  MdSearch,
  MdNotificationsNone,
  MdAdd,
  MdCheck,
  MdAccessTime,
  MdCalendarToday,
  MdPersonAdd,
  MdReceipt,
  MdSchedule,
  MdDescription,
  MdEventNote,
  MdArrowForward,
  MdCheckCircle,
  MdManageAccounts,
} from 'react-icons/md';
import './Dashboard.css';
import { buildDayTimeline } from '../../utils/dayTimeline';

/**
 * High-Fidelity Executive Dashboard (Strictly Real Data, Zero Dummy Data)
 * Connects directly to real attendance, approvals, employee onboardings, and leave balances.
 * Features role-aware views: Owner/Admin executive workforce monitoring vs Employee/HR self-service.
 */
function Dashboard() {
  const dispatch = useDispatch();
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const nextAction = useSelector(selectAuthNextAction);
  const hasMenu = useHasMenu();
  const hasPermission = useHasPermission();
  const canReadTeamAttendance =
    hasPermission('attendance.read.all') || hasPermission('attendance.read.team');
  const access = useMemo(
    () => buildAccessContext(user, menus, permissions),
    [user, menus, permissions]
  );
  const navigate = useNavigate();
  const { branches } = useBranch();

  // Real Data States (the self punch state comes from useSelfPunch)
  const [resolvedShift, setResolvedShift] = useState(null);
  const [myDayOff, setMyDayOff] = useState(null);
  const [teamAttendance, setTeamAttendance] = useState(null);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leaveBalances, setLeaveBalances] = useState(null);
  const [allLeaves, setAllLeaves] = useState([]);
  const [myWeekRecords, setMyWeekRecords] = useState([]);
  const [myProjects, setMyProjects] = useState([]);
  const [loadingRealData, setLoadingRealData] = useState(true);
  const [showWelcomeTour, setShowWelcomeTour] = useState(false);
  const [tourDismissedInSession, setTourDismissedInSession] = useState(false);
  const [savingTourSeen, setSavingTourSeen] = useState(false);
  const [showFastTrackModal, setShowFastTrackModal] = useState(false);
  const [showAttendanceSetupModal, setShowAttendanceSetupModal] = useState(false);

  const isOwnerUser =
    access.isOwner ||
    user?.isOwner === true ||
    String(user?.roleCode || '').toUpperCase() === 'OWNER' ||
    user?.priority === 1;

  const assignedBranch = useMemo(() => {
    const uBranchId =
      user?.branchId?._id || user?.branchId || user?.primaryBranchId?._id || user?.primaryBranchId;
    if (uBranchId && Array.isArray(branches) && branches.length > 0) {
      const match = branches.find((b) => String(b._id || b.id) === String(uBranchId));
      if (match) return match;
    }
    if (user?.branch && typeof user.branch === 'object') return user.branch;
    if (user?.branchId && typeof user.branchId === 'object') return user.branchId;
    if (!isOwnerUser && Array.isArray(branches) && branches.length === 1) return branches[0];
    return null;
  }, [branches, user, isOwnerUser]);

  const assignedBranchName = assignedBranch?.branchName || user?.branchName || '';
  const assignedBranchCode = assignedBranch?.branchCode || user?.branchCode || '';

  const employeeName = user
    ? (user.firstName || user.name?.split(' ')[0] || user.fullName?.split(' ')[0] || 'Admin')
    : 'Admin';

  const rawRole = (
    user?.roleCode ||
    user?.roleName ||
    user?.role?.roleCode ||
    user?.role?.name ||
    user?.role ||
    ''
  ).toUpperCase();
  const priority = user?.priority ?? user?.role?.priority ?? (rawRole === 'OWNER' ? 1 : 5);
  const isOwner = priority === 1 || rawRole === 'OWNER' || user?.isOwner === true;
  const isSystemAdmin = rawRole === 'SYSTEM_ADMIN' || rawRole === 'ADMIN';
  const isOwnerOrAdmin = isOwner || isSystemAdmin;

  // Capability-driven UI flags. These reuse the centralized auth selectors and
  // accessRules so the dashboard never exposes a control (or a card that links
  // to a module) the role cannot actually reach. Role names are only used to
  // select the overall layout, never to grant an action.
  // Self-punch is permission-based (Owner/platform always excluded). The same
  // hook drives the drawer and My Attendance card so all views share state.
  const {
    today: selfAttendance,
    status: selfPunchStatus,
    workingMinutes,
    canPunchIn,
    canPunchOut,
    message: punchMessage,
  } = useSelfPunch();
  const canPunch = canPunchIn || canPunchOut;
  // The owner does not mark attendance, so has no personal week to show.
  const canReadOwnAttendance = !isOwnerUser && hasPermission('attendance.read.own');
  // Approvers see what waits for them: admins via Approval Workflows, any
  // reporting manager (any role) via Leave / Resignation Approvals.
  const canOpenWorkflowAdmin = isOwnerOrAdmin ||
    canSeeNavItem(access, { path: '/approval-workflows' });
  const canViewApprovals = canOpenWorkflowAdmin || canUseApprovalInbox(access);
  const approvalLinkFor = (item) => {
    if (canOpenWorkflowAdmin) return '/approval-workflows';
    const module = String(item?.module || '').toUpperCase();
    if (module === 'RESIGNATION') return '/resignation-approvals';
    if (module === 'LEAVE') return '/leave/approvals';
    if (module === 'REIMBURSEMENT') return '/claim-approvals';
    return '/resignation-approvals';
  };
  // Anyone who works on projects (e.g. Project Manager) gets a "My projects"
  // card on the common dashboard instead of a separate project-only layout.
  const canReadProjects = !isOwnerOrAdmin && hasPermission('project.read');
  // Permission-first: the /leave route itself is gated on leave.read.own.
  const canViewLeave = isOwnerOrAdmin || hasMenu('LEAVE_MGMT') || hasPermission('leave.read.own');
  const canApplyLeave = !isOwnerOrAdmin && canViewLeave &&
    (hasPermission('leave.create.own') || hasPermission('leave.apply'));
  const canViewMembers = isOwnerOrAdmin || hasMenu('USER_MANAGEMENT');
  // Team-level cards (present today, on leave today, headcount) need team data;
  // a plain employee would only see their own record dressed up as a team.
  const canSeeTeamPresence = isOwnerOrAdmin || canReadTeamAttendance;
  const canSeeTeamLeave = isOwnerOrAdmin || hasPermission('leave.read.all') || hasPermission('leave.read.team');
  const canSeeHeadcount = isOwnerOrAdmin || hasPermission('user.read');
  const canReadOnboarding =
    isOwnerOrAdmin ||
    hasPermission('onboarding.read') ||
    hasPermission('people.onboarding.view');
  const canReadAllLeaves = isOwnerOrAdmin || hasPermission('leave.read.all');
  const canReadOwnLeaves =
    hasPermission('leave.read.own') || hasPermission('leave.create.own');
  const canAddEmployee = isOwnerOrAdmin || (canViewMembers &&
    (hasPermission('onboarding.create') || hasPermission('user.provision_account')));

  // Welcome tour eligibility: OWNER or ADMIN only, never during /setup or forced password change
  useEffect(() => {
    const canSeeTour =
      Boolean(user) &&
      (isOwner || rawRole === 'ADMIN' || rawRole === 'SYSTEM_ADMIN') &&
      !user?.mustChangePassword &&
      nextAction !== 'SETUP_ORGANIZATION';

    if (!canSeeTour) {
      setShowWelcomeTour(false);
      return;
    }

    try {
      if (sessionStorage.getItem('teamhub_open_welcome_tour') === '1') {
        sessionStorage.removeItem('teamhub_open_welcome_tour');
        setShowWelcomeTour(true);
        return;
      }
    } catch {
      // ignore storage failures
    }

    if (user?.hasSeenWelcomeTour === false && !tourDismissedInSession) {
      setShowWelcomeTour(true);
    }
  }, [user, isOwner, rawRole, nextAction, tourDismissedInSession]);

  useEffect(() => {
    const handleOpenTour = () => {
      const canSeeTour =
        Boolean(user) &&
        (isOwner || rawRole === 'ADMIN' || rawRole === 'SYSTEM_ADMIN') &&
        !user?.mustChangePassword &&
        nextAction !== 'SETUP_ORGANIZATION';
      if (!canSeeTour) return;
      try {
        sessionStorage.removeItem('teamhub_open_welcome_tour');
      } catch {
        // ignore storage failures
      }
      setShowWelcomeTour(true);
    };

    const handleOpenFastTrack = () => {
      if (isOwnerUser) {
        setShowFastTrackModal(true);
      }
    };

    const handleOpenAttendanceSetup = () => {
      setShowAttendanceSetupModal(true);
    };

    window.addEventListener('teamhub:open-welcome-tour', handleOpenTour);
    window.addEventListener('teamhub:open-fast-track', handleOpenFastTrack);
    window.addEventListener('teamhub:open-attendance-setup', handleOpenAttendanceSetup);
    return () => {
      window.removeEventListener('teamhub:open-welcome-tour', handleOpenTour);
      window.removeEventListener('teamhub:open-fast-track', handleOpenFastTrack);
      window.removeEventListener('teamhub:open-attendance-setup', handleOpenAttendanceSetup);
    };
  }, [user, isOwner, isOwnerUser, rawRole, nextAction]);

  const handleCompleteWelcomeTour = useCallback(async () => {
    setShowWelcomeTour(false);
    setTourDismissedInSession(true);
    if (user?.hasSeenWelcomeTour === true) return;
    setSavingTourSeen(true);
    dispatch(updateAuthUser({ hasSeenWelcomeTour: true }));
    try {
      await markWelcomeTourSeen();
    } catch {
      // Local state already updated so tour stays dismissed in current session
    } finally {
      setSavingTourSeen(false);
    }
  }, [dispatch, user?.hasSeenWelcomeTour]);

  // Live seconds clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [canReadTeamAttendance]);

  // Fetch real data on mount
  const loadAllRealData = useCallback(async () => {
    setLoadingRealData(true);
    try {
      // The sections below are independent, so they load in parallel
      // (they used to run one after another, about 10 seconds in total).
      const loadProjects = async () => {
        // 0. Projects assigned to this person (project.read only).
        if (!canReadProjects) return;
        const projectRes = await Promise.resolve(getMyProjectsApi()).catch(() => null);
        // apiFetch resolves to { ok, data }, and the project endpoint wraps
        // its records again as { success, data }. Accept both shapes.
        const list = Array.isArray(projectRes)
          ? projectRes
          : Array.isArray(projectRes?.data)
          ? projectRes.data
          : Array.isArray(projectRes?.data?.data)
          ? projectRes.data.data
          : [];
        setMyProjects(list);
      };

      const loadTodayShift = async () => {
        // 1. Shift for the "Your day" card. The punch state itself comes from
        // useSelfPunch so the drawer, dashboard and My Attendance stay in sync.
        const attRes = hasPermission('attendance.read.own') && typeof fetchTodayAttendance === 'function' ? await Promise.resolve(fetchTodayAttendance()).catch(() => null) : null;
        if (attRes) {
          setResolvedShift(attRes.shift || null);
          setMyDayOff(attRes.dayType || null);
        }
      };

      const loadMyWeek = async () => {
        // 1a. Own attendance for the "Your week" chart (this month and, early in
        // the month, the previous one).
        if (!(hasPermission('attendance.read.own') && typeof fetchAttendanceByMonth === 'function')) return;
        const now = new Date();
        const months = [[now.getMonth() + 1, now.getFullYear()]];
        if (now.getDate() < 8) {
          const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          months.push([prev.getMonth() + 1, prev.getFullYear()]);
        }
        const lists = await Promise.all(
          months.map(([m, y]) => Promise.resolve(fetchAttendanceByMonth(m, y)).catch(() => null))
        );
        setMyWeekRecords(lists.flatMap((r) => (Array.isArray(r?.data) ? r.data : Array.isArray(r) ? r : [])));
      };

      const loadTeamToday = async () => {
        // 1b. Real organization-wide team attendance for Owner & Admin roles
        if (!(canReadTeamAttendance && typeof fetchTeamAttendanceToday === 'function')) return;
        const teamRes = await Promise.resolve(fetchTeamAttendanceToday()).catch(() => null);
        if (teamRes) {
          const tData = teamRes.data || teamRes;
          setTeamAttendance(tData);
        }
      };

      const loadApprovals = async () => {
        // 2. Real pending approval workflows (only when role has approval workflow visibility)
        const approvalsRes =
          canViewApprovals && typeof getPendingApprovals === 'function'
            ? await Promise.resolve(getPendingApprovals()).catch(() => null)
            : null;
        if (approvalsRes) {
          const list = Array.isArray(approvalsRes)
            ? approvalsRes
            : Array.isArray(approvalsRes.data)
            ? approvalsRes.data
            : [];
          setPendingApprovals(list);
        }
      };

      const loadPeople = async () => {
        // 3. Real headcount: the active employee list (user.read), else onboardings.
        if (hasPermission('user.read')) {
          const people = await Promise.resolve(fetchEmployeesDropdown({ limit: 500 })).catch(() => null);
          if (Array.isArray(people)) {
            // The owner runs the company and is not counted as staff.
            setEmployees(people.filter((p) => p.isOwner !== true));
          }
          return;
        }
        const empRes =
          canReadOnboarding && typeof fetchOnboardings === 'function'
            ? await Promise.resolve(fetchOnboardings()).catch(() => null)
            : null;
        if (empRes) {
          const empList = Array.isArray(empRes)
            ? empRes
            : Array.isArray(empRes.data)
            ? empRes.data
            : [];
          setEmployees(empList);
        }
      };

      const loadBalances = async () => {
        // 4. Real leave balances
        const balRes =
          (canReadOwnLeaves || canViewLeave) && typeof fetchLeaveBalanceApi === 'function'
            ? await Promise.resolve(fetchLeaveBalanceApi()).catch(() => null)
            : null;
        if (balRes) {
          // /leave/balance returns { balances: [{ leaveType, balance }] }.
          const list = Array.isArray(balRes.data?.balances) ? balRes.data.balances : [];
          setLeaveBalances(list);
        }
      };

      const loadLeaves = async () => {
        // 5. Real leaves for leave count (all-org only when permitted; personal otherwise)
        let leavesRes = null;
        if (canReadAllLeaves && typeof fetchAllLeavesApi === 'function') {
          leavesRes = await Promise.resolve(fetchAllLeavesApi()).catch(() => null);
        }
        if (!leavesRes && (canReadOwnLeaves || canViewLeave) && typeof fetchMyLeavesApi === 'function') {
          leavesRes = await Promise.resolve(fetchMyLeavesApi()).catch(() => null);
        }
        if (leavesRes) {
          const lList = Array.isArray(leavesRes)
            ? leavesRes
            : Array.isArray(leavesRes.data)
            ? leavesRes.data
            : [];
          setAllLeaves(lList);
        }
      };

      await Promise.all(
        [loadProjects, loadTodayShift, loadMyWeek, loadTeamToday, loadApprovals, loadPeople, loadBalances, loadLeaves].map(
          (task) => task().catch((err) => console.warn('Dashboard section failed to load:', err))
        )
      );
    } catch (err) {
      console.warn('Real data loading notice:', err);
    } finally {
      setLoadingRealData(false);
    }
  }, [
    canReadProjects,
    canReadTeamAttendance,
    canViewApprovals,
    canReadOnboarding,
    canReadAllLeaves,
    canReadOwnLeaves,
    canViewLeave,
    hasPermission,
  ]);

  useEffect(() => {
    loadAllRealData();
  }, [loadAllRealData]);

  // A punch from the drawer or My Attendance refreshes this card's shift data.
  useEffect(() => {
    const onPunch = () => loadAllRealData();
    window.addEventListener('teamhub:attendance-updated', onPunch);
    return () => window.removeEventListener('teamhub:attendance-updated', onPunch);
  }, [loadAllRealData]);

  useEffect(() => {
    if (!punchMessage?.text) return;
    const kind = punchMessage.type === 'danger' || punchMessage.type === 'error'
      ? 'error'
      : punchMessage.type === 'warning'
        ? 'warning'
        : punchMessage.type === 'success'
          ? 'success'
          : 'info';
    toast[kind]('Attendance', punchMessage.text);
  }, [punchMessage]);

  // Date and Time Calculations
  const dayName = currentTime.toLocaleDateString('en-US', { weekday: 'long' });
  const dateNum = currentTime.getDate();
  const monthName = currentTime.toLocaleDateString('en-US', { month: 'long' });
  const currentHours = currentTime.getHours();
  const greeting = currentHours < 12 ? 'Good morning' : currentHours < 17 ? 'Good afternoon' : 'Good evening';

  // Calculate real elapsed working time today
  const effectivePunchIn = selfAttendance?.loginTime || selfAttendance?.punchIn || null;
  const isCheckedIn = selfPunchStatus === 'checked_in';
  const workedTimeStr = useMemo(() => {
    const minutes = Math.max(0, Math.round(workingMinutes || 0));
    return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
  }, [workingMinutes]);

  // "Your day" track follows the employee's shift (night shifts cross midnight);
  // 08:00-20:00 when no shift is assigned. Labels sit at their real positions.
  const dayTimeline = useMemo(
    () => buildDayTimeline({ shift: resolvedShift, punchIn: effectivePunchIn, now: currentTime }),
    [resolvedShift, effectivePunchIn, currentTime]
  );
  const timelinePercent = effectivePunchIn ? dayTimeline.percent : 0;

  const punchInFormatted = effectivePunchIn
    ? new Date(effectivePunchIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : 'Not In';
  const punchStatusLabel = isCheckedIn
    ? 'Checked In'
    : selfPunchStatus === 'checked_out'
    ? 'Checked Out'
    : myDayOff
    ? myDayOff.label
    : 'Not Clocked In';

  // Real total employees count (fallback to 1 for current active account)
  const totalEmployeesCount = Math.max(Array.isArray(employees) ? employees.length : 0, 1);

  // Present employees calculation:
  // For Owner / Admin: organization-wide present count from team attendance API if available
  // For Employee / HR: personal punch state
  const orgPresentCount =
    teamAttendance?.presentCount ??
    teamAttendance?.workingCount ??
    teamAttendance?.present ??
    teamAttendance?.working ??
    (isCheckedIn ? 1 : 0);
  const inTodayCount = isOwnerOrAdmin ? orgPresentCount : (isCheckedIn ? 1 : 0);
  const notInYetCount = Math.max(totalEmployeesCount - inTodayCount, 0);
  // Weekly off / holiday for the organization: not clocking in is expected.
  const orgDayOff = teamAttendance?.dayType || null;

  // Real leaves today
  const todayDateStr = currentTime.toISOString().split('T')[0];
  const leavesTodayCount = useMemo(() => {
    return (Array.isArray(allLeaves) ? allLeaves : []).filter((l) => {
      const s = l.startDate?.split('T')[0];
      const e = l.endDate?.split('T')[0];
      const st = String(l.status || '').toUpperCase();
      return st === 'APPROVED' && s && e && s <= todayDateStr && e >= todayDateStr;
    }).length;
  }, [allLeaves, todayDateStr]);

  // Real joiners this month
  const currentYearMonth = `${currentTime.getFullYear()}-${String(currentTime.getMonth() + 1).padStart(2, '0')}`;
  const newJoinersThisMonth = useMemo(() => {
    return (Array.isArray(employees) ? employees : []).filter((e) => {
      const d = e.joiningDate || e.dateOfJoining || e.createdAt;
      return d && String(d).startsWith(currentYearMonth);
    });
  }, [employees, currentYearMonth]);

  // Real department distribution for Headcount
  const departmentBreakdown = useMemo(() => {
    const counts = {};
    const empArr = Array.isArray(employees) ? employees : [];
    if (empArr.length === 0) {
      return [];
    }
    empArr.forEach((emp) => {
      const deptName =
        emp.department?.name ||
        emp.departmentName ||
        emp.department ||
        'No department';
      counts[deptName] = (counts[deptName] || 0) + 1;
    });
    const palette = [
      'var(--theme-sidebar-bg, #1E293B)',
      '#10B981',
      '#0EA5E9',
      '#6366F1',
      '#F59E0B',
      '#EC4899',
      '#8B5CF6',
    ];
    return Object.entries(counts)
      .sort(([aName, a], [bName, b]) =>
        aName === 'No department' ? 1 : bName === 'No department' ? -1 : b - a
      )
      .map(([name, count], idx) => ({
        name,
        count,
        color: name === 'No department' ? '#CBD5E1' : palette[idx % palette.length],
      }));
  }, [employees]);

  // Real leave balances: the first three paid leave types the employee holds.
  const realLeaveStats = useMemo(() => {
    const colors = ['var(--theme-sidebar-bg, #1E293B)', '#2563EB', '#D97706'];
    return (Array.isArray(leaveBalances) ? leaveBalances : [])
      .filter((row) => row?.leaveType && row.leaveType.isPaid !== false)
      .slice(0, 3)
      .map((row, idx) => {
        const allocated = Number(row.balance?.allocated || 0) + Number(row.balance?.carriedForward || 0) + Number(row.balance?.adjusted || 0);
        return {
          key: String(row.leaveType._id || row.leaveType.code || idx),
          label: String(row.leaveType.name || row.leaveType.code || 'Leave').replace(/\s*Leave$/i, ''),
          used: Number(row.balance?.used || 0),
          total: allocated,
          available: Number(row.balance?.available ?? Math.max(allocated - Number(row.balance?.used || 0), 0)),
          color: colors[idx % colors.length],
        };
      });
  }, [leaveBalances]);

  // Coming up: upcoming pending / approved leave (own, or everyone's for org-wide readers).
  const upcomingLeaves = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return (Array.isArray(allLeaves) ? allLeaves : [])
      .filter((l) => {
        const status = String(l.status || '');
        const start = String(l.startDate || '').slice(0, 10);
        const mine = canReadAllLeaves || !user?._id || !l.employeeId || String(l.employeeId?._id || l.employeeId) === String(user._id || user.id);
        return mine && (status === 'Pending' || status === 'Approved') && start >= todayKey;
      })
      .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))
      .slice(0, 3);
  }, [allLeaves, user, canReadAllLeaves]);

  // Your week: the last five weekdays from real attendance and approved leave.
  const myWeek = useMemo(() => {
    const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const byDay = {};
    (Array.isArray(myWeekRecords) ? myWeekRecords : []).forEach((r) => {
      const k = String(r.date || r.attendanceDate || r.punchIn || '').slice(0, 10);
      if (k) byDay[k] = r;
    });
    const leaveDays = new Set();
    (Array.isArray(allLeaves) ? allLeaves : []).forEach((l) => {
      if (String(l.status) !== 'Approved') return;
      const mine = !l.employeeId || String(l.employeeId?._id || l.employeeId) === String(user?._id || user?.id);
      if (!mine) return;
      const start = new Date(String(l.startDate).slice(0, 10) + 'T00:00:00');
      const end = new Date(String(l.endDate || l.startDate).slice(0, 10) + 'T00:00:00');
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) leaveDays.add(keyOf(d));
    });
    const days = [];
    const cursor = new Date();
    while (days.length < 5) {
      const dow = cursor.getDay();
      if (dow !== 0 && dow !== 6) days.unshift(new Date(cursor));
      cursor.setDate(cursor.getDate() - 1);
    }
    const todayKey = keyOf(new Date());
    return days.map((d) => {
      const k = keyOf(d);
      const rec = byDay[k];
      let state = 'none';
      if (leaveDays.has(k) || rec?.status === 'Leave') state = 'leave';
      else if (rec && (rec.isLate || rec.status === 'Late')) state = 'late';
      else if (rec && ['Present', 'Half Day', 'Working'].includes(rec.status)) state = 'present';
      else if (rec && rec.status === 'Absent') state = 'absent';
      return {
        key: k,
        label: k === todayKey ? 'Today' : d.toLocaleDateString([], { weekday: 'short' }),
        isToday: k === todayKey,
        state,
      };
    });
  }, [myWeekRecords, allLeaves, user]);

  // Currency format helper
  const formatINR = (val) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  return (
    <PageShell className="th-calm-dashboard">
      <Container fluid className="px-4 py-3">

        {/* ── 1. Page Header & Actions ── */}
        <div className="th-cd-header mb-4">
          <div className="th-cd-header-left">
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#64748B',
                marginBottom: '6px',
                textTransform: 'uppercase',
              }}
            >
              {isOwnerUser || user?.accessLevel === 'ORGANIZATION' || user?.scope === 'ORGANIZATION'
                ? 'DASHBOARD  ·  ORGANIZATION OVERVIEW'
                : assignedBranchName
                ? `DASHBOARD  ·  ${assignedBranchName.toUpperCase()}${
                    assignedBranchCode ? ` (${assignedBranchCode.toUpperCase()})` : ''
                  }`
                : 'DASHBOARD'}
            </div>
            <h1 className="th-cd-title">
              {greeting}, {employeeName}
            </h1>
            <p className="th-cd-subtitle">
              {dayName}, {dateNum} {monthName}.{' '}
              {loadingRealData
                ? 'Loading today\'s numbers...'
                : canViewApprovals && pendingApprovals.length > 0
                ? `${pendingApprovals.length} ${pendingApprovals.length === 1 ? 'request is' : 'requests are'} waiting for your approval.`
                : canViewApprovals
                ? 'Nothing is waiting for your approval.'
                : 'You are all up to date.'}
            </p>
          </div>
          <div className="th-cd-header-actions">
            <Button
              variant="outline"
              icon={MdManageAccounts}
              onClick={() => navigate('/my-account')}
            >
              My Settings
            </Button>
            {canApplyLeave && (
              <Button
                variant="outline"
                onClick={() => navigate('/leave')}
              >
                Apply for leave
              </Button>
            )}
            {canAddEmployee && (
              <Button
                variant="primary"
                icon={MdAdd}
                onClick={() => navigate('/onboarding')}
              >
                Add employee
              </Button>
            )}
          </div>
        </div>

        {/* ── Announcements for this person ── */}
        <AnnouncementsCard canManage={hasPermission('announcement.manage')} />

        {/* ── 2. Progressive organization setup checklist ── */}
        <SetupChecklist
          onOpenFastTrack={() => setShowFastTrackModal(true)}
          onOpenAttendanceSetup={() => setShowAttendanceSetupModal(true)}
        />

        {/* Separation notice card (own data only, hidden when no active notice) */}
        <NoticePeriodCard />

        {/* ── 3. Hero Card: "Your day" (only for roles allowed to punch) ── */}
        {canPunch && (
          <div className="th-cd-hero mb-4">
            <div className="th-cd-hero-bg-ring" />

            {/* Top Section */}
            <div className="th-cd-hero-top">
              <div className="th-cd-hero-meta">
                <div className="th-cd-hero-heading-row">
                  <span className="th-cd-hero-heading">Your day</span>
                  <span className={`th-cd-hero-badge ${isCheckedIn ? 'is-active' : 'is-inactive'}`}>
                    <span className={`th-cd-status-dot ${isCheckedIn ? 'is-active' : ''}`} />{' '}
                    <span className="th-cd-badge-label">{punchStatusLabel}</span>
                  </span>
                </div>
                <p className="th-cd-hero-desc">
                  {myDayOff && !isCheckedIn
                    ? `${myDayOff.label} today. Enjoy your day off.`
                    : resolvedShift?.shiftName
                    ? `${resolvedShift.shiftName}, ${resolvedShift.startTime} to ${resolvedShift.endTime}.`
                    : 'No shift assigned yet.'}
                </p>
              </div>

              <div className="th-cd-hero-action-box">
                <div className="th-cd-hero-time-stat">
                  <span className="th-cd-hero-hours">{workedTimeStr}</span>
                  <span className="th-cd-hero-hours-label">worked today</span>
                </div>
                <div className="d-flex flex-column align-items-end gap-2">
                  {canReadOwnAttendance ? (
                    <button
                      type="button"
                      className="th-cd-punch-btn is-punched-out"
                      onClick={() => navigate('/attendance?tab=my-attendance')}
                    >
                      <span className="th-cd-punch-inner">
                        <span>Go to My Attendance</span>
                        <MdArrowForward size={16} aria-hidden="true" />
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Timeline Track with Animated Width & Smooth Needle */}
            <div className="th-cd-timeline-wrap">
              <div className="th-cd-timeline-track">
                <div
                  className="th-cd-seg th-cd-seg-worked-1"
                  style={{
                    width: `${timelinePercent}%`,
                    opacity: isCheckedIn ? 1 : 0,
                  }}
                />
                <div
                  className="th-cd-timeline-needle"
                  style={{
                    left: `${timelinePercent}%`,
                    opacity: isCheckedIn ? 1 : 0,
                    transform: isCheckedIn ? 'scale(1)' : 'scale(0.5)',
                  }}
                >
                  <div className="th-cd-needle-bar" />
                </div>
                <div
                  className="th-cd-seg th-cd-seg-remaining"
                  style={{
                    width: `${100 - timelinePercent}%`,
                  }}
                />
              </div>

              <div className="th-cd-timeline-labels">
                {dayTimeline.labels.map(({ pct, text }, labelIndex) => {
                  // Hide a label that would sit under the "Now" label.
                  const hidden = isCheckedIn && Math.abs(pct - timelinePercent) < 9;
                  const edge = pct <= 0 ? 'is-start' : pct >= 100 ? 'is-end' : '';
                  return (
                    <span
                      key={`${pct}-${text}`}
                      className={`th-cd-label-hour ${edge} ${labelIndex % 2 ? 'is-odd' : ''}`}
                      style={{ left: `${pct}%`, opacity: hidden ? 0 : 1 }}
                    >
                      {text}
                    </span>
                  );
                })}
                <span
                  className="th-cd-label-now"
                  style={{
                    left: `${Math.min(92, Math.max(8, timelinePercent))}%`,
                    opacity: isCheckedIn ? 1 : 0,
                    pointerEvents: isCheckedIn ? 'auto' : 'none',
                  }}
                >
                  Now {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>

            {/* Bottom Stats Row */}
            <div className="th-cd-hero-bottom-stats">
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">Punched in</span>
                <span className="th-cd-h-stat-val">{punchInFormatted}</span>
              </div>
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">Break</span>
                <span className="th-cd-h-stat-val">
                  {selfAttendance?.breakMinutes ? `${selfAttendance.breakMinutes} min` : '0 min'}
                </span>
              </div>
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">Expected out</span>
                <span className="th-cd-h-stat-val">{myDayOff && !isCheckedIn ? '—' : resolvedShift?.endTime || '—'}</span>
              </div>
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">This week</span>
                <span className="th-cd-h-stat-val">
                  {selfAttendance?.totalHours ? `${selfAttendance.totalHours}h logged` : '0h logged'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── 3. Four Metric / KPI Cards (Real Data) ── */}
        <Row className="g-3 mb-4">
          {/* Card 1: In Today / Employees Present Today */}
          {canSeeTeamPresence && (
          <Col xs={12} sm={6} lg={3}>
            <div
              className="th-kpi-card th-kpi-mint"
              onClick={() => navigate('/attendance')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/attendance');
                }
              }}
            >
              <div className="th-kpi-header">
                <span className="th-kpi-title">
                  {isOwnerOrAdmin ? 'Employees present today' : 'In today'}
                </span>
                <span className="th-kpi-icon-box box-mint">
                  <MdCheck size={16} />
                </span>
              </div>
              <div className="th-kpi-big">
                <span className="th-kpi-num">{loadingRealData ? '-' : inTodayCount}</span>
                {!loadingRealData && <span className="th-kpi-denom">of {totalEmployeesCount}</span>}
              </div>
              <div className="th-kpi-sub">
                {loadingRealData
                  ? 'Loading...'
                  : orgDayOff
                  ? `${orgDayOff.label} today, no one is expected in`
                  : notInYetCount === 0
                  ? 'All employees clocked in today'
                  : `${notInYetCount} ${notInYetCount === 1 ? 'person' : 'people'} not clocked in yet`}
              </div>
            </div>
          </Col>
          )}

          {/* Card 2: Waiting for You (approval workflows) */}
          {canViewApprovals && (
          <Col xs={12} sm={6} lg={3}>
            <div
              className="th-kpi-card th-kpi-amber"
              onClick={() => navigate(approvalLinkFor(pendingApprovals[0]))}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(approvalLinkFor(pendingApprovals[0]));
                }
              }}
            >
              <div className="th-kpi-header">
                <span className="th-kpi-title">Waiting for you</span>
                <span className="th-kpi-icon-box box-amber">
                  <MdAccessTime size={16} />
                </span>
              </div>
              <div className="th-kpi-big">
                <span className="th-kpi-num">{loadingRealData ? '-' : pendingApprovals.length}</span>
                <span className="th-kpi-denom">{pendingApprovals.length === 1 ? 'request' : 'requests'}</span>
              </div>
              <div className="th-kpi-sub">
                {loadingRealData ? 'Loading...' : pendingApprovals.length === 0 ? 'Nothing waiting' : 'Waiting for your approval'}
              </div>
            </div>
          </Col>
          )}

          {/* Card 3: On Leave Today */}
          {canSeeTeamLeave && (
          <Col xs={12} sm={6} lg={3}>
            <div
              className="th-kpi-card th-kpi-sky"
              onClick={() => navigate('/leave')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/leave');
                }
              }}
            >
              <div className="th-kpi-header">
                <span className="th-kpi-title">On leave today</span>
                <span className="th-kpi-icon-box box-sky">
                  <MdCalendarToday size={15} />
                </span>
              </div>
              <div className="th-kpi-big">
                <span className="th-kpi-num">{loadingRealData ? '-' : leavesTodayCount}</span>
                <span className="th-kpi-denom">{leavesTodayCount === 1 ? 'person' : 'people'}</span>
              </div>
              <div className="th-kpi-sub">
                {loadingRealData
                  ? 'Loading...'
                  : leavesTodayCount === 0
                  ? 'No one is on leave today'
                  : `${leavesTodayCount} ${leavesTodayCount === 1 ? 'person' : 'people'} on approved leave`}
              </div>
            </div>
          </Col>
          )}

          {/* Card 4: Joining this Month */}
          {canViewMembers && (
          <Col xs={12} sm={6} lg={3}>
            <div
              className="th-kpi-card th-kpi-rose"
              onClick={() => navigate('/onboarding')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/onboarding');
                }
              }}
            >
              <div className="th-kpi-header">
                <span className="th-kpi-title">Joining this month</span>
                <span className="th-kpi-icon-box box-rose">
                  <MdPersonAdd size={16} />
                </span>
              </div>
              <div className="th-kpi-big">
                <span className="th-kpi-num">{loadingRealData ? '-' : newJoinersThisMonth.length}</span>
                <span className="th-kpi-denom">{newJoinersThisMonth.length === 1 ? 'person' : 'people'}</span>
              </div>
              <div className="th-kpi-sub">
                {loadingRealData
                  ? 'Loading...'
                  : newJoinersThisMonth.length === 0
                  ? 'No new joiners scheduled'
                  : `${newJoinersThisMonth.length} new ${newJoinersThisMonth.length === 1 ? 'joiner' : 'joiners'} scheduled`}
              </div>
            </div>
          </Col>
          )}
        </Row>

        {/* ── 3b. My projects (anyone with project.read, e.g. Project Manager) ── */}
        {canReadProjects && (
          <div className="th-kpi-card mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">My projects</h5>
              <Button variant="outline" size="sm" onClick={() => navigate('/projects')}>
                Open projects
              </Button>
            </div>
            {loadingRealData ? (
              <p className="text-muted small mb-0">Loading projects…</p>
            ) : myProjects.length === 0 ? (
              <p className="text-muted small mb-0">No projects are currently assigned to you.</p>
            ) : (
              <ul className="mb-0 small">
                {myProjects.map((p) => (
                  <li key={p._id || p.id}>
                    <button type="button" className="btn btn-link p-0" onClick={() => navigate('/projects')}>
                      {p.projectName || p.name || 'Untitled project'}
                    </button>
                    {p.status ? <span className="text-muted ms-2">{p.status}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* ── 4. Middle Section: Real Attention List + Attendance Trend ── */}
        <Row className="g-3 mb-4">
          {/* Left Panel: Needs your attention (approval reviewers only) */}
          {canViewApprovals && (
          <Col xs={12} lg={canReadOwnAttendance ? 6 : 12}>
            <div className="th-surface-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div className="th-card-header-row mb-3">
                  <h2 className="th-card-header-title">Needs your attention</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    className="th-dashboard-neutral-action"
                    onClick={() => navigate(approvalLinkFor(pendingApprovals[0]))}
                  >
                    View all
                  </Button>
                </div>

                {loadingRealData ? (
                  <div className="text-center text-muted small py-4 my-auto" role="status">Loading requests...</div>
                ) : pendingApprovals.length === 0 ? (
                  <div className="th-empty-attention text-center py-4 my-auto">
                    <div className="th-empty-check-wrap mb-2">
                      <MdCheck size={26} className="text-success" />
                    </div>
                    <div className="fw-bold text-dark mb-1">All caught up!</div>
                    <p className="text-muted small mb-0">
                      Nothing is waiting for your approval today.
                    </p>
                  </div>
                ) : (
                  <div className="th-attention-list">
                    {pendingApprovals.slice(0, 4).map((item, idx) => {
                      const requesterName = item.requester?.firstName
                        ? `${item.requester.firstName} ${item.requester.lastName || ''}`.trim()
                        : '';
                      const moduleLabel = {
                        LEAVE: 'Leave request',
                        RESIGNATION: 'Resignation',
                        REIMBURSEMENT: 'Expense claim',
                        OFFBOARDING: 'Offboarding',
                      }[String(item.module || '').toUpperCase()];
                      const reqName =
                        requesterName ||
                        item.employeeName ||
                        item.userName ||
                        item.requestedBy?.name ||
                        item.requestedBy?.email?.split('@')[0] ||
                        'Employee Request';
                      const detail = moduleLabel || item.workflowType || item.requestType || item.title || 'Approval Request';
                      const dateStr = item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })
                        : 'Today';

                      return (
                        <div key={item._id || item.id || idx} className="th-att-item">
                          <div className="th-att-icon-box icon-teal">
                            <MdDescription size={15} />
                          </div>
                          <div className="th-att-content">
                            <div className="th-att-name">{reqName}</div>
                            <div className="th-att-detail">{detail}</div>
                          </div>
                          <div className="th-att-meta">
                            <span className="th-att-time">{dateStr}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigate(approvalLinkFor(item))}
                            >
                              Review
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {pendingApprovals.length > 0 && pendingApprovals.length < 3 && (
                <div className="th-att-footer-note mt-3 pt-2 text-muted small d-flex align-items-center gap-2">
                  <MdCheckCircle className="text-success" size={16} />
                  <span>
                    {pendingApprovals.length === 1
                      ? '1 request awaiting management review. All other workflows are up to date.'
                      : `${pendingApprovals.length} requests awaiting review.`}
                  </span>
                </div>
              )}
            </div>
          </Col>
          )}

          {/* Right Panel: Your week (only for people who mark attendance) */}
          {canReadOwnAttendance && (
          <Col xs={12} lg={canViewApprovals ? 6 : 12}>
            <div className="th-surface-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div className="th-card-header-row mb-3">
                  <h2 className="th-card-header-title">Your week</h2>
                  <span className="th-card-sub-label">Last five working days</span>
                </div>

                <div className="th-trend-chart-wrap py-2">
                  <div className="th-trend-bars-container">
                    {myWeek.map((day) => (
                      <div className="th-trend-col" key={day.key} title={`${day.key}: ${day.state === 'none' ? 'no record' : day.state}`}>
                        <div className="th-trend-stacked-bar">
                          <div className="th-bar-leave" style={{ height: day.state === 'leave' ? '100%' : '0%' }} />
                          <div className="th-bar-late" style={{ height: day.state === 'late' ? '100%' : '0%' }} />
                          <div className="th-bar-ontime" style={{ height: day.state === 'present' ? '100%' : '0%' }} />
                        </div>
                        <span className={`th-trend-day${day.isToday ? ' fw-bold text-dark' : ''}`}>{day.label}</span>
                      </div>
                    ))}
                  </div>
                  {myWeek.every((d) => d.state === 'none') && (
                    <div className="small text-muted text-center mt-2">No attendance recorded this week yet.</div>
                  )}
                </div>
              </div>

              {/* Legend Row */}
              <div className="th-trend-legend pt-3">
                <span className="th-legend-item">
                  <span className="th-legend-dot dot-ontime" /> On time / Present
                </span>
                <span className="th-legend-item">
                  <span className="th-legend-dot dot-late" /> Late
                </span>
                <span className="th-legend-item">
                  <span className="th-legend-dot dot-leave" /> On leave
                </span>
              </div>
            </div>
          </Col>
          )}
        </Row>

        {/* ── 5. Bottom Section: Headcount + Real Organization Overview / Leave + Real Events ── */}
        <Row className="g-3">
          {/* Card 1: Real Headcount Breakdown */}
          {canSeeHeadcount && (
          <Col xs={12} md={6} lg={4}>
            <div className="th-surface-card h-100">
              <h3 className="th-card-header-title mb-3">Headcount</h3>

              <div className="th-headcount-layout">
                <div className="th-donut-wrap">
                  <svg viewBox="0 0 100 100" className="th-donut-svg">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="var(--ink-border, #F1F5F9)" strokeWidth="11" />
                    {/* One arc per department, sized by its headcount. */}
                    {(() => {
                      const circumference = 2 * Math.PI * 38;
                      const total = departmentBreakdown.reduce((sum, d) => sum + d.count, 0);
                      if (loadingRealData || total === 0) return null;
                      let offset = 0;
                      return departmentBreakdown.map((dept) => {
                        const length = (dept.count / total) * circumference;
                        const arc = (
                          <circle
                            key={dept.name}
                            cx="50"
                            cy="50"
                            r="38"
                            fill="none"
                            stroke={dept.color}
                            strokeWidth="11"
                            strokeDasharray={`${length} ${circumference - length}`}
                            strokeDashoffset={-offset}
                            transform="rotate(-90 50 50)"
                          >
                            <title>{`${dept.name}: ${dept.count}`}</title>
                          </circle>
                        );
                        offset += length;
                        return arc;
                      });
                    })()}
                  </svg>
                  <div className="th-donut-center">
                    <span className="th-donut-total">{loadingRealData ? '-' : totalEmployeesCount}</span>
                    <span className="th-donut-lbl">{totalEmployeesCount === 1 ? 'person' : 'people'}</span>
                  </div>
                </div>

                <div className="th-headcount-legend">
                  {departmentBreakdown.map((dept) => (
                    <div key={dept.name} className="th-hc-row">
                      <span className="th-hc-name">
                        <span className="th-hc-dot" style={{ backgroundColor: dept.color }} />
                        {dept.name}
                      </span>
                      <span className="th-hc-count">{dept.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Col>
          )}

          {/* Card 2: Workforce Overview (for Owner/Admin) OR Your Leave (for roles with leave access) */}
          {(isOwnerOrAdmin || canViewLeave) && (
          <Col xs={12} md={6} lg={4}>
            {isOwnerOrAdmin ? (
              <div className="th-surface-card h-100 d-flex flex-column justify-content-between">
                <div>
                  <div className="th-card-header-row mb-3">
                    <h3 className="th-card-header-title">Workforce Overview</h3>
                    <Button
                      variant="outline"
                      size="sm"
                      className="th-dashboard-neutral-action"
                      onClick={() => navigate('/users')}
                    >
                      View all
                    </Button>
                  </div>

                  <div className="th-wf-overview-body">
                    <div className="th-wf-stat-grid mb-3">
                      <div className="th-wf-grid-item">
                        <span className="th-wf-grid-val text-success">{loadingRealData ? '-' : inTodayCount}</span>
                        <span className="th-wf-grid-label">Present</span>
                      </div>
                      <div className="th-wf-grid-item">
                        <span className="th-wf-grid-val text-primary">{loadingRealData ? '-' : leavesTodayCount}</span>
                        <span className="th-wf-grid-label">On Leave</span>
                      </div>
                      <div className="th-wf-grid-item">
                        <span className="th-wf-grid-val text-muted">{orgDayOff || loadingRealData ? '-' : notInYetCount}</span>
                        <span className="th-wf-grid-label">{orgDayOff ? orgDayOff.label : 'Not in'}</span>
                      </div>
                    </div>

                    {/* Proportional Segmented Bar */}
                    <div className="th-wf-progress-wrap mb-3">
                      <div className="th-wf-progress-track">
                        <div
                          className="th-wf-bar-present"
                          style={{
                            width: totalEmployeesCount > 0
                              ? `${Math.round((inTodayCount / totalEmployeesCount) * 100)}%`
                              : '0%'
                          }}
                          title={`Present: ${inTodayCount}`}
                        />
                        <div
                          className="th-wf-bar-leave"
                          style={{
                            width: totalEmployeesCount > 0
                              ? `${Math.round((leavesTodayCount / totalEmployeesCount) * 100)}%`
                              : '0%'
                          }}
                          title={`On Leave: ${leavesTodayCount}`}
                        />
                        <div
                          className="th-wf-bar-notin"
                          style={{
                            width: totalEmployeesCount > 0
                              ? `${Math.max(100 - Math.round(((inTodayCount + leavesTodayCount) / totalEmployeesCount) * 100), 0)}%`
                              : '100%'
                          }}
                          title={`Not Clocked In: ${notInYetCount}`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="th-wf-footer pt-2 border-top">
                  <div className="d-flex justify-content-between align-items-center small text-muted">
                    <span>Departments: <strong>{departmentBreakdown.filter((d) => d.name !== 'No department').length}</strong></span>
                    <span>New Joiners: <strong>{newJoinersThisMonth.length}</strong></span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="th-surface-card h-100">
                <div className="th-card-header-row mb-3">
                  <h3 className="th-card-header-title">Your leave</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/leave')}
                  >
                    Apply
                  </Button>
                </div>

                {realLeaveStats.length === 0 ? (
                  <div className="small text-muted">No leave balance yet. Your HR team sets up the leave policy.</div>
                ) : (
                <div className="th-leave-gauges-row">
                  {realLeaveStats.map((stat) => (
                    <div className="th-gauge-col" key={stat.key}>
                      <div className="th-radial-box">
                        <svg viewBox="0 0 60 60" className="th-radial-svg">
                          <circle cx="30" cy="30" r="24" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                          <circle
                            cx="30"
                            cy="30"
                            r="24"
                            fill="none"
                            stroke={stat.color}
                            strokeWidth="6"
                            strokeDasharray="150"
                            strokeDashoffset={stat.total > 0 ? Math.max(150 - (stat.available / stat.total) * 150, 0) : 150}
                            strokeLinecap="round"
                            transform="rotate(-90 30 30)"
                          />
                        </svg>
                        <div className="th-radial-center">
                          <span className="th-radial-val">{stat.available}</span>
                          <span className="th-radial-denom">of {stat.total}</span>
                        </div>
                      </div>
                      <span className="th-gauge-label">{stat.label} left</span>
                    </div>
                  ))}
                </div>
                )}
              </div>
            )}
          </Col>

          )}

          {/* Card 3: Coming Up (Real Organization Milestones) */}
          <Col xs={12} md={12} lg={4}>
            <div className="th-surface-card h-100">
              <h3 className="th-card-header-title mb-3">Coming up</h3>

              <div className="th-coming-up-list">
                {upcomingLeaves.length === 0 ? (
                  <div className="small text-muted">{canReadAllLeaves ? 'No upcoming leave across the team.' : 'Nothing coming up. Your upcoming leave will show here.'}</div>
                ) : (
                  upcomingLeaves.map((l) => {
                    const start = new Date(l.startDate);
                    const end = l.endDate ? new Date(l.endDate) : start;
                    const sameDay = start.toDateString() === end.toDateString();
                    return (
                      <div className="th-event-item" key={String(l._id)}>
                        <div className="th-event-date-box date-navy">
                          <span className="th-event-month">{start.toLocaleDateString([], { month: 'short' })}</span>
                          <span className="th-event-day">{start.getDate()}</span>
                        </div>
                        <div className="th-event-content">
                          <div className="th-event-title">{canReadAllLeaves && l.employeeId?.firstName ? `${l.employeeId.firstName} ${l.employeeId.lastName || ''} · ` : ''}{l.leaveTypeId?.name || l.leaveType?.name || 'Leave'} ({l.status})</div>
                          <div className="th-event-sub">
                            {sameDay ? start.toLocaleDateString([], { day: 'numeric', month: 'short' }) : `${start.toLocaleDateString([], { day: 'numeric', month: 'short' })} to ${end.toLocaleDateString([], { day: 'numeric', month: 'short' })}`}
                            {l.totalDays ? ` · ${l.totalDays} day(s)` : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </Col>
        </Row>

      </Container>

      <WelcomeTourModal
        show={showWelcomeTour}
        onComplete={handleCompleteWelcomeTour}
        isOwner={isOwnerUser}
        onOpenFastTrack={() => setShowFastTrackModal(true)}
        saving={savingTourSeen}
      />

      {isOwnerUser && (
        <FastTrackAdminModal
          show={showFastTrackModal}
          onHide={() => setShowFastTrackModal(false)}
          onSuccess={() => loadAllRealData()}
        />
      )}

      <AttendanceSetupModal
        show={showAttendanceSetupModal}
        onHide={() => setShowAttendanceSetupModal(false)}
        onSuccess={() => loadAllRealData()}
      />
    </PageShell>
  );
}

export default Dashboard;
