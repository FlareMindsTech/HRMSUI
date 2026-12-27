import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuLandmark, LuPlus } from "react-icons/lu";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaCalendarAlt,
  FaEdit,
  FaTrash,
  FaStar,
  FaCodeBranch,
} from "react-icons/fa";
import {
  fetchFinancialYears,
  createFinancialYear,
  updateFinancialYear,
  deleteFinancialYear,
  setCurrentFinancialYear,
  fetchBranchesDropdown,
} from "../../services/organizationService";
import { useSelector } from 'react-redux';
import { selectAuthUser, selectAuthAccessLevel, useHasPermission, selectIsSystemAdmin } from '../../redux/slices/authSlice';
import PaginationBar from "../Common/PaginationBar";
import { toast } from "../Common/StateToast";
import EmptyState from "../Common/EmptyState";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import CrudModal from "../Common/CrudModal";
import "./FinancialYearsSection.css";

// 01 Apr 2026, so a day-first reader never mistakes it for 4 January.
const prettyDate = (value) => {
  if (!value) return "";
  const d = new Date(String(value).length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};

function FinancialYearsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [financialYears, setFinancialYears] = useState([]);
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
  const [editingFY, setEditingFY] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Delete Confirm Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const currentYear = new Date().getFullYear();
  const initialForm = {
    name: `FY ${currentYear}-${currentYear + 1}`,
    code: "",
    branchId: lockedBranchId || "",
    startDate: `${currentYear}-04-01`,
    endDate: `${currentYear + 1}-03-31`,
    isCurrent: false,
    status: "ACTIVE",
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranch(lockedBranchId);
      setFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  const canCreate = isSystemAdmin || hasPermission("financialYear.create");
  const canUpdate = isSystemAdmin || hasPermission("financialYear.update");
  const canDelete = isSystemAdmin || hasPermission("financialYear.delete");

  const loadFinancialYears = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: 10,
        search,
        branchId: lockedBranchId || filterBranch,
        status: filterStatus,
      };
      const res = await fetchFinancialYears(params);
      if (res.success) {
        setFinancialYears(res.data || []);
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages || 1);
          setTotalRecords(res.pagination.totalRecords || 0);
        }
      }
    } catch (err) {
      toast.error("Failed to load financial years", err.message || "Failed to load financial years");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterBranch, filterStatus, lockedBranchId]);

  useEffect(() => {
    loadFinancialYears();
  }, [loadFinancialYears]);

  useEffect(() => {
    fetchBranchesDropdown()
      .then((brList) => setBranches(brList))
      .catch((e) => console.warn("Failed to load branches dropdown:", e));
  }, []);

  // Suggest the first April-March year not already used by the selected scope.
  const suggestNextYear = (branchId = "") => {
    const used = new Set(
      (financialYears || [])
        .filter((fy) => String(fy.branchId?._id || fy.branchId || "") === String(branchId || ""))
        .map((fy) => (fy.startDate ? new Date(fy.startDate).getUTCFullYear() : null))
        .filter(Boolean)
    );
    let start = new Date().getMonth() >= 3 ? new Date().getFullYear() : new Date().getFullYear() - 1;
    while (used.has(start)) start += 1;
    return { name: `FY ${start}-${start + 1}`, startDate: `${start}-04-01`, endDate: `${start + 1}-03-31` };
  };

  const handleOpenCreate = () => {
    setEditingFY(null);
    setFormData({ ...initialForm, branchId: lockedBranchId || "", ...suggestNextYear(lockedBranchId || "") });
    setModalError("");
    setShowModal(true);
  };

  const handleOpenEdit = (fy) => {
    setEditingFY(fy);
    setFormData({
      name: fy.name || "",
      code: fy.code || "",
      branchId: fy.branchId?._id || fy.branchId || lockedBranchId || "",
      startDate: fy.startDate ? new Date(fy.startDate).toISOString().split("T")[0] : "",
      endDate: fy.endDate ? new Date(fy.endDate).toISOString().split("T")[0] : "",
      isCurrent: fy.isCurrent || false,
      status: fy.status || "ACTIVE",
    });
    setModalError("");
    setShowModal(true);
  };

  const handleSetCurrent = async (id) => {
    try {
      setLoading(true);
      const res = await setCurrentFinancialYear(id);
      toast.success("Active period updated", res.message || "Financial year marked as active current period");
      loadFinancialYears();
    } catch (err) {
      toast.error("Failed to set active period", err.message || "Failed to set active financial year");
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        branchId: formData.branchId || null,
        startDate: formData.startDate,
        endDate: formData.endDate,
        isCurrent: formData.isCurrent,
        status: formData.status,
      };

      if (editingFY) {
        const res = await updateFinancialYear(editingFY._id, payload);
        toast.success("Financial year updated", res.message || "Financial year updated successfully");
      } else {
        const res = await createFinancialYear(payload);
        toast.success("Financial year created", res.message || "Financial year created successfully");
      }
      setShowModal(false);
      loadFinancialYears();
    } catch (err) {
      setModalError(err.message || "Failed to save financial year");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setModalLoading(true);
      const res = await deleteFinancialYear(deletingId);
      toast.success("Financial year deleted", res.message || "Financial year deleted successfully");
      setShowDeleteModal(false);
      loadFinancialYears();
    } catch (err) {
      toast.error("Failed to delete financial year", err.message || "Failed to delete financial year");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-sub-section financial-years-section">
      {/* ── Section Header ── */}
      <PageHeader
        title="Financial Years (Branch Scoped)"
        subtitle="Your accounting year (India: 1 April – 31 March). Used for payroll, tax and reports. One year was created automatically at setup."
        icon={<LuLandmark size={20} />}
        actions={
          canCreate ? (
            <Button
              variant="primary"
              size="sm"
              className="financial-years-header-action"
              onClick={handleOpenCreate}
            >
              <LuPlus size={14} aria-hidden="true" />
              <span>Add Financial Year</span>
            </Button>
          ) : null
        }
      />

      {/* ── Filters & Search ── */}
      <Card className="border-0 shadow-sm mb-3">
        <Card.Body className="p-2">
          <Row className="g-2 align-items-center">
            <Col md={lockedBranchId ? 6 : 4}>
              <SearchInput
                size="sm"
                inputGroupTextClassName=""
                inputClassName=""
                iconClassName="text-muted"
                placeholder="Search fiscal year name or code..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </Col>
            {!lockedBranchId && (
              <Col md={3}>
                {isBranchScoped ? (() => {
                  const matched = branches.find((b) => String(b._id || b.id) === String(filterBranch || authUser?.branchId?._id || authUser?.branchId)) || (branches.length === 1 ? branches[0] : null);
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
            )}
            <Col md={lockedBranchId ? 4 : 3}>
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
            <Col md={lockedBranchId ? 2 : 2} className="text-end text-muted small">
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
          rows={financialYears}
          loading={loading}
          loadingComponent={
            <tr>
              <td colSpan={6} className="text-center py-5 text-muted">
                <Spinner animation="border" size="sm" variant="success" className="me-2" />
                Loading financial years...
              </td>
            </tr>
          }
          emptyComponent={
            <EmptyState
              variant="table"
              colSpan={6}
              className="text-center py-5 text-muted"
              bodyClassName="p-3"
              title="No financial years found."
              description="Click + Add Financial Year above to create one."
              titleAs="p"
              titleClassName="mb-1"
            />
          }
          columns={[
            {
              key: "fiscal",
              header: "Fiscal Code & Name",
              render: (fy) => (
                <>
                  <div className="fw-semibold text-dark">{fy.name}</div>
                  <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                    {fy.code || "—"}
                  </span>
                </>
              ),
            },
            {
              key: "branch",
              header: "Branch",
              render: (fy) =>
                fy.branchId ? (
                  <div className="small">
                    <FaCodeBranch className="text-secondary me-1" />
                    {fy.branchId.branchName || "Branch"}
                  </div>
                ) : (
                  <span className="text-muted small">All Branches / Global</span>
                ),
            },
            {
              key: "period",
              header: "Period Range",
              render: (fy) => (
                <div className="font-monospace small">
                  {fy.startDate ? prettyDate(fy.startDate) : "N/A"} &rarr;{" "}
                  {fy.endDate ? prettyDate(fy.endDate) : "N/A"}
                </div>
              ),
            },
            {
              key: "current",
              header: "Current Period Status",
              render: (fy) =>
                fy.isCurrent ? (
                  <Badge bg="success" className="d-inline-flex align-items-center gap-1">
                    <FaStar /> Active Current FY
                  </Badge>
                ) : (
                  canUpdate && (
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      style={{ fontSize: "0.75rem", padding: "2px 8px" }}
                      onClick={() => handleSetCurrent(fy._id)}
                    >
                      Set as Current
                    </Button>
                  )
                ),
            },
            {
              key: "status",
              header: "Status",
              render: (fy) => (
                <Badge bg={fy.status === "ACTIVE" ? "success" : "secondary"}>
                  {fy.status}
                </Badge>
              ),
            },
            {
              key: "actions",
              header: "Actions",
              headerClassName: "text-end",
              cellClassName: "text-end",
              render: (fy) => (
                <>
                  {canUpdate && (
                    <Button
                      variant="link"
                      size="sm"
                      className="financial-year-action-btn financial-year-action-edit p-1"
                      title="Edit Financial Year"
                      onClick={() => handleOpenEdit(fy)}
                    >
                      <FaEdit />
                    </Button>
                  )}
                  {canDelete && !fy.isCurrent && (
                    <Button
                      variant="link"
                      size="sm"
                      className="financial-year-action-btn financial-year-action-delete p-1"
                      title="Delete Financial Year"
                      onClick={() => {
                        setDeletingId(fy._id);
                        setDeletingName(fy.name);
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
        title={<><FaCalendarAlt className="text-success" />{editingFY ? "Edit Financial Year" : "Add Financial Year"}</>}
        onSubmit={handleSubmit}
        saving={modalLoading}
        saveLabel="Save Financial Year"
        modalError={modalError}
      >
        <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Financial Year Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. FY 2026-2027"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Financial Year Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
                  <Form.Control
                    placeholder="Auto — e.g. FY2627"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>
                    Associated Branch {lockedBranchId && <span className="badge bg-secondary ms-1">Locked</span>}
                  </Form.Label>
                  <Form.Select
                    value={formData.branchId}
                    disabled={Boolean(lockedBranchId)}
                    onChange={(e) => setFormData({ ...formData, branchId: e.target.value })}
                  >
                    {!lockedBranchId && <option value="">-- All Branches / Global --</option>}
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.branchName} ({b.branchCode})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={3}>
                <Form.Group>
                  <Form.Label htmlFor="fy-start-date">Start Date <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    id="fy-start-date"
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                  <Form.Text>{prettyDate(formData.startDate)}</Form.Text>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label htmlFor="fy-end-date">End Date <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    id="fy-end-date"
                    type="date"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                  />
                  <Form.Text>{prettyDate(formData.endDate)}</Form.Text>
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

              <Col md={6} className="d-flex align-items-center pt-3">
                <Form.Check
                  type="checkbox"
                  id="isCurrentCheck"
                  label="Set as Active Current Financial Year"
                  checked={formData.isCurrent}
                  onChange={(e) => setFormData({ ...formData, isCurrent: e.target.checked })}
                />
              </Col>
            </Row>
      </CrudModal>

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> Delete Financial Year</>}
        message={<>Are you sure you want to delete financial year <strong>{deletingName}</strong>?</>}
        onConfirm={handleDelete}
        loading={modalLoading}
      />
    </div>
  );
}

export default FinancialYearsSection;
