import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuMapPin, LuPlus } from "react-icons/lu";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaMapMarkerAlt,
  FaEdit,
  FaTrash,
  FaCrosshairs,
  FaCodeBranch,
} from "react-icons/fa";
import {
  fetchLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  fetchBranchesDropdown,
} from "../../services/organizationService";
import { useSelector } from 'react-redux';
import { selectAuthUser, selectAuthAccessLevel, useHasPermission, selectIsSystemAdmin } from '../../redux/slices/authSlice';
import PaginationBar from "../Common/PaginationBar";
import FeedbackAlert from "../Common/FeedbackAlert";
import EmptyState from "../Common/EmptyState";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import CrudModal from "../Common/CrudModal";
import { reverseGeocode, formatPlaceAddress } from "../../utils/locationLookup";

function LocationsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [locations, setLocations] = useState([]);
  const [branches, setBranches] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterBranch, setFilterBranch] = useState(lockedBranchId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [locating, setLocating] = useState(false);

  // Delete Confirm Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const initialForm = {
    locationName: "",
    locationCode: "",
    locationType: "OFFICE",
    branchId: lockedBranchId || "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
    latitude: "",
    longitude: "",
    radiusMeters: 200,
    timeZone: "Asia/Kolkata",
    status: "ACTIVE",
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranch(lockedBranchId);
      setFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  const canCreate = isSystemAdmin || hasPermission("location.create");
  const canUpdate = isSystemAdmin || hasPermission("location.update");
  const canDelete = isSystemAdmin || hasPermission("location.delete");

  const loadLocations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = {
        page,
        limit: 10,
        search,
        locationType: filterType,
        branchId: lockedBranchId || filterBranch,
        status: filterStatus,
      };
      const res = await fetchLocations(params);
      if (res.success) {
        setLocations(res.data || []);
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages || 1);
          setTotalRecords(res.pagination.totalRecords || 0);
        }
      }
    } catch (err) {
      setError(err.message || "Failed to load locations");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterType, filterBranch, filterStatus, lockedBranchId]);

  useEffect(() => {
    loadLocations();
  }, [loadLocations]);

  useEffect(() => {
    fetchBranchesDropdown()
      .then((brList) => setBranches(brList))
      .catch((e) => console.warn("Failed to load branch dropdown:", e));
  }, []);

  const handleOpenCreate = () => {
    setEditingLocation(null);
    setFormData({ ...initialForm, branchId: lockedBranchId || "" });
    setModalError("");
    setShowModal(true);
  };

  const handleOpenEdit = (loc) => {
    setEditingLocation(loc);
    setFormData({
      locationName: loc.locationName || "",
      locationCode: loc.locationCode || "",
      locationType: loc.locationType || "OFFICE",
      branchId: loc.branchId?._id || loc.branchId || "",
      address: loc.address || "",
      city: loc.city || "",
      state: loc.state || "",
      pincode: loc.pincode || "",
      country: loc.country || "India",
      latitude: loc.latitude !== undefined && loc.latitude !== null ? loc.latitude : "",
      longitude: loc.longitude !== undefined && loc.longitude !== null ? loc.longitude : "",
      radiusMeters: loc.radiusMeters || 200,
      timeZone: loc.timeZone || "Asia/Kolkata",
      status: loc.status || "ACTIVE",
    });
    setModalError("");
    setShowModal(true);
  };

  const handleCurrentGPS = () => {
    if (!navigator.geolocation) {
      setModalError("Geolocation is not supported by your browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(6));
        const longitude = Number(pos.coords.longitude.toFixed(6));
        setFormData((prev) => ({
          ...prev,
          latitude,
          longitude,
        }));

        // Shared Nominatim helper: fill only still-empty address fields.
        try {
          const place = await reverseGeocode(latitude, longitude);
          if (place) {
            const addressLine = formatPlaceAddress(place);
            setFormData((prev) => ({
              ...prev,
              address: prev.address || addressLine,
              city: prev.city || place.city,
              state: prev.state || place.state,
              pincode: prev.pincode || place.postcode,
              country: prev.country || place.country || "India",
            }));
          }
        } catch (e) {
          /* coordinates are already captured */
        }
        setLocating(false);
      },
      (err) => {
        setModalError("Failed to fetch GPS coordinates: " + err.message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      if (formData.latitude === "" || formData.longitude === "") {
        setModalError("Latitude and Longitude are required for geofenced attendance locations");
        setModalLoading(false);
        return;
      }
      const lat = Number(formData.latitude);
      const lng = Number(formData.longitude);
      const fieldErrors = [];
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) fieldErrors.push("Latitude must be between -90 and 90.");
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) fieldErrors.push("Longitude must be between -180 and 180.");
      if (formData.pincode && !/^[1-9][0-9]{5}$/.test(formData.pincode)) fieldErrors.push("PIN code must be 6 digits.");
      if (fieldErrors.length) {
        setModalError(fieldErrors.join(" "));
        setModalLoading(false);
        return;
      }

      const payload = {
        locationName: formData.locationName.trim(),
        locationCode: formData.locationCode.trim().toUpperCase(),
        locationType: formData.locationType,
        branchId: formData.branchId || null,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        pincode: formData.pincode,
        country: formData.country,
        latitude: Number(formData.latitude),
        longitude: Number(formData.longitude),
        radiusMeters: Number(formData.radiusMeters) || 200,
        timeZone: formData.timeZone,
        status: formData.status,
      };

      if (editingLocation) {
        const res = await updateLocation(editingLocation._id, payload);
        setSuccess(res.message || "Location updated successfully");
      } else {
        const res = await createLocation(payload);
        setSuccess(res.message || "Location created successfully");
      }
      setShowModal(false);
      loadLocations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to save location");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setModalLoading(true);
      const res = await deleteLocation(deletingId);
      setSuccess(res.message || "Location deactivated");
      setShowDeleteModal(false);
      loadLocations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Failed to delete location");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-section-container">
      {/* ── Section Header ── */}
      <PageHeader
        title="Geofenced Locations & Sites"
        subtitle="Configure physical office sites, client locations, and work radii for geofenced mobile & desktop attendance punch."
        icon={<LuMapPin size={20} />}
        actions={
          canCreate ? (
            <Button
              variant="primary"
              size="sm"
              className="org-action-btn"
              onClick={handleOpenCreate}
            >
              <LuPlus size={14} aria-hidden="true" />
              <span>Add Location</span>
            </Button>
          ) : null
        }
      />

      <FeedbackAlert variant="danger" dismissible onClose={() => setError("")} message={error} />
      <FeedbackAlert variant="success" dismissible onClose={() => setSuccess("")} message={success} />

      {/* ── Filters & Search ── */}
      <Card className="org-filter-card mb-3">
        <Card.Body className="py-2">
          <Row className="g-2 align-items-center">
            <Col md={4}>
              <SearchInput
                size="sm"
                inputGroupTextClassName=""
                inputClassName=""
                iconClassName="text-muted"
                placeholder="Search location name, code, or city..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </Col>
            <Col md={3}>
              <Form.Select
                size="sm"
                value={filterType}
                onChange={(e) => { setFilterType(e.target.value); setPage(1); }}
              >
                <option value="">All Location Types</option>
                <option value="OFFICE">Office</option>
                <option value="CLIENT_SITE">Client Site</option>
                <option value="PROJECT_SITE">Project Site</option>
                <option value="WAREHOUSE">Warehouse</option>
                <option value="FACTORY">Factory</option>
                <option value="REMOTE">Remote Work Hub</option>
                <option value="OTHER">Other</option>
              </Form.Select>
            </Col>
            <Col md={2}>
              {isBranchScoped ? (() => {
                const matched = branches.find((b) => String(b._id || b.id) === String(lockedBranchId || filterBranch || authUser?.branchId?._id || authUser?.branchId)) || (branches.length === 1 ? branches[0] : null);
                const bName = matched?.branchName || authUser?.branchName || "Assigned Branch";
                const bCode = matched?.branchCode || authUser?.branchCode || "";
                return (
                  <span className="badge bg-light text-dark border px-2.5 py-1.5 d-inline-flex align-items-center gap-1.5 rounded-pill" style={{ fontSize: "12px", fontWeight: 600 }}>
                    <FaCodeBranch size={11} className="text-success" />
                    Branch: {bName}{bCode ? ` (${bCode})` : ""}
                  </span>
                );
              })() : (
                <Form.Select
                  size="sm"
                  value={filterBranch}
                  onChange={(e) => { setFilterBranch(e.target.value); setPage(1); }}
                >
                  <option value="">All Branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>{b.branchName}</option>
                  ))}
                </Form.Select>
              )}
            </Col>
            <Col md={2}>
              <Form.Select
                size="sm"
                value={filterStatus}
                onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Form.Select>
            </Col>
            <Col md={1} className="text-end text-muted small">
              <strong>{totalRecords}</strong>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* ── Table ── */}
      <Card className="org-table-card">
        <DataTable
          responsive
          hover
          className="org-table mb-0 align-middle"
          rows={locations}
          loading={loading}
          loadingComponent={
            <tr>
              <td colSpan={7} className="text-center py-5 text-muted">
                <Spinner animation="border" size="sm" variant="success" className="me-2" />
                Loading locations...
              </td>
            </tr>
          }
          emptyComponent={
            <EmptyState
              variant="table"
              colSpan={7}
              className="text-center py-5 text-muted"
              title="No geofenced locations found."
            />
          }
          columns={[
            {
              key: "location",
              header: "Location Code & Name",
              render: (loc) => (
                <>
                  <div className="fw-semibold text-dark">{loc.locationName}</div>
                  <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                    {loc.locationCode || "—"}
                  </span>
                </>
              ),
            },
            {
              key: "type",
              header: "Type",
              render: (loc) => (
                <Badge bg="light" className="text-dark border">
                  {loc.locationType ? loc.locationType.replace("_", " ") : "OFFICE"}
                </Badge>
              ),
            },
            {
              key: "branch",
              header: "Branch",
              render: (loc) =>
                loc.branchId ? (
                  <div className="small">
                    <FaCodeBranch className="text-secondary me-1" />
                    {loc.branchId.branchName}
                  </div>
                ) : (
                  <span className="text-muted small">Unassigned</span>
                ),
            },
            {
              key: "city",
              header: "City / Address",
              render: (loc) => (
                <>
                  <div className="small">
                    {typeof loc.city === 'string' ? loc.city : (loc.address?.city || "")}
                    {(loc.city || loc.address?.city) ? ", " : ""}
                    {typeof loc.state === 'string' ? loc.state : (typeof loc.country === 'string' ? loc.country : (loc.address?.country || loc.address?.state || ""))}
                  </div>
                  <div className="text-muted text-truncate small" style={{ maxWidth: "200px" }}>
                    {typeof loc.address === 'string' ? loc.address : (loc.address?.street || "-")}
                  </div>
                </>
              ),
            },
            {
              key: "gps",
              header: "GPS and allowed distance",
              render: (loc) => (
                <>
                  <div className="d-flex align-items-center gap-1 font-monospace small">
                    <FaMapMarkerAlt className="text-danger" />
                    <span>{loc.latitude?.toFixed(4)}, {loc.longitude?.toFixed(4)}</span>
                  </div>
                  <Badge bg="info" className="text-dark border mt-1 font-monospace" style={{ fontSize: "0.7rem" }}>
                    Radius: {loc.radiusMeters || 200}m
                  </Badge>
                </>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (loc) => (
                <Badge bg={loc.status === "ACTIVE" ? "success" : "secondary"}>
                  {loc.status}
                </Badge>
              ),
            },
            {
              key: "actions",
              header: "Actions",
              headerClassName: "text-end",
              cellClassName: "text-end",
              render: (loc) => (
                <>
                  {canUpdate && (
                    <Button
                      variant="link"
                      size="sm"
                      className="text-primary p-1"
                      title="Edit Location"
                      onClick={() => handleOpenEdit(loc)}
                    >
                      <FaEdit />
                    </Button>
                  )}
                  {canDelete && loc.status === "ACTIVE" && (
                    <Button
                      variant="link"
                      size="sm"
                      className="text-danger p-1"
                      title="Deactivate location"
                      aria-label="Deactivate location"
                      onClick={() => {
                        setDeletingId(loc._id);
                        setDeletingName(loc.locationName);
                        setShowDeleteModal(true);
                      }}
                    >
                      <FaTrash />
                    </Button>
                  )}
                </>
              ),
            },
          ]}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <PaginationBar
            size="sm"
            page={page}
            totalPages={totalPages}
            onPageChange={(pg) => setPage(pg)}
            wrapperClassName="d-flex justify-content-end p-3 border-top"
            paginationClassName="mb-0"
          />
        )}
      </Card>

      {/* ── Create / Edit Modal ── */}
      <CrudModal
        show={showModal}
        onClose={() => setShowModal(false)}
        title={<><FaMapMarkerAlt className="text-danger" />{editingLocation ? "Edit Geofenced Location" : "Add Geofenced Location"}</>}
        onSubmit={handleSubmit}
        saving={modalLoading}
        saveLabel="Save Location"
        modalError={modalError}
      >
        <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Location Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. Bangalore Tech Park Building A"
                    value={formData.locationName}
                    onChange={(e) => setFormData({ ...formData, locationName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Location Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
                  <Form.Control
                    placeholder="Auto — e.g. BLR-TP-BLDA"
                    value={formData.locationCode}
                    onChange={(e) => setFormData({ ...formData, locationCode: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Location Type</Form.Label>
                  <Form.Select
                    value={formData.locationType}
                    onChange={(e) => setFormData({ ...formData, locationType: e.target.value })}
                  >
                    <option value="OFFICE">Office Campus</option>
                    <option value="CLIENT_SITE">Client Office / Site</option>
                    <option value="PROJECT_SITE">Project Field Site</option>
                    <option value="WAREHOUSE">Warehouse / Logistics</option>
                    <option value="FACTORY">Manufacturing Unit</option>
                    <option value="REMOTE">Remote Hub</option>
                    <option value="OTHER">Other</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Associated Branch</Form.Label>
                  <Form.Select
                    value={formData.branchId}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  >
                    <option value="">-- None / Standalone Site --</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.branchName} ({b.branchCode})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              {/* Geofencing Coordinates */}
              <Col md={12}>
                <div className="p-3 bg-light rounded border">
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="fw-semibold text-secondary small">
                      <FaMapMarkerAlt className="text-danger me-1" /> GPS Coordinates & Geofencing Perimeter
                    </span>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      type="button"
                      onClick={handleCurrentGPS}
                      disabled={locating}
                    >
                      <FaCrosshairs className="me-1" />
                      {locating ? "Acquiring GPS..." : "Autofill Current GPS"}
                    </Button>
                  </div>
                  <Row className="g-2">
                    <Col md={4}>
                      <Form.Label className="small text-muted">Latitude <span className="text-danger">*</span></Form.Label>
                      <Form.Control
                        type="number"
                        step="any"
                        required
                        placeholder="e.g. 12.9716"
                        value={formData.latitude}
                        onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                      />
                    </Col>
                    <Col md={4}>
                      <Form.Label className="small text-muted">Longitude <span className="text-danger">*</span></Form.Label>
                      <Form.Control
                        type="number"
                        step="any"
                        required
                        placeholder="e.g. 77.5946"
                        value={formData.longitude}
                        onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                      />
                    </Col>
                    <Col md={4}>
                      <Form.Label className="small text-muted">Radius (Meters)</Form.Label>
                      <Form.Control
                        type="number"
                        min="10"
                        placeholder="e.g. 200"
                        value={formData.radiusMeters}
                        onChange={(e) => setFormData({ ...formData, radiusMeters: e.target.value })}
                      />
                    </Col>
                  </Row>
                </div>
              </Col>

              <Col md={12}>
                <Form.Group>
                  <Form.Label>Street Address</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    placeholder="e.g. Campus 2A, Sarjapur-Marathahalli Ring Road"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group>
                  <Form.Label>City</Form.Label>
                  <Form.Control
                    placeholder="e.g. Bengaluru"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>State</Form.Label>
                  <Form.Control
                    placeholder="e.g. Karnataka"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label htmlFor="loc-pincode">PIN code</Form.Label>
                  <Form.Control
                    id="loc-pincode"
                    placeholder="e.g. 560103"
                    inputMode="numeric"
                    maxLength={6}
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value.replace(/[^0-9]/g, "").slice(0, 6) })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Timezone</Form.Label>
                  <Form.Select
                    value={formData.timeZone}
                    onChange={(e) => setFormData({ ...formData, timeZone: e.target.value })}
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                    <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
      </CrudModal>

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> Deactivate Location</>}
        message={<>Deactivate location <strong>{deletingName}</strong>? It stays in the list as Inactive and is no longer used for punch-in. You can make it active again by editing it.</>}
        confirmLabel="Deactivate"
        onConfirm={handleDelete}
        loading={modalLoading}
      />
    </div>
  );
}

export default LocationsSection;
