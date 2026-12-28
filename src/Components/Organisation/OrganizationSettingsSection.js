import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../Common/Button";
import {
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaCog,
  FaSave,
  FaClock,
  FaCalendarCheck,
  FaShieldAlt,
  FaBell,
  FaIdCard,
  FaPalette,
  FaFileAlt,
  FaMapMarkerAlt,
  FaWifi,
  FaNetworkWired,
  FaUserEdit,
  FaFingerprint,
  FaCheckCircle,
  FaSyncAlt,
} from "react-icons/fa";
import {
  updateOrganizationSettings,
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

export const VERIFICATION_OPTIONS = [
  {
    key: "STATIC_IP",
    title: "Office Wi-Fi (Static IP)",
    badge: "Office Network",
    icon: FaWifi,
    iconClass: "verification-icon--wifi",
    desc: "Punch only from a registered office public IP.",
  },
  {
    key: "GEOFENCE",
    title: "Office location (Geofence)",
    badge: "Office Perimeter",
    icon: FaMapMarkerAlt,
    iconClass: "verification-icon--geofence",
    desc: "Punch only inside the radius (mobile).",
  },
  {
    key: "ANY",
    title: "Either Wi-Fi or location",
    badge: "Flexible",
    icon: FaCheckCircle,
    iconClass: "verification-icon--geofence",
    desc: "One of the two is enough.",
  },
  {
    key: "BOTH",
    title: "Advanced: Both (strict)",
    badge: "Strict Dual",
    icon: FaNetworkWired,
    iconClass: "verification-icon--both",
    desc: "Both must match.",
    advanced: true,
  },
];

function OrganizationSettingsSection({ onNavigateTab }) {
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
    fullDayThresholdHours: 8,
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

  const canUpdatePayroll =
    canUpdateGeneral || (hasPermission && hasPermission("payroll.update"));

  const canUpdateSystem = canUpdateGeneral;

  const canUpdateAlerts =
    canUpdateGeneral || (hasPermission && hasPermission("attendance.modify"));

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
          defaultWorkingHours: sett?.defaultWorkingHours || (standardMins ? standardMins / 60 : 9),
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
          halfDayThresholdHours: sett?.halfDayThresholdHours !== undefined
            ? sett.halfDayThresholdHours
            : (halfDayMins ? halfDayMins / 60 : 4.5),
          fullDayThresholdHours: sett?.fullDayThresholdHours !== undefined ? sett.fullDayThresholdHours : 8,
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

      const standardMins = Number(formData.standardWorkingMinutes) || (Number(formData.defaultWorkingHours) * 60) || 540;
      const halfDayMins = Number(formData.halfDayMinutes) || (Number(formData.halfDayThresholdHours) * 60) || 270;
      const graceMins = Number(formData.gracePeriodMinutes ?? formData.attendanceGracePeriod) || 0;

      const orgPayload = {
        ...formData,
        defaultWorkingHours: Math.round((standardMins / 60) * 10) / 10,
        attendanceGracePeriod: graceMins,
        halfDayThresholdHours: Math.round((halfDayMins / 60) * 10) / 10,
        fullDayThresholdHours: Number(formData.fullDayThresholdHours) || 8,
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

  const validTabKeys = ["general", "appearance", "attendance", "leave", "payroll", "system", "alerts"];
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

  const canUpdateActiveTab =
    activeTab === "general" ? canUpdateGeneral :
    activeTab === "appearance" ? canUpdateTheme :
    activeTab === "attendance" ? canUpdateAttendance :
    activeTab === "leave" ? canUpdateLeave :
    activeTab === "payroll" ? canUpdatePayroll :
    activeTab === "system" ? canUpdateSystem :
    activeTab === "alerts" ? canUpdateAlerts :
    canUpdateGeneral;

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

  return (
    <div className="org-section-container">


      <div className="org-settings-layout">
        {/* ── Sidebar Navigation Tabs ── */}
        <div className="org-settings-sidebar">
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "general" ? "active" : ""}`}
            onClick={() => setActiveTab("general")}
          >
            <FaClock className="org-settings-nav-icon" />
            <span>General &amp; Localization</span>
            {!canUpdateGeneral && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "appearance" ? "active" : ""}`}
            onClick={() => setActiveTab("appearance")}
          >
            <FaPalette className="org-settings-nav-icon" />
            <span>Appearance &amp; Theme</span>
            {!canUpdateTheme && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "attendance" ? "active" : ""}`}
            onClick={() => setActiveTab("attendance")}
          >
            <FaCalendarCheck className="org-settings-nav-icon" />
            <span>Attendance &amp; Shifts</span>
            {!canUpdateAttendance && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "leave" ? "active" : ""}`}
            onClick={() => setActiveTab("leave")}
          >
            <FaShieldAlt className="org-settings-nav-icon" />
            <span>Leave &amp; Holidays</span>
            {!canUpdateLeave && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "payroll" ? "active" : ""}`}
            onClick={() => setActiveTab("payroll")}
          >
            <FaIdCard className="org-settings-nav-icon" />
            <span>Payroll Defaults</span>
            {!canUpdatePayroll && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "system" ? "active" : ""}`}
            onClick={() => setActiveTab("system")}
          >
            <FaFileAlt className="org-settings-nav-icon" />
            <span>ID Codes &amp; Standards</span>
            {!canUpdateSystem && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
          <button
            type="button"
            className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === "alerts" ? "active" : ""}`}
            onClick={() => setActiveTab("alerts")}
          >
            <FaBell className="org-settings-nav-icon" />
            <span>Notification Alerts</span>
            {!canUpdateAlerts && <span className="badge bg-light text-muted ms-auto extra-small border">View</span>}
          </button>
        </div>

        {/* ── Settings Form Viewport ── */}
        <div className="org-settings-content">
          {activeTab === "appearance" ? (
            <ThemeCustomizationSection />
          ) : (
            <Form onSubmit={handleSubmit}>
              {/* TAB 1: General & Localization */}
              {activeTab === "general" && (
                <div>
                  <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                    Regional & Localization Defaults
                  </h5>
                  <p className="text-muted small mb-4">
                    Standardize global timezone, default currency symbols, date/time formatting, and weekly work hours.
                  </p>

                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Date Format</Form.Label>
                        <Form.Select
                          value={formData.dateFormat}
                          onChange={(e) => setFormData({ ...formData, dateFormat: e.target.value })}
                          disabled={!canUpdateGeneral}
                        >
                          <option value="YYYY-MM-DD">YYYY-MM-DD (2026-09-25)</option>
                          <option value="DD/MM/YYYY">DD/MM/YYYY (25/09/2026)</option>
                          <option value="MM/DD/YYYY">MM/DD/YYYY (09/25/2026)</option>
                          <option value="DD-MMM-YYYY">DD-MMM-YYYY (25-Sep-2026)</option>
                          <option value="YYYY/MM/DD">YYYY/MM/DD (2026/09/25)</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Time Format</Form.Label>
                        <Form.Select
                          value={formData.timeFormat}
                          onChange={(e) => setFormData({ ...formData, timeFormat: e.target.value })}
                          disabled={!canUpdateGeneral}
                        >
                          <option value="HH:mm">24-Hour (14:30)</option>
                          <option value="hh:mm A">12-Hour AM/PM (02:30 PM)</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Default Currency</Form.Label>
                        <Form.Select
                          value={formData.currency}
                          onChange={(e) => {
                            const val = e.target.value;
                            const sym = val === "INR" ? "₹" : val === "USD" ? "$" : val === "EUR" ? "€" : val === "GBP" ? "£" : val === "AED" ? "د.إ" : val === "SGD" ? "S$" : "$";
                            setFormData({ ...formData, currency: val, currencySymbol: sym });
                          }}
                          disabled={!canUpdateGeneral}
                        >
                          <option value="INR">INR (₹ - Indian Rupee)</option>
                          <option value="USD">USD ($ - US Dollar)</option>
                          <option value="EUR">EUR (€ - Euro)</option>
                          <option value="GBP">GBP (£ - British Pound)</option>
                          <option value="AED">AED (د.إ - UAE Dirham)</option>
                          <option value="SGD">SGD (S$ - Singapore Dollar)</option>
                          <option value="CAD">CAD (CA$ - Canadian Dollar)</option>
                          <option value="AUD">AUD (A$ - Australian Dollar)</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Default Timezone</Form.Label>
                        <Form.Select
                          value={formData.timeZone}
                          onChange={(e) => setFormData({ ...formData, timeZone: e.target.value })}
                          disabled={!canUpdateGeneral}
                        >
                          <option value="Asia/Kolkata">Asia/Kolkata (IST +05:30)</option>
                          <option value="America/New_York">America/New_York (EST/EDT)</option>
                          <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                          <option value="Europe/London">Europe/London (GMT/BST)</option>
                          <option value="Asia/Dubai">Asia/Dubai (GST +04:00)</option>
                          <option value="Asia/Singapore">Asia/Singapore (SGT +08:00)</option>
                          <option value="UTC">UTC (Coordinated Universal Time)</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Week Starts On</Form.Label>
                        <Form.Select
                          value={formData.weekStartDay}
                          onChange={(e) => setFormData({ ...formData, weekStartDay: e.target.value })}
                          disabled={!canUpdateGeneral}
                        >
                          <option value="Monday">Monday</option>
                          <option value="Sunday">Sunday</option>
                          <option value="Saturday">Saturday</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Standard Work Hours / Day</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          max="24"
                          step="0.5"
                          value={formData.defaultWorkingHours}
                          onChange={(e) => setFormData({ ...formData, defaultWorkingHours: e.target.value })}
                          disabled={!canUpdateGeneral}
                        />
                      </Form.Group>
                    </Col>
                  </Row>
                </div>
              )}

              {/* TAB 2: Attendance & Shifts (Canonical Organization Attendance Policy) */}
              {activeTab === "attendance" && (
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                        Attendance Policy &amp; Verification Methods
                      </h5>
                      <p className="text-muted small mb-0">
                        Define organization-wide attendance verification requirements, default shift schedules, punctuality tolerances, and overtime thresholds.
                      </p>
                    </div>
                    {!canUpdateAttendance && (
                      <span className="badge bg-light text-secondary border px-3 py-2">
                        View Only
                      </span>
                    )}
                  </div>

                  {/* 1. Attendance Verification Mode Selector */}
                  <div className="mb-4">
                    <label className="small fw-bold text-secondary text-uppercase letter-spacing-1 d-block mb-2">
                      Primary Verification Method (Organization Default)
                    </label>
                    {!attendanceConfiguredOnServer && !getLegacyOfficeRuleNotice(formData.attendanceMode) && (
                      <div className="alert alert-info py-2 px-3 small mb-3">
                        Not configured yet — pick a rule below, configure its Office Wi-Fi IP or coordinates, and click <strong>Save Changes</strong> to finish setup.
                      </div>
                    )}
                    {getLegacyOfficeRuleNotice(formData.attendanceMode) && (
                      <div className="alert alert-warning py-2 px-3 small mb-3">
                        <strong>{getLegacyOfficeRuleNotice(formData.attendanceMode)}</strong> is currently saved on this organization. Pick a new rule below to switch; your existing value stays unchanged until you save.
                      </div>
                    )}
                    <div className="verification-methods-grid">
                      {VERIFICATION_OPTIONS.filter((opt) => !opt.advanced || showAdvancedAttendance).map((opt) => {
                        const Icon = opt.icon;
                        const isSelected = formData.attendanceMode === opt.key;
                        return (
                          <div
                            key={opt.key}
                            role="button"
                            tabIndex={0}
                            className={`verification-card ${isSelected ? "verification-card--selected" : ""} ${!canUpdateAttendance ? "verification-card--disabled" : ""}`}
                            onClick={() => {
                              if (canUpdateAttendance) {
                                setFormData((prev) => ({
                                  ...prev,
                                  attendanceMode: opt.key,
                                  staticIp: opt.key === "STATIC_IP" || opt.key === "BOTH" || opt.key === "ANY"
                                    ? { enabled: true, allowedIps: prev.staticIp?.allowedIps || [] }
                                    : prev.staticIp,
                                }));
                              }
                            }}
                          >
                            <div className="verification-card-header">
                              <div className={`verification-icon-wrap ${opt.iconClass}`}>
                                <Icon />
                              </div>
                              <div className="verification-radio-indicator">
                                {isSelected && <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#C79D58" }} />}
                              </div>
                            </div>
                            <div>
                              <div className="fw-bold text-dark mb-1" style={{ fontSize: "14px" }}>
                                {opt.title}
                              </div>
                              <p className="text-muted extra-small mb-0" style={{ lineHeight: "1.4" }}>
                                {opt.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-2 mb-3">
                      <Form.Check
                        type="switch"
                        id="org-attendance-advanced-both"
                        label="Show Advanced option (Both Wi-Fi + Location strict mode)"
                        checked={showAdvancedAttendance}
                        onChange={(e) => setShowAdvancedAttendance(e.target.checked)}
                        className="small text-muted"
                      />
                    </div>

                    {/* Contextual verification config panel for Geofence coordinates & Allowed Static IPs */}
                    <AttendanceVerificationMethodConfig
                      value={formData.attendanceMode}
                      staticIp={formData.staticIp}
                      geofence={{
                        latitude: formData.latitude,
                        longitude: formData.longitude,
                        radiusMeters: formData.officeRadiusMeters,
                      }}
                      onGeofenceChange={(geo) => {
                        setFormData((prev) => ({
                          ...prev,
                          latitude: geo.latitude,
                          longitude: geo.longitude,
                          officeRadiusMeters: geo.radiusMeters,
                        }));
                      }}
                      onChange={(newMode, updatedStaticIp) => {
                        setFormData((prev) => ({
                          ...prev,
                          attendanceMode: newMode,
                          staticIp: updatedStaticIp,
                        }));
                      }}
                      disabled={!canUpdateAttendance}
                    />
                  </div>

                  {/* 2. Default Schedules & Catalogs */}
                  <div className="card p-3 border rounded-3 bg-light mb-4">
                    <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
                      <FaClock className="text-primary" /> Baseline Schedule &amp; Catalogs
                    </h6>
                    <p className="text-muted extra-small mb-3">
                      Employees inherit these default schedules unless overridden at their assigned branch or individually.
                    </p>
                    <Row className="g-3">
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Default Work Shift</Form.Label>
                          <Form.Select
                            value={formData.defaultShiftId}
                            onChange={(e) => setFormData({ ...formData, defaultShiftId: e.target.value })}
                            disabled={!canUpdateAttendance}
                          >
                            <option value="">-- Select Default Shift --</option>
                            {shifts.map((s) => (
                              <option key={s._id} value={s._id}>
                                {s.shiftName} ({s.startTime} - {s.endTime})
                              </option>
                            ))}
                          </Form.Select>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Default Work Calendar</Form.Label>
                          <Form.Select
                            value={formData.defaultWorkCalendarId}
                            onChange={(e) => setFormData({ ...formData, defaultWorkCalendarId: e.target.value })}
                            disabled={!canUpdateAttendance}
                          >
                            <option value="">-- Select Work Calendar --</option>
                            {workCalendars.map((c) => (
                              <option key={c._id} value={c._id}>
                                {c.calendarName}
                              </option>
                            ))}
                          </Form.Select>
                        </Form.Group>
                      </Col>
                    </Row>
                  </div>

                  {/* 3. Punctuality & Shift Hours */}
                  <div className="card p-3 border rounded-3 bg-light mb-4">
                    <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
                      <FaCalendarCheck className="text-success" /> Punctuality &amp; Working Time Tolerances
                    </h6>
                    <Row className="g-3">
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Standard Work Hours / Day</Form.Label>
                          <Form.Control
                            type="number"
                            min="1"
                            max="24"
                            step="0.5"
                            value={formData.defaultWorkingHours}
                            onChange={(e) => setFormData({ ...formData, defaultWorkingHours: e.target.value })}
                            disabled={!canUpdateAttendance}
                          />
                          <Form.Text className="extra-small text-muted">Equivalent to standard working minutes</Form.Text>
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Half-Day Threshold (Hours)</Form.Label>
                          <Form.Control
                            type="number"
                            min="1"
                            max="12"
                            step="0.5"
                            value={formData.halfDayThresholdHours}
                            onChange={(e) => setFormData({ ...formData, halfDayThresholdHours: e.target.value })}
                            disabled={!canUpdateAttendance}
                          />
                          <Form.Text className="extra-small text-muted">Punches below this trigger Half-Day status</Form.Text>
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Full-Day Threshold (Hours)</Form.Label>
                          <Form.Control
                            type="number"
                            min="1"
                            max="24"
                            step="0.5"
                            value={formData.fullDayThresholdHours}
                            onChange={(e) => setFormData({ ...formData, fullDayThresholdHours: e.target.value })}
                            disabled={!canUpdateAttendance}
                          />
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Late Arrival Cutoff Time</Form.Label>
                          <Form.Control
                            type="text"
                            placeholder="09:15 AM"
                            value={formData.lateCutoff}
                            onChange={(e) => setFormData({ ...formData, lateCutoff: e.target.value })}
                            disabled={!canUpdateAttendance}
                          />
                          <Form.Text className="extra-small text-muted">Arrivals after this timestamp are flagged as Late</Form.Text>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="small fw-semibold">Grace Period Tolerance (Minutes)</Form.Label>
                          <Form.Control
                            type="number"
                            min="0"
                            max="120"
                            value={formData.gracePeriodMinutes}
                            onChange={(e) => setFormData({
                              ...formData,
                              gracePeriodMinutes: e.target.value,
                              attendanceGracePeriod: e.target.value,
                            })}
                            disabled={!canUpdateAttendance}
                          />
                          <Form.Text className="extra-small text-muted">Forgiveness buffer before late penalties activate</Form.Text>
                        </Form.Group>
                      </Col>
                    </Row>
                  </div>

                  {/* 4. Overtime & Shift Auto-Close */}
                  <div className="card p-3 border rounded-3 bg-light">
                    <h6 className="fw-bold text-dark mb-2 d-flex align-items-center gap-2">
                      <FaShieldAlt className="text-warning" /> Overtime &amp; Auto-Clock-Out Policies
                    </h6>
                    <Row className="g-3">
                      <Col md={6}>
                        <Form.Check
                          type="switch"
                          id="orgOvertimeSwitch"
                          label="Enable Overtime Calculation"
                          checked={formData.overtimeEnabled}
                          onChange={(e) => setFormData({ ...formData, overtimeEnabled: e.target.checked })}
                          disabled={!canUpdateAttendance}
                          className="fw-semibold mb-2"
                        />
                        <div className="ps-4">
                          <Row className="g-2">
                            <Col sm={6}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-semibold">Min Overtime (Mins)</Form.Label>
                                <Form.Control
                                  type="number"
                                  size="sm"
                                  min="0"
                                  value={formData.minimumOvertimeMinutes}
                                  onChange={(e) => setFormData({ ...formData, minimumOvertimeMinutes: e.target.value })}
                                  disabled={!canUpdateAttendance || !formData.overtimeEnabled}
                                />
                              </Form.Group>
                            </Col>
                            <Col sm={6}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-semibold">Max Overtime (Mins)</Form.Label>
                                <Form.Control
                                  type="number"
                                  size="sm"
                                  min="0"
                                  value={formData.maximumOvertimeMinutes}
                                  onChange={(e) => setFormData({ ...formData, maximumOvertimeMinutes: e.target.value })}
                                  disabled={!canUpdateAttendance || !formData.overtimeEnabled}
                                />
                              </Form.Group>
                            </Col>
                          </Row>
                        </div>
                      </Col>

                      <Col md={6}>
                        <Form.Check
                          type="switch"
                          id="orgAutoCloseSwitch"
                          label="Auto-Close Missing Clock-Out Shifts"
                          checked={formData.autoCloseEnabled}
                          onChange={(e) => setFormData({ ...formData, autoCloseEnabled: e.target.checked })}
                          disabled={!canUpdateAttendance}
                          className="fw-semibold mb-2"
                        />
                        <div className="ps-4">
                          <Form.Group>
                            <Form.Label className="extra-small fw-semibold">Auto-Close Cutoff Window (Hours)</Form.Label>
                            <Form.Control
                              type="number"
                              size="sm"
                              min="1"
                              max="24"
                              value={formData.autoCloseCutoffHours}
                              onChange={(e) => setFormData({ ...formData, autoCloseCutoffHours: e.target.value })}
                              disabled={!canUpdateAttendance || !formData.autoCloseEnabled}
                            />
                            <Form.Text className="extra-small text-muted">
                              Automatically closes active sessions at shift end plus this window if punch-out is omitted. Overnight shifts are closed after their shift end, not at midnight.
                            </Form.Text>
                          </Form.Group>
                        </div>
                      </Col>
                    </Row>

                    <div className="org-punch-safety mt-4">
                      <h6 className="fw-bold text-dark mb-1">Punch safety</h6>
                      <p className="text-muted small mb-3">
                        Stops one person punching for another. Both are off by default.
                      </p>
                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Check
                            type="switch"
                            id="orgRegisteredDeviceSwitch"
                            label="Registered devices only"
                            checked={Boolean(formData.requireRegisteredDevice)}
                            onChange={(e) => setFormData({ ...formData, requireRegisteredDevice: e.target.checked })}
                            disabled={!canUpdateAttendance}
                            className="fw-semibold mb-1"
                          />
                          <div className="ps-4 extra-small text-muted">
                            Each employee's first phone or computer is approved automatically. A new device needs
                            approval in <a href="/attendance?tab=devices">Attendance &rsaquo; Punch devices</a>.
                          </div>
                        </Col>
                        <Col md={6}>
                          <Form.Group>
                            <Form.Label className="extra-small fw-semibold">Selfie when punching</Form.Label>
                            <Form.Select
                              size="sm"
                              value={formData.selfieRequiredFor || "NONE"}
                              onChange={(e) => setFormData({ ...formData, selfieRequiredFor: e.target.value })}
                              disabled={!canUpdateAttendance}
                            >
                              <option value="NONE">Not required</option>
                              <option value="FIELD">Field staff only</option>
                              <option value="ALL">Everyone</option>
                            </Form.Select>
                            <Form.Text className="extra-small text-muted">
                              The photo is saved with the punch, and managers can see it in Daily Logs.
                            </Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Leave & Approvals */}
              {activeTab === "leave" && (
                <div>
                  <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                    Leave &amp; holidays
                  </h5>
                  <p className="text-muted small mb-3">
                    Organisation-wide leave defaults. Leave types, yearly days and carry-forward are set per branch.
                  </p>
                  <div className="org-settings-linkbox mb-4">
                    <div>
                      <strong>Who approves leave?</strong> Set it in{" "}
                      <a href="/approval-workflows">Approval Workflows</a>.
                    </div>
                    <div>
                      <strong>Leave types and yearly days?</strong> Set them in{" "}
                      <a href="/settings/branches?tab=leave">Branch Settings</a> or the branch's Leave Settings.
                    </div>
                  </div>

                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Default Holiday Catalog</Form.Label>
                        <Form.Select
                          value={formData.defaultHolidayCalendarId}
                          onChange={(e) => setFormData({ ...formData, defaultHolidayCalendarId: e.target.value })}
                          disabled={!canUpdateLeave}
                        >
                          <option value="">-- Select Holiday Catalog --</option>
                          {holidayCalendars.map((h) => (
                            <option key={h._id} value={h._id}>{h.calendarName} ({h.year})</option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={12}>
                      <div className="p-3 bg-light rounded border">
                        <Form.Check
                          type="checkbox"
                          id="allowNegBalanceCheck"
                          label="Allow Negative Leave Balance (Advance Leave Booking)"
                          checked={formData.allowNegativeLeaveBalance}
                          onChange={(e) => setFormData({ ...formData, allowNegativeLeaveBalance: e.target.checked })}
                          disabled={!canUpdateLeave}
                        />
                      </div>
                    </Col>
                  </Row>
                </div>
              )}

              {/* TAB 4: Payroll Defaults */}
              {activeTab === "payroll" && (
                <div>
                  <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                    Payroll Cycles & Processing Dates
                  </h5>
                  <p className="text-muted small mb-4">
                    Configure recurring payroll frequencies, processing cutoffs, payout disbursement dates, and overtime policies.
                  </p>

                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Payroll Cycle Frequency</Form.Label>
                        <Form.Select
                          value={formData.payrollCycle}
                          onChange={(e) => setFormData({ ...formData, payrollCycle: e.target.value })}
                          disabled={!canUpdatePayroll}
                        >
                          <option value="MONTHLY">Monthly</option>
                          <option value="BI_WEEKLY">Bi-Weekly</option>
                          <option value="WEEKLY">Weekly</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Salary Calculation Basis</Form.Label>
                        <Form.Select
                          value={formData.salaryCalculationBasis}
                          onChange={(e) => setFormData({ ...formData, salaryCalculationBasis: e.target.value })}
                          disabled={!canUpdatePayroll}
                        >
                          <option value="CALENDAR_DAYS">Actual Calendar Days in Month (28-31 Days)</option>
                          <option value="WORKING_DAYS">Actual Working Days (Excluding Weekends/Holidays)</option>
                          <option value="FIXED_30_DAYS">Fixed 30-Day Base</option>
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Payroll Cutoff / Processing Day of Month (1-31)</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          max="31"
                          value={formData.payrollProcessingDay}
                          onChange={(e) => setFormData({ ...formData, payrollProcessingDay: e.target.value })}
                          disabled={!canUpdatePayroll}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Salary Payout Day of Month (1-31)</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          max="31"
                          value={formData.payrollPayDay}
                          onChange={(e) => setFormData({ ...formData, payrollPayDay: e.target.value })}
                          disabled={!canUpdatePayroll}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={12}>
                      <div className="p-3 bg-light rounded border">
                        <Form.Check
                          type="checkbox"
                          id="allowOvertimeCheck"
                          label="Enable Overtime (OT) Compensation Calculation"
                          checked={formData.allowOvertime}
                          onChange={(e) => setFormData({ ...formData, allowOvertime: e.target.checked })}
                          disabled={!canUpdatePayroll}
                        />
                        {formData.allowOvertime && (
                          <div className="mt-2" style={{ maxWidth: "250px" }}>
                            <Form.Label className="small fw-semibold">Overtime Rate Multiplier (e.g. 1.5x)</Form.Label>
                            <Form.Control
                              type="number"
                              step="0.1"
                              min="1"
                              max="3"
                              value={formData.overtimeRateMultiplier}
                              onChange={(e) => setFormData({ ...formData, overtimeRateMultiplier: e.target.value })}
                              disabled={!canUpdatePayroll}
                            />
                          </div>
                        )}
                      </div>
                    </Col>
                  </Row>
                </div>
              )}

              {/* TAB 5: ID Codes & System Standards */}
              {activeTab === "system" && (
                <div>
                  <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                    Employee Code Format & Security Standards
                  </h5>
                  <p className="text-muted small mb-4">
                    Control automatic employee code generation sequence, file upload thresholds, and session timeout policies.
                  </p>

                  <Row className="g-3">
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Employee Code Prefix</Form.Label>
                        <Form.Control
                          placeholder="e.g. EMP, FLMT"
                          value={formData.employeeCodePrefix}
                          onChange={(e) => setFormData({ ...formData, employeeCodePrefix: e.target.value.toUpperCase() })}
                          disabled={!canUpdateSystem}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Starting Sequence Number</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          value={formData.employeeCodeStartingNumber}
                          onChange={(e) => setFormData({ ...formData, employeeCodeStartingNumber: e.target.value })}
                          disabled={!canUpdateSystem}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Code Number Length (Digits)</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          max="12"
                          value={formData.employeeCodeLength}
                          onChange={(e) => setFormData({ ...formData, employeeCodeLength: e.target.value })}
                          disabled={!canUpdateSystem}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Max Document Upload Size (MB)</Form.Label>
                        <Form.Control
                          type="number"
                          min="1"
                          max="50"
                          value={formData.documentUploadMaxSize}
                          onChange={(e) => setFormData({ ...formData, documentUploadMaxSize: e.target.value })}
                          disabled={!canUpdateSystem}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={6}>
                      <Form.Group>
                        <Form.Label className="small fw-semibold">Session Timeout (Minutes)</Form.Label>
                        <Form.Control
                          type="number"
                          min="15"
                          max="480"
                          value={formData.sessionTimeoutMinutes}
                          onChange={(e) => setFormData({ ...formData, sessionTimeoutMinutes: e.target.value })}
                          disabled={!canUpdateSystem}
                        />
                      </Form.Group>
                    </Col>
                    <Col md={12}>
                      <div className="p-3 bg-light rounded border">
                        <Form.Check
                          type="checkbox"
                          id="autoGenEmpCodeCheck"
                          label="Auto-generate Employee Code on New User Creation"
                          checked={formData.autoGenerateEmployeeCode}
                          onChange={(e) => setFormData({ ...formData, autoGenerateEmployeeCode: e.target.checked })}
                          disabled={!canUpdateSystem}
                        />
                        <div className="small text-muted mt-1">
                          Example generated code preview: <strong>{String(formData.employeeCodePrefix || "EMP").toUpperCase().replace(/[^A-Z0-9]/g, "") || "EMP"}{String(Math.max(1, Math.floor(Number(formData.employeeCodeStartingNumber)) || 1)).padStart(Math.min(12, Math.max(1, Math.floor(Number(formData.employeeCodeLength)) || 4)), "0")}</strong>
                        </div>
                      </div>
                    </Col>
                  </Row>
                </div>
              )}

              {/* TAB 6: Notification Alerts */}
              {activeTab === "alerts" && (
                <div>
                  <h5 className="fw-bold text-dark mb-1 d-flex align-items-center gap-2">
                    Automated Communications & Alerts
                  </h5>
                  <p className="text-muted small mb-4">
                    Toggle automatic dispatch channels for leave request approvals, attendance alerts, and payroll notices.
                  </p>

                  <Row className="g-3">
                    <Col md={12}>
                      <div className="p-4 bg-light rounded border">
                        <div className="fw-semibold text-dark mb-3">Communication Channels</div>
                        <div className="d-flex flex-column gap-3">
                          <Form.Check
                            type="switch"
                            id="emailNotifCheck"
                            label="Email Notifications (Attendance, Leave Approvals, Salary Slips)"
                            checked={formData.emailNotificationEnabled}
                            onChange={(e) => setFormData({ ...formData, emailNotificationEnabled: e.target.checked })}
                            disabled={!canUpdateAlerts}
                          />
                          <Form.Check
                            type="switch"
                            id="inAppNotifCheck"
                            label="In-App Real-time Bell Notifications"
                            checked={formData.inAppNotificationEnabled}
                            onChange={(e) => setFormData({ ...formData, inAppNotificationEnabled: e.target.checked })}
                            disabled={!canUpdateAlerts}
                          />
                          <Form.Check
                            type="switch"
                            id="smsNotifCheck"
                            label="SMS Alerts (Critical Security, OTP, and Emergency Updates)"
                            checked={formData.smsNotificationEnabled}
                            onChange={(e) => setFormData({ ...formData, smsNotificationEnabled: e.target.checked })}
                            disabled={!canUpdateAlerts}
                          />
                          <Form.Check
                            type="switch"
                            id="whatsappNotifCheck"
                            label="WhatsApp Business Notifications"
                            checked={formData.whatsappNotificationEnabled}
                            onChange={(e) => setFormData({ ...formData, whatsappNotificationEnabled: e.target.checked })}
                            disabled={!canUpdateAlerts}
                          />
                        </div>
                      </div>
                    </Col>
                  </Row>
                </div>
              )}

              {/* ── Sticky Save Actions Footer ── */}
              <div className="org-settings-footer mt-4">
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={() => loadData({ force: true })}
                  disabled={saveLoading || loadState !== "ready"}
                >
                  Discard Changes
                </Button>
                <div className="d-flex align-items-center gap-3">
                  {!canPersistActiveTab && (
                    <span className="text-muted small d-flex align-items-center gap-2">
                      <FaShieldAlt className="text-secondary" />
                      Read-only: your role cannot update this tab.
                    </span>
                  )}
                  <Button
                    variant="success"
                    className="org-action-btn"
                    type="submit"
                    disabled={
                      saveLoading ||
                      loadState !== "ready" ||
                      !canPersistActiveTab ||
                      !isAttendanceValidForSave
                    }
                    title={
                      !canPersistActiveTab
                        ? "You do not have permission to update this settings tab"
                        : loadState !== "ready"
                          ? "Wait for settings to load successfully before saving"
                          : undefined
                    }
                  >
                    <FaSave className="me-2" />
                    {saveLoading ? "Saving Settings..." : "Save Settings"}
                  </Button>
                </div>
              </div>
            </Form>
          )}
        </div>
      </div>
    </div>
  );
}

export default OrganizationSettingsSection;
