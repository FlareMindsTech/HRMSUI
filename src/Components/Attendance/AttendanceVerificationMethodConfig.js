import React, { useState, useEffect } from "react";
import Button from "../Common/Button";
import { Form, Row, Col, Spinner } from "react-bootstrap";
import {
  FaMapMarkerAlt,
  FaWifi,
  FaShieldAlt,
  FaFingerprint,
  FaPlus,
  FaInfoCircle,
  FaExclamationTriangle,
  FaBuilding,
  FaCrosshairs,
  FaCheckCircle,
} from "react-icons/fa";
import { fetchLocations } from "../../services/organizationService";
import { fetchMyIp } from "../../Api/Attendance/attendance";
import FeedbackAlert from "../Common/FeedbackAlert";
import "./AttendanceVerificationMethodConfig.css";

// Standard IPv4 Validation Regular Expression
const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

/**
 * AttendanceVerificationMethodConfig
 *
 * Renders the contextual configuration panels corresponding to the selected Attendance Verification Mode:
 * - GEOFENCE: Office boundary & coordinates configuration (200m radius)
 * - STATIC_IP: Office Static Public IP configuration
 * - BOTH: Both Geofence & Office Static Public IP configuration
 * - GPS: GPS coordinates info (no radius restriction)
 * - BIOMETRIC: Biometric machine integration notice (Coming Soon)
 * - MANUAL: Manual override notice
 * - ANY: Unrestricted attendance notice
 *
 * @param {string} value - Currently active attendanceMode ("GEOFENCE" | "GPS" | "STATIC_IP" | "BOTH" | "MANUAL" | "BIOMETRIC" | "ANY")
 * @param {Object} staticIp - { enabled: boolean, allowedIps: string[] }
 * @param {Function} onChange - Callback receiving (currentMode, updatedStaticIp)
 * @param {string} organizationId - Target organization ID for location data
 * @param {boolean} disabled - Whether the controls should be read-only
 */
const AttendanceVerificationMethodConfig = ({
  value = "GEOFENCE",
  staticIp = { enabled: false, allowedIps: [] },
  geofence = null,
  onGeofenceChange = null,
  onChange,
  organizationId = "",
  disabled = false,
}) => {
  const [newIpInput, setNewIpInput] = useState("");
  const [ipError, setIpError] = useState("");
  const [detectingIp, setDetectingIp] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [geoError, setGeoError] = useState("");

  // Active locations for Geofence preview
  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);

  // Fetch office locations for Geofence preview when GEOFENCE, BOTH, or ANY is active
  useEffect(() => {
    if (value !== "GEOFENCE" && value !== "BOTH" && value !== "ANY") return;

    let isMounted = true;
    const loadOfficeLocations = async () => {
      try {
        setLoadingLocations(true);
        const queryParams = organizationId
          ? { organizationId, status: "ACTIVE" }
          : { status: "ACTIVE" };
        const res = await fetchLocations(queryParams);
        if (isMounted && res?.data) {
          setLocations(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        console.warn("Could not load locations for geofence preview:", err.message);
      } finally {
        if (isMounted) setLoadingLocations(false);
      }
    };

    loadOfficeLocations();
    return () => {
      isMounted = false;
    };
  }, [organizationId, value]);

  // Add a new IP address
  const handleAddIp = (e) => {
    if (e) e.preventDefault();
    if (disabled) return;

    const trimmedIp = newIpInput.trim();
    setIpError("");

    if (!trimmedIp) {
      setIpError("Please enter an IP address.");
      return;
    }

    if (!IPV4_REGEX.test(trimmedIp)) {
      setIpError("Invalid IPv4 address format. Example: 203.0.113.50");
      return;
    }

    const currentIps = Array.isArray(staticIp?.allowedIps) ? staticIp.allowedIps : [];

    if (currentIps.includes(trimmedIp)) {
      setIpError(`IP "${trimmedIp}" is already registered in the allowed list.`);
      return;
    }

    const updatedIps = [...currentIps, trimmedIp];
    const updatedStaticIp = {
      enabled: true,
      allowedIps: updatedIps,
    };

    setNewIpInput("");
    if (onChange) {
      onChange(value, updatedStaticIp);
    }
  };

  // Remove an IP address
  const handleRemoveIp = (ipToRemove) => {
    if (disabled) return;

    const currentIps = Array.isArray(staticIp?.allowedIps) ? staticIp.allowedIps : [];
    const updatedIps = currentIps.filter((ip) => ip !== ipToRemove);

    const updatedStaticIp = {
      enabled: value === "STATIC_IP" || value === "BOTH" ? updatedIps.length > 0 : false,
      allowedIps: updatedIps,
    };

    if (onChange) {
      onChange(value, updatedStaticIp);
    }
  };

  // Detect current public Wi-Fi IP via backend helper
  const handleUseCurrentIp = async () => {
    if (disabled) return;
    setIpError("");
    try {
      setDetectingIp(true);
      const detected = String((await fetchMyIp()) || "").trim();
      if (!detected || !IPV4_REGEX.test(detected)) {
        setIpError(
          detected
            ? `Detected address "${detected}" is not a standard IPv4 address. Please enter your public IPv4 manually.`
            : "Could not detect your current public IP. Please enter it manually."
        );
        return;
      }
      const currentIps = Array.isArray(staticIp?.allowedIps) ? staticIp.allowedIps : [];
      if (currentIps.includes(detected)) {
        setIpError(`Current IP "${detected}" is already added.`);
        return;
      }
      if (onChange) {
        onChange(value, {
          enabled: true,
          allowedIps: [...currentIps, detected],
        });
      }
    } catch (err) {
      setIpError(err?.message || "Failed to detect your current Wi-Fi IP.");
    } finally {
      setDetectingIp(false);
    }
  };

  // Capture current browser coordinates for Geofence mode
  const handleUseCurrentLocation = () => {
    if (disabled || !onGeofenceChange) return;
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Browser geolocation is not supported on this device. Please enter coordinates manually.");
      return;
    }
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lon = Number(position.coords.longitude.toFixed(6));
        const currentRadius =
          geofence?.radiusMeters !== undefined &&
          geofence?.radiusMeters !== "" &&
          Number(geofence.radiusMeters) > 0
            ? geofence.radiusMeters
            : 100;
        onGeofenceChange({
          latitude: String(lat),
          longitude: String(lon),
          radiusMeters: currentRadius,
        });
        setDetectingLocation(false);
      },
      (err) => {
        setDetectingLocation(false);
        setGeoError(
          err?.code === 1
            ? "Location permission denied. Allow browser location access or enter Latitude & Longitude manually."
            : "Unable to detect current GPS location. Please enter Latitude & Longitude manually."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const allowedIps = Array.isArray(staticIp?.allowedIps) ? staticIp.allowedIps : [];
  const showGeofenceSection = value === "GEOFENCE" || value === "BOTH" || value === "ANY";
  const showWifiSection = value === "STATIC_IP" || value === "BOTH" || value === "ANY";

  const latNum = Number(geofence?.latitude);
  const lonNum = Number(geofence?.longitude);
  const radNum = Number(geofence?.radiusMeters);
  const hasValidGeoCoordinates =
    geofence?.latitude !== "" &&
    geofence?.latitude !== null &&
    geofence?.latitude !== undefined &&
    geofence?.longitude !== "" &&
    geofence?.longitude !== null &&
    geofence?.longitude !== undefined &&
    Number.isFinite(latNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    Number.isFinite(lonNum) &&
    lonNum >= -180 &&
    lonNum <= 180 &&
    Number.isFinite(radNum) &&
    radNum > 0;

  return (
    <div className="verification-methods-wrapper mt-2">
      {/* ── GEOFENCE CONFIGURATION SECTION ── */}
      {showGeofenceSection && (
        <div className="verification-detail-panel">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="verification-detail-panel-title mb-0">
              <FaMapMarkerAlt className="text-success" /> Office location
            </div>
            {onGeofenceChange && (
              <Button
                type="button"
                variant="outline-success"
                size="sm"
                disabled={disabled || detectingLocation}
                onClick={handleUseCurrentLocation}
                className="d-inline-flex align-items-center gap-1"
              >
                {detectingLocation ? (
                  <>
                    <Spinner animation="border" size="sm" /> Detecting Location...
                  </>
                ) : (
                  <>
                    <FaCrosshairs size={12} /> Use Current Location
                  </>
                )}
              </Button>
            )}
          </div>
          <div className="verification-detail-panel-desc">
            Stand in the office and click Use Current Location, or type the map position. Punch in works only inside this distance from the office (100 meters is a good start).
          </div>

          {onGeofenceChange && (
            <div className="mb-3">
              <Row className="g-2">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="extra-small fw-semibold">
                      Latitude <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="number"
                      step="any"
                      size="sm"
                      min="-90"
                      max="90"
                      placeholder="e.g. 13.082680"
                      value={geofence?.latitude ?? ""}
                      disabled={disabled}
                      onChange={(e) =>
                        onGeofenceChange({
                          latitude: e.target.value,
                          longitude: geofence?.longitude ?? "",
                          radiusMeters: geofence?.radiusMeters ?? 100,
                        })
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="extra-small fw-semibold">
                      Longitude <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="number"
                      step="any"
                      size="sm"
                      min="-180"
                      max="180"
                      placeholder="e.g. 80.270718"
                      value={geofence?.longitude ?? ""}
                      disabled={disabled}
                      onChange={(e) =>
                        onGeofenceChange({
                          latitude: geofence?.latitude ?? "",
                          longitude: e.target.value,
                          radiusMeters: geofence?.radiusMeters ?? 100,
                        })
                      }
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="extra-small fw-semibold">
                      Allowed distance (meters) <span className="text-danger">*</span>
                    </Form.Label>
                    <Form.Control
                      type="number"
                      size="sm"
                      min="10"
                      max="5000"
                      placeholder="100"
                      value={geofence?.radiusMeters ?? 100}
                      disabled={disabled}
                      onChange={(e) =>
                        onGeofenceChange({
                          latitude: geofence?.latitude ?? "",
                          longitude: geofence?.longitude ?? "",
                          radiusMeters: e.target.value,
                        })
                      }
                    />
                  </Form.Group>
                </Col>
              </Row>

              {geoError && (
                <div className="text-danger extra-small mt-2 d-flex align-items-center gap-1">
                  <FaExclamationTriangle size={11} /> {geoError}
                </div>
              )}

              {!hasValidGeoCoordinates && (
                <FeedbackAlert
                  variant="warning"
                  className="mt-2 mb-0"
                  message="Enter valid office Latitude, Longitude, and positive Radius (meters) — or click Use Current Location — before saving Geofence mode."
                />
              )}
            </div>
          )}

          {loadingLocations ? (
            <div className="text-muted small py-2">Loading configured office locations...</div>
          ) : locations.length > 0 ? (
            <div>
              <div className="small fw-semibold text-secondary mb-2">
                Active Office Locations ({locations.length}):
              </div>
              <Row className="g-2">
                {locations.slice(0, 4).map((loc) => (
                  <Col md={6} key={loc._id || loc.locationCode}>
                    <div className="location-summary-card">
                      <div>
                        <div className="location-summary-name d-flex align-items-center gap-1">
                          <FaBuilding className="text-muted extra-small" /> {loc.locationName}
                        </div>
                        <div className="location-summary-meta">
                          Lat: {Number(loc.latitude).toFixed(4)}, Lon: {Number(loc.longitude).toFixed(4)}
                        </div>
                      </div>
                      <span className="location-radius-badge">
                        {loc.radiusMeters || 100}m radius
                      </span>
                    </div>
                  </Col>
                ))}
              </Row>
              {locations.length > 4 && (
                <div className="extra-small text-muted mt-1">
                  + {locations.length - 4} more branch/office locations configured in Organization Settings.
                </div>
              )}
            </div>
          ) : !onGeofenceChange ? (
            <div className="p-3 bg-light rounded-3 text-muted extra-small">
              <FaInfoCircle className="me-1 text-primary" /> Default office boundary radius is <strong>100 meters</strong>. Coordinates are dynamically derived from employee&apos;s assigned office location or branch.
            </div>
          ) : null}
        </div>
      )}

      {/* ── OFFICE STATIC PUBLIC IP CONFIGURATION SECTION ── */}
      {showWifiSection && (
        <div className="verification-detail-panel">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
            <div className="verification-detail-panel-title mb-0">
              <FaWifi className="text-primary" /> Office Wi-Fi IP
            </div>
            <Button
              type="button"
              variant="outline-primary"
              size="sm"
              disabled={disabled || detectingIp}
              onClick={handleUseCurrentIp}
              className="d-inline-flex align-items-center gap-1"
            >
              {detectingIp ? (
                <>
                  <Spinner animation="border" size="sm" /> Detecting IP...
                </>
              ) : (
                <>
                  <FaWifi size={12} /> Use Current Wi-Fi IP
                </>
              )}
            </Button>
          </div>
          <div className="verification-detail-panel-desc">
            Connect to the office Wi-Fi and click Use Current Wi-Fi IP. Punch in works only from these IPs. Your internet plan needs a fixed (static) IP, or it may change after a router restart.
          </div>

          {/* A div, not a form: this sits inside the settings form. Enter still adds the IP. */}
          <div className="verification-ip-form mb-3">
            <Form.Group className="verification-ip-input-wrap">
              <Form.Control
                type="text"
                size="sm"
                placeholder="Office internet IP, for example 203.0.113.50"
                value={newIpInput}
                onChange={(e) => {
                  setNewIpInput(e.target.value);
                  if (ipError) setIpError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddIp(e);
                }}
                disabled={disabled}
                isInvalid={Boolean(ipError)}
              />
              <Button
                type="button"
                onClick={handleAddIp}
                variant="primary"
                size="sm"
                disabled={disabled || !newIpInput.trim()}
                className="d-flex align-items-center gap-1 px-3"
              >
                <FaPlus size={11} /> Add IP
              </Button>
            </Form.Group>
            {ipError && (
              <div className="text-danger extra-small mt-1 d-flex align-items-center gap-1">
                <FaExclamationTriangle size={11} /> {ipError}
              </div>
            )}
          </div>

          {/* List of Allowed IPs */}
          <div className="verification-ip-list-title">
            Allowed IPs ({allowedIps.length}):
          </div>

          {allowedIps.length === 0 ? (
            <FeedbackAlert
              variant="warning"
              className="mb-0"
              message={<>At least one static public IP must be registered for <strong>{value === "BOTH" ? "Both (Geofence + Wi-Fi)" : "Wi-Fi / Office Network"}</strong> attendance to work. Punch-ins from non-registered networks will be blocked.</>}
            />
          ) : (
            <div className="verification-ip-chips">
              {allowedIps.map((ip) => (
                <div key={ip} className="verification-ip-chip">
                  <FaShieldAlt className="text-success extra-small" />
                  <span className="verification-ip-chip-text">{ip}</span>
                  {!disabled && (
                    <button
                      type="button"
                      className="verification-ip-chip-remove"
                      onClick={() => handleRemoveIp(ip)}
                      title={`Remove ${ip}`}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── GPS (CONSOLIDATED INTO GEOFENCE) SECTION ── */}
      {value === "GPS" && (
        <div className="verification-detail-panel">
          <div className="verification-detail-panel-title">
            <FaCrosshairs className="text-info" /> Geofence (Legacy GPS Mode)
          </div>
          <div className="verification-detail-panel-desc mb-0">
            Legacy GPS mode is consolidated into GEOFENCE. Attendance check-ins obtain device coordinates and enforce the configured office radius boundary.
          </div>
        </div>
      )}

      {/* ── BIOMETRIC INTEGRATION SECTION ── */}
      {value === "BIOMETRIC" && (
        <div className="verification-detail-panel">
          <div className="verification-detail-panel-title">
            <FaFingerprint className="text-secondary" /> Biometric Machine Integration
          </div>
            <FeedbackAlert
              variant="info"
              className="mb-0"
              message={<><strong>Biometric Integration — Coming Soon.</strong> Direct hardware synchronization (e.g. ZKTeco, eSSL biometric readers) is scheduled for an upcoming release. Manual and desktop attendance continues to be supported.</>}
            />
        </div>
      )}

      {/* ── MANUAL OVERRIDE ONLY SECTION ── */}
      {value === "MANUAL" && (
        <div className="verification-detail-panel">
          <div className="verification-detail-panel-title">
            <FaInfoCircle className="text-warning" /> Manual Override Only
          </div>
          <div className="verification-detail-panel-desc mb-0">
            Attendance records are created exclusively through authorized administrator, branch head, or manager manual adjustments. Direct self clock-ins without approval are restricted.
          </div>
        </div>
      )}

      {/* ── STANDARD / UNRESTRICTED SELF PUNCH SECTION ── */}
      {value === "NONE" && (
        <div className="verification-detail-panel">
          <div className="verification-detail-panel-title">
            <FaCheckCircle className="text-success" /> Punch from anywhere
          </div>
          <div className="verification-detail-panel-desc mb-0">
            Employees can punch in from any place on phone or computer. No location or Wi-Fi check.
          </div>
        </div>
      )}

      {/* ── ANY (EITHER WI-FI OR LOCATION) SECTION ── */}
      {value === "ANY" && (
        <div className="verification-detail-panel mt-2">
          <div className="verification-detail-panel-title">
            <FaCheckCircle className="text-success" /> Either Wi-Fi or Location
          </div>
          <div className="verification-detail-panel-desc mb-0">
            Configure at least one option above (Office Wi-Fi IP or Office Geofence). Employees succeed when either check passes.
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceVerificationMethodConfig;
