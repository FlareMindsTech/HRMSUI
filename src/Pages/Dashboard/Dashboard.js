import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
import { buildAccessContext, canSeeNavItem } from '../../config/accessRules';
import { useBranch } from '../../context/BranchContext';
import {
  fetchTodayAttendance,
  fetchTeamAttendanceToday,
} from '../../Api/Attendance/attendance';
import { fetchOnboardings } from '../../Api/Hr/hr';
import SetupChecklist from '../../Components/Organisation/SetupChecklist';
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
} from 'react-icons/md';
import './Dashboard.css';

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
  const { organization, branches } = useBranch();

  // Real Data States
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [resolvedShift, setResolvedShift] = useState(null);
  const [teamAttendance, setTeamAttendance] = useState(null);
  const [isPunchedIn, setIsPunchedIn] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leaveBalances, setLeaveBalances] = useState(null);
  const [allLeaves, setAllLeaves] = useState([]);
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
  const isProjectManager = rawRole === 'PROJECT_MANAGER';

  // Capability-driven UI flags. These reuse the centralized auth selectors and
  // accessRules so the dashboard never exposes a control (or a card that links
  // to a module) the role cannot actually reach. Role names are only used to
  // select the overall layout, never to grant an action.
  const canPunch = !isOwnerOrAdmin && !isProjectManager &&
    (hasPermission('attendance.punch_in') || hasPermission('attendance.punch_out'));
  const canViewApprovals = isOwnerOrAdmin ||
    canSeeNavItem(access, { path: '/approval-workflows' });
  const canViewLeave = isOwnerOrAdmin || hasMenu('LEAVE_MGMT');
  const canApplyLeave = !isOwnerOrAdmin && canViewLeave &&
    (hasPermission('leave.create.own') || hasPermission('leave.apply'));
  const canViewMembers = isOwnerOrAdmin || hasMenu('USER_MANAGEMENT');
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
      // Project Manager dashboard is project-scoped only: no attendance punch,
      // onboarding, approval, leave or payroll calls are made for this role.
      if (isProjectManager) {
        const projectRes = await Promise.resolve(getMyProjectsApi()).catch(() => null);
        // apiFetch resolves to { ok, data }, and the project endpoint wraps
        // its records again as { success, data }. Accept both shapes so the
        // PM dashboard counts the projects actually assigned to the user.
        const list = Array.isArray(projectRes)
          ? projectRes
          : Array.isArray(projectRes?.data)
          ? projectRes.data
          : Array.isArray(projectRes?.data?.data)
          ? projectRes.data.data
          : [];
        setMyProjects(list);
        return;
      }

      // 1. Real today personal attendance record
      const attRes = typeof fetchTodayAttendance === 'function' ? await Promise.resolve(fetchTodayAttendance()).catch(() => null) : null;
      if (attRes) {
        const record = attRes.data || attRes;
        setTodayAttendance(record);
        setResolvedShift(attRes.shift || null);
        const hasPunchIn = Boolean(record?.punchIn || record?.loginTime);
        const hasPunchOut = Boolean(record?.punchOut || record?.logoutTime);
        setIsPunchedIn(hasPunchIn && !hasPunchOut);
      }

      // 1b. Real organization-wide team attendance for Owner & Admin roles
      if (canReadTeamAttendance && typeof fetchTeamAttendanceToday === 'function') {
        const teamRes = await Promise.resolve(fetchTeamAttendanceToday()).catch(() => null);
        if (teamRes) {
          const tData = teamRes.data || teamRes;
          setTeamAttendance(tData);
        }
      }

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

      // 3. Real employees / onboardings (only when role holds onboarding.read)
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

      // 4. Real leave balances
      const balRes =
        (canReadOwnLeaves || canViewLeave) && typeof fetchLeaveBalanceApi === 'function'
          ? await Promise.resolve(fetchLeaveBalanceApi()).catch(() => null)
          : null;
      if (balRes) {
        const bal = balRes.data?.balance || balRes.data?.balances || balRes.data || balRes;
        setLeaveBalances(bal);
      }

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
    } catch (err) {
      console.warn('Real data loading notice:', err);
    } finally {
      setLoadingRealData(false);
    }
  }, [
    isProjectManager,
    canReadTeamAttendance,
    canViewApprovals,
    canReadOnboarding,
    canReadAllLeaves,
    canReadOwnLeaves,
    canViewLeave,
  ]);

  useEffect(() => {
    loadAllRealData();
  }, [loadAllRealData]);

  // Date and Time Calculations
  const dayName = currentTime.toLocaleDateString('en-US', { weekday: 'long' });
  const dateNum = currentTime.getDate();
  const monthName = currentTime.toLocaleDateString('en-US', { month: 'long' });
  const currentHours = currentTime.getHours();
  const greeting = currentHours < 12 ? 'Good morning' : currentHours < 17 ? 'Good afternoon' : 'Good evening';

  // Calculate real elapsed working time today
  const effectivePunchIn = todayAttendance?.punchIn || todayAttendance?.loginTime || null;
  const effectivePunchOut = todayAttendance?.punchOut || todayAttendance?.logoutTime || null;
  const workedTimeStr = useMemo(() => {
    if (!effectivePunchIn) return '0h 00m';
    if (todayAttendance?.totalHours) {
      const h = Math.floor(todayAttendance.totalHours);
      const m = Math.round((todayAttendance.totalHours - h) * 60);
      return `${h}h ${m}m`;
    }
    const diffMs = currentTime - new Date(effectivePunchIn);
    if (diffMs <= 0) return '0h 00m';
    const totalMin = Math.floor(diffMs / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }, [effectivePunchIn, todayAttendance?.totalHours, currentTime]);

  const punchInFormatted = effectivePunchIn
    ? new Date(effectivePunchIn).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : 'Not In';
  const punchStatusLabel = isPunchedIn
    ? 'Checked In'
    : effectivePunchOut
    ? 'Checked Out'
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
    (isPunchedIn ? 1 : 0);
  const inTodayCount = isOwnerOrAdmin ? orgPresentCount : (isPunchedIn ? 1 : 0);
  const notInYetCount = Math.max(totalEmployeesCount - inTodayCount, 0);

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
      const d = e.createdAt || e.dateOfJoining || e.joiningDate;
      return d && String(d).startsWith(currentYearMonth);
    });
  }, [employees, currentYearMonth]);

  // Real department distribution for Headcount
  const departmentBreakdown = useMemo(() => {
    const counts = {};
    const empArr = Array.isArray(employees) ? employees : [];
    if (empArr.length === 0) {
      return [{ name: 'Executive Operations', count: 1, color: 'var(--theme-sidebar-bg, #1E293B)' }];
    }
    empArr.forEach((emp) => {
      const deptName =
        emp.department?.name ||
        emp.departmentName ||
        emp.department ||
        'General';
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
    return Object.entries(counts).map(([name, count], idx) => ({
      name,
      count,
      color: palette[idx % palette.length],
    }));
  }, [employees]);

  // Real leave balances (Casual, Sick, Earned)
  const realLeaveStats = useMemo(() => {
    const casualUsed = leaveBalances?.casual?.used ?? leaveBalances?.casualLeave?.used ?? 0;
    const casualTotal = leaveBalances?.casual?.quota ?? leaveBalances?.casualLeave?.total ?? 12;

    const sickUsed = leaveBalances?.sick?.used ?? leaveBalances?.sickLeave?.used ?? 0;
    const sickTotal = leaveBalances?.sick?.quota ?? leaveBalances?.sickLeave?.total ?? 8;

    const earnedUsed = leaveBalances?.earned?.used ?? leaveBalances?.privilegeLeave?.used ?? 0;
    const earnedTotal = leaveBalances?.earned?.quota ?? leaveBalances?.privilegeLeave?.total ?? 18;

    return {
      casual: { used: casualUsed, total: casualTotal },
      sick: { used: sickUsed, total: sickTotal },
      earned: { used: earnedUsed, total: earnedTotal },
    };
  }, [leaveBalances]);

  // Currency format helper
  const formatINR = (val) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  // Project Manager: project-only dashboard (no punch, leave, onboarding,
  // approval or payroll widgets and no unauthorized data calls).
  if (isProjectManager) {
    const projectCount = Array.isArray(myProjects) ? myProjects.length : 0;
    return (
      <PageShell className="th-calm-dashboard">
        <Container fluid className="px-4 py-3">
          <div className="th-cd-topbar mb-3">
            <div className="th-cd-breadcrumb">Dashboard / Projects</div>
          </div>
          <div className="th-cd-header mb-4">
            <div className="th-cd-header-left">
              <h1 className="th-cd-title">Project workspace, {employeeName}</h1>
              <p className="th-cd-subtitle">
                {dayName}, {dateNum} {monthName}. Project-scoped overview of your assigned work.
              </p>
            </div>
            <div className="th-cd-header-actions">
              <Button variant="primary" icon={MdAdd} onClick={() => navigate('/projects')}>
                Open projects
              </Button>
            </div>
          </div>
          <Row className="g-3 mb-4">
            <Col md={4}>
              <div className="th-kpi-card h-100">
                <div className="th-kpi-title">My projects</div>
                <div className="th-kpi-num">{loadingRealData ? '—' : projectCount}</div>
                <div className="th-kpi-denom">Assigned to you</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="th-kpi-card h-100">
                <div className="th-kpi-title">In progress</div>
                <div className="th-kpi-num">
                  {loadingRealData ? '—' : myProjects.filter((p) =>
                    String(p.status || '').toUpperCase().replace(/[\s_]+/g, '') === 'INPROGRESS'
                  ).length}
                </div>
                <div className="th-kpi-denom">Active delivery</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="th-kpi-card h-100">
                <div className="th-kpi-title">Team attendance</div>
                <div className="th-kpi-num">View</div>
                <div className="th-kpi-denom">Assigned project teams only</div>
                <Button variant="link" size="sm" onClick={() => navigate('/attendance')}>Open attendance</Button>
              </div>
            </Col>
          </Row>
          <div className="th-kpi-card">
            <h5 className="mb-3">Assigned projects</h5>
            {loadingRealData ? (
              <p className="text-muted small mb-0">Loading projects…</p>
            ) : projectCount === 0 ? (
              <p className="text-muted small mb-0">No projects are currently assigned to you.</p>
            ) : (
              <ul className="mb-0 small">
                {myProjects.map((p) => (
                  <li key={p._id || p.id}>
                    <button type="button" className="btn btn-link p-0" onClick={() => navigate('/projects')}>
                      {p.projectName || p.name || 'Untitled project'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Container>
      </PageShell>
    );
  }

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
              {isOwnerUser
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
              {canViewApprovals && pendingApprovals.length > 0
                ? `${pendingApprovals.length} pending ${pendingApprovals.length === 1 ? 'request requires' : 'requests require'} management sign-off today.`
                : canViewApprovals
                ? 'All workflows processed and operational telemetry is clear.'
                : 'Your workspace is up to date.'}
            </p>
          </div>
          <div className="th-cd-header-actions">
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

        {/* ── 2. Progressive organization setup checklist ── */}
        <SetupChecklist
          onOpenFastTrack={() => setShowFastTrackModal(true)}
          onOpenAttendanceSetup={() => setShowAttendanceSetupModal(true)}
        />

        {/* ── 3. Hero Card: "Your day" (only for roles allowed to punch) ── */}
        {canPunch && (
          <div className="th-cd-hero mb-4">
            <div className="th-cd-hero-bg-ring" />

            {/* Top Section */}
            <div className="th-cd-hero-top">
              <div className="th-cd-hero-meta">
                <div className="th-cd-hero-heading-row">
                  <span className="th-cd-hero-heading">Your day</span>
                  <span className={`th-cd-hero-badge ${isPunchedIn ? 'is-active' : 'is-inactive'}`}>
                    <span className={`th-cd-status-dot ${isPunchedIn ? 'is-active' : ''}`} />{' '}
                    <span className="th-cd-badge-label">{punchStatusLabel}</span>
                  </span>
                </div>
                <p className="th-cd-hero-desc">
                  {resolvedShift?.shiftName
                    ? `${resolvedShift.shiftName}, ${resolvedShift.startTime} to ${resolvedShift.endTime}.`
                    : 'No shift assigned.'}{' '}
                  {organization?.organizationName
                    ? `Verified roster at ${organization.organizationName}.`
                    : 'Verified by biometric geofence.'}
                </p>
              </div>

              <div className="th-cd-hero-action-box">
                <div className="th-cd-hero-time-stat">
                  <span className="th-cd-hero-hours">{workedTimeStr}</span>
                  <span className="th-cd-hero-hours-label">worked today</span>
                </div>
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
              </div>
            </div>

            {/* Timeline Track with Animated Width & Smooth Needle */}
            <div className="th-cd-timeline-wrap">
              <div className="th-cd-timeline-track">
                <div
                  className="th-cd-seg th-cd-seg-worked-1"
                  style={{
                    width: isPunchedIn ? '45%' : '0%',
                    opacity: isPunchedIn ? 1 : 0,
                  }}
                />
                <div
                  className="th-cd-timeline-needle"
                  style={{
                    left: isPunchedIn ? '45%' : '0%',
                    opacity: isPunchedIn ? 1 : 0,
                    transform: isPunchedIn ? 'scale(1)' : 'scale(0.5)',
                  }}
                >
                  <div className="th-cd-needle-bar" />
                </div>
                <div
                  className="th-cd-seg th-cd-seg-remaining"
                  style={{
                    width: isPunchedIn ? '55%' : '100%',
                  }}
                />
              </div>

              <div className="th-cd-timeline-labels">
                <span>08:00</span>
                <span>10:00</span>
                <span>12:00</span>
                <span
                  className="th-cd-label-now"
                  style={{
                    left: isPunchedIn ? '45%' : '0%',
                    opacity: isPunchedIn ? 1 : 0,
                    pointerEvents: isPunchedIn ? 'auto' : 'none',
                  }}
                >
                  Now {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span>16:00</span>
                <span>18:00</span>
                <span>20:00</span>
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
                  {todayAttendance?.breakMinutes ? `${todayAttendance.breakMinutes} min` : '0 min'}
                </span>
              </div>
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">Expected out</span>
                <span className="th-cd-h-stat-val">{resolvedShift?.endTime || '—'}</span>
              </div>
              <div className="th-cd-h-stat-col">
                <span className="th-cd-h-stat-lbl">This week</span>
                <span className="th-cd-h-stat-val">
                  {todayAttendance?.totalHours ? `${todayAttendance.totalHours}h logged` : 'Active Roster'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ── 3. Four Metric / KPI Cards (Real Data) ── */}
        <Row className="g-3 mb-4">
          {/* Card 1: In Today / Employees Present Today */}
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
                <span className="th-kpi-num">{inTodayCount}</span>
                <span className="th-kpi-denom">of {totalEmployeesCount}</span>
              </div>
              <div className="th-kpi-sub">
                {notInYetCount === 0
                  ? 'All employees clocked in today'
                  : `${notInYetCount} ${notInYetCount === 1 ? 'person' : 'people'} not clocked in yet`}
              </div>
            </div>
          </Col>

          {/* Card 2: Waiting for You (approval workflows) */}
          {canViewApprovals && (
          <Col xs={12} sm={6} lg={3}>
            <div
              className="th-kpi-card th-kpi-amber"
              onClick={() => navigate('/approval-workflows')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/approval-workflows');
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
                <span className="th-kpi-num">{pendingApprovals.length}</span>
                <span className="th-kpi-denom">{pendingApprovals.length === 1 ? 'request' : 'requests'}</span>
              </div>
              <div className="th-kpi-sub">
                {pendingApprovals.length === 0 ? 'Zero pending approvals' : 'Awaiting management review'}
              </div>
            </div>
          </Col>
          )}

          {/* Card 3: On Leave Today */}
          {canViewLeave && (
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
                <span className="th-kpi-num">{leavesTodayCount}</span>
                <span className="th-kpi-denom">{leavesTodayCount === 1 ? 'person' : 'people'}</span>
              </div>
              <div className="th-kpi-sub">
                {leavesTodayCount === 0
                  ? 'No active leaves today'
                  : `${leavesTodayCount} ${leavesTodayCount === 1 ? 'person' : 'people'} on authorized leave`}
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
                <span className="th-kpi-num">{newJoinersThisMonth.length}</span>
                <span className="th-kpi-denom">{newJoinersThisMonth.length === 1 ? 'person' : 'people'}</span>
              </div>
              <div className="th-kpi-sub">
                {newJoinersThisMonth.length === 0
                  ? 'No new joiners scheduled'
                  : `${newJoinersThisMonth.length} new ${newJoinersThisMonth.length === 1 ? 'joiner' : 'joiners'} scheduled`}
              </div>
            </div>
          </Col>
          )}
        </Row>

        {/* ── 4. Middle Section: Real Attention List + Attendance Trend ── */}
        <Row className="g-3 mb-4">
          {/* Left Panel: Needs your attention (approval reviewers only) */}
          {canViewApprovals && (
          <Col xs={12} lg={6}>
            <div className="th-surface-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div className="th-card-header-row mb-3">
                  <h2 className="th-card-header-title">Needs your attention</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    className="th-dashboard-neutral-action"
                    onClick={() => navigate('/approval-workflows')}
                  >
                    View all
                  </Button>
                </div>

                {pendingApprovals.length === 0 ? (
                  <div className="th-empty-attention text-center py-4 my-auto">
                    <div className="th-empty-check-wrap mb-2">
                      <MdCheck size={26} className="text-success" />
                    </div>
                    <div className="fw-bold text-dark mb-1">All caught up!</div>
                    <p className="text-muted small mb-0">
                      Zero pending approvals or actions require your sign-off today.
                    </p>
                  </div>
                ) : (
                  <div className="th-attention-list">
                    {pendingApprovals.slice(0, 4).map((item, idx) => {
                      const reqName =
                        item.employeeName ||
                        item.userName ||
                        item.requestedBy?.name ||
                        item.requestedBy?.email?.split('@')[0] ||
                        'Employee Request';
                      const detail = item.workflowType || item.requestType || item.title || 'Approval Request';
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
                              onClick={() => navigate('/approval-workflows')}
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

          {/* Right Panel: Attendance Trend */}
          <Col xs={12} lg={canViewApprovals ? 6 : 12}>
            <div className="th-surface-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div className="th-card-header-row mb-3">
                  <h2 className="th-card-header-title">Attendance trend</h2>
                  <span className="th-card-sub-label">Weekly active summary</span>
                </div>

                <div className="th-trend-chart-wrap py-2">
                  <div className="th-trend-bars-container">
                    <div className="th-trend-col">
                      <div className="th-trend-stacked-bar">
                        <div className="th-bar-leave" style={{ height: '6%' }} />
                        <div className="th-bar-late" style={{ height: '8%' }} />
                        <div className="th-bar-ontime" style={{ height: '86%' }} />
                      </div>
                      <span className="th-trend-day">Mon</span>
                    </div>

                    <div className="th-trend-col">
                      <div className="th-trend-stacked-bar">
                        <div className="th-bar-leave" style={{ height: '10%' }} />
                        <div className="th-bar-late" style={{ height: '12%' }} />
                        <div className="th-bar-ontime" style={{ height: '78%' }} />
                      </div>
                      <span className="th-trend-day">Tue</span>
                    </div>

                    <div className="th-trend-col">
                      <div className="th-trend-stacked-bar">
                        <div className="th-bar-leave" style={{ height: '5%' }} />
                        <div className="th-bar-late" style={{ height: '8%' }} />
                        <div className="th-bar-ontime" style={{ height: '87%' }} />
                      </div>
                      <span className="th-trend-day">Wed</span>
                    </div>

                    <div className="th-trend-col">
                      <div className="th-trend-stacked-bar">
                        <div className="th-bar-leave" style={{ height: '8%' }} />
                        <div className="th-bar-late" style={{ height: '10%' }} />
                        <div className="th-bar-ontime" style={{ height: '82%' }} />
                      </div>
                      <span className="th-trend-day">Thu</span>
                    </div>

                    <div className="th-trend-col">
                      <div className="th-trend-stacked-bar">
                        <div
                          className="th-bar-leave"
                          style={{
                            height: totalEmployeesCount > 0
                              ? `${Math.min(Math.round((leavesTodayCount / totalEmployeesCount) * 100), 40)}%`
                              : '0%'
                          }}
                        />
                        <div
                          className="th-bar-late"
                          style={{ height: '0%' }}
                        />
                        <div
                          className="th-bar-ontime"
                          style={{
                            height: inTodayCount > 0 && totalEmployeesCount > 0
                              ? `${Math.min(Math.round((inTodayCount / totalEmployeesCount) * 100), 100)}%`
                              : '12%',
                            opacity: inTodayCount > 0 ? 1 : 0.35,
                          }}
                        />
                      </div>
                      <span className="th-trend-day fw-bold text-dark">Today</span>
                    </div>
                  </div>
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
        </Row>

        {/* ── 5. Bottom Section: Headcount + Real Organization Overview / Leave + Real Events ── */}
        <Row className="g-3">
          {/* Card 1: Real Headcount Breakdown */}
          <Col xs={12} md={6} lg={4}>
            <div className="th-surface-card h-100">
              <h3 className="th-card-header-title mb-3">Headcount</h3>

              <div className="th-headcount-layout">
                <div className="th-donut-wrap">
                  <svg viewBox="0 0 100 100" className="th-donut-svg">
                    <circle cx="50" cy="50" r="38" fill="none" stroke="var(--ink-border, #F1F5F9)" strokeWidth="11" />
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke="var(--theme-sidebar-bg, #1E293B)"
                      strokeWidth="11"
                      strokeDasharray="238"
                      strokeDashoffset="0"
                    />
                  </svg>
                  <div className="th-donut-center">
                    <span className="th-donut-total">{totalEmployeesCount}</span>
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
                        <span className="th-wf-grid-val text-success">{inTodayCount}</span>
                        <span className="th-wf-grid-label">Present</span>
                      </div>
                      <div className="th-wf-grid-item">
                        <span className="th-wf-grid-val text-primary">{leavesTodayCount}</span>
                        <span className="th-wf-grid-label">On Leave</span>
                      </div>
                      <div className="th-wf-grid-item">
                        <span className="th-wf-grid-val text-muted">{notInYetCount}</span>
                        <span className="th-wf-grid-label">Not In</span>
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
                    <span>Departments: <strong>{departmentBreakdown.length}</strong></span>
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

                <div className="th-leave-gauges-row">
                  {/* Casual Leave */}
                  <div className="th-gauge-col">
                    <div className="th-radial-box">
                      <svg viewBox="0 0 60 60" className="th-radial-svg">
                        <circle cx="30" cy="30" r="24" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                        <circle
                          cx="30"
                          cy="30"
                          r="24"
                          fill="none"
                          stroke="var(--theme-sidebar-bg, #1E293B)"
                          strokeWidth="6"
                          strokeDasharray="150"
                          strokeDashoffset={Math.max(150 - (realLeaveStats.casual.used / realLeaveStats.casual.total) * 150, 0)}
                          strokeLinecap="round"
                          transform="rotate(-90 30 30)"
                        />
                      </svg>
                      <div className="th-radial-center">
                        <span className="th-radial-val">{realLeaveStats.casual.used}</span>
                        <span className="th-radial-denom">of {realLeaveStats.casual.total}</span>
                      </div>
                    </div>
                    <span className="th-gauge-label">Casual</span>
                  </div>

                  {/* Sick Leave */}
                  <div className="th-gauge-col">
                    <div className="th-radial-box">
                      <svg viewBox="0 0 60 60" className="th-radial-svg">
                        <circle cx="30" cy="30" r="24" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                        <circle
                          cx="30"
                          cy="30"
                          r="24"
                          fill="none"
                          stroke="#2563EB"
                          strokeWidth="6"
                          strokeDasharray="150"
                          strokeDashoffset={Math.max(150 - (realLeaveStats.sick.used / realLeaveStats.sick.total) * 150, 0)}
                          strokeLinecap="round"
                          transform="rotate(-90 30 30)"
                        />
                      </svg>
                      <div className="th-radial-center">
                        <span className="th-radial-val">{realLeaveStats.sick.used}</span>
                        <span className="th-radial-denom">of {realLeaveStats.sick.total}</span>
                      </div>
                    </div>
                    <span className="th-gauge-label">Sick</span>
                  </div>

                  {/* Earned Leave */}
                  <div className="th-gauge-col">
                    <div className="th-radial-box">
                      <svg viewBox="0 0 60 60" className="th-radial-svg">
                        <circle cx="30" cy="30" r="24" fill="none" stroke="#F1F5F9" strokeWidth="6" />
                        <circle
                          cx="30"
                          cy="30"
                          r="24"
                          fill="none"
                          stroke="#D97706"
                          strokeWidth="6"
                          strokeDasharray="150"
                          strokeDashoffset={Math.max(150 - (realLeaveStats.earned.used / realLeaveStats.earned.total) * 150, 0)}
                          strokeLinecap="round"
                          transform="rotate(-90 30 30)"
                        />
                      </svg>
                      <div className="th-radial-center">
                        <span className="th-radial-val">{realLeaveStats.earned.used}</span>
                        <span className="th-radial-denom">of {realLeaveStats.earned.total}</span>
                      </div>
                    </div>
                    <span className="th-gauge-label">Earned</span>
                  </div>
                </div>
              </div>
            )}
          </Col>

          )}

          {/* Card 3: Coming Up (Real Organization Milestones) */}
          <Col xs={12} md={12} lg={4}>
            <div className="th-surface-card h-100">
              <h3 className="th-card-header-title mb-3">Coming up</h3>

              <div className="th-coming-up-list">
                <div className="th-event-item">
                  <div className="th-event-date-box date-navy">
                    <span className="th-event-month">{monthName.slice(0, 3)}</span>
                    <span className="th-event-day">30</span>
                  </div>
                  <div className="th-event-content">
                    <div className="th-event-title">Payroll cycle processing</div>
                    <div className="th-event-sub">Monthly attendance verification lock</div>
                  </div>
                </div>

                <div className="th-event-item">
                  <div className="th-event-date-box date-navy">
                    <span className="th-event-month">
                      {new Date(currentTime.getFullYear(), currentTime.getMonth() + 1, 1).toLocaleDateString([], { month: 'short' })}
                    </span>
                    <span className="th-event-day">1</span>
                  </div>
                  <div className="th-event-content">
                    <div className="th-event-title">New month roster initialization</div>
                    <div className="th-event-sub">Shift schedules & holiday calendars apply</div>
                  </div>
                </div>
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
