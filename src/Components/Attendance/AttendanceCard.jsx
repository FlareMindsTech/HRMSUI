import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from "../Common/Button";
import { Card, Spinner } from "react-bootstrap";
import LoadingSpinner from '../Common/LoadingSpinner';
import FeedbackAlert from '../Common/FeedbackAlert';
import {
  FaCalendarCheck,
  FaClock,
  FaSignInAlt,
  FaSignOutAlt,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaWifi,
  FaShieldAlt,
  FaExclamationTriangle,
  FaArrowRight,
} from 'react-icons/fa';
import { fetchTodayAttendance, punchInUser, punchOutUser, sendGeofencePing, formatAttendanceError } from '../../Api/Attendance/attendance';
import { getCurrentCoordinates } from '../../utils/geolocation';
import { formatTime, formatFullDate } from '../../utils/dateFormatter';
import { useSelector } from 'react-redux';
import { selectAuthUser, useHasPermission } from '../../redux/slices/authSlice';
import './AttendanceCard.css';

/**
 * AttendanceCard Component
 *
 * Implements the 3-state attendance workflow:
 * - State 1: Not Punched In (attendance === null) -> Prompts "Punch In Now"
 * - State 2: Punched In / Currently Working (logoutTime === null) -> Prompts "Punch Out"
 * - State 3: Attendance Completed (logoutTime !== null) -> Displays summary of today's attendance
 *
 * The backend API (GET /api/attendance/today) is the single source of truth.
 * Supports GEOFENCE, STATIC_IP (Office Network), and BOTH modes.
 */
function AttendanceCard() {
  const navigate = useNavigate();
  const user = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const roleCode = (user?.roleCode || user?.roleName || '').toUpperCase();
  const isAdminOrOwner = roleCode.includes('ADMIN') || roleCode.includes('OWNER') || user?.priority === 1;

  const [attendance, setAttendance] = useState(null);
  const [attendanceMode, setAttendanceMode] = useState('GEOFENCE');
  const [isFieldStaff, setIsFieldStaff] = useState(false);
  const isManualMode = String(attendanceMode || '').toUpperCase() === 'MANUAL';
  const canPunchIn = !isAdminOrOwner && !isManualMode && !isFieldStaff && (hasPermission('attendance.punch_in') || roleCode.includes('EMPLOYEE') || roleCode.includes('HR'));
  const canPunchOut = !isAdminOrOwner && !isManualMode && !isFieldStaff && (hasPermission('attendance.punch_out') || roleCode.includes('EMPLOYEE') || roleCode.includes('HR'));

  const [loading, setLoading] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(false);
  const [actionStageText, setActionStageText] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // ── Load Today's Attendance on Mount / Refresh ──
  const loadTodayAttendance = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const response = await fetchTodayAttendance();
      if (response && response.success) {
        setAttendance(response.data);
        setIsFieldStaff(
          Boolean(
            response.isFieldStaff ||
            String(response.workMode || '').toUpperCase() === 'FIELD'
          )
        );
        if (response.attendanceMode) {
          setAttendanceMode(String(response.attendanceMode).toUpperCase());
        }
      }
    } catch (error) {
      setErrorMessage(formatAttendanceError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTodayAttendance();
  }, [loadTodayAttendance]);

  // ── Foreground Geofence Periodic Ping ──
  const isPingingRef = useRef(false);

  useEffect(() => {
    // Only active if employee has punched in, not punched out, is not Admin/Owner, and requires Geofence (not STATIC_IP, NONE, or MANUAL)
    const hasActiveAttendance = Boolean(
      attendance?._id &&
      !attendance?.logoutTime &&
      !isAdminOrOwner &&
      !isFieldStaff &&
      attendanceMode !== 'STATIC_IP' &&
      attendanceMode !== 'NONE' &&
      !isManualMode
    );
    if (!hasActiveAttendance) {
      return;
    }

    let isMounted = true;

    const performGeofencePing = async () => {
      // Guard against overlapping geolocation or API requests
      if (isPingingRef.current || !isMounted) {
        return;
      }

      isPingingRef.current = true;
      try {
        const coords = await getCurrentCoordinates();
        if (!isMounted) return;

        const pingResult = await sendGeofencePing({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy || 0,
        });

        if (isMounted && pingResult?.success && pingResult?.data) {
          // Update attendance state with latest backend geofence verification
          setAttendance((prev) => {
            if (!prev || prev.logoutTime) return prev;
            return {
              ...prev,
              isSessionPaused: pingResult.data.isSessionPaused,
            };
          });
        }
      } catch (pingError) {
        // Safe, non-intrusive logging for background pings (no alert popups, no auto-logout)
        console.warn('Geofence ping notice:', pingError.message);
      } finally {
        isPingingRef.current = false;
      }
    };

    // 1. Send one immediate geofence ping after starting
    performGeofencePing();

    // 2. Periodic pings every 3 minutes (180,000 ms)
    const intervalId = setInterval(performGeofencePing, 3 * 60 * 1000);

    // 3. Stop interval on punch-out, state transition, or unmount
    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [attendance?._id, attendance?.logoutTime, isAdminOrOwner, attendanceMode, isManualMode, isFieldStaff]);

  // ── Handle Punch In Action ──
  const handlePunchIn = async () => {
    if (actionInProgress || !canPunchIn || isManualMode || isFieldStaff) return;

    setActionInProgress(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      let coords = null;

        let punchResult = null;
        if (attendanceMode === 'STATIC_IP') {
          // Mode 1: Static Public IP (Office Network Attendance)
          setActionStageText('Checking office network...');

          // Attempt to collect optional location without failing on desktop PCs
          try {
            coords = await getCurrentCoordinates();
          } catch (geoErr) {
            console.info('Geolocation omitted for office network verification:', geoErr.message);
          }

          punchResult = await punchInUser(coords || {});
          setSuccessMessage('Office network verified. Punched in successfully! Have a productive workday.');
        } else if (attendanceMode === 'BOTH') {
          // Mode 2: Both (Geofence + Office Network)
          setActionStageText('Checking location & office network...');
          try {
            coords = await getCurrentCoordinates();
          } catch (geoError) {
            setErrorMessage(geoError.message || 'Location permission is required for Both mode attendance.');
            setActionInProgress(false);
            setActionStageText('');
            return;
          }

          punchResult = await punchInUser(coords);
          setSuccessMessage('Office network & geofence verified. Punched in successfully!');
        } else if (attendanceMode === 'NONE') {
          // Standard / Manual Attendance mode: no GPS or Static IP required.
          setActionStageText('Punching in...');
          punchResult = await punchInUser({});
          setSuccessMessage('Punched in successfully! Have a productive workday.');
        } else {
          // Mode 3: Geofence (Existing GPS / Geofence Behavior)
          setActionStageText('Getting location...');
          try {
            coords = await getCurrentCoordinates();
          } catch (geoError) {
            setErrorMessage(geoError.message || 'Location permission is required to punch in.');
            setActionInProgress(false);
            setActionStageText('');
            return;
          }

          setActionStageText('Punching in...');
          punchResult = await punchInUser(coords);
          setSuccessMessage('Punched in successfully! Have a productive workday.');
        }

        if (punchResult?.attendanceMode) {
          setAttendanceMode(String(punchResult.attendanceMode).toUpperCase());
        }

      // Refresh from backend as source of truth to transition to State 2
      await loadTodayAttendance();
    } catch (apiError) {
      const formatted = formatAttendanceError(apiError);
      if (attendanceMode === 'STATIC_IP' && (apiError.status === 403 || formatted.includes('registered office network'))) {
        setErrorMessage('Office network not verified. Attendance is allowed only from the registered office network.');
      } else {
        setErrorMessage(formatted);
      }
    } finally {
      setActionInProgress(false);
      setActionStageText('');
    }
  };

  // ── Handle Punch Out Action ──
  const handlePunchOut = async () => {
    if (actionInProgress || !canPunchOut || isManualMode || isFieldStaff) return;

    setActionInProgress(true);
    setErrorMessage('');
    setSuccessMessage('');
    setActionStageText(attendanceMode === 'NONE' || attendanceMode === 'STATIC_IP' ? 'Punching out...' : 'Getting location...');

    try {
      let coords = null;
      if (attendanceMode !== 'NONE') {
        try {
          coords = await getCurrentCoordinates();
        } catch (geoError) {
          if (attendanceMode !== 'STATIC_IP') {
            setErrorMessage(geoError.message || 'Location permission is required to punch out.');
            setActionInProgress(false);
            setActionStageText('');
            return;
          }
        }
      }

      setActionStageText('Punching out...');
      const punchOutResult = await punchOutUser(coords || {});
      if (punchOutResult?.attendanceMode) {
        setAttendanceMode(String(punchOutResult.attendanceMode).toUpperCase());
      }

      setSuccessMessage('Punched out successfully! Workday session completed.');

      // Refresh from backend as source of truth to transition to State 3
      await loadTodayAttendance();
    } catch (apiError) {
      setErrorMessage(formatAttendanceError(apiError));
    } finally {
      setActionInProgress(false);
      setActionStageText('');
    }
  };

  // ── Status Badge Helper ──
  const renderStatusBadge = (status) => {
    switch (status) {
      case 'Present':
        return (
          <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-1 rounded-pill fw-semibold att-card-badge-sm">
            <FaCheckCircle className="me-1" /> Present
          </span>
        );
      case 'Half Day':
        return (
          <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-3 py-1 rounded-pill fw-semibold att-card-badge-sm">
            Half Day
          </span>
        );
      case 'Absent':
        return (
          <span className="badge bg-danger-subtle text-danger border border-danger-subtle px-3 py-1 rounded-pill fw-semibold att-card-badge-sm">
            Absent
          </span>
        );
      default:
        return (
          <span className="badge bg-light text-secondary border px-3 py-1 rounded-pill fw-semibold att-card-badge-sm">
            {status || 'Unknown'}
          </span>
        );
    }
  };

  return (
    <Card className="attendance-card border-0 shadow-sm rounded-4 overflow-hidden bg-white">
      {/* Card Header */}
      <div className="attendance-card-header d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 px-4 border-bottom">
        <div className="d-flex align-items-center gap-3">
          <div className="d-flex align-items-center justify-content-center rounded-3 shadow-xs att-card-header-icon">
            <FaCalendarCheck />
          </div>
          <div>
            <div className="fw-bold text-dark att-card-title">
              Today's Attendance
            </div>
            <div className="text-muted att-card-date">
              {formatFullDate(new Date())}
            </div>
          </div>
        </div>

        {/* Header Live Status Tag */}
        {!loading && (
          <div>
            {attendance && !attendance.logoutTime && (
              attendance.isSessionPaused ? (
                <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-3 py-1 rounded-pill d-inline-flex align-items-center fw-semibold att-card-badge-sm">
                  Outside Office (Session Paused)
                </span>
              ) : (
                <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-1 rounded-pill d-inline-flex align-items-center fw-semibold att-card-badge-sm">
                  <span className="pulse-indicator" /> Inside Office (Active)
                </span>
              )
            )}
            {attendance && attendance.logoutTime && (
              <div className="d-inline-flex align-items-center gap-1">
                {renderStatusBadge(attendance.status)}
                {attendance.logoutType === 'AUTO' && (
                  <span className="att-badge-auto">Auto-Closed</span>
                )}
                {attendance.logoutType === 'MANUAL' && (
                  <span className="att-badge-manual">Manual</span>
                )}
              </div>
            )}
            {!attendance && (
              <span className="badge bg-light text-muted border px-3 py-1 rounded-pill fw-medium att-card-badge-sm">
                {isAdminOrOwner ? 'Management' : 'Not Punched In'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4">
        {/* Error Notification */}
        {errorMessage && (
          <FeedbackAlert variant="danger" dismissible onClose={() => setErrorMessage('')} className="py-2 px-3 small mb-3 rounded-3" message={<><FaExclamationTriangle className="me-2" />{errorMessage}</>} />
        )}

        {/* Success Notification */}
        {successMessage && (
          <FeedbackAlert variant="success" dismissible onClose={() => setSuccessMessage('')} className="py-2 px-3 small mb-3 rounded-3" message={<><FaCheckCircle className="me-2 text-success" />{successMessage}</>} />
        )}

        {/* Initial Loading Spinner */}
        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" size="sm" variant="success" className="me-2" />
            <span className="small text-muted">Checking attendance status...</span>
          </div>
        ) : !attendance ? (
          /* ======================================================
             STATE 1: NOT PUNCHED IN (attendance === null)
             ====================================================== */
          <div className="text-center py-3">
            <div className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3 att-card-state1-icon">
              <FaClock size={30} />
            </div>
            {isFieldStaff ? (
              <div>
                <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                  <FaMapMarkerAlt /> Field Staff
                </span>
                <h6 className="fw-bold text-dark mb-1">Attendance is marked by your manager/HR</h6>
                <p className="text-muted small mb-3 mx-auto att-card-state1-desc">
                  Field employees cannot punch attendance directly. Your manager or HR records both punch-in and punch-out times for you.
                </p>
              </div>
            ) : isManualMode ? (
              <div>
                <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                  <FaShieldAlt /> Manual Override Only
                </span>
                <h6 className="fw-bold text-dark mb-1">Attendance Managed by HR</h6>
                <p className="text-muted small mb-3 mx-auto att-card-state1-desc">
                  Direct attendance punch is disabled for this organization/branch. Attendance records are recorded and managed manually by HR/Admin.
                </p>
                <div className="d-flex align-items-center justify-content-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-pill px-3 py-1 fw-semibold"
                    onClick={() => navigate('/attendance')}
                  >
                    View Attendance Records
                  </Button>
                </div>
              </div>
            ) : attendanceMode === 'STATIC_IP' ? (
              <div>
                <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                  <FaWifi /> Office Network Attendance
                </span>
                <p className="text-muted small mb-4 mx-auto att-card-state1-desc">
                  Your attendance is verified using the organization's registered office network.
                </p>
              </div>
            ) : attendanceMode === 'BOTH' ? (
              <div>
                <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                  <FaShieldAlt /> Office Network & Geofence
                </span>
                <p className="text-muted small mb-4 mx-auto att-card-state1-desc">
                  Your attendance is verified using both registered office network and location radius.
                </p>
              </div>
            ) : attendanceMode === 'NONE' ? (
              <div>
                <span className="badge bg-success-subtle text-success border border-success-subtle px-3 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1 fw-semibold extra-small">
                  <FaCheckCircle /> Standard Attendance (No GPS / IP Lock)
                </span>
                <p className="text-muted small mb-4 mx-auto att-card-state1-desc">
                  Record your start time directly without GPS or network restrictions.
                </p>
              </div>
            ) : (
              <div>
                <h6 className="fw-bold text-dark mb-1">Ready to start your day?</h6>
                <p className="text-muted small mb-4 mx-auto att-card-state1-desc">
                  You have not punched in for today yet. Record your start time with verified location.
                </p>
              </div>
            )}
            {!isManualMode && !isFieldStaff && (
              <div>
                {canPunchIn ? (
                  <Button
                    variant="success"
                    className="btn-punch-in px-4 py-2 rounded-pill fw-bold shadow-sm"
                    onClick={handlePunchIn}
                    disabled={actionInProgress}
                  >
                    {actionInProgress ? (
                      <span className="d-inline-flex align-items-center gap-2">
                        <LoadingSpinner variant="button" size="sm" />
                        <span>{actionStageText || 'Processing...'}</span>
                      </span>
                    ) : (
                      <span className="d-inline-flex align-items-center gap-2">
                        <FaSignInAlt />
                        <span>Punch In Now</span>
                      </span>
                    )}
                  </Button>
                ) : (
                  <div className="text-muted small py-2 px-3 bg-light rounded-pill d-inline-block fw-semibold border">
                    {isAdminOrOwner ? 'Management user — shift punch not required' : 'Punch actions not enabled for this account'}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : !attendance.logoutTime ? (
          /* ======================================================
             STATE 2: PUNCHED IN / CURRENTLY WORKING (logoutTime === null)
             ====================================================== */
          <div>
            <div className="p-3 rounded-3 mb-4 att-card-working-box">
              <div className="row g-3 text-center text-sm-start">
                <div className="col-12 col-sm-6">
                  <div className="text-muted text-uppercase fw-semibold att-card-sublabel">
                    Punched In At
                  </div>
                  <div className="fw-bold text-success d-flex align-items-center justify-content-center justify-content-sm-start gap-1 mt-1 att-card-punch-time">
                    <FaClock size={16} />
                    <span>{formatTime(attendance.loginTime)}</span>
                  </div>
                  {attendance.isLate && (
                    <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-0 mt-1 rounded-pill att-card-badge-late">
                      Late Arrival
                    </span>
                  )}
                </div>
                <div className="col-12 col-sm-6">
                  <div className="text-muted text-uppercase fw-semibold att-card-sublabel">
                    Workplace Location
                  </div>
                  <div className="fw-bold text-dark d-flex align-items-center justify-content-center justify-content-sm-start gap-1 mt-1 att-card-location-val">
                    <FaMapMarkerAlt size={16} className={attendance.locationType === 'WFH' ? 'text-primary' : 'text-danger'} />
                    <span>{attendance.locationType || 'Office'}</span>
                  </div>
                  <div className="d-flex align-items-center justify-content-center justify-content-sm-start flex-wrap gap-2 mt-1">
                    <span className="text-muted extra-small">GPS Verified</span>
                    {attendance.isSessionPaused ? (
                      <span className="badge bg-warning-subtle text-warning border border-warning-subtle px-2 py-0 rounded-pill fw-semibold att-card-badge-sm">
                        Outside Office (Session Paused)
                      </span>
                    ) : (
                      <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-0 rounded-pill fw-semibold att-card-badge-sm">
                        Inside Office (Active)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {isFieldStaff ? (
              <div className="text-center">
                <div className="text-muted small py-2 px-3 bg-light rounded-pill d-inline-block fw-semibold border">
                  Attendance is marked by your manager/HR
                </div>
              </div>
            ) : canPunchOut ? (
              <div className="text-center">
                <Button
                  variant="danger"
                  className="btn-punch-out px-4 py-2 rounded-pill fw-bold shadow-sm"
                  onClick={handlePunchOut}
                  disabled={actionInProgress}
                >
                  {actionInProgress ? (
                    <span className="d-inline-flex align-items-center gap-2">
                      <LoadingSpinner variant="button" size="sm" />
                      <span>{actionStageText || 'Punching out...'}</span>
                    </span>
                  ) : (
                    <span className="d-inline-flex align-items-center gap-2">
                      <FaSignOutAlt />
                      <span>Punch Out</span>
                    </span>
                  )}
                </Button>
              </div>
            ) : isManualMode ? (
              <div className="text-center">
                <div className="text-muted small py-2 px-3 bg-light rounded-pill d-inline-block fw-semibold border">
                  Punch Out is managed manually by HR/Admin
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          /* ======================================================
             STATE 3: ATTENDANCE COMPLETED (logoutTime !== null)
             ====================================================== */
          <div>
            <div className="p-3 rounded-3 mb-3 att-card-completed-box">
              <div className="row g-2 text-center">
                <div className="col-6 col-md-3">
                  <div className="text-muted text-uppercase fw-semibold att-card-metric-label">
                    In Time
                  </div>
                  <div className="fw-bold text-dark mt-1 att-card-metric-val">
                    {formatTime(attendance.loginTime)}
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted text-uppercase fw-semibold att-card-metric-label">
                    Out Time
                  </div>
                  <div className="fw-bold text-dark mt-1 att-card-metric-val">
                    {formatTime(attendance.logoutTime)}
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted text-uppercase fw-semibold att-card-metric-label">
                    Total Hours
                  </div>
                  <div className="fw-bold text-success mt-1 att-card-metric-val">
                    {attendance.totalHours !== undefined ? attendance.totalHours : 0} hrs
                  </div>
                </div>
                <div className="col-6 col-md-3">
                  <div className="text-muted text-uppercase fw-semibold att-card-metric-label">
                    Location
                  </div>
                  <div className="fw-bold text-dark mt-1 att-card-metric-val">
                    {attendance.locationType || 'Office'}
                  </div>
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center justify-content-center gap-2 text-success fw-semibold small py-1 flex-wrap">
              <FaCheckCircle />
              <span>Today's attendance session is completed</span>
              {attendance.logoutType === 'AUTO' && (
                <span className="att-badge-auto ms-1">Auto-Closed</span>
              )}
              {attendance.logoutType === 'MANUAL' && (
                <span className="att-badge-manual ms-1">Manual</span>
              )}
            </div>
          </div>
        )}

        {/* Footer Navigation Link */}
        <div className="mt-3 pt-3 border-top text-center att-card-footer">
          <Button
            variant="link"
            className="text-decoration-none p-0 small fw-bold text-success d-inline-flex align-items-center gap-1"
            onClick={() => navigate('/attendance')}
          >
            <span>View Full Attendance History</span>
            <FaArrowRight size={12} />
          </Button>
        </div>
      </div>
    </Card>
  );
}

export default AttendanceCard;
