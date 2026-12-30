import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import {
  Container,
  Row,
  Col,
  Card,
  Form,
  Badge,
  Table,
  InputGroup,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  FaClock, FaCalendarAlt, FaCheckCircle, FaExclamationTriangle,
  FaSearch, FaEdit, FaHistory, FaUser, FaChevronLeft, FaChevronRight,
  FaUsers, FaChartLine, FaMapMarkerAlt, FaExclamationCircle, FaArrowLeft, FaPlus,
  FaCalendarPlus, FaShieldAlt, FaInfoCircle, FaBuilding, FaSitemap, FaFileAlt,
  FaFileContract, FaCheck, FaTimes, FaFilter, FaDownload, FaCrosshairs, FaCheckDouble, FaUmbrellaBeach,
  FaUserCheck
} from 'react-icons/fa';
import { LuCheck } from 'react-icons/lu';
import { useSelector, useDispatch } from 'react-redux';
import { selectAuthUser, useHasPermission } from '../../redux/slices/authSlice';
import ManualAttendanceModal from '../../Components/Attendance/ManualAttendanceModal';
import EmptyState from '../../Components/Common/EmptyState';
import PaginationBar from '../../Components/Common/PaginationBar';
import StatusBadge from '../../Components/Common/StatusBadge';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import { toast } from '../../Components/Common/StateToast';
import {
  fetchTodayAttendance,
  sendGeofencePing,
  fetchMyAttendance,
  fetchAttendanceByMonth,
  fetchTeamAttendance,
  fetchAttendanceAnalytics,
  updateAttendanceCorrection,
  fetchTeamAttendanceToday,
  postManualAttendanceOverride,
  postBulkHoliday,
  fetchHolidayPreview,
  fetchAttendanceExceptions,
  fetchOvertimeReport,
  fetchAttendanceAuditLog,
  fetchRegularizationRequests,
  submitRegularizationRequest,
  reviewRegularizationRequest,
  fetchMyTeamAttendance,
  fetchPunchSelfieObjectUrl
} from '../../Api/Attendance/attendance';
import { fetchBranchesDropdown } from '../../services/organizationService';
import {
  fetchOrgResource,
  selectAttendancePolicy,
  selectDepartmentsDropdown,
} from '../../redux/slices/organizationSlice';
import { formatTime, formatFullDate, formatShortDate } from '../../utils/dateFormatter';
import { getCurrentCoordinates } from '../../utils/geolocation';
import OptionalHolidays from './OptionalHolidays';
import { useSelfPunch, formatWorkingMinutes, sessionMinutes } from '../../hooks/useSelfPunch';
import SelfieCaptureModal from '../../Components/Attendance/SelfieCaptureModal';
import PunchDevicesPanel from '../../Components/Attendance/PunchDevicesPanel';
import './Attendance.css';

// ── Calendar Helper Utilities ──
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const getTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const DEFAULT_ORG_TIMEZONE = 'Asia/Kolkata';

// Format an absolute instant into a naive local "YYYY-MM-DDTHH:mm" string in
// the organization/branch timezone so the server can parse it timezone-aware.
const formatDateTimeInputInTimezone = (value, timezone) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const tz = timezone || DEFAULT_ORG_TIMEZONE;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const map = {};
    parts.forEach((part) => { map[part.type] = part.value; });
    return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
  } catch {
    return '';
  }
};

const getCalendarDays = (month, year) => {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const blanks = Array(firstDay).fill(null);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  return [...blanks, ...days];
};

const getStatusDotClass = (status) => {
  switch (status) {
    case 'Present': return 'calendar-dot--present';
    case 'Working': return 'calendar-dot--working';
    case 'Late': return 'calendar-dot--late';
    case 'Half Day': return 'calendar-dot--halfday';
    case 'Half Day Leave': return 'calendar-dot--halfday-leave';
    case 'Absent': return 'calendar-dot--absent';
    case 'Leave': return 'calendar-dot--leave';
    case 'Weekend': return 'calendar-dot--weekend';
    default: return '';
  }
};

// Helper to resolve display info for employee - honest data mapping without fabricated defaults
function getEmployeeDisplayInfo(r) {
  if (!r) return { name: 'Unknown Employee', sub: '', initials: '?', code: 'N/A', dept: 'Unassigned', branch: 'Unassigned' };

  const u = (r.userId && typeof r.userId === 'object') ? r.userId
          : (r.user && typeof r.user === 'object') ? r.user
          : (r.employeeId && typeof r.employeeId === 'object') ? r.employeeId
          : (r.employee && typeof r.employee === 'object') ? r.employee
          : null;

  let fName = u?.firstName || r.firstName || r.employeeFirstName || '';
  let lName = u?.lastName || r.lastName || r.employeeLastName || '';
  let fullName = `${fName} ${lName}`.trim();

  if (!fullName) {
    fullName = u?.name || u?.employeeName || u?.userName || r.employeeName || r.name || r.userName || '';
  }

  const subText = u?.email || r.email || r.userEmail || u?.designation || r.designation || '';
  const empCode = u?.employeeCode || u?.employeeId || r.employeeCode || r.employeeId || 'N/A';
  const deptName = u?.departmentId?.departmentName || u?.department || r.department || 'Unassigned';
  const branchName = u?.branchId?.branchName || r.branchId?.branchName || r.branchName || 'Unassigned';

  if (!fullName && subText) fullName = subText;

  let initials = '';
  if (fName && lName) {
    initials = (fName[0] + lName[0]).toUpperCase();
  } else if (fullName) {
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      initials = (parts[0][0] + parts[1][0]).toUpperCase();
    } else if (parts[0]) {
      initials = parts[0][0].toUpperCase();
    }
  }
  if (!initials) initials = '?';

  return {
    name: fullName || 'Unknown Employee',
    sub: subText,
    initials,
    code: empCode,
    dept: deptName,
    branch: branchName
  };
}

// ── Reusable Calendar Component ──
function AttendanceCalendar({ monthlyRecords, month, year, onMonthChange, onDayClick, loading }) {
  const calendarDays = getCalendarDays(month, year);
  const todayStr = getTodayString();

  const recordMap = {};
  (monthlyRecords || []).forEach(r => { recordMap[r.date] = r; });

  const handlePrev = () => {
    if (month === 1) onMonthChange(12, year - 1);
    else onMonthChange(month - 1, year);
  };

  const handleNext = () => {
    if (month === 12) onMonthChange(1, year + 1);
    else onMonthChange(month + 1, year);
  };

  return (
    <Card className="border-0 shadow-sm attendance-calendar rounded-4 overflow-hidden bg-white">
      <div className="calendar-header d-flex justify-content-between align-items-center p-3 px-4 border-bottom">
        <button type="button" className="calendar-nav-btn" onClick={handlePrev} title="Previous Month" aria-label="Previous Month">
          <FaChevronLeft size={12} />
        </button>
        <span className="calendar-month-label fw-bold">
          {MONTH_NAMES[month - 1]} {year}
        </span>
        <button type="button" className="calendar-nav-btn" onClick={handleNext} title="Next Month" aria-label="Next Month">
          <FaChevronRight size={12} />
        </button>
      </div>

      <div className="calendar-weekdays">
        {WEEKDAYS.map(d => (
          <div key={d} className="calendar-weekday">{d}</div>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <LoadingSpinner color="success" size="sm" className="me-2" />
          <span className="small text-muted">Loading attendance calendar...</span>
        </div>
      ) : (
        <div className="calendar-days">
          {calendarDays.map((day, idx) => {
            if (day === null) return <div key={`blank-${idx}`} className="calendar-day calendar-day--empty" />;

            const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const record = recordMap[dateStr];
            const status = record?.status || '';
            const isLate = record?.isLate === true || status === 'Late';
            const isToday = dateStr === todayStr;
            const dayOfWeek = new Date(`${dateStr}T00:00:00`).getDay();
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
            const isFuture = dateStr > todayStr;
            const dotClass = isLate ? 'calendar-dot--late' : getStatusDotClass(status);
            // Only days with a real record open the correction flow on click;
            // keyboard access mirrors that exact condition (no behavior change).
            const isDayActionable = Boolean(record && !record.isGenerated && onDayClick);

            return (
              <div
                key={dateStr}
                className={`calendar-day ${isToday ? 'calendar-day--today' : ''} ${isWeekend && !record?.loginTime ? 'calendar-day--weekend' : ''} ${isFuture && !record ? 'calendar-day--future' : ''}`}
                onClick={() => record && !record.isGenerated && onDayClick && onDayClick(record)}
                title={record ? `${dateStr}: ${status}` : dateStr}
                role={isDayActionable ? "button" : undefined}
                tabIndex={isDayActionable ? 0 : undefined}
                aria-label={isDayActionable ? `${dateStr}: ${status}. Activate to request a correction.` : undefined}
                onKeyDown={isDayActionable ? (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onDayClick(record);
                  }
                } : undefined}
              >
                <span>{day}</span>
                {dotClass && <div className={`calendar-dot ${dotClass}`} />}
              </div>
            );
          })}
        </div>
      )}

      <div className="calendar-legend">
        <div className="calendar-legend-item"><div className="legend-dot dot-present" /> Present</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-late" /> Late</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-halfday" /> Half Day Attendance</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-leave" /> Full Day Leave</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-halfday-leave" /> Half Day Leave</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-absent" /> Absent</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-working" /> Working</div>
        <div className="calendar-legend-item"><div className="legend-dot dot-weekend" /> Weekend</div>
      </div>
    </Card>
  );
}

// ── Location Verification Modal ──
const hasCoords = (loc) =>
  loc && Number.isFinite(Number(loc.latitude)) && Number.isFinite(Number(loc.longitude)) &&
  !(Number(loc.latitude) === 0 && Number(loc.longitude) === 0);

const mapLink = (loc) =>
  `https://www.google.com/maps?q=${Number(loc.latitude).toFixed(6)},${Number(loc.longitude).toFixed(6)}`;

// Punch selfies are private: load them with the session token, never as a
// public link, and free the object URL when the modal closes.
function PunchSelfie({ attendanceId, kind, label }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl = '';
    let alive = true;
    setSrc('');
    setFailed(false);
    fetchPunchSelfieObjectUrl(attendanceId, kind)
      .then((url) => {
        objectUrl = url;
        if (alive) setSrc(url);
        else URL.revokeObjectURL(url);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attendanceId, kind]);
  if (failed) return <div className="extra-small text-muted">Photo could not be loaded.</div>;
  if (!src) return <div className="att-punch-place-selfie att-punch-place-selfie--loading" aria-label="Loading photo" />;
  return (
    <a href={src} target="_blank" rel="noopener noreferrer" className="att-punch-place-selfie">
      <img src={src} alt={`${label} selfie`} />
    </a>
  );
}

function PunchPlace({ label, time, loc, selfieUrl, attendanceId, kind }) {
  return (
    <div className="att-punch-place">
      <div className="att-punch-place-head">
        <span className="fw-semibold">{label}</span>
        <span className="text-muted">{time ? formatTime(time) : '—'}</span>
      </div>
      {hasCoords(loc) ? (
        <a className="att-punch-place-map" href={mapLink(loc)} target="_blank" rel="noopener noreferrer">
          <FaMapMarkerAlt size={11} /> Open on map
          {Number(loc.accuracy) > 0 ? <span className="text-muted"> (within {Math.round(Number(loc.accuracy))} m)</span> : null}
        </a>
      ) : (
        <div className="extra-small text-muted">No GPS location recorded</div>
      )}
      {selfieUrl && attendanceId ? (
        <PunchSelfie attendanceId={attendanceId} kind={kind} label={label} />
      ) : null}
    </div>
  );
}

function LocationModal({ show, onHide, record }) {
  if (!record) return null;
  const isField = String(record.locationType || '').toUpperCase() === 'FIELD';
  const isGeofenceInside = record.lastKnownLocation?.isInsideGeofence !== false;
  const distance = Number(record.lastKnownLocation?.distanceFromOffice) || 0;
  const inLoc = hasCoords(record.punchInLocation) ? record.punchInLocation : record.workingSessions?.[0]?.startLocation;
  const outLoc = record.punchOutLocation;

  return (
    <Modal show={show} onHide={onHide} centered size="sm">
      <Modal.Header className="border-0 pb-0">
        <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2">
          <FaMapMarkerAlt className="text-primary" /> Punch location
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-3">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="fw-bold text-dark">{isField ? 'Field' : (record.locationType || 'Office')}</span>
          {!isField && (
            <Badge bg={isGeofenceInside ? 'success' : 'warning'} className="rounded-pill px-2 py-1">
              {isGeofenceInside ? 'Inside office area' : `Outside office area${distance ? ` (${distance} m)` : ''}`}
            </Badge>
          )}
        </div>
        <PunchPlace label="Punch in" time={record.loginTime} loc={inLoc} selfieUrl={record.punchInSelfieUrl} attendanceId={record._id} kind="in" />
        {record.logoutTime ? (
          <PunchPlace label="Punch out" time={record.logoutTime} loc={outLoc} selfieUrl={record.punchOutSelfieUrl} attendanceId={record._id} kind="out" />
        ) : null}
        <div className="text-end mt-2">
          <Button variant="secondary" size="sm" onClick={onHide}>Close</Button>
        </div>
      </Modal.Body>
    </Modal>
  );
}

// Static status badge — same map, classes and N/A fallback as before,
// rendered through the shared StatusBadge (shared pill shape appended).
const ATTENDANCE_STATUS_MAP = {
  Present: { bg: 'success-subtle', className: 'text-success border-success-subtle' },
  Working: { bg: 'info-subtle', className: 'text-info border-info-subtle' },
  Late: { bg: 'warning-subtle', className: 'text-warning border-warning-subtle' },
  'Half Day': { bg: 'secondary-subtle', className: 'text-secondary border-secondary-subtle' },
  Absent: { bg: 'danger-subtle', className: 'text-danger border-danger-subtle' },
  Weekend: { bg: 'light', className: 'text-muted' },
  Leave: { bg: 'primary-subtle', className: 'text-primary border-primary-subtle' },
};
const ATTENDANCE_STATUS_DEFAULT = { bg: 'light', className: 'text-dark' };
const ATTENDANCE_BADGE_CLASS = 'border px-2.5 py-0.5 rounded-pill fw-semibold att-badge-status-compact';

function renderStatusBadgeStatic(status) {
  return (
    <StatusBadge
      status={status}
      map={ATTENDANCE_STATUS_MAP}
      defaultEntry={ATTENDANCE_STATUS_DEFAULT}
      className={ATTENDANCE_BADGE_CLASS}
      fallbackLabel="N/A"
    />
  );
}

// ======================================================
// MAIN ATTENDANCE PAGE COMPONENT
// ======================================================
function Attendance() {
  const user = useSelector(selectAuthUser);
  const rawRole = (user?.roleCode || user?.roleName || '').toUpperCase();

  // Owner identity is the only allowed identity shortcut. Every other
  // attendance capability is derived from permission codes, never from role
  // names, roleCode substrings or priority.
  const isOwner = user?.isOwner === true || rawRole === 'OWNER';

  const hasPermission = useHasPermission();
  const canManualEntry = Boolean(hasPermission && hasPermission('attendance.modify'));
  const canRegularize = Boolean(hasPermission && hasPermission('attendance.regularize.apply'));
  // The Owner does not track attendance, so self-service regularization is hidden.
  const canSelfRegularize = canRegularize && !isOwner;
  const canReviewRegularization = Boolean(hasPermission && (hasPermission('attendance.modify') || hasPermission('attendance.regularize.approve')));
  const {
    canPunchIn,
    canPunchOut,
    message: punchMessage,
    refresh: refreshToday,
    workingMinutes: selfWorkingMinutes,
    punch: doSelfPunch,
    status: selfPunchStatus,
    needsSelfie: selfPunchNeedsSelfie,
    cancelSelfie: cancelSelfPunchSelfie,
    isFieldGps: selfIsFieldGps,
    loading: selfPunchLoading,
    disabledReason: selfPunchDisabledReason,
  } = useSelfPunch();
  const canPunch = canPunchIn || canPunchOut;
  const canReadOwn = Boolean(hasPermission && hasPermission('attendance.read.own'));
  const canReadAll = Boolean(hasPermission && hasPermission('attendance.read.all'));
  const canReadTeam = Boolean(hasPermission && (canReadAll || hasPermission('attendance.read.team')));
  const canViewAudit = Boolean(hasPermission && hasPermission('attendance.audit'));
  const canViewAnalytics = Boolean(hasPermission && hasPermission('attendance.analytics'));

  // Determine initial default tab per role, and reject unauthorized tab URLs
  // so direct links never render an empty/denied view.
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const defaultTab = canReadTeam || canViewAnalytics ? 'overview' : 'my-attendance';
  const isTabAllowed = (tab) => {
    switch (tab) {
      case 'overview':
        return hasPermission('attendance.analytics') || canReadTeam;
      case 'daily':
      case 'logs':
        return canReadTeam;
      case 'exceptions':
      case 'my-team':
        return hasPermission('attendance.read.team');
      case 'overtime':
        return hasPermission('attendance.read.team') || hasPermission('attendance.overtime.view') || canReadOwn;
      case 'regularization':
        return canReadOwn || canRegularize || canManualEntry;
      case 'audit':
        return canViewAudit;
      case 'devices':
        return canManualEntry;
      case 'optional-holidays':
      case 'holiday_list':
        return canReadOwn || canReadTeam;
      case 'my-today':
      case 'my-attendance':
      case 'my-calendar':
      case 'my-history':
        return canReadOwn && !isOwner;
      default:
        return false;
    }
  };
  const requestedTab = tabParam || defaultTab;
  const activeTab = isTabAllowed(requestedTab) ? requestedTab : defaultTab;
  useEffect(() => {
    // Always materialize the effective tab in the URL. Without this, a role
    // whose default tab is not "overview" (e.g. PM -> my-team, Employee ->
    // my-today) shows the correct content but the sidebar highlights/hides the
    // wrong submenu item because it has no tab param to read.
    if (tabParam !== activeTab) {
      setSearchParams((prev) => {
        const sp = new URLSearchParams(prev);
        sp.set('tab', activeTab);
        return sp;
      }, { replace: true });
    }
  }, [tabParam, activeTab, setSearchParams]);
  const setActiveTab = useCallback((nextTab) => {
    setSearchParams((prev) => {
      const sp = new URLSearchParams(prev);
      sp.set('tab', nextTab);
      return sp;
    });
  }, [setSearchParams]);

  // ── Organizational Dropdowns & Filters (URL-persistent) ──
  const [branchesList, setBranchesList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [branchFilter, setBranchFilter] = useState(() => searchParams.get('branch') || '');
  const [departmentFilter, setDepartmentFilter] = useState(() => searchParams.get('dept') || '');
  const [locationFilter, setLocationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [dateFilter, setDateFilter] = useState(() => searchParams.get('date') || getTodayString());
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('q') || '');

  const updateFilterParam = useCallback((key, value) => {
    setSearchParams((prev) => {
      const sp = new URLSearchParams(prev);
      if (value) {
        sp.set(key, value);
      } else {
        sp.delete(key);
      }
      return sp;
    }, { replace: true });
  }, [setSearchParams]);

  // ── Own Attendance / Employee Punch State ──
  const [todayRecord, setTodayRecord] = useState(null);
  const [monthlyRecords, setMonthlyRecords] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [ownLoading, setOwnLoading] = useState(false);

  // ── Team Attendance & Analytics States ──
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [teamRecords, setTeamRecords] = useState([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // ── My Team (PM View) ──
  const [myTeamData, setMyTeamData] = useState(null);
  const [myTeamLoading, setMyTeamLoading] = useState(false);

  // ── Exceptions, Overtime, Audit Log, Regularization States ──
  const [exceptionsList, setExceptionsList] = useState([]);
  const [exceptionsLoading, setExceptionsLoading] = useState(false);
  const [overtimeList, setOvertimeList] = useState([]);
  const [overtimeLoading, setOvertimeLoading] = useState(false);
  const [overtimePage, setOvertimePage] = useState(1);
  const [overtimeTotalPages, setOvertimeTotalPages] = useState(1);
  const [overtimeTotal, setOvertimeTotal] = useState(0);
  const [auditLogList, setAuditLogList] = useState([]);
  const [auditLogLoading, setAuditLogLoading] = useState(false);
  const [auditLogPage, setAuditLogPage] = useState(1);
  const [auditLogTotalPages, setAuditLogTotalPages] = useState(1);
  const [auditLogTotal, setAuditLogTotal] = useState(0);
  const [regularizationList, setRegularizationList] = useState([]);
  const [regularizationLoading, setRegularizationLoading] = useState(false);
  const [attendancePolicy, setAttendancePolicy] = useState(null);
  const [effectiveAttendanceMode, setEffectiveAttendanceMode] = useState('');
  const [orgTimezone, setOrgTimezone] = useState(DEFAULT_ORG_TIMEZONE);
  const [isFieldStaff, setIsFieldStaff] = useState(false);
  const isManualMode = (effectiveAttendanceMode || attendancePolicy?.attendanceMode || '').toUpperCase() === 'MANUAL';
  const dispatch = useDispatch();
  // Shared default-scope attendance policy + departments (single guarded
  // fetches); scoped per-org policy reads stay direct service calls.
  const attendancePolicyBody = useSelector(selectAttendancePolicy);
  const departmentsShared = useSelector(selectDepartmentsDropdown);

  // Load organization attendance policy for operational punch context (consumed from shared Org slice).
  useEffect(() => {
    dispatch(fetchOrgResource({ key: "attendancePolicy" })).catch(() => null);
  }, [dispatch]);

  // Apply the shared policy body, preserving the legacy success-shape gate.
  useEffect(() => {
    if (attendancePolicyBody?.success && attendancePolicyBody.data) {
      setAttendancePolicy(attendancePolicyBody.data);
    }
  }, [attendancePolicyBody]);

  // ── Modals & Actions ──
  const [locationModalRecord, setLocationModalRecord] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({
    loginTime: '', logoutTime: '', status: 'Present', locationType: 'Office', isLate: false, reason: ''
  });
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);

  // ── Regularization Form Modal ──
  const [showRegFormModal, setShowRegFormModal] = useState(false);
  const [regForm, setRegForm] = useState({
    date: getTodayString(),
    requestType: 'MISSED_PUNCH_OUT',
    requestedStatus: 'Present',
    requestedLoginTime: '',
    requestedLogoutTime: '',
    reason: ''
  });
  const [regSubmitting, setRegSubmitting] = useState(false);

  // ── Regularization Review Modal ──
  const [reviewRegDoc, setReviewRegDoc] = useState(null);
  const [showRegReviewModal, setShowRegReviewModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const [feedbackMessage, setFeedbackMessage] = useState({ type: '', text: '' });

  // All page-level attendance feedback uses the global unified StateToast system.
  useEffect(() => {
    if (!feedbackMessage.text) return;
    const type = feedbackMessage.type;
    const kind =
      type === 'danger' || type === 'error'
        ? 'error'
        : type === 'warning'
          ? 'warning'
          : type === 'success'
            ? 'success'
            : 'info';
    toast[kind]('Attendance', feedbackMessage.text);
  }, [feedbackMessage]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load dropdown lists only when the user can view team/org attendance filters.
  const canLoadBranchFilter = isOwner || canReadAll || hasPermission('branch.view') || hasPermission('organization.branches.view');
  const canLoadDepartmentFilter =
    isOwner ||
    canReadAll ||
    canReadTeam ||
    hasPermission('department.view') ||
    hasPermission('organization.departments.view');

  useEffect(() => {
    if (!canLoadBranchFilter && !canLoadDepartmentFilter) return;
    const loadDropdowns = async () => {
      try {
        const [bData] = await Promise.all([
          canLoadBranchFilter ? fetchBranchesDropdown().catch(() => []) : Promise.resolve([]),
          canLoadDepartmentFilter
            ? dispatch(fetchOrgResource({ key: "departments" })).catch(() => null)
            : Promise.resolve(null),
        ]);
        setBranchesList(bData || []);
      } catch (err) {
        console.warn("Failed loading org dropdowns:", err);
      }
    };
    loadDropdowns();
  }, [dispatch, canLoadBranchFilter, canLoadDepartmentFilter]);

  // Apply the shared departments list (same array contract as before).
  useEffect(() => {
    setDepartmentsList(departmentsShared || []);
  }, [departmentsShared]);

  // ── Loaders ──
  const loadTodayData = useCallback(async () => {
    if (!canReadOwn) return;
    try {
      const res = await fetchTodayAttendance();
      if (res?.success) {
        setTodayRecord(res.data);
        if (res.timezone) {
          setOrgTimezone(res.timezone);
        }
        setIsFieldStaff(
          Boolean(
            res.isFieldStaff ||
            String(res.workMode || '').toUpperCase() === 'FIELD'
          )
        );
        if (res.attendanceMode) {
          setEffectiveAttendanceMode(String(res.attendanceMode).toUpperCase());
        }
      }
    } catch (err) { console.warn("Today attendance load:", err.message); }
  }, [canReadOwn]);

  // ── Foreground geofence heartbeat (3-minute cadence) ──
  // Keeps active working time paused while the employee is outside the
  // permitted office area in GEOFENCE / BOTH modes.
  useEffect(() => {
    const heartbeatMode = String(
      effectiveAttendanceMode || attendancePolicy?.attendanceMode || ''
    ).toUpperCase();
    const requiresGeofenceHeartbeat = heartbeatMode === 'GEOFENCE' || heartbeatMode === 'BOTH';
    const hasActiveSession = Boolean(
      todayRecord?._id && todayRecord?.loginTime && !todayRecord?.logoutTime
    );

    if (!requiresGeofenceHeartbeat || !hasActiveSession || !canPunch || isFieldStaff) {
      return undefined;
    }

    let isMounted = true;
    let isPinging = false;

    const sendHeartbeat = async () => {
      if (!isMounted || isPinging) return;
      isPinging = true;

      try {
        const coords = await getCurrentCoordinates();
        if (!isMounted) return;

        const pingResult = await sendGeofencePing({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy || 0,
        });

        if (isMounted && pingResult?.success && pingResult?.data) {
          setTodayRecord((prev) => {
            if (!prev || prev.logoutTime) return prev;
            return {
              ...prev,
              isSessionPaused: pingResult.data.isSessionPaused,
              lastHeartbeatAt: pingResult.data.lastHeartbeatAt || prev.lastHeartbeatAt,
              lastKnownLocation: {
                ...(prev.lastKnownLocation || {}),
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy || 0,
                distanceFromOffice: pingResult.data.distanceFromOffice,
                isInsideGeofence: pingResult.data.isInsideGeofence,
              },
            };
          });
        }
      } catch (err) {
        // Background heartbeat failures must never interrupt attendance actions.
        console.warn('Geofence heartbeat notice:', err.message);
      } finally {
        isPinging = false;
      }
    };

    sendHeartbeat();
    const intervalId = setInterval(sendHeartbeat, 3 * 60 * 1000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [
    todayRecord?._id,
    todayRecord?.loginTime,
    todayRecord?.logoutTime,
    effectiveAttendanceMode,
    attendancePolicy?.attendanceMode,
    isFieldStaff,
    canPunch,
  ]);

  const loadOwnMonthly = useCallback(async () => {
    setOwnLoading(true);
    try {
      const res = await fetchAttendanceByMonth(selectedMonth, selectedYear);
      if (res?.success) setMonthlyRecords(res.data || []);
    } catch (err) {
      setFeedbackMessage({ type: 'danger', text: err.message || 'Failed to load attendance calendar.' });
    } finally { setOwnLoading(false); }
  }, [selectedMonth, selectedYear]);

  const loadAnalytics = useCallback(async () => {
    if (!canViewAnalytics) return;
    setAnalyticsLoading(true);
    try {
      const res = await fetchAttendanceAnalytics({
        branchId: branchFilter, departmentId: departmentFilter, locationId: locationFilter, date: dateFilter
      });
      if (res?.success) setAnalyticsData(res.data);
    } catch (err) { console.warn("Analytics load error:", err.message); }
    finally { setAnalyticsLoading(false); }
  }, [branchFilter, departmentFilter, locationFilter, dateFilter, canViewAnalytics]);

  const loadTeamRecords = useCallback(async () => {
    setTeamLoading(true);
    try {
      const res = await fetchTeamAttendance({
        search: debouncedSearch,
        status: statusFilter,
        date: dateFilter,
        branchId: branchFilter,
        departmentId: departmentFilter,
        locationId: locationFilter,
        page: currentPage,
        limit: 15
      });
      if (res?.success) {
        setTeamRecords(res.data || []);
        setTotalPages(res.totalPages || 1);
        setTotalRecords(res.total || 0);
      }
    } catch (err) {
      setFeedbackMessage({ type: 'danger', text: err.message || 'Failed to load team records.' });
    } finally { setTeamLoading(false); }
  }, [debouncedSearch, statusFilter, dateFilter, branchFilter, departmentFilter, locationFilter, currentPage]);

  const loadMyTeam = useCallback(async () => {
    setMyTeamLoading(true);
    try {
      const res = await fetchMyTeamAttendance();
      if (res?.success) setMyTeamData(res.data);
    } catch (err) { console.warn("My team load error:", err.message); }
    finally { setMyTeamLoading(false); }
  }, []);

  const loadExceptions = useCallback(async () => {
    setExceptionsLoading(true);
    try {
      const res = await fetchAttendanceExceptions({
        date: dateFilter, branchId: branchFilter, departmentId: departmentFilter
      });
      if (res?.success) setExceptionsList(res.data || []);
    } catch (err) { console.warn("Exceptions load error:", err.message); }
    finally { setExceptionsLoading(false); }
  }, [dateFilter, branchFilter, departmentFilter]);

  const loadOvertime = useCallback(async () => {
    setOvertimeLoading(true);
    try {
      const res = await fetchOvertimeReport({
        branchId: branchFilter,
        departmentId: departmentFilter,
        date: dateFilter,
        search: debouncedSearch,
        page: overtimePage,
        limit: 15
      });
      if (res?.success) {
        setOvertimeList(res.data || []);
        setOvertimeTotal(res.total || (res.data || []).length);
        setOvertimeTotalPages(res.totalPages || 1);
      }
    } catch (err) { console.warn("Overtime load error:", err.message); }
    finally { setOvertimeLoading(false); }
  }, [branchFilter, departmentFilter, dateFilter, debouncedSearch, overtimePage]);

  const loadAuditLog = useCallback(async () => {
    setAuditLogLoading(true);
    try {
      const res = await fetchAttendanceAuditLog({
        search: debouncedSearch,
        branchId: branchFilter,
        departmentId: departmentFilter,
        page: auditLogPage,
        limit: 15
      });
      if (res?.success) {
        setAuditLogList(res.data || []);
        setAuditLogTotal(res.total || (res.data || []).length);
        setAuditLogTotalPages(res.totalPages || 1);
      }
    } catch (err) { console.warn("Audit log load error:", err.message); }
    finally { setAuditLogLoading(false); }
  }, [debouncedSearch, branchFilter, departmentFilter, auditLogPage]);

  const loadRegularization = useCallback(async () => {
    setRegularizationLoading(true);
    try {
      const res = await fetchRegularizationRequests();
      if (res?.success) setRegularizationList(res.data || []);
    } catch (err) { console.warn("Regularization load error:", err.message); }
    finally { setRegularizationLoading(false); }
  }, []);

  // Trigger loads based on activeTab
  useEffect(() => {
    loadTodayData();
    if (activeTab === 'overview') {
      loadAnalytics();
      loadTeamRecords();
    } else if (activeTab === 'daily' || activeTab === 'logs') {
      loadTeamRecords();
    } else if (
      activeTab === 'my-today' ||
      activeTab === 'my-attendance' ||
      activeTab === 'my-calendar' ||
      activeTab === 'my-history'
    ) {
      loadOwnMonthly();
    } else if (activeTab === 'my-team') {
      loadMyTeam();
    } else if (activeTab === 'exceptions') {
      loadExceptions();
    } else if (activeTab === 'regularization') {
      loadRegularization();
    } else if (activeTab === 'overtime') {
      loadOvertime();
    } else if (activeTab === 'audit') {
      loadAuditLog();
    }
  }, [activeTab, loadAnalytics, loadTeamRecords, loadOwnMonthly, loadMyTeam, loadExceptions, loadRegularization, loadOvertime, loadAuditLog, loadTodayData]);

  // Punching happens in the profile drawer / Dashboard (useSelfPunch); this page
  // relays feedback and refreshes its own data after the shared event.
  useEffect(() => {
    if (punchMessage?.text) setFeedbackMessage(punchMessage);
  }, [punchMessage]);

  useEffect(() => {
    const onPunch = () => {
      loadTodayData();
      loadOwnMonthly();
      refreshToday();
    };
    window.addEventListener('teamhub:attendance-updated', onPunch);
    return () => window.removeEventListener('teamhub:attendance-updated', onPunch);
  }, [loadTodayData, loadOwnMonthly, refreshToday]);

  // Open Correction Modal
  const handleOpenCorrection = (record) => {
    const tz = orgTimezone || DEFAULT_ORG_TIMEZONE;
    setSelectedRecord(record);
    setCorrectionForm({
      loginTime: record.loginTime ? formatDateTimeInputInTimezone(record.loginTime, tz) : '',
      logoutTime: record.logoutTime ? formatDateTimeInputInTimezone(record.logoutTime, tz) : '',
      status: record.status || 'Present',
      locationType: record.locationType || 'Office',
      isLate: record.isLate || false,
      reason: ''
    });
    setShowCorrectionModal(true);
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    if (!correctionForm.reason || correctionForm.reason.trim().length < 5) {
      setFeedbackMessage({ type: 'danger', text: 'Audit reason must be at least 5 characters long.' });
      return;
    }
    setCorrectionSubmitting(true);
    try {
      await updateAttendanceCorrection(selectedRecord._id, {
        ...correctionForm,
        timezone: orgTimezone || DEFAULT_ORG_TIMEZONE,
      });
      setFeedbackMessage({ type: 'success', text: 'Attendance record updated successfully with audit trail.' });
      setShowCorrectionModal(false);
      loadTeamRecords();
    } catch (err) {
      setFeedbackMessage({ type: 'danger', text: err.message || 'Correction failed.' });
    } finally { setCorrectionSubmitting(false); }
  };

  // Regularization submit
  const handleRegSubmit = async (e) => {
    e.preventDefault();
    if (!regForm.reason || regForm.reason.trim().length < 5) {
      setFeedbackMessage({ type: 'danger', text: 'Regularization reason must be at least 5 characters long.' });
      return;
    }
    setRegSubmitting(true);
    try {
      await submitRegularizationRequest(regForm);
      setFeedbackMessage({ type: 'success', text: 'Regularization request submitted successfully!' });
      setShowRegFormModal(false);
      loadRegularization();
    } catch (err) {
      setFeedbackMessage({ type: 'danger', text: err.message || 'Submission failed.' });
    } finally { setRegSubmitting(false); }
  };

  // Regularization review
  const handleReviewReg = async (status) => {
    setReviewSubmitting(true);
    try {
      await reviewRegularizationRequest(reviewRegDoc._id, { status, rejectionReason });
      setFeedbackMessage({ type: 'success', text: `Request ${status.toLowerCase()} successfully!` });
      setShowRegReviewModal(false);
      loadRegularization();
      loadTeamRecords();
    } catch (err) {
      setFeedbackMessage({ type: 'danger', text: err.message || 'Review failed.' });
    } finally { setReviewSubmitting(false); }
  };

  return (
    <PageShell className="attendance-page-shell">
      {/* ── Top Page Header & Context (Role Tailored) ── */}
      <PageHeader
        title={
          isOwner || canReadAll
            ? 'Attendance'
            : canReadTeam
            ? 'Team Attendance'
            : canViewAudit
            ? 'Attendance Overview (Read-Only)'
            : `My Attendance — ${user?.firstName || 'Employee'}`
        }
        subtitle={
          <span className="small text-muted d-flex align-items-center gap-2 flex-wrap">
            <span>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            {analyticsData?.dayType && (
              <>
                <span>·</span>
                <span className="badge bg-light text-dark border">{analyticsData.dayType.label}</span>
              </>
            )}
          </span>
        }
        actions={
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {canManualEntry && (
              <Button
                variant="outline"
                size="sm"
                className="attendance-manual-btn px-3 fw-semibold d-flex align-items-center gap-1.5"
                onClick={() => setShowManualModal(true)}
              >
                <FaUserCheck size={12} /> Manual Attendance
              </Button>
            )}
            {canSelfRegularize && (
              <Button
                variant="primary"
                size="sm"
                className="attendance-regularization-btn px-3 fw-semibold d-flex align-items-center gap-1.5"
                onClick={() => setShowRegFormModal(true)}
              >
                <FaPlus size={11} /> Request Regularization
              </Button>
            )}
          </div>
        }
      />



      {/* ── Organizational Scope Filter Bar (permission-based) ── */}
      {(isOwner || canReadTeam || canViewAudit) && (activeTab === 'overview' || activeTab === 'daily' || activeTab === 'exceptions' || activeTab === 'overtime' || activeTab === 'audit') && (
        <Card className="border-0 shadow-sm rounded-4 p-3 mb-3 bg-white">
          <Row className="g-2 align-items-center">
            {(isOwner || canReadAll) && (
              <Col md={3} sm={6}>
                <Form.Label htmlFor="att-filter-branch" className="extra-small fw-bold text-muted mb-1 d-flex align-items-center gap-1">
                  <FaBuilding /> Organization Branch
                </Form.Label>
                <Form.Select
                  id="att-filter-branch"
                  size="sm"
                  value={branchFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBranchFilter(val);
                    updateFilterParam('branch', val);
                    setCurrentPage(1);
                  }}
                  className="rounded-3 border-secondary-subtle"
                >
                  <option value="">All Branches (Entire Organization)</option>
                  {branchesList.map(b => (
                    <option key={b._id} value={b._id}>{b.branchName}</option>
                  ))}
                </Form.Select>
              </Col>
            )}

            <Col md={3} sm={6}>
              <Form.Label htmlFor="att-filter-dept" className="extra-small fw-bold text-muted mb-1 d-flex align-items-center gap-1">
                <FaSitemap /> Department
              </Form.Label>
              <Form.Select
                id="att-filter-dept"
                size="sm"
                value={departmentFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setDepartmentFilter(val);
                  updateFilterParam('dept', val);
                  setCurrentPage(1);
                }}
                className="rounded-3 border-secondary-subtle"
              >
                <option value="">All Departments</option>
                {departmentsList.map(d => (
                  <option key={d._id} value={d._id}>{d.departmentName}</option>
                ))}
              </Form.Select>
            </Col>

            <Col md={2} sm={6}>
              <Form.Label htmlFor="att-filter-date" className="extra-small fw-bold text-muted mb-1 d-flex align-items-center gap-1">
                <FaCalendarAlt /> Date
              </Form.Label>
              <Form.Control
                id="att-filter-date"
                type="date"
                size="sm"
                value={dateFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setDateFilter(val);
                  updateFilterParam('date', val);
                }}
                className="rounded-3 border-secondary-subtle"
              />
            </Col>

            <Col md={2} sm={6}>
              <Form.Label htmlFor="att-filter-status" className="extra-small fw-bold text-muted mb-1 d-flex align-items-center gap-1">
                <FaFilter /> Status
              </Form.Label>
              <Form.Select
                id="att-filter-status"
                size="sm"
                value={statusFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStatusFilter(val);
                  updateFilterParam('status', val);
                  setCurrentPage(1);
                }}
                className="rounded-3 border-secondary-subtle"
              >
                <option value="">All Statuses</option>
                <option value="Present">Present</option>
                <option value="Working">Working</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
                <option value="Weekly Off">Weekly Off</option>
                <option value="Holiday">Holiday</option>
                <option value="Scheduled">Scheduled (upcoming day)</option>
              </Form.Select>
            </Col>

            <Col md={2} sm={12}>
              <Form.Label htmlFor="att-filter-search" className="extra-small fw-bold text-muted mb-1">Search Employee</Form.Label>
              <InputGroup size="sm">
                <Form.Control
                  id="att-filter-search"
                  placeholder="Name / Code..."
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    updateFilterParam('q', val);
                  }}
                  className="rounded-start-3"
                />
                <Button variant="secondary" className="rounded-end-3" aria-label="Search filter">
                  <FaSearch size={12} />
                </Button>
              </InputGroup>
            </Col>
          </Row>
        </Card>
      )}

      {/* ── TAB CONTENT 1: OVERVIEW & COMMAND CENTER ── */}
      {activeTab === 'overview' && (
        <>
          {/* Unified Executive KPI Metrics Strip - CSS Grid */}
          {/* KPI totals need attendance.analytics; team managers see the roster below. */}
          {canViewAnalytics && (
          <Card className="th-attendance-metrics-strip mb-3 border bg-white shadow-xs p-0 overflow-hidden">
            <div className="th-kpi-grid">
              <div className="th-kpi-col">
                <span className="th-kpi-label">EMPLOYEES</span>
                <span className="th-kpi-num">{analyticsData?.totalEmployees || 0}</span>
                <span className="th-kpi-sub">In your view</span>
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label text-success">PRESENT</span>
                <span className="th-kpi-num text-success">{analyticsData?.presentToday || 0}</span>
                <span className="th-kpi-sub">Checked in</span>
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label">ACTIVE</span>
                <span className="th-kpi-num">{analyticsData?.currentlyWorking || 0}</span>
                <span className="th-kpi-sub">Working now</span>
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label text-danger">ABSENT</span>
                {analyticsData?.dayType ? (
                  <>
                    <span className="th-kpi-num text-muted">-</span>
                    <span className="th-kpi-sub">{analyticsData.dayType.label}</span>
                  </>
                ) : analyticsData?.isUpcoming ? (
                  <>
                    <span className="th-kpi-num text-muted">-</span>
                    <span className="th-kpi-sub">Upcoming day, not counted yet</span>
                  </>
                ) : (
                  <>
                    <span className="th-kpi-num text-danger">{analyticsData?.absentToday || 0}</span>
                    <span className="th-kpi-sub">Not checked in</span>
                  </>
                )}
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label text-warning">LATE</span>
                <span className="th-kpi-num text-warning">{analyticsData?.lateToday || 0}</span>
                <span className="th-kpi-sub">Came in late</span>
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label">HALF DAY</span>
                <span className="th-kpi-num">{analyticsData?.halfDayToday || 0}</span>
                <span className="th-kpi-sub">Worked less than a full day</span>
              </div>
              <div className="th-kpi-col">
                <span className="th-kpi-label">ATTENDANCE %</span>
                {analyticsData?.dayType || analyticsData?.isUpcoming ? (
                  <>
                    <span className="th-kpi-num text-muted">-</span>
                    <span className="th-kpi-sub">Not a working day</span>
                  </>
                ) : (
                  <>
                    <span className="th-kpi-num">{analyticsData?.attendancePercentage ?? 0}%</span>
                    <span className="th-kpi-sub">Present out of everyone</span>
                  </>
                )}
              </div>
            </div>
          </Card>
          )}

          {/* Daily Table Summary */}
          <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
            <h6 className="fw-bold mb-3 d-flex justify-content-between align-items-center">
              <span>
                Attendance for{' '}
                {dateFilter
                  ? new Date(`${dateFilter}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                  : 'today'}
              </span>
              <span className="small text-muted">
                {`${totalRecords || teamRecords.length} people`}
              </span>
            </h6>

            {teamLoading ? (
              <div className="table-responsive" aria-busy="true" aria-label="Loading attendance roster">
                <div className="visually-hidden" role="status">Loading attendance roster, please wait...</div>
                <Table hover responsive className="align-middle small mb-0 table-skeleton">
                  <thead className="bg-light">
                    <tr>
                      <th>Employee</th>
                      <th>ID</th>
                      <th>Branch</th>
                      <th>Department</th>
                      <th>Location</th>
                      <th>Punch In</th>
                      <th>Punch Out</th>
                      <th>Working Hrs</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 1, 2, 3, 4].map((r) => (
                      <tr key={r}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="skeleton-line rounded-circle" style={{ width: '28px', height: '28px', flexShrink: 0 }} />
                            <div>
                              <div className="skeleton-line rounded-1 mb-1" style={{ width: '100px', height: '14px' }} />
                              <div className="skeleton-line rounded-1" style={{ width: '60px', height: '11px' }} />
                            </div>
                          </div>
                        </td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '50px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '70px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '80px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '60px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '55px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '55px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '45px', height: '14px' }} /></td>
                        <td><div className="skeleton-line rounded-pill" style={{ width: '65px', height: '18px' }} /></td>
                        <td><div className="skeleton-line rounded-1" style={{ width: '35px', height: '14px' }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : (
              <>
              <Table hover responsive className="align-middle small mb-0 att-roster-table">
                <thead className="bg-light">
                  <tr>
                    <th>Employee</th>
                    <th>Branch</th>
                    <th>Department</th>
                    <th>Location</th>
                    <th>In</th>
                    <th>Out</th>
                    <th>Hours</th>
                    <th>Status</th>
                    {canManualEntry && <th className="text-end">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {teamRecords.map((r) => {
                    const emp = getEmployeeDisplayInfo(r);
                    return (
                      <tr key={r._id}>
                        <td className="fw-bold">
                          <div className="d-flex align-items-center gap-2">
                            <div className="avatar-circle-sm bg-success text-white rounded-circle d-flex align-items-center justify-content-center fw-bold" style={{ width: 28, height: 28, fontSize: 11 }}>
                              {emp.initials}
                            </div>
                            <div className="min-w-0" title={emp.sub || undefined}>
                              <div className="text-nowrap">{emp.name}</div>
                              <div className="extra-small text-muted fw-normal">{emp.code}</div>
                            </div>
                          </div>
                        </td>
                        <td className="text-nowrap">{String(emp.branch || '—').replace(/\bbranch\b/i, '').trim() || emp.branch}</td>
                        <td className="text-nowrap">{emp.dept && String(emp.dept).toUpperCase() !== 'UNASSIGNED' ? emp.dept : <span className="text-muted">—</span>}</td>
                        <td>
                          <Button
                            variant="link"
                            size="sm"
                            className="attendance-location-link p-0 text-decoration-none extra-small fw-semibold d-flex align-items-center gap-1"
                            onClick={() => { setLocationModalRecord(r); setShowLocationModal(true); }}
                          >
                            <FaMapMarkerAlt size={11} /> {r.locationType || 'Office'}
                          </Button>
                        </td>
                        <td className="text-success fw-semibold">{r.loginTime ? formatTime(r.loginTime) : '—'}</td>
                        <td className="text-danger fw-semibold">{r.logoutTime ? formatTime(r.logoutTime) : (r.loginTime ? 'Working...' : '—')}</td>
                        <td className="fw-bold">{r.totalHours ? `${r.totalHours} hrs` : '0 hrs'}</td>
                        <td className="text-nowrap">{renderStatusBadgeStatic(r.status)}</td>
                        {canManualEntry && (
                          <td className="text-end">
                            <Button
                              variant="light"
                              size="sm"
                              className="btn-icon p-1 rounded-circle border"
                              onClick={() => handleOpenCorrection(r)}
                              title="Edit / Correct Attendance"
                            >
                              <FaEdit size={12} className="text-muted" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
              {totalPages > 1 && (
                <PaginationBar
                  size="sm"
                  variant="prev-next"
                  page={currentPage}
                  totalPages={totalPages}
                  onPageChange={(p) => setCurrentPage(p)}
                  info={
                    <span className="extra-small text-muted">
                      {`${(currentPage - 1) * 15 + 1}–${Math.min(currentPage * 15, totalRecords)} of ${totalRecords} people`}
                    </span>
                  }
                  wrapperClassName="d-flex justify-content-between align-items-center mt-3"
                  paginationClassName="mb-0"
                />
              )}
              </>
            )}
          </Card>
        </>
      )}

      {/* ── TAB CONTENT 2: DAILY ATTENDANCE TABLE ── */}
      {(activeTab === 'daily' || activeTab === 'logs') && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">Detailed Attendance Directory</h6>
            <div className="small text-muted">Total: {totalRecords} records</div>
          </div>

          <Table hover responsive className="align-middle small mb-0">
            <thead className="bg-light">
              <tr>
                <th>Employee</th>
                <th>Employee ID</th>
                <th>Branch</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Location</th>
                <th>Shift</th>
                <th>Punch In</th>
                <th>Punch Out</th>
                <th>Hours</th>
                <th>Status</th>
                <th>Source</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {teamRecords.map((r) => {
                const emp = getEmployeeDisplayInfo(r);
                return (
                  <tr key={r._id}>
                    <td className="fw-bold">{emp.name}</td>
                    <td>{emp.code}</td>
                    <td><Badge bg="secondary-subtle" text="secondary">{emp.branch}</Badge></td>
                    <td><Badge bg="info-subtle" text="info">{emp.dept}</Badge></td>
                    <td className="text-muted">{r.userId?.designation || 'Staff'}</td>
                    <td>
                      <Button
                        variant="link"
                        size="sm"
                        className="attendance-location-link p-0 text-decoration-none extra-small fw-semibold"
                        onClick={() => { setLocationModalRecord(r); setShowLocationModal(true); }}
                      >
                        <FaMapMarkerAlt size={10} className="me-1" />
                        {r.locationType || 'Office'}
                      </Button>
                    </td>
                    <td className="extra-small text-muted">{r.shiftId?.shiftName || 'Not assigned'}</td>
                    <td className="text-success fw-semibold">{r.loginTime ? formatTime(r.loginTime) : '—'}</td>
                    <td className="text-danger fw-semibold">{r.logoutTime ? formatTime(r.logoutTime) : (r.loginTime ? 'Working...' : '—')}</td>
                    <td className="fw-bold">{r.totalHours ? `${r.totalHours} h` : '0'}</td>
                    <td>{renderStatusBadgeStatic(r.status)}</td>
                    <td>
                      <Badge
                        bg={r.attendanceSource === 'MANUAL' ? 'warning-subtle' : 'light'}
                        text="dark"
                        className="border extra-small"
                      >
                        {r.attendanceSource === 'GPS' ? 'GEOFENCE' : (r.attendanceSource || 'GEOFENCE')}
                      </Badge>
                    </td>
                    <td>
                      {canManualEntry && (
                        <Button variant="ghost" size="sm" onClick={() => handleOpenCorrection(r)} className="border btn-icon p-1">
                          <FaEdit size={12} className="text-muted" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>

          <PaginationBar
            size="sm"
            variant="prev-next"
            page={currentPage}
            totalPages={totalPages}
            onPageChange={(p) => setCurrentPage(p)}
            info={<span className="extra-small text-muted">Page {currentPage} of {totalPages}</span>}
            wrapperClassName="d-flex justify-content-between align-items-center mt-3"
            paginationClassName="mb-0"
          />
        </Card>
      )}

      {/* ── TAB CONTENT 3: MY TEAM (PROJECT MANAGER) ── */}
      {activeTab === 'my-team' && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <h6 className="fw-bold mb-3 d-flex justify-content-between align-items-center">
            <span>Project Team Roster ({myTeamData?.totalMembers || 0} Members)</span>
            <Badge bg="primary-subtle" text="primary" className="px-3 py-1 rounded-pill">Today: {getTodayString()}</Badge>
          </h6>

          {myTeamLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : (
            <Row className="g-3">
              {(myTeamData?.teamRoster || []).map((m) => (
                <Col md={4} sm={6} key={m.id}>
                  <Card className="border shadow-sm rounded-4 p-3 bg-white h-100">
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div>
                        <div className="fw-bold text-dark">{m.name}</div>
                        <div className="extra-small text-muted">{m.employeeCode} | {m.designation || 'Member'}</div>
                      </div>
                      {renderStatusBadgeStatic(m.status)}
                    </div>
                    <div className="small text-muted mt-2 pt-2 border-top">
                      <div><strong>Punch In:</strong> {m.loginTime ? formatTime(m.loginTime) : '—'}</div>
                      <div><strong>Punch Out:</strong> {m.logoutTime ? formatTime(m.logoutTime) : (m.loginTime ? 'Working...' : '—')}</div>
                      <div><strong>Hours Worked:</strong> {m.totalHours ? `${m.totalHours} hrs` : '0'}</div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </Card>
      )}

      {/* ── TAB CONTENT 4: EXCEPTIONS / MISSING PUNCHES ── */}
      {activeTab === 'exceptions' && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <h6 className="fw-bold mb-3 text-warning d-flex align-items-center gap-2">
            <FaExclamationTriangle /> Attendance Exceptions & Missing Punches
          </h6>

          {exceptionsLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : exceptionsList.length === 0 ? (
            <EmptyState variant="block" className="text-center py-4 text-muted small" title="No attendance exceptions found for selected date." />
          ) : (
            <Table hover responsive className="align-middle small">
              <thead className="bg-light">
                <tr>
                  <th>Employee</th>
                  <th>Exception Type</th>
                  <th>Details</th>
                  <th>Severity</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {exceptionsList.map((ex) => (
                  <tr key={ex.id}>
                    <td className="fw-bold">{ex.employeeName} <span className="text-muted">({ex.employeeCode})</span></td>
                    <td><Badge bg="warning-subtle" text="warning" className="border">{ex.title}</Badge></td>
                    <td>{ex.details}</td>
                    <td>
                      <Badge bg={ex.severity === 'HIGH' ? 'danger' : ex.severity === 'MEDIUM' ? 'warning' : 'info'}>
                        {ex.severity}
                      </Badge>
                    </td>
                    <td>{formatShortDate(ex.date)}</td>
                    <td>
                      {canRegularize && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRegForm({
                              employeeId: ex.employeeId,
                              employeeName: ex.employeeName,
                              employeeCode: ex.employeeCode,
                              date: ex.date,
                              requestType: ex.exceptionType === 'MISSING_PUNCH_OUT' ? 'MISSED_PUNCH_OUT' : 'STATUS_CORRECTION',
                              requestedStatus: 'Present',
                              requestedLoginTime: ex.loginTime ? formatDateTimeInputInTimezone(ex.loginTime, orgTimezone) : '',
                              requestedLogoutTime: '',
                              reason: `Correcting exception: ${ex.title}`
                            });
                            setShowRegFormModal(true);
                          }}
                        >
                          Prompt Regularization
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {/* ── TAB CONTENT 5: REGULARIZATION WORKFLOW ── */}
      {activeTab === 'regularization' && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">Regularization & Missed Punch Requests</h6>
            {canSelfRegularize && (
              <Button variant="primary" size="sm" onClick={() => setShowRegFormModal(true)}>
                + Submit Request
              </Button>
            )}
          </div>

          {regularizationLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : regularizationList.length === 0 ? (
            <EmptyState variant="block" className="text-center py-4 text-muted small" title="No regularization requests found." />
          ) : (
            <Table hover responsive className="align-middle small">
              <thead className="bg-light">
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Requested Status</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {regularizationList.map((r) => (
                  <tr key={r._id}>
                    <td className="fw-bold">{r.employeeId ? `${r.employeeId.firstName || ''} ${r.employeeId.lastName || ''}` : 'Employee'}</td>
                    <td>{formatShortDate(r.date)}</td>
                    <td><Badge bg="light" text="dark" className="border">{r.requestType}</Badge></td>
                    <td><Badge bg="info-subtle" text="info">{r.requestedStatus}</Badge></td>
                    <td className="text-muted">{r.reason}</td>
                    <td>
                      <Badge bg={r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'warning'}>
                        {r.status}
                      </Badge>
                    </td>
                    <td>
                      {r.status === 'PENDING' && canReviewRegularization ? (
                        <Button
                          variant="outline-dark"
                          size="sm"
                          onClick={() => { setReviewRegDoc(r); setShowRegReviewModal(true); }}
                        >
                          Review Request
                        </Button>
                      ) : (
                        <span className="extra-small text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {/* ── TAB CONTENT 6: OVERTIME REPORT ── */}
      {activeTab === 'overtime' && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-dark d-flex align-items-center gap-2 mb-0">
              <FaClock /> Overtime Hours Report
            </h6>
            <Badge bg="primary-subtle" text="primary" className="px-2.5 py-1">
              {overtimeTotal} Total OT Records
            </Badge>
          </div>

          {overtimeLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : overtimeList.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <FaClock size={32} className="text-secondary opacity-50 mb-2" />
              <p className="mb-0 fw-semibold">No Overtime Records Found</p>
              <small className="text-muted">No overtime entries recorded matching the selected filter criteria.</small>
            </div>
          ) : (
            <>
              <Table hover responsive className="align-middle small">
                <thead className="bg-light">
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Date</th>
                    <th>Regular Hours</th>
                    <th>OT Hours</th>
                    <th>Total Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overtimeList.map((ot) => (
                    <tr key={ot.id}>
                      <td className="fw-bold">{ot.employeeName} <span className="text-muted">({ot.employeeCode})</span></td>
                      <td>{ot.department}</td>
                      <td>{formatShortDate(ot.date)}</td>
                      <td>{ot.regularHours} hrs</td>
                      <td className="text-success fw-bold">+{ot.otHours} hrs ({ot.otMinutes} mins)</td>
                      <td className="fw-bold">{ot.totalHours} hrs</td>
                      <td>{renderStatusBadgeStatic(ot.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {overtimeTotalPages > 1 && (
                <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                  <span className="small text-muted">
                    Showing page {overtimePage} of {overtimeTotalPages} ({overtimeTotal} total records)
                  </span>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={overtimePage <= 1}
                      onClick={() => setOvertimePage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={overtimePage >= overtimeTotalPages}
                      onClick={() => setOvertimePage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* ── TAB CONTENT 7: AUDIT LOG (OWNER, ADMIN & HR) ── */}
      {activeTab === 'audit' && (isOwner || canViewAudit) && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-info d-flex align-items-center gap-2 mb-0">
              <FaShieldAlt /> Attendance Manual Correction Audit Trail
            </h6>
            <Badge bg="info-subtle" text="info" className="px-2.5 py-1">
              {auditLogTotal} Total Audit Entries
            </Badge>
          </div>

          {auditLogLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : auditLogList.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <FaShieldAlt size={32} className="text-secondary opacity-50 mb-2" />
              <p className="mb-0 fw-semibold">No Audit Entries Found</p>
              <small className="text-muted">No attendance manual override changes match the current search or scope criteria.</small>
            </div>
          ) : (
            <>
              <Table hover responsive className="align-middle small">
                <thead className="bg-light">
                  <tr>
                    <th>Employee</th>
                    <th>Date</th>
                    <th>Modified By</th>
                    <th>Field</th>
                    <th>Old Value</th>
                    <th>New Value</th>
                    <th>Reason</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogList.map((a, idx) => (
                    <tr key={idx}>
                      <td className="fw-bold">{a.employeeName}</td>
                      <td>{formatShortDate(a.date)}</td>
                      <td><Badge bg="secondary-subtle" text="dark">{a.modifiedByName}</Badge></td>
                      <td>{a.field}</td>
                      <td className="text-danger">{a.oldValue || '—'}</td>
                      <td className="text-success fw-bold">{a.newValue || '—'}</td>
                      <td className="text-muted">{a.reason}</td>
                      <td className="extra-small text-muted">{new Date(a.modifiedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {auditLogTotalPages > 1 && (
                <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                  <span className="small text-muted">
                    Showing page {auditLogPage} of {auditLogTotalPages} ({auditLogTotal} total entries)
                  </span>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditLogPage <= 1}
                      onClick={() => setAuditLogPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditLogPage >= auditLogTotalPages}
                      onClick={() => setAuditLogPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {/* ── TAB CONTENT: OPTIONAL HOLIDAYS (ALL ROLES — EMPLOYEE SELF-SERVICE) ── */}
      {(activeTab === 'optional-holidays' || activeTab === 'holiday_list') && <OptionalHolidays />}

      {activeTab === 'devices' && canManualEntry && <PunchDevicesPanel />}



      {/* ── TAB CONTENT 9: MY TODAY / MY CALENDAR (EMPLOYEE & INTERN / PM) ── */}
      {(activeTab === 'my-today' || activeTab === 'my-attendance' || activeTab === 'my-calendar') && (
        <Row className="g-3 mb-3">
          <Col md={5}>
            {/* Punch Card — hidden for Owner/platform identity */}
            {!isOwner && (
            <Card className="border-0 shadow-sm rounded-4 p-4 bg-white text-center mb-3">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <span className="small fw-bold text-muted d-flex align-items-center gap-1">
                  <FaBuilding className="text-primary" /> {todayRecord?.branchId?.branchName || user?.branchId?.branchName || user?.branchName || 'Office'}
                </span>
                <Badge
                  bg={todayRecord?.loginTime && !todayRecord?.logoutTime ? "success-subtle" : "secondary-subtle"}
                  text={todayRecord?.loginTime && !todayRecord?.logoutTime ? "success" : "secondary"}
                  className="rounded-pill px-2.5 py-1 d-inline-flex align-items-center gap-1"
                >
                  <span className="d-inline-block rounded-circle" style={{ width: 6, height: 6, background: "currentColor" }} aria-hidden="true" />
                  <span>{todayRecord?.locationType || (todayRecord?.loginTime ? 'Verified Punch' : 'Location Pending')}</span>
                </Badge>
              </div>

              <div className="py-3">
                <div className="extra-small text-muted text-uppercase mb-1">Status: {todayRecord?.status || 'Not Checked In'}</div>
                {isManualMode ? (
                  <div className="p-3 my-3 rounded-3 bg-light border text-center">
                    <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                      <FaShieldAlt /> Manual Override Only
                    </span>
                    <h6 className="fw-bold text-dark mb-1">Attendance Managed by HR</h6>
                    <p className="text-muted extra-small mb-3 mx-auto" style={{ maxWidth: 300 }}>
                      Direct attendance punch is disabled for this organization/branch. Attendance records are recorded and managed manually by HR/Admin.
                    </p>
                    {canSelfRegularize && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-pill px-3 py-1 fw-semibold extra-small"
                        onClick={() => setActiveTab('regularization')}
                      >
                        Request Regularization
                      </Button>
                    )}
                  </div>
                ) : isFieldStaff ? (
                  <div className="p-3 my-3 rounded-3 bg-light border text-center">
                    <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                      <FaMapMarkerAlt /> Field Staff
                    </span>
                    <h6 className="fw-bold text-dark mb-1">attendance is marked by your manager/HR</h6>
                    <p className="text-muted extra-small mb-0 mx-auto" style={{ maxWidth: 300 }}>
                      Direct punch is disabled for FIELD employees. Your manager or HR records your attendance with both punch-in and punch-out times.
                    </p>
                  </div>
                ) : (canPunchIn || canPunchOut) ? (
                  <div className="mb-3">
                    <button
                      type="button"
                      className={`att-self-punch-btn ${selfPunchStatus === 'checked_in' ? 'is-out' : 'is-in'}`}
                      onClick={doSelfPunch}
                      disabled={
                        selfPunchLoading ||
                        Boolean(selfPunchDisabledReason) ||
                        (selfPunchStatus === 'checked_in' ? !canPunchOut : !canPunchIn)
                      }
                      title={selfPunchDisabledReason || undefined}
                    >
                      {selfPunchLoading ? 'Working...' : selfPunchStatus === 'checked_in' ? 'Punch out' : selfPunchStatus === 'checked_out' ? 'Punch in again' : 'Punch in'}
                    </button>
                    {selfPunchDisabledReason && (
                      <div className="extra-small text-muted mt-2">{selfPunchDisabledReason}</div>
                    )}
                    {!selfPunchDisabledReason && selfIsFieldGps && (
                      <div className="extra-small text-muted mt-2">
                        Field punch: your location is saved with each punch. Keep GPS on.
                      </div>
                    )}
                    <SelfieCaptureModal
                      show={selfPunchNeedsSelfie}
                      busy={selfPunchLoading}
                      punchLabel={selfPunchStatus === 'checked_in' ? 'Punch out' : 'Punch in'}
                      onCancel={cancelSelfPunchSelfie}
                      onCapture={(selfie) => doSelfPunch({ selfie })}
                    />
                  </div>
                ) : (
                  <div className="extra-small text-muted mb-3">Punch actions are not available for your role.</div>
                )}
                <div className="small fw-bold text-dark mb-1">
                  Punch In: <span className="text-success">{todayRecord?.loginTime ? formatTime(todayRecord.loginTime) : '—'}</span>
                </div>
                <div className="small text-muted">
                  Working Time: <strong className="text-dark">{formatWorkingMinutes(selfWorkingMinutes)}</strong>
                </div>
                {todayRecord?.loginTime && !todayRecord?.logoutTime && todayRecord?.isSessionPaused && (
                  <Badge bg="warning-subtle" text="warning" className="rounded-pill px-2.5 py-1 mt-2">
                    Outside office · active time paused
                  </Badge>
                )}
              </div>
            </Card>
            )}

            {/* Today's Working Timeline */}
            <Card className="border-0 shadow-sm rounded-4 p-3 bg-white">
              <h6 className="fw-bold mb-3 extra-small text-uppercase text-muted">Today's Timeline</h6>
              <div className="timeline-list small">
                {todayRecord?.loginTime ? (
                  <>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <div className="badge rounded-circle bg-success p-1"><FaCheck size={10} /></div>
                      <div>
                        <strong>{formatTime(todayRecord.loginTime)}</strong> — Punch In ({todayRecord.attendanceSource || todayRecord.locationType || 'Verified'})
                      </div>
                    </div>
                    {Array.isArray(todayRecord?.workingSessions) && todayRecord.workingSessions.map((session, sIdx) => (
                      <div key={sIdx} className="d-flex align-items-center gap-2 mb-2">
                        <div className={`badge rounded-circle p-1 ${session.isGeofenceViolation ? 'bg-danger' : 'bg-info'}`}>
                          <FaClock size={10} />
                        </div>
                        <div>
                          <strong>{session.startTime || session.inTime ? formatTime(session.startTime || session.inTime) : '—'} - {session.endTime || session.outTime ? formatTime(session.endTime || session.outTime) : 'Active'}</strong> — Session ({sessionMinutes(session)}m)
                        </div>
                      </div>
                    ))}
                    {todayRecord?.logoutTime ? (
                      <div className="d-flex align-items-center gap-2">
                        <div className="badge rounded-circle bg-secondary p-1"><FaCheck size={10} /></div>
                        <div>
                          <strong>{formatTime(todayRecord.logoutTime)}</strong> — {String(todayRecord.logoutType || '').toUpperCase() === 'AUTO' ? 'Punch Out (auto-closed by system)' : 'Punch Out'}
                        </div>
                      </div>
                    ) : (
                      <div className="d-flex align-items-center gap-2">
                        <div className={`badge rounded-circle p-1 ${todayRecord?.isSessionPaused ? 'bg-warning' : 'bg-primary'}`}><FaClock size={10} /></div>
                        <div className={todayRecord?.isSessionPaused ? 'text-warning fw-semibold' : 'text-primary fw-semibold'}>
                          {todayRecord?.isSessionPaused ? 'Session Paused (Outside Office)' : 'Currently Active Session'}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-muted extra-small text-center py-3">
                    No punch activity recorded for today.
                  </div>
                )}
              </div>
            </Card>
          </Col>

          <Col md={7}>
            <AttendanceCalendar
              monthlyRecords={monthlyRecords}
              month={selectedMonth}
              year={selectedYear}
              onMonthChange={(m, y) => { setSelectedMonth(m); setSelectedYear(y); }}
              loading={ownLoading}
            />
          </Col>
        </Row>
      )}

      {/* ── TAB CONTENT 10: MY HISTORY (EMPLOYEE / INTERN) ── */}
      {activeTab === 'my-history' && (
        <Card className="border-0 shadow-sm rounded-4 p-3 bg-white mb-3">
          <h6 className="fw-bold mb-3 text-dark d-flex align-items-center gap-2">
            <FaHistory /> My Personal Attendance History
          </h6>

          {ownLoading ? (
            <div className="text-center py-4"><LoadingSpinner size="sm" /></div>
          ) : (
            <Table hover responsive className="align-middle small">
              <thead className="bg-light">
                <tr>
                  <th>Date</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                  <th>Working Hours</th>
                  <th>Location</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {monthlyRecords.map((r, idx) => (
                  <tr key={idx}>
                    <td className="fw-bold">{formatShortDate(r.date)}</td>
                    <td className="text-success">{r.loginTime ? formatTime(r.loginTime) : '—'}</td>
                    <td className="text-danger">{r.logoutTime ? formatTime(r.logoutTime) : (r.loginTime ? 'Working...' : '—')}</td>
                    <td className="fw-bold">{r.totalHours ? `${r.totalHours} hrs` : '0'}</td>
                    <td><Badge bg="light" text="dark" className="border">{r.locationType || 'Office'}</Badge></td>
                    <td>{renderStatusBadgeStatic(r.status)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {/* ── Location Verification Modal ── */}
      <LocationModal
        show={showLocationModal}
        onHide={() => setShowLocationModal(false)}
        record={locationModalRecord}
      />

      {/* ── Attendance Correction Modal ── */}
      <Modal show={showCorrectionModal} onHide={() => setShowCorrectionModal(false)} centered>
        <Form onSubmit={handleCorrectionSubmit}>
          <Modal.Header className="border-0">
            <Modal.Title className="h6 fw-bold">Edit / Correct Attendance Record</Modal.Title>
          </Modal.Header>
          <Modal.Body className="small">
            <div className="alert alert-light border py-2 px-3 mb-3 extra-small text-muted">
              Times are interpreted in the organization timezone: <strong>{orgTimezone || DEFAULT_ORG_TIMEZONE}</strong>
            </div>
            <Form.Group className="mb-3">
              <Form.Label className="fw-bold">Status</Form.Label>
              <Form.Select
                value={correctionForm.status}
                onChange={(e) => setCorrectionForm({ ...correctionForm, status: e.target.value })}
              >
                <option value="Present">Present</option>
                <option value="Working">Working</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
                <option value="Leave">Leave</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <Form.Label htmlFor="correction-reason" className="fw-bold text-danger mb-0">Mandatory Audit Reason (min 5 chars) *</Form.Label>
                <span className={`extra-small d-inline-flex align-items-center gap-1 ${correctionForm.reason.trim().length >= 5 ? 'text-success fw-bold' : 'text-muted'}`}>
                  <span>{correctionForm.reason.trim().length}/5 characters minimum</span>
                  {correctionForm.reason.trim().length >= 5 && <LuCheck size={12} aria-hidden="true" />}
                </span>
              </div>
              <Form.Control
                id="correction-reason"
                as="textarea"
                rows={3}
                placeholder="Reason for correction (at least 5 characters)..."
                value={correctionForm.reason}
                onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                aria-invalid={correctionForm.reason.length > 0 && correctionForm.reason.trim().length < 5}
                aria-describedby="correction-reason-helper"
                required
              />
              {correctionForm.reason.length > 0 && correctionForm.reason.trim().length < 5 && (
                <div id="correction-reason-helper" className="text-danger extra-small mt-1" role="alert">
                  Please enter at least 5 meaningful characters explaining the correction.
                </div>
              )}
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-0">
            <Button variant="secondary" size="sm" onClick={() => setShowCorrectionModal(false)}>Cancel</Button>
            <Button
              variant="success"
              size="sm"
              type="submit"
              disabled={correctionSubmitting || correctionForm.reason.trim().length < 5}
            >
              {correctionSubmitting ? 'Saving...' : 'Save Correction'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ── Regularization Form Modal ── */}
      <Modal show={showRegFormModal} onHide={() => setShowRegFormModal(false)} centered>
        <Form onSubmit={handleRegSubmit}>
          <Modal.Header className="border-0">
            <Modal.Title className="h6 fw-bold">Submit Attendance Regularization</Modal.Title>
          </Modal.Header>
          <Modal.Body className="small">
            {regForm.employeeName && (
              <div className="alert alert-info py-2 px-3 mb-3 small d-flex align-items-center justify-content-between">
                <span>Target Employee: <strong>{regForm.employeeName}</strong> {regForm.employeeCode ? `(${regForm.employeeCode})` : ''}</span>
                <Badge bg="primary">Target</Badge>
              </div>
            )}
            <Form.Group className="mb-3">
              <Form.Label htmlFor="reg-date" className="fw-bold">Date *</Form.Label>
              <Form.Control
                id="reg-date"
                type="date"
                value={regForm.date}
                onChange={(e) => setRegForm({ ...regForm, date: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label htmlFor="reg-request-type" className="fw-bold">Request Type *</Form.Label>
              <Form.Select
                id="reg-request-type"
                value={regForm.requestType}
                onChange={(e) => setRegForm({ ...regForm, requestType: e.target.value })}
              >
                <option value="MISSED_PUNCH_IN">Missed Punch In</option>
                <option value="MISSED_PUNCH_OUT">Missed Punch Out</option>
                <option value="FORGOT_BOTH">Forgot Both</option>
                <option value="ON_DUTY_WFH">On Duty / WFH</option>
                <option value="STATUS_CORRECTION">Status Correction</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <Form.Label htmlFor="reg-reason" className="fw-bold text-danger mb-0">Reason (min 5 chars) *</Form.Label>
                <span className={`extra-small d-inline-flex align-items-center gap-1 ${regForm.reason.trim().length >= 5 ? 'text-success fw-bold' : 'text-muted'}`}>
                  <span>{regForm.reason.trim().length}/5 characters minimum</span>
                  {regForm.reason.trim().length >= 5 && <LuCheck size={12} aria-hidden="true" />}
                </span>
              </div>
              <Form.Control
                id="reg-reason"
                as="textarea"
                rows={3}
                placeholder="Reason for regularization (at least 5 characters)..."
                value={regForm.reason}
                onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
                aria-invalid={regForm.reason.length > 0 && regForm.reason.trim().length < 5}
                aria-describedby="reg-reason-helper"
                required
              />
              {regForm.reason.length > 0 && regForm.reason.trim().length < 5 && (
                <div id="reg-reason-helper" className="text-danger extra-small mt-1" role="alert">
                  Please enter at least 5 meaningful characters explaining the regularization request.
                </div>
              )}
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="border-0">
            <Button variant="secondary" size="sm" onClick={() => setShowRegFormModal(false)}>Cancel</Button>
            <Button
              variant="success"
              size="sm"
              type="submit"
              disabled={regSubmitting || regForm.reason.trim().length < 5}
            >
              {regSubmitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ── Regularization Review Modal ── */}
      <Modal show={showRegReviewModal} onHide={() => setShowRegReviewModal(false)} centered>
        <Modal.Header className="border-0">
          <Modal.Title className="h6 fw-bold">Review Regularization Request</Modal.Title>
        </Modal.Header>
        <Modal.Body className="small">
          <div className="mb-3 p-3 bg-light rounded-3">
            <div><strong>Employee:</strong> {reviewRegDoc?.employeeId ? `${reviewRegDoc.employeeId.firstName} ${reviewRegDoc.employeeId.lastName}` : 'N/A'}</div>
            <div><strong>Date:</strong> {formatShortDate(reviewRegDoc?.date)}</div>
            <div><strong>Type:</strong> {reviewRegDoc?.requestType}</div>
            <div><strong>Reason:</strong> {reviewRegDoc?.reason}</div>
          </div>
          <Form.Group className="mb-3">
            <Form.Label className="fw-bold">Rejection Reason (If rejecting)</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              placeholder="Reason for rejection..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer className="border-0">
          <Button variant="danger" size="sm" onClick={() => handleReviewReg('REJECTED')} disabled={reviewSubmitting}>
            Reject Request
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleReviewReg('APPROVED')} disabled={reviewSubmitting}>
            Approve Request
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ── Manual Attendance Entry Modal (Branch Head / Admin / Owner) ── */}
      <ManualAttendanceModal
        show={showManualModal}
        onHide={() => setShowManualModal(false)}
        onSuccess={(msg) => {
          setFeedbackMessage({ type: 'success', text: msg });
          loadTeamRecords();
          loadAnalytics();
          loadTodayData();
        }}
      />
    </PageShell>
  );
}

export default Attendance;
