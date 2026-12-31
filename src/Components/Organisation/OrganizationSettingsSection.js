import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../Common/Button";
import {
  Form,
  Spinner,
} from "react-bootstrap";
import {
  FaCog,
  FaClock,
  FaCalendarCheck,
  FaShieldAlt,
  FaPalette,
  FaFileAlt,
  FaMapMarkerAlt,
  FaWifi,
  FaNetworkWired,
  FaCheckCircle,
  FaSyncAlt,
} from "react-icons/fa";
import {
  updateOrganizationSettings,
  fetchBranchesDropdown,
  fetchBranchById,
} from "../../services/organizationService";
import {
  updateAttendanceSettings,
} from "../../Api/Attendance/attendance";
import { useSelector, useDispatch } from 'react-redux';
import { useHasPermission, selectIsSystemAdmin, selectAuthUser } from '../../redux/slices/authSlice';
import {
  fetchOrgResource,
  invalidateOrgResource,
  selectOrgSettings,
  selectAttendancePolicy,
  selectShiftsDropdown,
  selectWorkCalendarsDropdown,
  selectHolidayCalendarsDropdown,
} from '../../redux/slices/organizationSlice';
import FeedbackAlert from "../Common/FeedbackAlert";
import { toast } from "../Common/StateToast";
import ThemeCustomizationSection from "./ThemeCustomizationSection";
import AttendanceVerificationMethodConfig from "../Attendance/AttendanceVerificationMethodConfig";
import { getLegacyOfficeRuleNotice } from "../../utils/attendanceWorkType";
import "./OrganizationSettingsSection.css";
import {
  SettingsHeader,
  SettingsGroup,
  SettingRow,
  SwitchRow,
  UnitInput,
  ChoiceCards,
  SaveBar,
} from "../Settings/SettingsUI";

const BRANCH_MODE_LABELS = {
  NONE: "No restriction (punch from anywhere)",
  MANUAL: "Manual entry only",
  BIOMETRIC: "Biometric machine",
  GPS: "Office location (Geofence)",
};

// Branches that saved their own attendance rule. That rule wins over the
// company rule, so it is listed on the company screen instead of staying hidden.
const useBranchAttendanceOverrides = () => {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchBranchesDropdown();
        const ids = (Array.isArray(list) ? list : []).map((b) => b?._id).filter(Boolean).slice(0, 25);
        const results = await Promise.allSettled(ids.map((id) => fetchBranchById(id)));
        if (cancelled) return;
        setRows(
          results
            .filter((r) => r.status === "fulfilled")
            .map((r) => r.value?.data || r.value || {})
            .filter((b) => b && b.attendanceMode)
            .map((b) => ({
              id: b._id,
              name: b.branchName || b.name || "Branch",
              mode: String(b.attendanceMode).toUpperCase(),
            }))
        );
      } catch {
        if (!cancelled) setRows([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return rows;
};

export const VERIFICATION_OPTIONS = [
  {
    key: "STATIC_IP",
    title: "Office Wi-Fi (Static IP)",
    badge: "Office Network",
    icon: FaWifi,
    iconClass: "verification-icon--wifi",
    desc: "Only on the office Wi-Fi network.",
  },
  {
    key: "GEOFENCE",
    title: "Office location (Geofence)",
    badge: "Office Perimeter",
    icon: FaMapMarkerAlt,
    iconClass: "verification-icon--geofence",
    desc: "Only inside the office area, using the phone's location.",
  },
  {
    key: "ANY",
    title: "Either Wi-Fi or location",
    badge: "Flexible",
    icon: FaCheckCircle,
    iconClass: "verification-icon--geofence",
    desc: "Office Wi-Fi or inside the office area. Either one is enough.",
  },
  {
    key: "BOTH",
    title: "Advanced: Both (strict)",
    badge: "Strict Dual",
    icon: FaNetworkWired,
    iconClass: "verification-icon--both",
    desc: "Office Wi-Fi and inside the office area, both needed.",
    advanced: true,
  },
];

function OrganizationSettingsSection({ onNavigateTab }) {
  const branchAttendanceOverrides = useBranchAttendanceOverrides();
  const [searchParams] = useSearchParams();
  const authUser = useSelector(selectAuthUser);
  const isOwner = authUser?.priority === 1 || (authUser?.roleCode || authUser?.roleName || "").toUpperCase() === "OWNER";
  const hasPermission = useHasPermission();
  const isSystemAdmin = useSelector(selectIsSystemAdmin);

  const [shifts, setShifts] = useState([]);
  const [workCalendars, setWorkCalendars] = useState([]);
  const [holidayCalendars, setHolidayCalendars] = useState([]);
  const dispatch = useDispatch();
  // Shared settings/policy/dropdowns (single guarded fetches each). The
  // values below seed the local edit form on load only — later cache
  // refreshes never touch in-progress edits.
  const cachedSettings = useSelector(selectOrgSettings);
  const cachedPolicyBody = useSelector(selectAttendancePolicy);
  const cachedWorkCalendars = useSelector(selectWorkCalendarsDropdown);
  const cachedShifts = useSelector(selectShiftsDropdown);
  const cachedHolidayCalendars = useSelector(selectHolidayCalendarsDropdown);
  // Ref mirror of the cached values so loadData (stable identity, runs on
  // mount and after saves) can fall back to them when the TTL guard skips
  // the network — without subscribing the callback to cache updates.
  const cacheRef = useRef(null);
  cacheRef.current = {
    sett: cachedSettings,
    pol: cachedPolicyBody,
    wc: cachedWorkCalendars,
    sh: cachedShifts,
    hol: cachedHolidayCalendars,
  };

  const [loadState, setLoadState] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [saveLoading, setSaveLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Save results show as toasts, not inline banners.
  useEffect(() => {
    if (success) {
      toast.success(success);
      setSuccess("");
    }
  }, [success]);
  useEffect(() => {
    if (error) {
      toast.error(error);
      setError("");
    }
  }, [error]);

  const [showAdvancedAttendance, setShowAdvancedAttendance] = useState(false);
  const [attendanceConfiguredOnServer, setAttendanceConfiguredOnServer] = useState(false);
  const [formData, setFormData] = useState({
    // General & Localization
    dateFormat: "YYYY-MM-DD",
    timeFormat: "HH:mm",
    timeZone: "Asia/Kolkata",
    currency: "INR",
    currencySymbol: "₹",
    weekStartDay: "Monday",
    defaultWorkingHours: 9,
    status: "ACTIVE",

    // Organization-Level Attendance Policy & Shifts (Single Source of Truth)
    attendanceMode: "GEOFENCE",
    latitude: "",
    longitude: "",
    officeRadiusMeters: 100,
    staticIp: {
      enabled: false,
      allowedIps: [],
    },
    standardWorkingMinutes: 540,
    halfDayMinutes: 270,
    lateCutoff: "09:15 AM",
    gracePeriodMinutes: 15,
    attendanceGracePeriod: 15,
    halfDayThresholdHours: 4.5,
    fullDayThresholdHours: "",
    lateDeductionEnabled: false,
    latesPerHalfDay: 3,
    overtimeEnabled: true,
    overtimeStartAfterMinutes: 540,
    minimumOvertimeMinutes: 30,
    maximumOvertimeMinutes: 240,
    autoCloseEnabled: true,
    requireRegisteredDevice: false,
    selfieRequiredFor: "NONE",
    autoCloseCutoffHours: 2,
    autoClockOutEnabled: false,
    autoClockOutTime: "23:59",
    defaultWorkCalendarId: "",
    defaultShiftId: "",

    // Leave & Approvals
    leaveApprovalMode: "SINGLE_LEVEL",
    leaveNoticeDays: 2,
    carryForwardLimit: 15,
    allowNegativeLeaveBalance: false,
    defaultHolidayCalendarId: "",

    // Payroll Defaults
    payrollCycle: "MONTHLY",
    payrollProcessingDay: 28,
    payrollPayDay: 1,
    salaryCalculationBasis: "CALENDAR_DAYS",
    allowOvertime: false,
    overtimeRateMultiplier: 1.5,

    // Employee Code & System ID
    employeeCodePrefix: "EMP",
    employeeCodeStartingNumber: 1,
    employeeCodeLength: 4,
    autoGenerateEmployeeCode: true,
    documentUploadMaxSize: 10,
    sessionTimeoutMinutes: 60,

    // Notifications
    emailNotificationEnabled: true,
    smsNotificationEnabled: false,
    whatsappNotificationEnabled: false,
    inAppNotificationEnabled: true,
  });

  const canUpdateGeneral =
    isSystemAdmin ||
    isOwner ||
    (hasPermission && (hasPermission("orgSettings.update") || hasPermission("organizationSettings.update")));

  const canUpdateTheme = canUpdateGeneral;

  const canUpdateAttendance =
    canUpdateGeneral || (hasPermission && hasPermission("attendance.modify"));

  const canUpdateLeave =
    canUpdateGeneral || (hasPermission && hasPermission("leave.policy.manage"));

  const canUpdateSystem = canUpdateGeneral;

  const loadData = useCallback(async ({ force = false } = {}) => {
    setLoadState("loading");
    setLoadError("");
    setError("");
    try {
      // Guarded shared fetches; each result falls back to the cached slice
      // value when the TTL guard skips the network (same values a fresh
      // fetch would resolve with while the cache is valid).
      const [settRes, polRes, wcRes, shRes, holRes] = await Promise.all([
        dispatch(fetchOrgResource({ key: "settings", force })),
        dispatch(fetchOrgResource({ key: "attendancePolicy", force })),
        dispatch(fetchOrgResource({ key: "workCalendars", force })),
        dispatch(fetchOrgResource({ key: "shifts", force })),
        dispatch(fetchOrgResource({ key: "holidayCalendars", force })),
      ]);

      const sett = settRes?.payload?.data ?? cacheRef.current?.sett ?? null;
      const pol = (polRes?.payload?.data ?? cacheRef.current?.pol)?.data || null;
      const wcList = wcRes?.payload?.data ?? cacheRef.current?.wc ?? [];
      const shList = shRes?.payload?.data ?? cacheRef.current?.sh ?? [];
      const holList = holRes?.payload?.data ?? cacheRef.current?.hol ?? [];

      // F-22: never let a failed/partial read leave hardcoded defaults on an
      // editable form. Both settings and the attendance policy must be known.
      if (!sett || !pol) {
        // A guarded fetch can be skipped while another screen is already
        // loading the same resource (first visit right after setup). Read
        // again once with force instead of showing a false error.
        const skipped = [settRes, polRes].some((r) => r?.meta?.condition === true);
        if (skipped && !force) {
          await loadData({ force: true });
          return;
        }
        setLoadState("error");
        setLoadError(
          "We could not load the organization settings. Editing is disabled until a successful read completes."
        );
        return;
      }

      {
        const standardMins = pol?.standardWorkingMinutes !== undefined
          ? pol.standardWorkingMinutes
          : (sett?.defaultWorkingHours ? Math.round(sett.defaultWorkingHours * 60) : 540);
        const halfDayMins = pol?.halfDayMinutes !== undefined
          ? pol.halfDayMinutes
          : (sett?.halfDayThresholdHours ? Math.round(sett.halfDayThresholdHours * 60) : 270);
        const graceMins = pol?.gracePeriodMinutes !== undefined
          ? pol.gracePeriodMinutes
          : (sett.attendanceGracePeriod !== undefined ? sett.attendanceGracePeriod : 15);

        setAttendanceConfiguredOnServer(Boolean(pol?.isConfigured));
        const loadedAttMode = pol?.attendanceMode || sett?.attendanceMode || "GEOFENCE";
        if (String(loadedAttMode).toUpperCase() === "BOTH") {
          setShowAdvancedAttendance(true);
        }

        setFormData({
          dateFormat: sett?.dateFormat || "YYYY-MM-DD",
          timeFormat: sett?.timeFormat || "HH:mm",
          timeZone: pol?.timeZone || sett?.timeZone || "Asia/Kolkata",
          currency: sett?.currency || "INR",
          currencySymbol: sett?.currencySymbol || "₹",
          weekStartDay: pol?.weekStartDay || sett?.weekStartDay || "Monday",
          defaultWorkingHours: standardMins ? Math.round((standardMins / 60) * 100) / 100 : (sett?.defaultWorkingHours || 9),
          status: sett?.status || "ACTIVE",

          // Attendance Policy fields preserved from single source of truth
          attendanceMode: pol?.attendanceMode || sett?.attendanceMode || "GEOFENCE",
          latitude: pol?.latitude !== null && pol?.latitude !== undefined ? String(pol.latitude) : "",
          longitude: pol?.longitude !== null && pol?.longitude !== undefined ? String(pol.longitude) : "",
          officeRadiusMeters:
            pol?.officeRadiusMeters !== null && pol?.officeRadiusMeters !== undefined
              ? String(pol.officeRadiusMeters)
              : "100",
          staticIp: pol?.staticIp || { enabled: false, allowedIps: [] },
          standardWorkingMinutes: standardMins,
          halfDayMinutes: halfDayMins,
          lateCutoff: pol?.lateCutoff || "09:15 AM",
          gracePeriodMinutes: graceMins,
          attendanceGracePeriod: graceMins,
          halfDayThresholdHours: halfDayMins ? Math.round((halfDayMins / 60) * 100) / 100 : 4.5,
          // Empty = a full day is the shift's working hours.
          fullDayThresholdHours: Number(pol?.fullDayMinutes) > 0 ? Math.round((pol.fullDayMinutes / 60) * 100) / 100 : "",
          lateDeductionEnabled: pol?.lateDeductionEnabled === true,
          latesPerHalfDay: Number(pol?.latesPerHalfDay) > 0 ? pol.latesPerHalfDay : 3,
          overtimeEnabled: pol?.overtimeEnabled !== undefined ? pol.overtimeEnabled : true,
          overtimeStartAfterMinutes: pol?.overtimeStartAfterMinutes !== undefined
            ? pol.overtimeStartAfterMinutes
            : standardMins,
          minimumOvertimeMinutes: pol?.minimumOvertimeMinutes !== undefined ? pol.minimumOvertimeMinutes : 30,
          maximumOvertimeMinutes: pol?.maximumOvertimeMinutes !== undefined ? pol.maximumOvertimeMinutes : 240,
          autoCloseEnabled: pol?.autoCloseEnabled !== undefined ? pol.autoCloseEnabled : true,
          autoCloseCutoffHours: pol?.autoCloseCutoffHours !== undefined ? pol.autoCloseCutoffHours : 2,
          requireRegisteredDevice: Boolean(pol?.requireRegisteredDevice),
          selfieRequiredFor: pol?.selfieRequiredFor || "NONE",
          autoClockOutEnabled: sett?.autoClockOutEnabled || false,
          autoClockOutTime: sett?.autoClockOutTime || "23:59",
          defaultWorkCalendarId: sett?.defaultWorkCalendarId?._id || sett?.defaultWorkCalendarId || "",
          defaultShiftId: sett?.defaultShiftId?._id || sett?.defaultShiftId || "",

          leaveApprovalMode: sett?.leaveApprovalMode || "SINGLE_LEVEL",
          leaveNoticeDays: sett?.leaveNoticeDays !== undefined ? sett.leaveNoticeDays : 2,
          carryForwardLimit: sett?.carryForwardLimit !== undefined ? sett.carryForwardLimit : 15,
          allowNegativeLeaveBalance: sett?.allowNegativeLeaveBalance || false,
          defaultHolidayCalendarId: sett?.defaultHolidayCalendarId?._id || sett?.defaultHolidayCalendarId || "",

          payrollCycle: sett?.payrollCycle || "MONTHLY",
          payrollProcessingDay: sett?.payrollProcessingDay || 28,
          payrollPayDay: sett?.payrollPayDay || 1,
          salaryCalculationBasis: sett?.salaryCalculationBasis || "CALENDAR_DAYS",
          allowOvertime: sett?.allowOvertime || false,
          overtimeRateMultiplier: sett?.overtimeRateMultiplier || 1.5,

          employeeCodePrefix: sett?.employeeCodePrefix || "EMP",
          employeeCodeStartingNumber: sett?.employeeCodeStartingNumber || 1,
          employeeCodeLength: sett?.employeeCodeLength || 4,
          autoGenerateEmployeeCode: sett?.autoGenerateEmployeeCode !== undefined ? sett.autoGenerateEmployeeCode : true,
          documentUploadMaxSize: sett?.documentUploadMaxSize || 10,
          sessionTimeoutMinutes: sett?.sessionTimeoutMinutes || 60,

          emailNotificationEnabled: sett?.emailNotificationEnabled !== undefined ? sett.emailNotificationEnabled : true,
          smsNotificationEnabled: sett?.smsNotificationEnabled || false,
          whatsappNotificationEnabled: sett?.whatsappNotificationEnabled || false,
          inAppNotificationEnabled: sett?.inAppNotificationEnabled !== undefined ? sett.inAppNotificationEnabled : true,
        });
      }
      setShifts(shList);
      setWorkCalendars(wcList);
      setHolidayCalendars(holList);
      setLoadState("ready");
    } catch (err) {
      setLoadState("error");
      setLoadError(err.message || "Failed to load organization settings. Retry before editing.");
    }
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (loadState !== "ready") {
      setError("Settings have not loaded successfully. Retry the read before saving.");
      return;
    }
    if (!canPersistActiveTab) {
      setError("You do not have permission to change this settings tab.");
      return;
    }

    try {
      setSaveLoading(true);

      const standardMins = Math.round(Number(formData.defaultWorkingHours) * 60) || Number(formData.standardWorkingMinutes) || 540;
      const halfDayMins = Math.round(Number(formData.halfDayThresholdHours) * 60) || Number(formData.halfDayMinutes) || 270;
      const fullDayHours = String(formData.fullDayThresholdHours ?? "").trim();
      const fullDayMins = fullDayHours === "" ? null : Math.round(Number(fullDayHours) * 60);
      if (activeTab === "attendance") {
        if (fullDayMins !== null && (!Number.isFinite(fullDayMins) || fullDayMins < 60 || fullDayMins > 1440)) {
          setError("Full day hours must be between 1 and 24, or left empty to use the shift hours.");
          setSaveLoading(false);
          return;
        }
        if (fullDayMins !== null && halfDayMins >= fullDayMins) {
          setError("Half day hours must be less than full day hours.");
          setSaveLoading(false);
          return;
        }
        const lates = Number(formData.latesPerHalfDay);
        if (formData.lateDeductionEnabled && (!Number.isInteger(lates) || lates < 1 || lates > 31)) {
          setError("Late marks per half day must be a whole number from 1 to 31.");
          setSaveLoading(false);
          return;
        }
      }
      const graceMins = Number(formData.gracePeriodMinutes ?? formData.attendanceGracePeriod) || 0;

      const orgPayload = {
        ...formData,
        defaultWorkingHours: Math.round((standardMins / 60) * 10) / 10,
        attendanceGracePeriod: graceMins,
        halfDayThresholdHours: Math.round((halfDayMins / 60) * 10) / 10,
        fullDayThresholdHours: fullDayMins ? Math.round((fullDayMins / 60) * 10) / 10 : 8,
        leaveNoticeDays: Number(formData.leaveNoticeDays) || 0,
        carryForwardLimit: Number(formData.carryForwardLimit) || 0,
        payrollProcessingDay: Number(formData.payrollProcessingDay) || 28,
        payrollPayDay: Number(formData.payrollPayDay) || 1,
        overtimeRateMultiplier: Number(formData.overtimeRateMultiplier) || 1.5,
        documentUploadMaxSize: Number(formData.documentUploadMaxSize) || 10,
        employeeCodeStartingNumber: Number(formData.employeeCodeStartingNumber) || 1,
        employeeCodeLength: Number(formData.employeeCodeLength) || 4,
        sessionTimeoutMinutes: Number(formData.sessionTimeoutMinutes) || 60,
        defaultWorkCalendarId: formData.defaultWorkCalendarId || null,
        defaultShiftId: formData.defaultShiftId || null,
        defaultHolidayCalendarId: formData.defaultHolidayCalendarId || null,
      };

      const isGeoRequired = formData.attendanceMode === "GEOFENCE" || formData.attendanceMode === "BOTH";
      const isIpRequired = formData.attendanceMode === "STATIC_IP" || formData.attendanceMode === "BOTH";

      if (activeTab === "attendance") {
        const legacyRule = getLegacyOfficeRuleNotice(formData.attendanceMode);
        if (legacyRule) {
          setError("Please select one of the supported office attendance rules above before saving.");
          setSaveLoading(false);
          return;
        }
        if (isGeoRequired && !hasValidAttendanceCoords) {
          setError("Latitude, Longitude, and a positive Radius (meters) are required for Geofence mode.");
          setSaveLoading(false);
          return;
        }
        if (isIpRequired && (!formData.staticIp?.allowedIps || formData.staticIp.allowedIps.length === 0)) {
          setError("At least one valid static public IP address is required for Static IP mode.");
          setSaveLoading(false);
          return;
        }
        if (formData.attendanceMode === "ANY" && !hasValidAttendanceCoords && (!formData.staticIp?.allowedIps || formData.staticIp.allowedIps.length === 0)) {
          setError("Configure at least one verification option (Office Wi-Fi IP or Office Geofence coordinates) for Either mode.");
          setSaveLoading(false);
          return;
        }
      }

      const attendancePayload = {
        timeZone: formData.timeZone || "Asia/Kolkata",
        standardWorkingMinutes: standardMins,
        halfDayMinutes: halfDayMins,
        fullDayMinutes: fullDayMins,
        lateDeductionEnabled: Boolean(formData.lateDeductionEnabled),
        latesPerHalfDay: Number(formData.latesPerHalfDay) || 3,
        lateCutoff: formData.lateCutoff || "09:15 AM",
        gracePeriodMinutes: graceMins,
        overtimeEnabled: Boolean(formData.overtimeEnabled),
        overtimeStartAfterMinutes: Number(formData.overtimeStartAfterMinutes) || standardMins,
        minimumOvertimeMinutes: Number(formData.minimumOvertimeMinutes) || 30,
        maximumOvertimeMinutes: Number(formData.maximumOvertimeMinutes) || 240,
        autoCloseEnabled: Boolean(formData.autoCloseEnabled),
        autoCloseCutoffHours: Number(formData.autoCloseCutoffHours) || 2,
        requireRegisteredDevice: Boolean(formData.requireRegisteredDevice),
        selfieRequiredFor: formData.selfieRequiredFor || "NONE",
        attendanceMode: formData.attendanceMode || "GEOFENCE",
        latitude: formData.latitude !== "" && formData.latitude !== null ? Number(formData.latitude) : null,
        longitude: formData.longitude !== "" && formData.longitude !== null ? Number(formData.longitude) : null,
        officeRadiusMeters:
          formData.officeRadiusMeters !== "" && formData.officeRadiusMeters !== null
            ? Number(formData.officeRadiusMeters)
            : 100,
        staticIp: formData.staticIp || { enabled: false, allowedIps: [] },
        weekStartDay: formData.weekStartDay || "Monday",
      };

      let orgRes = null;
      let attRes = null;

      if (activeTab === "attendance") {
        if (canUpdateGeneral) {
          orgRes = await updateOrganizationSettings(orgPayload);
        }
        if (canUpdateAttendance) {
          attRes = await updateAttendanceSettings(attendancePayload);
        }
      } else if (canUpdateGeneral) {
        orgRes = await updateOrganizationSettings(orgPayload);
      }

      // update*Settings throw on any non-2xx response, so reaching this point
      // means the server confirmed the write. Never invent a success message
      // when no request was actually sent.
      const confirmedResponses = [attRes, orgRes].filter(Boolean);
      if (confirmedResponses.length === 0) {
        throw new Error(
          "No changes were saved because you do not have permission to update this settings tab."
        );
      }

      setSuccess(
        confirmedResponses.map((response) => response?.message).find(Boolean) ||
        "Organization settings updated successfully"
      );
      dispatch(invalidateOrgResource(["settings", "attendancePolicy"]));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      setLoadState("loading");
      await loadData({ force: true });
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Failed to save settings");
    } finally {
      setSaveLoading(false);
    }
  };

  // Payroll defaults and notification switches are hidden until they take
  // effect (payroll is monthly on calendar days; overtime is set per employee).
  const validTabKeys = ["general", "appearance", "attendance", "leave", "system"];
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    validTabKeys.includes(requestedTab) ? requestedTab : "general"
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t && validTabKeys.includes(t)) {
      setActiveTab(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const parsedLat = Number(formData.latitude);
  const parsedLon = Number(formData.longitude);
  const parsedRadius = Number(formData.officeRadiusMeters);
  const hasValidAttendanceCoords =
    formData.latitude !== "" &&
    formData.latitude !== null &&
    formData.latitude !== undefined &&
    formData.longitude !== "" &&
    formData.longitude !== null &&
    formData.longitude !== undefined &&
    Number.isFinite(parsedLat) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    Number.isFinite(parsedLon) &&
    parsedLon >= -180 &&
    parsedLon <= 180 &&
    Number.isFinite(parsedRadius) &&
    parsedRadius > 0;

  const hasValidStaticIps =
    Array.isArray(formData.staticIp?.allowedIps) && formData.staticIp.allowedIps.length > 0;

  // Unsaved-changes tracking: a snapshot of the form as last loaded or saved.
  const [savedSnapshot, setSavedSnapshot] = useState("");
  useEffect(() => {
    if (loadState === "ready") setSavedSnapshot(JSON.stringify(formData));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState]);
  const isDirty = loadState === "ready" && savedSnapshot !== "" && savedSnapshot !== JSON.stringify(formData);
  const discardChanges = () => {
    if (savedSnapshot) setFormData(JSON.parse(savedSnapshot));
  };

  const isAttendanceValidForSave = (() => {
    if (activeTab !== "attendance") return true;
    const mode = formData.attendanceMode || "GEOFENCE";
    if (getLegacyOfficeRuleNotice(mode)) return false;
    if (mode === "GEOFENCE") return hasValidAttendanceCoords;
    if (mode === "STATIC_IP") return hasValidStaticIps;
    if (mode === "BOTH") return hasValidAttendanceCoords && hasValidStaticIps;
    if (mode === "ANY") return hasValidAttendanceCoords || hasValidStaticIps;
    return true;
  })();


  // Saving an organization-settings tab writes through the
  // organizationSettings.update endpoint. Attendance can additionally be saved
  // through attendance.modify. Any other permission badge is read-only.
  const canPersistActiveTab =
    activeTab === "appearance"
      ? canUpdateTheme
      : activeTab === "attendance"
        ? canUpdateGeneral || canUpdateAttendance
        : canUpdateGeneral;

  if (loadState === "loading") {
    return (
      <div className="org-loader-container">
        <Spinner animation="border" variant="success" />
        <p className="mt-3 text-muted">Loading organization configuration settings...</p>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className="org-section-container">
        <div className="org-section-header">
          <div>
            <h3 className="org-section-title">
              <FaCog className="text-success me-2" /> Global Organization Settings
            </h3>
          </div>
        </div>
        <FeedbackAlert
          variant="danger"
          message={loadError || "Failed to load organization settings."}
        />
        <div className="d-flex justify-content-end mt-3">
          <Button variant="success" onClick={() => loadData({ force: true })}>
            <FaSyncAlt className="me-2" /> Retry
          </Button>
        </div>
      </div>
    );
  }

  const NAV_ITEMS = [
    { key: "general", label: "General", hint: "Time zone and currency", icon: FaClock, canEdit: canUpdateGeneral },
    { key: "attendance", label: "Attendance", hint: "Punch rules, hours, overtime", icon: FaCalendarCheck, canEdit: canUpdateAttendance },
    { key: "leave", label: "Leave & holidays", hint: "Holiday list", icon: FaShieldAlt, canEdit: canUpdateLeave },
    { key: "system", label: "Employee codes", hint: "How IDs are made", icon: FaFileAlt, canEdit: canUpdateSystem },
    { key: "appearance", label: "Appearance", hint: "Colours and logo", icon: FaPalette, canEdit: canUpdateTheme },
  ];

  const field = (key) => (e) => setFormData((prev) => ({ ...prev, [key]: e.target.value }));
  const attDisabled = !canUpdateAttendance;
  const legacyRule = getLegacyOfficeRuleNotice(formData.attendanceMode);
  const companyMode = String(formData.attendanceMode || "GEOFENCE").toUpperCase();
  const differingBranches = branchAttendanceOverrides.filter((b) => {
    const mode = b.mode === "GPS" ? "GEOFENCE" : b.mode;
    return mode !== companyMode;
  });
  const codePreview = `${String(formData.employeeCodePrefix || "EMP").toUpperCase().replace(/[^A-Z0-9]/g, "") || "EMP"}${String(
    Math.max(1, Math.floor(Number(formData.employeeCodeStartingNumber)) || 1)
  ).padStart(Math.min(12, Math.max(1, Math.floor(Number(formData.employeeCodeLength)) || 4)), "0")}`;

  return (
    <div className="org-section-container st-page">
      <div className="st-layout">
        {/* Left: section list (becomes a scrollable chip row on phones) */}
        <nav className="st-nav" aria-label="Settings sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                className={`st-nav-item ${activeTab === item.key ? "is-active" : ""}`}
                onClick={() => setActiveTab(item.key)}
                aria-current={activeTab === item.key ? "page" : undefined}
              >
                <span className="st-nav-icon" aria-hidden="true"><Icon /></span>
                <span className="st-nav-text">
                  <span className="st-nav-label">{item.label}</span>
                  <span className="st-nav-hint">{item.hint}</span>
                </span>
                {!item.canEdit && <span className="st-nav-badge">View only</span>}
              </button>
            );
          })}
        </nav>

        <div className="st-content">
          {activeTab === "appearance" ? (
            <ThemeCustomizationSection />
          ) : (
            <Form onSubmit={handleSubmit}>
              {activeTab === "general" && (
                <>
                  <SettingsHeader title="General" description="Basic details used across the whole company." />
                  <SettingsGroup>
                    <SettingRow label="Currency" help="Payroll, PF and ESI are worked out in Indian rupees.">
                      <Form.Control type="text" value="INR (₹ Indian Rupee)" readOnly disabled />
                    </SettingRow>
                    <SettingRow label="Time zone" help="Punch times and reports use this time zone." htmlFor="org-timezone">
                      <Form.Select id="org-timezone" value={formData.timeZone} onChange={field("timeZone")} disabled={!canUpdateGeneral}>
                        <option value="Asia/Kolkata">India (IST, +05:30)</option>
                        <option value="Asia/Dubai">Dubai (GST, +04:00)</option>
                        <option value="Asia/Singapore">Singapore (SGT, +08:00)</option>
                        <option value="Europe/London">London (GMT/BST)</option>
                        <option value="America/New_York">New York (EST/EDT)</option>
                        <option value="America/Los_Angeles">Los Angeles (PST/PDT)</option>
                        <option value="UTC">UTC</option>
                      </Form.Select>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              {activeTab === "attendance" && (
                <>
                  <SettingsHeader
                    title="Attendance"
                    description="Where employees can punch in, working hours, late coming and overtime. These apply to the whole company."
                    aside={attDisabled ? <span className="st-nav-badge">View only</span> : null}
                  />

                  <SettingsGroup step={1} title="Where can employees punch in?" description="Pick one rule. You can give a branch its own rule in Branch overrides.">
                    {!attendanceConfiguredOnServer && !legacyRule && (
                      <div className="st-note">Not set up yet. Pick a rule, add the office location or Wi-Fi IP, then save.</div>
                    )}
                    {legacyRule && (
                      <div className="st-note st-note--warning">
                        Right now this company uses an older rule: <strong>{String(legacyRule).replace(/^Legacy:\s*/i, "")}</strong>. Pick one of the rules below and save. Nothing changes until you save.
                      </div>
                    )}
                    {differingBranches.length > 0 && (
                      <div className="st-note st-note--warning" role="alert">
                        <span>
                          <strong>These branches use their own rule:</strong>{" "}
                          {differingBranches
                            .map((b) => {
                              const opt = VERIFICATION_OPTIONS.find((o) => o.key === b.mode);
                              return `${b.name} (${opt ? opt.title : BRANCH_MODE_LABELS[b.mode] || b.mode})`;
                            })
                            .join(", ")}
                          . <a href="/settings/branches?tab=attendance">Change in Branch overrides</a>
                        </span>
                      </div>
                    )}
                    <ChoiceCards
                      name="Attendance rule"
                      value={formData.attendanceMode}
                      disabled={attDisabled}
                      options={VERIFICATION_OPTIONS.filter((opt) => !opt.advanced || showAdvancedAttendance).map((opt) => ({
                        ...opt,
                        badge: opt.key === "ANY" ? "Recommended" : undefined,
                      }))}
                      onChange={(key) =>
                        setFormData((prev) => ({
                          ...prev,
                          attendanceMode: key,
                          staticIp:
                            key === "STATIC_IP" || key === "BOTH" || key === "ANY"
                              ? { enabled: true, allowedIps: prev.staticIp?.allowedIps || [] }
                              : prev.staticIp,
                        }))
                      }
                    />
                    <div className="st-inline-toggle">
                      <Form.Check
                        type="switch"
                        id="org-attendance-advanced-both"
                        label="Show the strict option (Wi-Fi and location both needed)"
                        checked={showAdvancedAttendance}
                        onChange={(e) => setShowAdvancedAttendance(e.target.checked)}
                      />
                    </div>
                    <div className="st-embedded">
                      <AttendanceVerificationMethodConfig
                        value={formData.attendanceMode}
                        staticIp={formData.staticIp}
                        geofence={{
                          latitude: formData.latitude,
                          longitude: formData.longitude,
                          radiusMeters: formData.officeRadiusMeters,
                        }}
                        onGeofenceChange={(geo) =>
                          setFormData((prev) => ({
                            ...prev,
                            latitude: geo.latitude,
                            longitude: geo.longitude,
                            officeRadiusMeters: geo.radiusMeters,
                          }))
                        }
                        onChange={(newMode, updatedStaticIp) =>
                          setFormData((prev) => ({ ...prev, attendanceMode: newMode, staticIp: updatedStaticIp }))
                        }
                        disabled={attDisabled}
                      />
                    </div>
                  </SettingsGroup>

                  <SettingsGroup step={2} title="Default shift and week-offs" description="New employees get these unless their branch or profile has a different one.">
                    <SettingRow label="Default shift" help={!formData.defaultShiftId ? "Required. Pick the shift most people work." : "Start and end time, and the lunch break."} htmlFor="org-default-shift">
                      <Form.Select id="org-default-shift" value={formData.defaultShiftId} onChange={field("defaultShiftId")} disabled={attDisabled} isInvalid={!formData.defaultShiftId}>
                        <option value="">Choose a shift</option>
                        {shifts.map((s) => (
                          <option key={s._id} value={s._id}>{s.shiftName} ({s.startTime} - {s.endTime})</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                    <SettingRow label="Week-offs" help={!formData.defaultWorkCalendarId ? "Required. Which days are off every week." : "Which days are off every week."} htmlFor="org-default-calendar">
                      <Form.Select id="org-default-calendar" value={formData.defaultWorkCalendarId} onChange={field("defaultWorkCalendarId")} disabled={attDisabled} isInvalid={!formData.defaultWorkCalendarId}>
                        <option value="">Choose week-offs</option>
                        {workCalendars.map((c) => (
                          <option key={c._id} value={c._id}>{c.calendarName}</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                  </SettingsGroup>

                  <SettingsGroup step={3} title="Working hours and late coming" description="Decides present, half day, absent and late.">
                    <SettingRow label="Full day" help="Hours of real work for a full day. Lunch break is not counted. Empty = 7 hours." htmlFor="org-full-day">
                      <UnitInput id="org-full-day" unit="hours" min="1" max="24" step="0.5" placeholder="7" value={formData.fullDayThresholdHours} onChange={field("fullDayThresholdHours")} disabled={attDisabled} />
                    </SettingRow>
                    <SettingRow label="Half day" help="At least this many hours. Less is marked absent." htmlFor="org-half-day">
                      <UnitInput id="org-half-day" unit="hours" min="1" max="12" step="0.5" value={formData.halfDayThresholdHours} onChange={field("halfDayThresholdHours")} disabled={attDisabled} />
                    </SettingRow>
                    <SettingRow label="Late after" help="Minutes after the shift starts before someone is marked late." htmlFor="org-grace">
                      <UnitInput
                        id="org-grace"
                        unit="minutes"
                        min="0"
                        max="120"
                        value={formData.gracePeriodMinutes}
                        onChange={(e) => setFormData((prev) => ({ ...prev, gracePeriodMinutes: e.target.value, attendanceGracePeriod: e.target.value }))}
                        disabled={attDisabled}
                      />
                    </SettingRow>
                    <SwitchRow
                      id="late-deduction-switch"
                      label="Cut half a day's pay for repeated late coming"
                      help="Off by default. Payroll shows each cut with its date."
                      checked={formData.lateDeductionEnabled}
                      onChange={(v) => setFormData((prev) => ({ ...prev, lateDeductionEnabled: v }))}
                      disabled={attDisabled}
                    >
                      <span className="st-row-help m-0">Every</span>
                      <UnitInput className="st-unit--sm" unit="late marks" aria-label="Late marks per half day" min="1" max="31" step="1" value={formData.latesPerHalfDay} onChange={field("latesPerHalfDay")} disabled={attDisabled} />
                      <span className="st-row-help m-0">in a month = half day cut</span>
                    </SwitchRow>
                    <SettingRow label="Day length without a shift" help="Only used to work out overtime for employees who have no shift." htmlFor="org-default-hours">
                      <UnitInput id="org-default-hours" unit="hours" min="1" max="24" step="0.5" value={formData.defaultWorkingHours} onChange={field("defaultWorkingHours")} disabled={attDisabled} />
                    </SettingRow>
                  </SettingsGroup>

                  <SettingsGroup step={4} title="Overtime and forgotten punch-outs">
                    <SwitchRow
                      id="orgOvertimeSwitch"
                      label="Pay overtime"
                      help="2x the hourly wage, only for employees with overtime turned on in their salary."
                      checked={formData.overtimeEnabled}
                      onChange={(v) => setFormData((prev) => ({ ...prev, overtimeEnabled: v }))}
                      disabled={attDisabled}
                    >
                      <span className="st-row-help m-0">Counts after</span>
                      <UnitInput className="st-unit--sm" unit="min" aria-label="Overtime counts after minutes" min="0" value={formData.minimumOvertimeMinutes} onChange={field("minimumOvertimeMinutes")} disabled={attDisabled} />
                      <span className="st-row-help m-0">up to</span>
                      <UnitInput className="st-unit--sm" unit="min a day" aria-label="Maximum overtime minutes per day" min="0" value={formData.maximumOvertimeMinutes} onChange={field("maximumOvertimeMinutes")} disabled={attDisabled} />
                    </SwitchRow>
                    <SwitchRow
                      id="orgAutoCloseSwitch"
                      label="Close the day if someone forgets to punch out"
                      help="The punch-out is set to the shift end. Night shifts close after their shift ends, not at midnight."
                      checked={formData.autoCloseEnabled}
                      onChange={(v) => setFormData((prev) => ({ ...prev, autoCloseEnabled: v }))}
                      disabled={attDisabled}
                    >
                      <span className="st-row-help m-0">Close</span>
                      <UnitInput className="st-unit--sm" unit="hours" aria-label="Hours after shift end" min="1" max="24" value={formData.autoCloseCutoffHours} onChange={field("autoCloseCutoffHours")} disabled={attDisabled} />
                      <span className="st-row-help m-0">after the shift ends</span>
                    </SwitchRow>
                  </SettingsGroup>

                  <SettingsGroup step={5} title="Stop proxy punching" description="Optional. Stops one person punching for another. Both are off by default.">
                    <SwitchRow
                      id="orgRegisteredDeviceSwitch"
                      label="Registered devices only"
                      help={<>Each employee's first phone or computer is approved automatically. A new device needs approval in <a href="/attendance?tab=devices">Attendance › Punch devices</a>.</>}
                      checked={formData.requireRegisteredDevice}
                      onChange={(v) => setFormData((prev) => ({ ...prev, requireRegisteredDevice: v }))}
                      disabled={attDisabled}
                    />
                    <SettingRow label="Selfie when punching" help="The photo is saved with the punch. Managers see it in Daily Logs." htmlFor="org-selfie">
                      <Form.Select id="org-selfie" value={formData.selfieRequiredFor || "NONE"} onChange={field("selfieRequiredFor")} disabled={attDisabled}>
                        <option value="NONE">Not required</option>
                        <option value="FIELD">Field staff only</option>
                        <option value="ALL">Everyone</option>
                      </Form.Select>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              {activeTab === "leave" && (
                <>
                  <SettingsHeader title="Leave & holidays" description="Company-wide holiday list. Leave types and yearly days are set per branch." />
                  <SettingsGroup>
                    <SettingRow label="Holiday list" help="Public holidays everyone gets off." htmlFor="org-holidays">
                      <Form.Select id="org-holidays" value={formData.defaultHolidayCalendarId} onChange={field("defaultHolidayCalendarId")} disabled={!canUpdateLeave}>
                        <option value="">Choose a holiday list</option>
                        {holidayCalendars.map((h) => (
                          <option key={h._id} value={h._id}>{h.calendarName} ({h.year})</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                    <SettingRow label="Who approves leave?" help="Set the approvers for each type of request.">
                      <a className="st-link-btn" href="/approval-workflows">Open approval workflows</a>
                    </SettingRow>
                    <SettingRow label="Leave types and yearly days" help="Casual, sick and others, with carry-forward. Advance (negative) leave is set per leave type.">
                      <a className="st-link-btn" href="/settings/branches?tab=leave">Open branch leave settings</a>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              {activeTab === "system" && (
                <>
                  <SettingsHeader title="Employee codes" description="How employee IDs are made for new staff." />
                  <SettingsGroup>
                    <SwitchRow
                      id="autoGenEmpCodeCheck"
                      label="Create employee codes automatically"
                      help="A new employee gets the next code when they are added."
                      checked={formData.autoGenerateEmployeeCode}
                      onChange={(v) => setFormData((prev) => ({ ...prev, autoGenerateEmployeeCode: v }))}
                      disabled={!canUpdateSystem}
                    />
                    <SettingRow label="Prefix" help="Letters at the start, for example EMP." htmlFor="org-code-prefix">
                      <Form.Control id="org-code-prefix" placeholder="EMP" value={formData.employeeCodePrefix} onChange={(e) => setFormData((prev) => ({ ...prev, employeeCodePrefix: e.target.value.toUpperCase() }))} disabled={!canUpdateSystem} />
                    </SettingRow>
                    <SettingRow label="Start from number" htmlFor="org-code-start">
                      <Form.Control id="org-code-start" type="number" min="1" value={formData.employeeCodeStartingNumber} onChange={field("employeeCodeStartingNumber")} disabled={!canUpdateSystem} />
                    </SettingRow>
                    <SettingRow label="Number length" help="Zeros are added in front to reach this length." htmlFor="org-code-length">
                      <UnitInput id="org-code-length" unit="digits" min="1" max="12" value={formData.employeeCodeLength} onChange={field("employeeCodeLength")} disabled={!canUpdateSystem} />
                    </SettingRow>
                    <SettingRow label="Example">
                      <span className="st-code-preview">{codePreview}</span>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              <SaveBar
                dirty={isDirty}
                saving={saveLoading}
                onDiscard={discardChanges}
                saveDisabled={loadState !== "ready" || !canPersistActiveTab || !isAttendanceValidForSave}
                saveTitle={
                  !canPersistActiveTab
                    ? "You do not have permission to change these settings"
                    : !isAttendanceValidForSave
                      ? "Add the office location or Wi-Fi IP for the chosen rule first"
                      : undefined
                }
                readOnlyNote={!canPersistActiveTab ? "View only: your role cannot change these settings." : null}
              />
            </Form>
          )}
        </div>
      </div>
    </div>
  );
}

export default OrganizationSettingsSection;
