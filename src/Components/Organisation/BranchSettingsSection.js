import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuSettings } from "react-icons/lu";
import { Card, Form, Spinner } from "react-bootstrap";
import {
  FaClock,
  FaBuilding,
  FaShieldAlt,
  FaSyncAlt,
} from "react-icons/fa";

import {
  fetchBranchesDropdown,
  fetchBranchById,
  updateBranch,
} from "../../services/organizationService";
import { useSelector, useDispatch } from "react-redux";
import { useHasPermission } from "../../redux/slices/authSlice";
import {
  fetchOrgResource,
  selectShiftsDropdown,
  selectWorkCalendarsDropdown,
  selectHolidayCalendarsDropdown,
  selectAttendancePolicy,
  selectOrgSettings,
} from "../../redux/slices/organizationSlice";
import FeedbackAlert from "../Common/FeedbackAlert";
import { toast } from "../Common/StateToast";
import { useBranch } from "../../context/BranchContext";
import AttendanceVerificationMethodConfig from "../Attendance/AttendanceVerificationMethodConfig";
import "./BranchSettingsSection.css";
import {
  SettingsHeader,
  SettingsGroup,
  SettingRow,
  ChoiceCards,
  SaveBar,
} from "../Settings/SettingsUI";
import { VERIFICATION_OPTIONS } from "./OrganizationSettingsSection";
import { getLegacyOfficeRuleNotice } from "../../utils/attendanceWorkType";

export default function BranchSettingsSection({ lockedBranchId = null, onNavigateTab, embedded = false }) {
  const [searchParams] = useSearchParams();
  const hasPermission = useHasPermission();
  const { branches: contextBranches, selectedBranchId, refreshBranches } = useBranch();
  const dispatch = useDispatch();

  // Shared shift/calendar dropdowns & org policy
  const cachedShifts = useSelector(selectShiftsDropdown);
  const cachedWorkCalendars = useSelector(selectWorkCalendarsDropdown);
  const cachedHolidayCalendars = useSelector(selectHolidayCalendarsDropdown);
  const cachedPolicyBody = useSelector(selectAttendancePolicy);
  const cachedOrgSettings = useSelector(selectOrgSettings);

  const dropdownCacheRef = useRef(null);
  dropdownCacheRef.current = {
    sh: cachedShifts,
    wc: cachedWorkCalendars,
    hol: cachedHolidayCalendars,
    pol: cachedPolicyBody,
    sett: cachedOrgSettings,
  };

  const [branches, setBranches] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(lockedBranchId || selectedBranchId || "");

  const [shifts, setShifts] = useState([]);
  const [workCalendars, setWorkCalendars] = useState([]);
  const [holidayCalendars, setHolidayCalendars] = useState([]);

  const [loadState, setLoadState] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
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
  const requestedTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    ["schedules", "attendance", "profile"].includes(requestedTab) ? requestedTab : "schedules"
  );

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t && ["schedules", "attendance", "profile"].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const canUpdate = Boolean(
    hasPermission &&
    (hasPermission("branch.update") || hasPermission("organization.update"))
  );

  const [formData, setFormData] = useState({
    timeZone: "Asia/Kolkata",
    defaultShiftId: "",
    defaultWorkCalendarId: "",
    defaultHolidayCalendarId: "",
    branchName: "",
    branchCode: "",
    branchType: "",
    city: "",
    state: "",
    // Attendance Override Fields
    attendanceMode: null,
    latitude: "",
    longitude: "",
    officeRadiusMeters: 100,
    staticIp: { enabled: false, allowedIps: [] },
    isOverridden: false,
  });

  // Organization baseline defaults (from cached policy/settings)
  const orgDefaultAttendanceMode =
    (cachedPolicyBody?.data || cachedPolicyBody)?.attendanceMode ||
    cachedOrgSettings?.attendanceMode ||
    "GEOFENCE";
  const orgDefaultShiftId =
    cachedOrgSettings?.defaultShiftId?._id || cachedOrgSettings?.defaultShiftId || "";
  const orgDefaultWcId =
    cachedOrgSettings?.defaultWorkCalendarId?._id || cachedOrgSettings?.defaultWorkCalendarId || "";
  const orgDefaultHolId =
    cachedOrgSettings?.defaultHolidayCalendarId?._id || cachedOrgSettings?.defaultHolidayCalendarId || "";

  const orgDefaultShiftName = shifts.find((s) => s._id === orgDefaultShiftId)?.shiftName;
  const orgDefaultWcName = workCalendars.find((c) => c._id === orgDefaultWcId)?.calendarName;
  const orgDefaultHolName = holidayCalendars.find((h) => h._id === orgDefaultHolId)?.calendarName;

  const activeOrgOption = VERIFICATION_OPTIONS.find((opt) => opt.key === orgDefaultAttendanceMode) || null;

  // Load Dropdowns & Policy
  const loadDropdowns = useCallback(async () => {
    try {
      const [brList, shRes, wcRes, holRes, polRes, settRes] = await Promise.all([
        fetchBranchesDropdown().catch(() => []),
        dispatch(fetchOrgResource({ key: "shifts" })).catch(() => null),
        dispatch(fetchOrgResource({ key: "workCalendars" })).catch(() => null),
        dispatch(fetchOrgResource({ key: "holidayCalendars" })).catch(() => null),
        dispatch(fetchOrgResource({ key: "attendancePolicy" })).catch(() => null),
        dispatch(fetchOrgResource({ key: "settings" })).catch(() => null),
      ]);
      setBranches(brList.length > 0 ? brList : contextBranches || []);
      setShifts(shRes?.payload?.data ?? dropdownCacheRef.current?.sh ?? []);
      setWorkCalendars(wcRes?.payload?.data ?? dropdownCacheRef.current?.wc ?? []);
      setHolidayCalendars(holRes?.payload?.data ?? dropdownCacheRef.current?.hol ?? []);

      if (lockedBranchId) {
        setActiveBranchId(lockedBranchId);
      } else if (!activeBranchId && brList.length > 0) {
        setActiveBranchId(String(brList[0]._id || brList[0].id));
      }
    } catch (e) {
      console.warn("Dropdown loading notice:", e);
    }
  }, [contextBranches, activeBranchId, lockedBranchId, dispatch]);

  // Load Active Branch Details
  const loadBranchConfig = useCallback(async (bId) => {
    if (!bId) {
      setLoadState("error");
      setLoadError("Select a branch to load its configuration.");
      return;
    }
    try {
      setLoadState("loading");
      setLoadError("");
      setError("");
      const data = await fetchBranchById(bId);
      if (!data) {
        setLoadState("error");
        setLoadError("The branch configuration could not be loaded. Editing is disabled until a successful read completes.");
        return;
      }
      {
        const rawMode = data.attendanceMode || null;
        const isOverridden = Boolean(rawMode && rawMode !== "INHERIT");
        if (String(rawMode || "").toUpperCase() === "BOTH") {
          setShowAdvancedAttendance(true);
        }
        setFormData({
          timeZone: data.timeZone || "Asia/Kolkata",
          defaultShiftId: data.defaultShiftId?._id || data.defaultShiftId || "",
          defaultWorkCalendarId: data.defaultWorkCalendarId?._id || data.defaultWorkCalendarId || "",
          defaultHolidayCalendarId: data.defaultHolidayCalendarId?._id || data.defaultHolidayCalendarId || "",
          branchName: data.branchName || "",
          branchCode: data.branchCode || "",
          branchType: data.branchType || "",
          city: data.city || "",
          state: data.state || "",
          attendanceMode: isOverridden ? rawMode : null,
          latitude: data.latitude !== null && data.latitude !== undefined ? String(data.latitude) : "",
          longitude: data.longitude !== null && data.longitude !== undefined ? String(data.longitude) : "",
          officeRadiusMeters:
            data.officeRadiusMeters !== null && data.officeRadiusMeters !== undefined
              ? String(data.officeRadiusMeters)
              : "100",
          staticIp: data.staticIp || { enabled: false, allowedIps: [] },
          isOverridden,
        });
      }
      setLoadState("ready");
    } catch (err) {
      setLoadState("error");
      setLoadError(err.message || "Failed to load branch configuration. Editing is disabled until a successful read completes.");
    }
  }, []);

  useEffect(() => {
    loadDropdowns();
  }, [loadDropdowns]);

  useEffect(() => {
    if (activeBranchId) {
      loadBranchConfig(activeBranchId);
    }
  }, [activeBranchId, loadBranchConfig]);

  const handleRevertToOrgDefault = () => {
    setFormData((prev) => ({
      ...prev,
      isOverridden: false,
      attendanceMode: null,
      staticIp: { enabled: false, allowedIps: [] },
    }));
  };

  const parsedBranchLat = Number(formData.latitude);
  const parsedBranchLon = Number(formData.longitude);
  const parsedBranchRadius = Number(formData.officeRadiusMeters);
  const hasValidBranchGeoCoords =
    formData.latitude !== "" &&
    formData.latitude !== null &&
    formData.latitude !== undefined &&
    formData.longitude !== "" &&
    formData.longitude !== null &&
    formData.longitude !== undefined &&
    Number.isFinite(parsedBranchLat) &&
    parsedBranchLat >= -90 &&
    parsedBranchLat <= 90 &&
    Number.isFinite(parsedBranchLon) &&
    parsedBranchLon >= -180 &&
    parsedBranchLon <= 180 &&
    Number.isFinite(parsedBranchRadius) &&
    parsedBranchRadius > 0;

  const hasValidBranchStaticIps =
    Array.isArray(formData.staticIp?.allowedIps) && formData.staticIp.allowedIps.length > 0;

  const isBranchAttendanceValidForSave = (() => {
    if (activeTab !== "attendance" || !formData.isOverridden) return true;
    const mode = formData.attendanceMode || "GEOFENCE";
    if (getLegacyOfficeRuleNotice(mode)) return false;
    if (mode === "GEOFENCE") return hasValidBranchGeoCoords;
    if (mode === "STATIC_IP") return hasValidBranchStaticIps;
    if (mode === "BOTH") return hasValidBranchGeoCoords && hasValidBranchStaticIps;
    if (mode === "ANY") return hasValidBranchGeoCoords || hasValidBranchStaticIps;
    return true;
  })();

  const BRANCH_NAV = [
    { key: "attendance", label: "Attendance", hint: "Where staff can punch in", icon: FaShieldAlt },
    { key: "schedules", label: "Shift and calendars", hint: "Shift, week-offs, holidays", icon: FaClock },
    { key: "profile", label: "Branch details", hint: "Name and time zone", icon: FaBuilding },
  ];

  // Unsaved-changes tracking, refreshed whenever a branch finishes loading.
  const [savedSnapshot, setSavedSnapshot] = useState("");
  useEffect(() => {
    if (loadState === "ready") setSavedSnapshot(JSON.stringify(formData));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState, activeBranchId]);
  const isDirty = loadState === "ready" && savedSnapshot !== "" && savedSnapshot !== JSON.stringify(formData);
  const discardChanges = () => {
    if (savedSnapshot) setFormData(JSON.parse(savedSnapshot));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!activeBranchId) return;
    if (loadState !== "ready") {
      setError("Branch settings have not loaded successfully. Retry the read before saving.");
      return;
    }
    if (!canUpdate) {
      setError("You do not have permission to change this branch's settings.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        timeZone: formData.timeZone,
        defaultShiftId: formData.defaultShiftId || null,
        defaultWorkCalendarId: formData.defaultWorkCalendarId || null,
        defaultHolidayCalendarId: formData.defaultHolidayCalendarId || null,
        attendanceMode: formData.isOverridden ? (formData.attendanceMode || "GEOFENCE") : null,
        latitude:
          formData.isOverridden && formData.latitude !== "" && formData.latitude !== null
            ? Number(formData.latitude)
            : formData.isOverridden
              ? null
              : undefined,
        longitude:
          formData.isOverridden && formData.longitude !== "" && formData.longitude !== null
            ? Number(formData.longitude)
            : formData.isOverridden
              ? null
              : undefined,
        officeRadiusMeters:
          formData.isOverridden && formData.officeRadiusMeters !== "" && formData.officeRadiusMeters !== null
            ? Number(formData.officeRadiusMeters)
            : undefined,
        staticIp: formData.isOverridden
          ? (formData.staticIp || { enabled: false, allowedIps: [] })
          : { enabled: false, allowedIps: [] },
      };

      if (formData.isOverridden && getLegacyOfficeRuleNotice(payload.attendanceMode)) {
        setError("Please select one of the supported office attendance rules above before saving.");
        setSaving(false);
        return;
      }

      if (formData.isOverridden && (payload.attendanceMode === "GEOFENCE" || payload.attendanceMode === "BOTH")) {
        if (!hasValidBranchGeoCoords) {
          setError("Valid office Latitude, Longitude, and positive Radius (meters) are required for Geofence or Both mode.");
          setSaving(false);
          return;
        }
      }

      if (formData.isOverridden && (payload.attendanceMode === "STATIC_IP" || payload.attendanceMode === "BOTH")) {
        if (!payload.staticIp?.allowedIps || payload.staticIp.allowedIps.length === 0) {
          setError("At least one valid static public IP is required for Wi-Fi / Office Network or Both mode.");
          setSaving(false);
          return;
        }
      }

      if (formData.isOverridden && payload.attendanceMode === "ANY") {
        if (!hasValidBranchGeoCoords && (!payload.staticIp?.allowedIps || payload.staticIp.allowedIps.length === 0)) {
          setError("Configure at least one verification option (Office Wi-Fi IP or Office Geofence coordinates) for Either mode.");
          setSaving(false);
          return;
        }
      }

      const res = await updateBranch(activeBranchId, payload);
      if (!res) {
        throw new Error("The server did not confirm the branch update. Nothing was changed.");
      }
      setSuccess(res?.message || "Branch configuration and overrides saved successfully!");
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      if (refreshBranches) refreshBranches();
      await loadBranchConfig(activeBranchId);
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Failed to save branch settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="branch-settings-section">
      {/* ── Header ── */}
      {embedded ? (
        <div className="branch-settings-embedded-bar">
          <p className="branch-settings-embedded-text">
            Give one branch its own settings. Anything left on "Same as company" follows the
            Organisation settings.
          </p>
          {!lockedBranchId && branches.length > 0 ? (
            <div className="d-flex align-items-center gap-2">
              <span className="small fw-semibold text-secondary">Branch:</span>
              <Form.Select
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                style={{ width: "240px" }}
                className="form-select-sm fw-semibold"
              >
                {branches.map((b) => (
                  <option key={b._id || b.id} value={b._id || b.id}>
                    {b.branchName} ({b.branchCode || b.city})
                  </option>
                ))}
              </Form.Select>
            </div>
          ) : lockedBranchId ? (
            <div className="d-flex align-items-center gap-2 px-3 py-1.5 bg-light rounded border">
              <span className="small fw-semibold text-secondary">Scoped Branch:</span>
              <span className="small fw-bold text-dark">{formData.branchName || "Assigned Branch"}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <PageHeader
        title="Branch Settings"
        subtitle="Configure default work shift schedules, work calendars, holiday catalogs, operational time zone, and attendance verification overrides."
        icon={<LuSettings size={20} />}
        actions={
          !lockedBranchId && branches.length > 0 ? (
            <div className="d-flex align-items-center gap-2">
              <span className="small fw-semibold text-secondary">Branch:</span>
              <Form.Select
                value={activeBranchId}
                onChange={(e) => setActiveBranchId(e.target.value)}
                style={{ width: "240px" }}
                className="form-select-sm fw-semibold"
              >
                {branches.map((b) => (
                  <option key={b._id || b.id} value={b._id || b.id}>
                    {b.branchName} ({b.branchCode || b.city})
                  </option>
                ))}
              </Form.Select>
            </div>
          ) : lockedBranchId ? (
            <div className="d-flex align-items-center gap-2 px-3 py-1.5 bg-light rounded border">
              <span className="small fw-semibold text-secondary">Scoped Branch:</span>
              <span className="small fw-bold text-dark">{formData.branchName || "Assigned Branch"}</span>
            </div>
          ) : null
        }
      />
      )}


      {loadState === "loading" ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="mt-3 text-muted">Loading branch settings...</p>
        </div>
      ) : loadState === "error" ? (
        <Card className="border shadow-sm bg-white">
          <Card.Body className="p-4">
            <FeedbackAlert variant="danger" message={loadError || "Failed to load branch settings."} />
            <div className="d-flex justify-content-end mt-3">
              <Button variant="success" size="sm" onClick={() => loadBranchConfig(activeBranchId)}>
                <FaSyncAlt className="me-2" /> Retry
              </Button>
            </div>
          </Card.Body>
        </Card>
      ) : (
        <div className="st-layout">
          <nav className="st-nav" aria-label="Branch settings sections">
            {BRANCH_NAV.map((item) => {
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
                </button>
              );
            })}
          </nav>

          <div className="st-content">
            <Form onSubmit={handleSave}>
              {activeTab === "schedules" && (
                <>
                  <SettingsHeader
                    title="Shift and calendars"
                    description={`For employees of ${formData.branchName || "this branch"}. Leave on "Same as company" to use the company setting.`}
                  />
                  <SettingsGroup>
                    <SettingRow
                      label="Default shift"
                      help={formData.defaultShiftId ? "This branch has its own shift." : `Using the company shift: ${orgDefaultShiftName || "not set"}.`}
                      htmlFor="branch-shift"
                    >
                      <Form.Select id="branch-shift" value={formData.defaultShiftId} onChange={(e) => setFormData((p) => ({ ...p, defaultShiftId: e.target.value }))} disabled={!canUpdate}>
                        <option value="">Same as company</option>
                        {shifts.map((s) => (
                          <option key={s._id} value={s._id}>{s.shiftName} ({s.startTime} - {s.endTime})</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                    <SettingRow
                      label="Week-offs"
                      help={formData.defaultWorkCalendarId ? "This branch has its own week-offs." : `Using the company week-offs: ${orgDefaultWcName || "not set"}.`}
                      htmlFor="branch-calendar"
                    >
                      <Form.Select id="branch-calendar" value={formData.defaultWorkCalendarId} onChange={(e) => setFormData((p) => ({ ...p, defaultWorkCalendarId: e.target.value }))} disabled={!canUpdate}>
                        <option value="">Same as company</option>
                        {workCalendars.map((c) => (
                          <option key={c._id} value={c._id}>{c.calendarName}</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                    <SettingRow
                      label="Holiday list"
                      help={formData.defaultHolidayCalendarId ? "This branch has its own holiday list." : `Using the company holiday list: ${orgDefaultHolName || "not set"}.`}
                      htmlFor="branch-holidays"
                    >
                      <Form.Select id="branch-holidays" value={formData.defaultHolidayCalendarId} onChange={(e) => setFormData((p) => ({ ...p, defaultHolidayCalendarId: e.target.value }))} disabled={!canUpdate}>
                        <option value="">Same as company</option>
                        {holidayCalendars.map((h) => (
                          <option key={h._id} value={h._id}>{h.calendarName} ({h.year})</option>
                        ))}
                      </Form.Select>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              {activeTab === "attendance" && (
                <>
                  <SettingsHeader
                    title="Where can employees punch in?"
                    description={`For employees of ${formData.branchName || "this branch"}. Most branches should use the company rule.`}
                  />
                  <SettingsGroup>
                    {formData.isOverridden && getLegacyOfficeRuleNotice(formData.attendanceMode) && (
                      <div className="st-note st-note--warning">
                        This branch uses an older rule: <strong>{String(getLegacyOfficeRuleNotice(formData.attendanceMode)).replace(/^Legacy:\s*/i, "")}</strong>. Pick "Same as company" or another rule, then save.
                      </div>
                    )}
                    <ChoiceCards
                      name="Branch attendance rule"
                      value={formData.isOverridden ? formData.attendanceMode : "INHERIT"}
                      disabled={!canUpdate || saving}
                      options={[
                        {
                          key: "INHERIT",
                          title: "Same as company",
                          desc: `Uses the company rule: ${activeOrgOption?.title || String(getLegacyOfficeRuleNotice(orgDefaultAttendanceMode) || "not set yet").replace(/^Legacy:\s*/i, "")}.`,
                          icon: FaBuilding,
                          badge: "Recommended",
                        },
                        ...VERIFICATION_OPTIONS.filter((opt) => !opt.advanced || showAdvancedAttendance || formData.attendanceMode === opt.key).map((opt) => ({ ...opt, badge: undefined })),
                      ]}
                      onChange={(key) => {
                        if (key === "INHERIT") {
                          handleRevertToOrgDefault();
                          return;
                        }
                        setFormData((prev) => ({
                          ...prev,
                          isOverridden: true,
                          attendanceMode: key,
                          staticIp: {
                            ...(prev.staticIp || { allowedIps: [] }),
                            allowedIps: prev.staticIp?.allowedIps || [],
                            enabled: key === "STATIC_IP" || key === "BOTH" || key === "ANY",
                          },
                        }));
                      }}
                    />
                    <div className="st-inline-toggle">
                      <Form.Check
                        type="switch"
                        id="branch-attendance-advanced-both"
                        label="Show the strict option (Wi-Fi and location both needed)"
                        checked={showAdvancedAttendance}
                        onChange={(e) => setShowAdvancedAttendance(e.target.checked)}
                      />
                    </div>
                    {formData.isOverridden ? (
                      <div className="st-embedded">
                        <div className="st-note">This branch has its own rule, so the company rule does not apply here. Add this office's location or Wi-Fi IP below.</div>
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
                          disabled={!canUpdate}
                        />
                      </div>
                    ) : (
                      <div className="st-embedded">
                        <div className="st-note">
                          This branch follows the company rule. To change the company rule, open <a href="/settings/organization?tab=attendance">Organisation › Attendance</a>.
                        </div>
                      </div>
                    )}
                  </SettingsGroup>
                </>
              )}

              {activeTab === "profile" && (
                <>
                  <SettingsHeader title="Branch details" description="Name and address are changed in Organization › Branches." />
                  <SettingsGroup>
                    <SettingRow label="Branch name">
                      <Form.Control type="text" value={formData.branchName || ""} disabled readOnly />
                    </SettingRow>
                    <SettingRow label="Branch code">
                      <Form.Control type="text" value={formData.branchCode || ""} disabled readOnly />
                    </SettingRow>
                    <SettingRow label="Type">
                      <Form.Control type="text" value={formData.branchType || ""} disabled readOnly />
                    </SettingRow>
                    <SettingRow label="City / state">
                      <Form.Control type="text" value={[formData.city, formData.state].filter(Boolean).join(", ") || "Not set"} disabled readOnly />
                    </SettingRow>
                    <SettingRow label="Time zone" help="Shift times and punches at this branch use this time zone." htmlFor="branch-timezone">
                      <Form.Select id="branch-timezone" value={formData.timeZone} onChange={(e) => setFormData((p) => ({ ...p, timeZone: e.target.value }))} disabled={!canUpdate}>
                        <option value="Asia/Kolkata">India (IST, +05:30)</option>
                        <option value="Asia/Dubai">Dubai (GST, +04:00)</option>
                        <option value="Asia/Singapore">Singapore (SGT, +08:00)</option>
                        <option value="Europe/London">London (GMT/BST)</option>
                        <option value="America/New_York">New York (EST/EDT)</option>
                        <option value="America/Chicago">Chicago (CST/CDT)</option>
                        <option value="America/Denver">Denver (MST/MDT)</option>
                        <option value="America/Los_Angeles">Los Angeles (PST/PDT)</option>
                        <option value="UTC">UTC</option>
                      </Form.Select>
                    </SettingRow>
                  </SettingsGroup>
                </>
              )}

              <SaveBar
                dirty={isDirty}
                saving={saving}
                onDiscard={discardChanges}
                saveDisabled={loadState !== "ready" || !canUpdate || !isBranchAttendanceValidForSave}
                saveTitle={
                  !canUpdate
                    ? "You do not have permission to change this branch"
                    : !isBranchAttendanceValidForSave
                      ? "Add this office's location or Wi-Fi IP for the chosen rule first"
                      : undefined
                }
                readOnlyNote={!canUpdate ? "View only: your role cannot change this branch." : null}
              />
            </Form>
          </div>
        </div>
      )}
    </div>
  );
}
