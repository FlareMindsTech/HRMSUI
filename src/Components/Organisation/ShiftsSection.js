import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuClock, LuPlus } from "react-icons/lu";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaClock,
  FaEdit,
  FaTrash,
  FaMoon,
  FaSun,
  FaCodeBranch,
} from "react-icons/fa";
import {
  fetchShifts,
  createShift,
  updateShift,
  deleteShift,
  fetchBranchesDropdown,
} from "../../services/organizationService";
import { useSelector, useDispatch } from 'react-redux';
import { invalidateOrgResource } from '../../redux/slices/organizationSlice';
import { selectAuthUser, selectAuthAccessLevel, useHasPermission, selectIsSystemAdmin } from '../../redux/slices/authSlice';
import PaginationBar from "../Common/PaginationBar";
import { toast } from "../Common/StateToast";
import EmptyState from "../Common/EmptyState";
import QuickStartTemplates from "./QuickStartTemplates";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import CrudModal from "../Common/CrudModal";
import "./ShiftsSection.css";

const SHIFT_TEMPLATES = [
  {
    id: "general-shift",
    title: "General Shift",
    badge: "09:30 – 18:30",
    badgeTone: "success",
    subtitle: "Standard daytime shift with a 15-minute grace window.",
    highlights: ["15 min grace", "60 min break", "Overtime allowed"],
    icon: <FaSun />,
    matchNames: ["General Shift"],
    payload: {
      shiftName: "General Shift",
      shiftCode: "",
      startTime: "09:30",
      endTime: "18:30",
      breakDurationMinutes: 60,
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
      earlyCheckoutThresholdMinutes: 30,
      overtimeAllowed: true,
      isNightShift: false,
      crossesMidnight: false,
      status: "ACTIVE",
    },
  },
  {
    id: "morning-shift",
    title: "Morning Shift",
    badge: "06:00 – 15:00",
    badgeTone: "info",
    subtitle: "Early morning operations shift with 15-minute grace.",
    highlights: ["15 min grace", "60 min break", "Early shift"],
    icon: <FaClock />,
    matchNames: ["Morning Shift"],
    payload: {
      shiftName: "Morning Shift",
      shiftCode: "",
      startTime: "06:00",
      endTime: "15:00",
      breakDurationMinutes: 60,
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
      earlyCheckoutThresholdMinutes: 30,
      overtimeAllowed: true,
      isNightShift: false,
      crossesMidnight: false,
      status: "ACTIVE",
    },
  },
  {
    id: "night-shift",
    title: "Night Shift",
    badge: "21:00 – 06:00",
    badgeTone: "warning",
    subtitle: "Overnight shift crossing midnight with 15-minute grace.",
    highlights: ["15 min grace", "Crosses midnight", "Night shift"],
    icon: <FaMoon />,
    matchNames: ["Night Shift"],
    payload: {
      shiftName: "Night Shift",
      shiftCode: "",
      startTime: "21:00",
      endTime: "06:00",
      breakDurationMinutes: 60,
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
      earlyCheckoutThresholdMinutes: 30,
      overtimeAllowed: true,
      isNightShift: true,
      crossesMidnight: true,
      status: "ACTIVE",
    },
  },
];

function ShiftsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin); const dispatch = useDispatch();
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [shifts, setShifts] = useState([]);
  const [branches, setBranches] = useState([]);

  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterBranch, setFilterBranch] = useState(lockedBranchId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [applyingTemplateId, setApplyingTemplateId] = useState(null);

  // Delete Confirm Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const initialForm = {
    shiftName: "",
    shiftCode: "",
    branchId: lockedBranchId || "",
    startTime: "09:00",
    endTime: "18:00",
    breakDurationMinutes: 60,
    gracePeriodMinutes: 15,
    lateThresholdMinutes: 30,
    earlyCheckoutThresholdMinutes: 30,
    overtimeAllowed: true,
    isNightShift: false,
    crossesMidnight: false,
    status: "ACTIVE",
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranch(lockedBranchId);
      setFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  const canCreate = isSystemAdmin || hasPermission("shift.create");
  const canUpdate = isSystemAdmin || hasPermission("shift.update");
  const canDelete = isSystemAdmin || hasPermission("shift.delete");

  const loadShifts = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 10,
        search,
        branchId: lockedBranchId || filterBranch,
        status: filterStatus,
      };
      const res = await fetchShifts(params);
      if (res.success) {
        setShifts(res.data || []);
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages || 1);
          setTotalRecords(res.pagination.totalRecords || 0);
        }
      }
    } catch (err) {
      toast.error("Failed to load shifts", err.message || "Failed to load shifts");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterBranch, filterStatus, lockedBranchId]);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  useEffect(() => {
    fetchBranchesDropdown()
      .then((brList) => setBranches(brList))
      .catch((e) => console.warn("Failed to load branches:", e));
  }, []);

  const handleOpenCreate = () => {
    setEditingShift(null);
    setFormData({ ...initialForm, branchId: lockedBranchId || "" });
    setModalError("");
    setShowModal(true);
  };

  const handleUseShiftTemplate = async (tpl) => {
    if (!canCreate || !tpl?.payload) return;
    try {
      setApplyingTemplateId(tpl.id);
      const resolvedBranchId =
        lockedBranchId ||
        filterBranch ||
        (isBranchScoped ? (authUser?.branchId?._id || authUser?.branchId || "") : "") ||
        null;
      const res = await createShift({
        ...tpl.payload,
        branchId: resolvedBranchId,
      });
      if (!res || res.success === false) {
        throw new Error(res?.message || `Failed to create ${tpl.title}`);
      }
      toast.success("Shift added", res.message || `${tpl.title} added successfully.`);
      dispatch(invalidateOrgResource("shifts"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      await loadShifts();
    } catch (err) {
      toast.error("Failed to create shift", err?.message || `Failed to create ${tpl.title}`);
    } finally {
      setApplyingTemplateId(null);
    }
  };

  const handleOpenEdit = (s) => {
    setEditingShift(s);
    setFormData({
      shiftName: s.shiftName || "",
      shiftCode: s.shiftCode || "",
      branchId: s.branchId?._id || s.branchId || "",
      startTime: s.startTime || "09:00",
      endTime: s.endTime || "18:00",
      breakDurationMinutes: s.breakDurationMinutes || 60,
      gracePeriodMinutes: s.gracePeriodMinutes || 15,
      lateThresholdMinutes: s.lateThresholdMinutes || 30,
      earlyCheckoutThresholdMinutes: s.earlyCheckoutThresholdMinutes || 30,
      overtimeAllowed: s.overtimeAllowed !== undefined ? s.overtimeAllowed : true,
      isNightShift: s.isNightShift || false,
      crossesMidnight: s.crossesMidnight || false,
      status: s.status || "ACTIVE",
    });
    setModalError("");
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        shiftName: formData.shiftName.trim(),
        shiftCode: formData.shiftCode.trim().toUpperCase(),
        branchId: formData.branchId || null,
        startTime: formData.startTime,
        endTime: formData.endTime,
        breakDurationMinutes: Number(formData.breakDurationMinutes) || 0,
        gracePeriodMinutes: Number(formData.gracePeriodMinutes) || 0,
        lateThresholdMinutes: Number(formData.lateThresholdMinutes) || 0,
        earlyCheckoutThresholdMinutes: Number(formData.earlyCheckoutThresholdMinutes) || 0,
        overtimeAllowed: formData.overtimeAllowed,
        isNightShift: formData.isNightShift,
        crossesMidnight: formData.crossesMidnight,
        status: formData.status,
      };

      if (editingShift) {
        const res = await updateShift(editingShift._id, payload);
        toast.success("Shift updated", res.message || "Shift updated successfully");
      } else {
        const res = await createShift(payload);
        toast.success("Shift created", res.message || "Shift created successfully");
      }
      setShowModal(false);
      dispatch(invalidateOrgResource("shifts"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadShifts();
    } catch (err) {
      setModalError(err.message || "Failed to save shift");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setModalLoading(true);
      const res = await deleteShift(deletingId);
      toast.success("Shift deleted", res.message || "Shift deleted successfully");
      setShowDeleteModal(false);
      dispatch(invalidateOrgResource("shifts"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadShifts();
    } catch (err) {
      toast.error("Failed to delete shift", err.message || "Failed to delete shift");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-section-container shifts-section">
      {/* ── Section Header ── */}
      <PageHeader
        title="Shift Timings & Policies"
        subtitle="Configure work timings, punch-in grace periods, lunch breaks, and late calculation thresholds for attendance tracking."
        icon={<LuClock size={20} />}
        actions={
          canCreate ? (
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <QuickStartTemplates
                variant="dropdown"
                templates={SHIFT_TEMPLATES}
                onUseTemplate={handleUseShiftTemplate}
                applyingId={applyingTemplateId}
                disabled={!canCreate}
                existingKeys={shifts.map((s) => s.shiftName)}
              />
              <Button variant="primary" size="sm" className="org-action-btn" onClick={handleOpenCreate}>
                <LuPlus size={14} aria-hidden="true" />
                <span>Add Shift</span>
              </Button>
            </div>
          ) : null
        }
      />

      {/* ── Filters & Search ── */}
      <Card className="org-filter-card mb-3">
        <Card.Body className="py-2">
          <Row className="g-2 align-items-center">
            <Col md={5}>
              <SearchInput
                size="sm"
                inputGroupTextClassName=""
                inputClassName=""
                iconClassName="text-muted"
                placeholder="Search shift name or code..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </Col>
            <Col md={3}>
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
            <Col md={2} className="text-end text-muted small">
              Total: <strong>{totalRecords}</strong>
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
            rows={shifts}
            loading={loading}
            loadingComponent={
              <tr>
                <td colSpan={8} className="text-center py-5 text-muted">
                  <Spinner animation="border" size="sm" variant="success" className="me-2" />
                  Loading shifts...
                </td>
              </tr>
            }
            emptyComponent={
              <tr>
                <td colSpan={8} className="p-0">
                  <EmptyState
                    variant="block"
                    icon={FaClock}
                    title="No shifts configured yet."
                    description="Use a 1-click Quick-Start Template below or create a custom shift manually."
                    actionLabel={canCreate ? "Add Shift" : null}
                    onAction={canCreate ? handleOpenCreate : null}
                  />
                  {canCreate && (
                    <QuickStartTemplates
                      variant="cards"
                      templates={SHIFT_TEMPLATES}
                      onUseTemplate={handleUseShiftTemplate}
                      applyingId={applyingTemplateId}
                      existingKeys={shifts.map((s) => s.shiftName)}
                    />
                  )}
                </td>
              </tr>
            }
            columns={[
              {
                key: "shift",
                header: "Shift Code & Name",
                render: (s) => (
                  <>
                    <div className="fw-semibold text-dark">{s.shiftName}</div>
                    <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                      {s.shiftCode || "—"}
                    </span>
                  </>
                ),
              },
              {
                key: "hours",
                header: "Working Hours",
                render: (s) => (
                  <>
                    <div className="d-flex align-items-center gap-1 font-monospace">
                      {s.isNightShift ? <FaMoon className="text-indigo me-1" /> : <FaSun className="text-warning me-1" />}
                      <span>{s.startTime} - {s.endTime}</span>
                    </div>
                    {s.crossesMidnight && (
                      <span className="badge bg-dark-subtle text-dark border" style={{ fontSize: "0.68rem" }}>
                        Overnight
                      </span>
                    )}
                  </>
                ),
              },
              {
                key: "break",
                header: "Break Duration",
                render: (s) => (
                  <span className="small text-muted">{s.breakDurationMinutes || 60} mins</span>
                ),
              },
              {
                key: "grace",
                header: "Grace Period",
                render: (s) => (
                  <span className="small text-success fw-semibold">+{s.gracePeriodMinutes || 15} mins</span>
                ),
              },
              {
                key: "late",
                header: "Late Threshold",
                render: (s) => (
                  <span className="small text-danger fw-semibold">{s.lateThresholdMinutes || 30} mins</span>
                ),
              },
              {
                key: "branch",
                header: "Type / Branch",
                render: (s) => (
                  <div className="small">
                    <FaCodeBranch className="text-secondary me-1" />
                    {s.branchId?.branchName || "Global / All"}
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (s) => (
                  <Badge bg={s.status === "ACTIVE" ? "success" : "secondary"}>
                    {s.status}
                  </Badge>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                headerClassName: "text-end",
                cellClassName: "text-end",
                render: (s) => (
                  <>
                    {canUpdate && (
                      <Button
                        variant="link"
                        size="sm"
                        className="shift-action-btn shift-action-edit p-1"
                        title="Edit Shift"
                        onClick={() => handleOpenEdit(s)}
                      >
                        <FaEdit />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="link"
                        size="sm"
                        className="shift-action-btn shift-action-delete p-1"
                        title="Delete Shift"
                        onClick={() => {
                          setDeletingId(s._id);
                          setDeletingName(s.shiftName);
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
        title={<><FaClock className="text-success" />{editingShift ? "Edit Shift" : "Add Shift"}</>}
        onSubmit={handleSubmit}
        saving={modalLoading}
        saveLabel="Save Shift"
        modalError={modalError}
      >
        <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Shift Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. Morning General Shift"
                    value={formData.shiftName}
                    onChange={(e) => setFormData({ ...formData, shiftName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Shift Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
                  <Form.Control
                    placeholder="Auto — e.g. SHIFT-GEN-01"
                    value={formData.shiftCode}
                    onChange={(e) => setFormData({ ...formData, shiftCode: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Shift Start Time <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    type="time"
                    required
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Shift End Time <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    type="time"
                    required
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={3}>
                <Form.Group>
                  <Form.Label>Break Duration (Mins)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={formData.breakDurationMinutes}
                    onChange={(e) => setFormData({ ...formData, breakDurationMinutes: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label>Grace Period (Mins)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={formData.gracePeriodMinutes}
                    onChange={(e) => setFormData({ ...formData, gracePeriodMinutes: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label>Late Threshold (Mins)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={formData.lateThresholdMinutes}
                    onChange={(e) => setFormData({ ...formData, lateThresholdMinutes: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label>Early Checkout (Mins)</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={formData.earlyCheckoutThresholdMinutes}
                    onChange={(e) => setFormData({ ...formData, earlyCheckoutThresholdMinutes: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Associated Branch</Form.Label>
                  <Form.Select
                    value={formData.branchId}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  >
                    <option value="">-- All Branches / Global --</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.branchName} ({b.branchCode})
                      </option>
                    ))}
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

              <Col md={12}>
                <div className="p-3 bg-light rounded border d-flex flex-wrap gap-4">
                  <Form.Check
                    type="checkbox"
                    id="nightShiftCheck"
                    label="Is Night Shift"
                    checked={formData.isNightShift}
                    onChange={(e) => setFormData({ ...formData, isNightShift: e.target.checked })}
                  />
                  <Form.Check
                    type="checkbox"
                    id="crossMidnightCheck"
                    label="Crosses Midnight (Next Day End Time)"
                    checked={formData.crossesMidnight}
                    onChange={(e) => setFormData({ ...formData, crossesMidnight: e.target.checked })}
                  />
                  <Form.Check
                    type="checkbox"
                    id="otAllowedCheck"
                    label="Overtime Calculation Allowed"
                    checked={formData.overtimeAllowed}
                    onChange={(e) => setFormData({ ...formData, overtimeAllowed: e.target.checked })}
                  />
                </div>
              </Col>
            </Row>
      </CrudModal>

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> Delete Shift</>}
        message={<>Are you sure you want to delete shift <strong>{deletingName}</strong>?</>}
        onConfirm={handleDelete}
        loading={modalLoading}
      />
    </div>
  );
}

export default ShiftsSection;
