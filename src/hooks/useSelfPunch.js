import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
} from '../redux/slices/authSlice';
import { buildAccessContext, canSelfPunch } from '../config/accessRules';
import {
  fetchTodayAttendance,
  punchInUser,
  punchOutUser,
} from '../Api/Attendance/attendance';
import { formatAttendanceError } from '../Api/Attendance/attendance';
import { SocketContext } from '../context/SocketContext';

const FIELD_MESSAGE = 'attendance is marked by your manager/HR';
const MANUAL_MESSAGE =
  'Direct attendance punch is disabled for this organization/branch. Please contact HR or use the regularization process.';
const REFRESH_EVENT = 'teamhub:attendance-updated';

const hasCode = (access, code) =>
  (access.permissions || []).some(
    (p) => String(p || '').toLowerCase() === String(code).toLowerCase()
  );

export const computeWorkingMinutes = (today, now = new Date()) => {
  const login = today?.loginTime || today?.punchIn || null;
  const logout = today?.logoutTime || today?.punchOut || null;
  if (!login) return 0;
  const stored = Number(today?.totalWorkingMinutes);
  // A closed day uses the server total. While the session is open the stored
  // total is usually 0 (only written at punch out), so count live from punch in.
  if (logout && Number.isFinite(stored) && stored > 0) {
    return Math.round(stored);
  }
  const end = logout ? new Date(logout) : now;
  const minutes = Math.floor((end.getTime() - new Date(login).getTime()) / 60000);
  return Math.max(0, minutes, Number.isFinite(stored) ? Math.round(stored) : 0);
};

/** "2h 59m" style label shared by the drawer, Dashboard and My Attendance. */
export const formatWorkingMinutes = (minutes) => {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
};

/** Live minutes of one timeline session; an open session counts up to now. */
export const sessionMinutes = (session, now = new Date()) => {
  const start = session?.startTime || session?.inTime || null;
  const end = session?.endTime || session?.outTime || null;
  if (!end && start) {
    return Math.max(0, Math.floor((now.getTime() - new Date(start).getTime()) / 60000));
  }
  return Math.max(0, Math.round(Number(session?.durationMinutes) || 0));
};

/**
 * One punch implementation for the My Attendance card, Dashboard widget and
 * Profile drawer. All three read the same state and refresh each other after a
 * punch. The geofence heartbeat stays on the Attendance page.
 */
export function useSelfPunch() {
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  // useContext keeps isolated unit renders safe without a SocketProvider.
  const socket = useContext(SocketContext)?.socket || null;

  const access = useMemo(
    () => buildAccessContext(user, menus, permissions),
    [user, menus, permissions]
  );
  const allowed = canSelfPunch(access);
  const canPunchIn = allowed && hasCode(access, 'attendance.punch_in');
  const canPunchOut = allowed && hasCode(access, 'attendance.punch_out');

  const [today, setToday] = useState(null);
  // Top-level fields of /attendance/today (work mode, policy mode, punch safety).
  const [meta, setMeta] = useState(null);
  const [needsSelfie, setNeedsSelfie] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [tick, setTick] = useState(0);
  const [disabledReason, setDisabledReason] = useState(null);

  const load = useCallback(async () => {
    // /attendance/today needs attendance.read.own; skip it (no 403 noise) without it.
    if (!allowed || !hasCode(access, 'attendance.read.own')) return null;
    try {
      const res = await fetchTodayAttendance();
      if (res && typeof res === 'object') {
        const { data: _record, ...rest } = res;
        setMeta(rest);
      }
      const payload = res?.success ? (res.data || null) : (res?.data || null);
      if (payload) {
        setToday(payload);
        setDisabledReason(null);
      }
      return res;
    } catch (error) {
      console.warn('Today attendance load:', error?.message);
      return null;
    }
  }, [allowed, access]);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh from the server broadcast and from punches performed in another
  // component on this page (drawer / dashboard / attendance card).
  useEffect(() => {
    const onEvent = () => load();
    window.addEventListener(REFRESH_EVENT, onEvent);
    socket?.on('attendance:updated', onEvent);
    return () => {
      window.removeEventListener(REFRESH_EVENT, onEvent);
      socket?.off('attendance:updated', onEvent);
    };
  }, [load, socket]);

  const loginTime = today?.loginTime || today?.punchIn || null;
  const logoutTime = today?.logoutTime || today?.punchOut || null;
  const isCheckedIn = Boolean(loginTime && !logoutTime);
  const workMode = String(meta?.workMode || today?.workMode || 'OFFICE').toUpperCase();
  const isFieldStaff = Boolean(meta?.isFieldStaff || today?.isFieldStaff || workMode === 'FIELD');
  const isFieldGps = Boolean(meta?.isFieldGps || workMode === 'FIELD_GPS');
  const attendanceMode = String(
    meta?.attendanceMode || today?.attendanceMode || today?.mode || ''
  ).toUpperCase();
  const punchSecurity = meta?.punchSecurity || null;
  const selfieRequired = Boolean(punchSecurity?.selfieRequired);
  const deviceStatus = punchSecurity?.deviceStatus || null;

  useEffect(() => {
    if (!isCheckedIn) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), 60 * 1000);
    return () => clearInterval(timer);
  }, [isCheckedIn]);

  useEffect(() => {
    if (isFieldStaff) setDisabledReason(FIELD_MESSAGE);
    else if (!isFieldGps && attendanceMode === 'MANUAL') setDisabledReason(MANUAL_MESSAGE);
    else if (deviceStatus === 'PENDING') {
      setDisabledReason('This device is waiting for HR approval. You can punch from it once HR approves.');
    } else if (deviceStatus === 'REJECTED' || deviceStatus === 'REVOKED') {
      setDisabledReason('This device is not allowed for punching. Use your registered device or contact HR.');
    }
    else if (isCheckedIn && !canPunchOut) {
      setDisabledReason('Your role does not include marking attendance.');
    } else if (!isCheckedIn && !canPunchIn) {
      setDisabledReason('Your role does not include marking attendance.');
    } else setDisabledReason(null);
  }, [isFieldStaff, isFieldGps, attendanceMode, deviceStatus, isCheckedIn, canPunchIn, canPunchOut]);

  const status = !loginTime
    ? 'not_checked_in'
    : isCheckedIn
      ? 'checked_in'
      : 'checked_out';

  const workingMinutes = useMemo(
    () => computeWorkingMinutes(today),
    // tick keeps "working time" moving while the session is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, tick]
  );

  const punch = useCallback(async (options = {}) => {
    const selfie = typeof options?.selfie === 'string' ? options.selfie : null;
    if (disabledReason) {
      setMessage({ type: 'warning', text: disabledReason });
      return null;
    }
    // Ask the screen to take a selfie first; it calls punch({ selfie }) back.
    if (selfieRequired && !selfie) {
      setNeedsSelfie(true);
      return null;
    }
    setNeedsSelfie(false);
    setLoading(true);
    setMessage(null);
    let geoError = null;
    try {
      const mode = attendanceMode || 'GEOFENCE';
      let coords = null;
      // Field staff always send GPS. Office Wi-Fi-only staff are not asked for it.
      const needsLocation = isFieldGps || mode !== 'STATIC_IP';
      if (needsLocation && !navigator.geolocation) geoError = { code: 2 };
      if (needsLocation && navigator.geolocation) {
        try {
          // Phones can take a few seconds to get a GPS fix.
          const position = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              timeout: 15000,
              enableHighAccuracy: true,
              maximumAge: 60000,
            })
          );
          coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
          };
        } catch (error) {
          geoError = error;
          console.warn('Geolocation fallback used:', error?.message);
        }
      }

      const willPunchOut = isCheckedIn;
      const result = willPunchOut
        ? await punchOutUser(coords || {}, { selfie })
        : await punchInUser(coords || {}, { selfie });
      const text =
        result?.message ||
        (mode === 'STATIC_IP' && !willPunchOut
          ? 'Office network verified. Punched in successfully!'
          : willPunchOut
            ? 'Punched out successfully!'
            : 'Punched in successfully!');
      setMessage({ type: 'success', text });
      window.dispatchEvent(new CustomEvent(REFRESH_EVENT));
      await load();
      return result;
    } catch (error) {
      const raw = formatAttendanceError(error);
      // Explain a missing location in plain words instead of the server's latitude/longitude error.
      const locationProblem = geoError && /latitude|longitude|location/i.test(String(raw));
      const text = !locationProblem
        ? raw
        : geoError.code === 1
          ? 'Location is blocked. Allow location for this site in your browser settings, then try again.'
          : 'Could not get your location. Turn on GPS (Location) on your phone and try again.';
      setMessage({ type: 'danger', text });
      return null;
    } finally {
      setLoading(false);
    }
  }, [attendanceMode, disabledReason, isCheckedIn, isFieldGps, selfieRequired, load]);

  const cancelSelfie = useCallback(() => setNeedsSelfie(false), []);

  return {
    today,
    status,
    workingMinutes,
    canPunchIn,
    canPunchOut,
    punch,
    loading,
    message,
    disabledReason,
    refresh: load,
    isFieldStaff,
    isFieldGps,
    attendanceMode,
    punchSecurity,
    selfieRequired,
    needsSelfie,
    cancelSelfie,
  };
}

export default useSelfPunch;
