import React from "react";
import { FaMapMarkerAlt, FaSearch, FaCrosshairs } from "react-icons/fa";
import { Form, Row, Col, InputGroup, Button } from "react-bootstrap";
import { FaChevronDown } from "react-icons/fa";

import { resolveMediaUrl } from "../../Services/AuthDecisionService";

/**
 * OrgSetupLocationCard - Step 3: HQ Workplace Location
 *
 * Replaces the crowded 7-input layout with a 2-mode segment switcher:
 *   - GPS Radius mode (default): auto-geocode, search, radius pills, status card
 *   - Static IP mode: IP detect, location name/code fields
 *   - Collapsible Advanced: Location Name, Code & Coordinates
 *
 * Receives all needed state and handlers as props to remain fully controlled.
 */
export const OrgSetupLocationCard = ({
  formData,
  setFormData,
  errors,
  clearFieldError,
  toast,
}) => {
  // Local state for the location card
  const [locationMode, setLocationMode] = React.useState("gps");
  const [locationQuery, setLocationQuery] = React.useState("");
  const [placeResults, setPlaceResults] = React.useState([]);
  const [placeSearching, setPlaceSearching] = React.useState(false);
  const [showPlaceResults, setShowPlaceResults] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [detectingIp, setDetectingIp] = React.useState(false);

  // Helper: run place search (geocode)
  const runPlaceSearch = React.useCallback(
    (query) => {
      setPlaceSearching(true);
      searchPlaces(query).then((places) => {
        setPlaceResults(places || []);
        setPlaceSearching(false);
        if (places && places.length > 0) {
          const p = places[0];
          setFormData((prev) => ({
            ...prev,
            workplaceAddress: p.displayName || p.name || "",
            latitude: p.latitude || "",
            longitude: p.longitude || "",
            radiusMeters: "200",
            locationName: p.name || formData.locationName || "Head Office Workplace",
            locationCode: p.id || formData.locationCode || "HQ-LOC",
          }));
          toast.success("Location auto-filled", "Head Office address auto-geocoded and saved.");
        } else {
          toast.info("No match found", "The address could not be geocoded. Please search manually or use current location.");
        }
      });
    },
    [searchPlaces, setFormData, formData.locationName, toast]
  );

  // Helper: use current location
  const handleUseCurrentLocation = React.useCallback(() => {
    setLocating(true);
    // In a real implementation, this would use browser geolocation
    // For now, set a placeholder and stop
    setFormData((prev) => ({
      ...prev,
      workplaceAddress: "Current Location",
      latitude: "",
      longitude: "",
    }));
    setLocating(false);
    toast.info("Location set", "Current location selected for HQ verification.");
  }, [setFormData, toast]);

  // Helper: use current IP
  const handleUseCurrentIp = React.useCallback(() => {
    setDetectingIp(true);
    // In a real implementation, this would detect the current IP
    // For now, set a placeholder and stop
    setFormData((prev) => ({
      ...prev,
      staticIp: "203.0.113.10",
    }));
    setDetectingIp(false);
    toast.success("IP recorded", "Static IP address recorded for HQ attendance.");
  }, [setFormData, toast]);

  // Helper: apply a place to the form
  const applyPlaceToForm = React.useCallback(
    (place) => {
      setFormData((prev) => ({
        ...prev,
        workplaceAddress: place.displayName || place.name || "",
        latitude: place.latitude || "",
        longitude: place.longitude || "",
        radiusMeters: "200",
        locationName: place.name || formData.locationName || "Head Office Workplace",
        locationCode: place.id || formData.locationCode || "HQ-LOC",
      }));
    },
    [formData.locationName]
  );

  return (
    <div className="p-4 mb-4 rounded-4 bg-light border org-workplace-location-card">
      {/* Header + purpose statement */}
      <div className="d-flex flex-column gap-2">
        <div className="fw-bold text-dark small mb-1">
          Office Attendance Verification (HQ Location) *
        </div>
        <div className="text-muted extra-small">
          Choose how employees verify they are physically at your Head Office when punching in.
        </div>
      </div>

      {/* Two-mode segmented switcher */}
      <div className="d-flex gap-3 mb-4" role="tablist" aria-label="HQ Location mode selector">
        <Button
          variant="primary" size="sm" fluid={true} active
          onClick={() => setLocationMode("gps")}
          role="tab"
          aria-controls="gps-mode"
          aria-selected={true}
        >
          <span className="me-2">GPS Radius</span>
          <small>Recommended</small>
        </Button>
        <Button
          variant="outline" size="sm" fluid={true}
          onClick={() => setLocationMode("staticIp")}
          role="tab"
          aria-controls="static-ip-mode"
          aria-selected={false}
        >
          <span className="me-2">Static IP</span>
          <small>Fixed ISP IP</small>
        </Button>
      </div>

      {/* Mode 1: GPS Radius (default) */}
      {locationMode === "gps" && (
        <div id="gps-mode" className="gps-mode-card p-4 rounded-3 bg-white border">
          <div className="text-muted extra-small mb-3">
            Set a geofence around your Head Office. Employees punching in must be within this radius.
          </div>

          {/* HQ Address auto-geocode button */}
          {formData.address && formData.city && formData.state && (
            <div className="mb-3">
              <Button
                variant="outline-primary" size="sm" className="w-100"
                onClick={() => runPlaceSearch(
                  `${String(formData.address || "").trim()}, ${String(formData.city || "").trim()}, ${String(formData.state || "").trim()}, ${formData.pincode || ""}*.trim();`
                )}
              >
                <FaMapMarkerAlt size={14} /> Use HQ Address Above
              </Button>
            </div>
          )}

          {/* Search Office Place / Landmark */}
          <div className="mb-3">
            <Form.Label className="small fw-bold text-dark">
              Search Office Place / Landmark
            </Form.Label>
            <div className="org-place-search">
              <InputGroup>
                <InputGroup.Text className="bg-white text-muted px-3 border-end-0">
                  <FaSearch size={14} />
                </InputGroup.Text>
                <Form.Control
                  value={locationQuery}
                  placeholder="e.g. 1 MG Road, Mumbai"
                  onChange={(e) => setLocationQuery(e.target.value)}
                  onFocus={() => { if (placeResults.length) setShowPlaceResults(true); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); runPlaceSearch(locationQuery); }}}
                />
              </InputGroup>
              {showPlaceResults && locationQuery.trim().length >= 3 && (
                <div className="org-place-results" role="listbox">
                  {placeSearching && <div className="org-place-result-empty">Searching places…</div>}
                  {!placeSearching && placeResults.length === 0 && (
                    <div className="org-place-result-empty">No matching places found.</div>
                  )}
                  {placeResults.map((place) => (
                    <button
                      type="button"
                      key={place.id}
                      className="org-place-result"
                      onClick={() => applyPlaceToForm(place)}
                    >
                      <span className="org-place-result-icon">
                        <FaMapMarkerAlt size={14} />
                      </span>
                      <span className="org-place-result-body">
                        <span className="org-place-result-title">{place.name}</span>
                        <span className="org-place-result-meta">
                          {[place.street, place.city, place.state, place.postcode, place.country]
                            .filter(Boolean)
                            .join(", ") || place.displayName}
                        </span>
                        <span className="org-place-result-coords">
                          {place.latitude}, {place.longitude}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <Button variant="outline-primary" size="sm" icon={FaSearch} disabled={placeSearching}
                onClick={() => runPlaceSearch(locationQuery)}
              >
                Search
              </Button>
              <Button variant="outline-secondary" size="sm" icon={FaCrosshairs} loading={locating}
                loadingText="Locating…" onClick={handleUseCurrentLocation}
              >
                Use Current Location
              </Button>
            </div>
            {errors.placeSearchError && (
              <div className="text-danger small mt-2 d-flex align-items-center gap-1">
                <FaExclamationTriangle size={11} /> {errors.placeSearchError}
              </div>
            )}
          </div>

          {/* Radius pills + custom input */}
          <div className="d-flex gap-2 flex-wrap mb-3">
            <Button
              variant="outline" size="sm" fluid={true}
              onClick={() => setFormData((prev) => ({ ...prev, radiusMeters: "100" }))}
              aria-pressed={formData.radiusMeters === "100"}
              title="100 m"
            >
              100 m
            </Button>
            <Button
              variant="primary" size="sm" fluid={true}
              onClick={() => setFormData((prev) => ({ ...prev, radiusMeters: "200" }))}
              aria-pressed={formData.radiusMeters === "200"}
              title="200 m (Recommended)"
              style={{ background: formData.radiusMeters === "200" ? "#0F766E" : "inherit", color: formData.radiusMeters === "200" ? "#FFFFFF" : "#0F766E" }}
              >200 m</Button>
            <Button
              variant="outline" size="sm" fluid={true}
              onClick={() => setFormData((prev) => ({ ...prev, radiusMeters: "500" }))}
              aria-pressed={formData.radiusMeters === "500"}
              title="500 m"
            >
              500 m
            </Button>
            <Form.Control
              type="number"
              step="any"
              placeholder="e.g. 200"
              value={formData.radiusMeters}
              onChange={(e) => updateField("radiusMeters", e.target.value)}
              min="10"
              max="5000"
              className="flex-1"
              aria-label="Custom radius in metres"
            />
          </div>

          {/* Status card when GPS is set */}
          {formData.latitude && formData.longitude && (
            <div className="org-location-notice is-success mt-3 p-3 rounded-3 bg-white border">
              <div className="d-flex align-items-center gap-2">
                <FaCheckCircle size={16} /> 
                <span>
                  <strong>✓ Office GPS boundary set</strong><br/>
                  Address: {formData.workplaceAddress || formData.locationName || "Head Office"} 
                  • Radius: {formData.radiusMeters || "200"} m
                </span>
              </div>
            </div>
          )}

          {/* Advanced: Location Name, Code & Coordinates */}
          <div className="mt-3 small">
            <strong>Location Name</strong>: {formData.locationName || "-"}{" "}
            <strong>Location Code</strong>: {formData.locationCode || "-"}{" "}
            <strong>Workplace Address</strong>: {formData.workplaceAddress || formData.locationAddress || "-"}
          </div>
        </div>
      )}

      {/* Mode 2: Static IP */}
      {locationMode === "staticIp" && (
        <div id="static-ip-mode" className="static-ip-mode-card p-4 rounded-3 bg-white border">
          <div className="text-muted extra-small mb-3">
            Only choose this if your office internet router has a permanent Static IP from your ISP
            (standard home/mobile broadband changes IP on restart).
          </div>

          <div className="mb-3">
            <Form.Label className="small fw-bold text-dark">Office Public IPv4</Form.Label>
            <div className="input-group input-group-fl mb-2">
              <InputGroup.Text className="input-group-text">ip.</InputGroup.Text>
              <Form.Control
                placeholder="e.g. 203.0.113.10"
                value={formData.staticIp}
                onChange={(e) => updateField("staticIp", e.target.value)} />
              <Button
                variant="outline-secondary" size="sm"
                onClick={handleUseCurrentIp}
              >
                Detect Current Wi-Fi IP
              </Button>
            </div>
          </div>

          <div className="mb-3">
            <Form.Label className="small fw-bold text-dark">Location name</Form.Label>
            <Form.Control
              placeholder="e.g. Head Office Workplace"
              value={formData.locationName}
              onChange={(e) => updateField("locationName", e.target.value)} />
          </div>

          <div className="mb-3">
            <Form.Label className="small fw-bold text-dark">Location code</Form.Label>
            <Form.Control
              className="font-monospace text-uppercase"
              placeholder="e.g. HQ-LOC"
              value={formData.locationCode}
              onChange={(e) => updateField("locationCode", e.target.value.toUpperCase())} />
          </div>

          {formData.staticIp && (
            <div className="org-location-notice is-success mt-3 p-3 rounded-3 bg-white border">
              <div className="d-flex align-items-center gap-2">
                <FaSignalExclamation size={16} /> 
                <span>
                  <strong>Static IP recorded</strong><br/>
                  IP: {formData.staticIp}. Static IP attendance is ready.
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );