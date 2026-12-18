import React, { useEffect, useState } from "react";
import { Alert, Form, Modal, Spinner } from "react-bootstrap";
import { FaExclamationTriangle, FaMapMarkerAlt, FaNetworkWired, FaWifi, FaCheckCircle } from "react-icons/fa";
import { useDispatch } from "react-redux";
import Button from "../Common/Button";
import AttendanceVerificationMethodConfig from "../Attendance/AttendanceVerificationMethodConfig";
import {
  fetchAttendanceSettings,
  updateAttendanceSettings,
} from "../../Api/Attendance/attendance";
import { invalidateOrgResource } from "../../redux/slices/organizationSlice";
import {
  LEVEL1_PRIMARY_RULES,
  LEVEL1_ADVANCED_RULE,
  getLegacyOfficeRuleNotice,
} from "../../utils/attendanceWorkType";
import { toast } from "../Common/StateToast";

const RULE_ICONS = {
  STATIC_IP: FaWifi,
  GEOFENCE: FaMapMarkerAlt,
  ANY: FaCheckCircle,
  BOTH: FaNetworkWired,
};

export default function AttendanceSetupModal({ show, onHide, onSuccess }) {
  const dispatch = useDispatch();
  const [loadState, setLoadState] = useState("idle"); // idle | loading | ready | error
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isConfiguredOnServer, setIsConfiguredOnServer] = useState(false);

  const [form, setForm] = useState({
    attendanceMode: "STATIC_IP",
    latitude: "",
    longitude: "",
    officeRadiusMeters: "100",
    staticIp: { enabled: false, allowedIps: [] },
  });

  const loadPolicy = async () => {
    setLoadState("loading");
    setLoadError("");
    setError("");
    try {
      const res = await fetchAttendanceSettings();
      const pol = res?.data || res;
      if (!pol) {
        throw new Error("Could not load attendance settings.");
      }
      const mode = String(pol.attendanceMode || "GEOFENCE").toUpperCase();
      setIsConfiguredOnServer(Boolean(pol.isConfigured));
      setShowAdvanced(mode === "BOTH");
      setForm({
        attendanceMode: mode,
        latitude: pol.latitude !== null && pol.latitude !== undefined ? String(pol.latitude) : "",
        longitude: pol.longitude !== null && pol.longitude !== undefined ? String(pol.longitude) : "",
        officeRadiusMeters:
          pol.officeRadiusMeters !== null && pol.officeRadiusMeters !== undefined
            ? String(pol.officeRadiusMeters)
            : "100",
        staticIp: pol.staticIp || { enabled: false, allowedIps: [] },
      });
      setLoadState("ready");
    } catch (err) {
      setLoadError(err?.message || "Failed to load attendance settings.");
      setLoadState("error");
    }
  };

  useEffect(() => {
    if (show) {
      loadPolicy();
    }
  }, [show]);

  const legacyNotice = getLegacyOfficeRuleNotice(form.attendanceMode);

  const latNum = Number(form.latitude);
  const lonNum = Number(form.longitude);
  const radNum = Number(form.officeRadiusMeters);
  const hasValidGeo =
    form.latitude !== "" &&
    form.longitude !== "" &&
    Number.isFinite(latNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    Number.isFinite(lonNum) &&
    lonNum >= -180 &&
    lonNum <= 180 &&
    Number.isFinite(radNum) &&
    radNum > 0;
  const hasValidIps = Array.isArray(form.staticIp?.allowedIps) && form.staticIp.allowedIps.length > 0;

  const handleSave = async (e) => {
    e.preventDefault();
    if (loadState !== "ready") return;
    setError("");

    const mode = form.attendanceMode;
    if (legacyNotice) {
      setError("Please select one of the supported office attendance rules above before saving.");
      return;
    }
    if ((mode === "STATIC_IP" || mode === "BOTH") && !hasValidIps) {
      setError("At least one valid static public IP address is required.");
      return;
    }
    if ((mode === "GEOFENCE" || mode === "BOTH") && !hasValidGeo) {
      setError("Latitude, Longitude, and a positive Radius (meters) are required for Geofence.");
      return;
    }
    if (mode === "ANY" && !hasValidIps && !hasValidGeo) {
      setError("Configure at least one verification method (Office Wi-Fi IP or Geofence coordinates) for Either mode.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateAttendanceSettings({
        attendanceMode: mode,
        latitude: form.latitude !== "" ? Number(form.latitude) : null,
        longitude: form.longitude !== "" ? Number(form.longitude) : null,
        officeRadiusMeters: form.officeRadiusMeters !== "" ? Number(form.officeRadiusMeters) : 100,
        staticIp: form.staticIp || { enabled: false, allowedIps: [] },
      });
      if (!res || res.success === false) {
        throw new Error(res?.message || "Failed to save attendance settings.");
      }
      dispatch(invalidateOrgResource(["attendancePolicy", "settings"]));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      toast.success("Office attendance rule saved", res?.message || "Verification rules updated.");
      onSuccess?.();
      onHide?.();
    } catch (err) {
      setError(err?.message || "Failed to save attendance settings.");
    } finally {
      setSaving(false);
    }
  };

  const visibleRules = showAdvanced
    ? [...LEVEL1_PRIMARY_RULES, LEVEL1_ADVANCED_RULE]
    : LEVEL1_PRIMARY_RULES;

  return (
    <Modal show={show} onHide={() => !saving && onHide?.()} centered scrollable size="lg">
      <Modal.Header closeButton className="border-bottom px-4 py-3 bg-light">
        <div>
          <Modal.Title className="h6 fw-bold mb-0">
            Configure Office Attendance Method
          </Modal.Title>
          <div className="text-muted" style={{ fontSize: "12px" }}>
            Branch / organization rule for how office staff clock in. Individual Remote, Field, or Manual staff can be set per member.
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="px-4 py-3">
        {loadState === "loading" && (
          <div className="py-4 text-center text-muted small d-flex align-items-center justify-content-center gap-2">
            <Spinner animation="border" size="sm" />
            <span>Loading current attendance policy...</span>
          </div>
        )}

        {loadState === "error" && (
          <Alert variant="danger" className="small d-flex align-items-center justify-content-between">
            <span>{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={loadPolicy}>
              Retry
            </Button>
          </Alert>
        )}

        {loadState === "ready" && (
          <Form id="attendance-setup-form" onSubmit={handleSave}>
            {!isConfiguredOnServer && !legacyNotice && (
              <Alert variant="info" className="py-2 px-3 small mb-3">
                Not configured yet — choose a rule below, enter your IP or office coordinates, and click <strong>Save Attendance Rule</strong>.
              </Alert>
            )}

            {legacyNotice && (
              <Alert variant="warning" className="py-2 px-3 small mb-3">
                <strong>{legacyNotice}</strong> is currently stored on this organization. Select one of the rules below to update it.
              </Alert>
            )}

            {error && (
              <Alert variant="danger" className="py-2 px-3 small mb-3 d-flex align-items-center gap-2">
                <FaExclamationTriangle className="flex-shrink-0" />
                <span>{error}</span>
              </Alert>
            )}

            <div className="row g-2 mb-3">
              {visibleRules.map((opt) => {
                const Icon = RULE_ICONS[opt.key] || FaCheckCircle;
                const selected = form.attendanceMode === opt.key;
                return (
                  <div className="col-12 col-md-6" key={opt.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setForm((prev) => ({
                          ...prev,
                          attendanceMode: opt.key,
                          staticIp:
                            opt.key === "STATIC_IP" || opt.key === "BOTH" || opt.key === "ANY"
                              ? { enabled: true, allowedIps: prev.staticIp?.allowedIps || [] }
                              : prev.staticIp,
                        }));
                      }}
                      className={`w-100 text-start p-3 rounded-3 border h-100 ${
                        selected ? "border-primary bg-primary-subtle" : "bg-white"
                      }`}
                    >
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <span className="fw-bold small text-dark d-flex align-items-center gap-2">
                          <Icon className={selected ? "text-primary" : "text-secondary"} />
                          {opt.title}
                        </span>
                        <span className={`badge ${selected ? "bg-primary" : "bg-light text-secondary border"}`}>
                          {opt.badge}
                        </span>
                      </div>
                      <div className="text-muted" style={{ fontSize: "12px" }}>
                        {opt.desc}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mb-3">
              <Form.Check
                type="switch"
                id="inline-attendance-advanced-both"
                label="Show Advanced option (Both Wi-Fi + Location strict mode)"
                checked={showAdvanced}
                onChange={(e) => setShowAdvanced(e.target.checked)}
                className="small text-muted"
              />
            </div>

            <AttendanceVerificationMethodConfig
              value={form.attendanceMode}
              staticIp={form.staticIp}
              geofence={{
                latitude: form.latitude,
                longitude: form.longitude,
                radiusMeters: form.officeRadiusMeters,
              }}
              onGeofenceChange={(geo) =>
                setForm((prev) => ({
                  ...prev,
                  latitude: geo.latitude,
                  longitude: geo.longitude,
                  officeRadiusMeters: geo.radiusMeters,
                }))
              }
              onChange={(newMode, updatedStaticIp) =>
                setForm((prev) => ({
                  ...prev,
                  attendanceMode: newMode,
                  staticIp: updatedStaticIp,
                }))
              }
              disabled={saving}
            />
          </Form>
        )}
      </Modal.Body>

      <Modal.Footer className="border-top px-4 py-2 bg-light d-flex justify-content-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onHide?.()}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="attendance-setup-form"
          variant="primary"
          size="sm"
          disabled={saving || loadState !== "ready"}
        >
          {saving ? "Saving..." : "Save Attendance Rule"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
