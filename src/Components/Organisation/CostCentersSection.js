import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaMoneyCheckAlt,
  FaPlus,
  FaEdit,
  FaTrash,
  FaUserTie,
  FaSitemap,
  FaCodeBranch,
} from "react-icons/fa";
import {
  fetchCostCenters,
  createCostCenter,
  updateCostCenter,
  deleteCostCenter,
  fetchDepartmentsDropdown,
  fetchBranchesDropdown,
  fetchEmployeesDropdown,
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
import { formatEmployeeOptionLabel } from "../../utils/employeeDisplay";
import "./CostCentersSection.css";

function CostCentersSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [costCenters, setCostCenters] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState("");
  const [filterBranch, setFilterBranch] = useState(lockedBranchId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingCC, setEditingCC] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Delete Confirm Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const initialForm = {
    costCenterName: "",
    costCenterCode: "",
    departmentId: "",
    branchId: lockedBranchId || "",
    managerId: "",
    description: "",
    status: "ACTIVE",
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranch(lockedBranchId);
      setFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  const canCreate = isSystemAdmin || hasPermission("costCenter.create");
  const canUpdate = isSystemAdmin || hasPermission("costCenter.update");
  const canDelete = isSystemAdmin || hasPermission("costCenter.delete");

  const loadCostCenters = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = {
        page,
        limit: 10,
        search,
        departmentId: filterDept,
        branchId: lockedBranchId || filterBranch,
        status: filterStatus,
      };
      const res = await fetchCostCenters(params);
      if (res.success) {
        setCostCenters(res.data || []);
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages || 1);
          setTotalRecords(res.pagination.totalRecords || 0);
        }
      }
    } catch (err) {
      setError(err.message || "Failed to load cost centers");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterDept, filterBranch, filterStatus, lockedBranchId]);

  const loadAuxiliaryData = async () => {
    try {
      const activeBranch = lockedBranchId || filterBranch;
      const [deptList, brList, empList] = await Promise.all([
        fetchDepartmentsDropdown(activeBranch ? { branchId: activeBranch } : {}).catch(() => []),
        fetchBranchesDropdown().catch(() => []),
        fetchEmployeesDropdown(activeBranch ? { branchId: activeBranch } : {}).catch(() => []),
      ]);
      setDepartments(deptList);
      setBranches(brList);
      setEmployees(empList);
    } catch (err) {
      console.warn("Error loading auxiliary dropdown data:", err);
    }
  };

  useEffect(() => {
    loadCostCenters();
  }, [loadCostCenters]);

  useEffect(() => {
    loadAuxiliaryData();
  }, [lockedBranchId, filterBranch]);

  // When form branch selection changes, reload scoped dependents and clear
  // stale selections so an option from the previous scope cannot be submitted.
  const handleFormBranchChange = async (selectedBranchId) => {
    setFormData((prev) => ({
      ...prev,
      branchId: selectedBranchId,
      departmentId: "",
      managerId: "",
    }));
    try {
      const [deptList, empList] = await Promise.all([
        fetchDepartmentsDropdown(selectedBranchId ? { branchId: selectedBranchId } : {}).catch(() => []),
        fetchEmployeesDropdown(selectedBranchId ? { branchId: selectedBranchId } : {}).catch(() => []),
      ]);
      setDepartments(deptList);
      setEmployees(empList);
    } catch (err) {
      console.warn("Failed to reload branch-scoped data:", err);
    }
  };

  const handleOpenCreate = () => {
    setEditingCC(null);
    setFormData({ ...initialForm, branchId: lockedBranchId || "" });
    setModalError("");
    loadAuxiliaryData();
    setShowModal(true);
  };

  const handleOpenEdit = (cc) => {
    setEditingCC(cc);
    setFormData({
      costCenterName: cc.costCenterName || "",
      costCenterCode: cc.costCenterCode || "",
      departmentId: cc.departmentId?._id || cc.departmentId || "",
      branchId: cc.branchId?._id || cc.branchId || "",
      managerId: cc.managerId?._id || cc.managerId || "",
      description: cc.description || "",
      status: cc.status || "ACTIVE",
    });
    setModalError("");
    loadAuxiliaryData();
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        costCenterName: formData.costCenterName.trim(),
        costCenterCode: formData.costCenterCode.trim().toUpperCase(),
        departmentId: formData.departmentId || null,
        branchId: formData.branchId || null,
        managerId: formData.managerId || null,
        description: formData.description,
        status: formData.status,
      };

      if (editingCC) {
        const res = await updateCostCenter(editingCC._id, payload);
        setSuccess(res.message || "Cost center updated successfully");
      } else {
        const res = await createCostCenter(payload);
        setSuccess(res.message || "Cost center created successfully");
      }
      setShowModal(false);
      loadCostCenters();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to save cost center");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setModalLoading(true);
      const res = await deleteCostCenter(deletingId);
      setSuccess(res.message || "Cost center deleted successfully");
      setShowDeleteModal(false);
      loadCostCenters();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Failed to delete cost center");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-section-container cost-centers-section">
      {/* ── Section Header ── */}
      <div className="org-section-header cost-centers-section-header">
        <div>
          <h3 className="org-section-title">
            <FaMoneyCheckAlt className="text-success me-2" /> Cost Centers & Budgets
          </h3>
          <p className="org-section-sub">
            Track operational spending units, budget allocations, and accounting ledger center tags.
          </p>
        </div>
        {canCreate && (
          <Button variant="success" className="org-action-btn cost-centers-header-action" onClick={handleOpenCreate}>
            <FaPlus className="me-2" /> Add Cost Center
          </Button>
        )}
      </div>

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
                placeholder="Search cost center name or code..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </Col>
            <Col md={3}>
              <Form.Select
                size="sm"
                value={filterDept}
                onChange={(e) => { setFilterDept(e.target.value); setPage(1); }}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.departmentName}</option>
                ))}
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
          rows={costCenters}
          loading={loading}
          loadingComponent={
            <tr>
              <td colSpan={7} className="text-center py-5 text-muted">
                <Spinner animation="border" size="sm" variant="success" className="me-2" />
                Loading cost centers...
              </td>
            </tr>
          }
          emptyComponent={
            <EmptyState
              variant="table"
              colSpan={7}
              className="text-center py-5 text-muted"
              title="No cost centers found."
            />
          }
          columns={[
            {
              key: "costCenter",
              header: "Cost Center Code & Name",
              render: (cc) => (
                <>
                  <div className="fw-semibold text-dark">{cc.costCenterName}</div>
                  <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                    {cc.costCenterCode || "—"}
                  </span>
                </>
              ),
            },
            {
              key: "department",
              header: "Department",
              render: (cc) =>
                cc.departmentId ? (
                  <div className="small">
                    <FaSitemap className="text-success me-1" />
                    {cc.departmentId.departmentName}
                  </div>
                ) : (
                  <span className="text-muted small">Global</span>
                ),
            },
            {
              key: "branch",
              header: "Branch",
              render: (cc) =>
                cc.branchId ? (
                  <div className="small">
                    <FaCodeBranch className="text-secondary me-1" />
                    {cc.branchId.branchName}
                  </div>
                ) : (
                  <span className="text-muted small">All Branches</span>
                ),
            },
            {
              key: "manager",
              header: "Budget Manager",
              render: (cc) =>
                cc.managerId ? (
                  <div className="d-flex align-items-center gap-1">
                    <FaUserTie className="text-primary small" />
                    <span className="small">{cc.managerId.firstName} {cc.managerId.lastName}</span>
                  </div>
                ) : (
                  <span className="text-muted small">Unassigned</span>
                ),
            },
            {
              key: "description",
              header: "Description",
              render: (cc) => (
                <span className="small text-muted text-truncate d-inline-block" style={{ maxWidth: "200px" }}>
                  {cc.description || "-"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (cc) => (
                <Badge bg={cc.status === "ACTIVE" ? "success" : "secondary"}>
                  {cc.status}
                </Badge>
              ),
            },
            {
              key: "actions",
              header: "Actions",
              headerClassName: "text-end",
              cellClassName: "text-end",
              render: (cc) => (
                <>
                  {canUpdate && (
                    <Button
                      variant="link"
                      size="sm"
                      className="cost-center-action-btn cost-center-action-edit p-1"
                      title="Edit Cost Center"
                      onClick={() => handleOpenEdit(cc)}
                    >
                      <FaEdit />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="link"
                      size="sm"
                      className="cost-center-action-btn cost-center-action-delete p-1"
                      title="Delete Cost Center"
                      onClick={() => {
                        setDeletingId(cc._id);
                        setDeletingName(cc.costCenterName);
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
        title={<><FaMoneyCheckAlt className="text-success" />{editingCC ? "Edit Cost Center" : "Add Cost Center"}</>}
        onSubmit={handleSubmit}
        saving={modalLoading}
        saveLabel="Save Cost Center"
        modalError={modalError}
      >
        <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Cost Center Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. Research & Development"
                    value={formData.costCenterName}
                    onChange={(e) => setFormData({ ...formData, costCenterName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Cost Center Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
                  <Form.Control
                    placeholder="Auto — e.g. CC-RND-01"
                    value={formData.costCenterCode}
                    onChange={(e) => setFormData({ ...formData, costCenterCode: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Department</Form.Label>
                  <Form.Select
                    value={formData.departmentId}
                    onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  >
                    <option value="">-- All Departments / Global --</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.departmentName} ({d.departmentCode})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Branch</Form.Label>
                  <Form.Select
                    value={formData.branchId}
                    onChange={(e) => handleFormBranchChange(e.target.value)}
                  >
                    <option value="">-- All Branches --</option>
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
                  <Form.Label>Budget / Approving Manager</Form.Label>
                  <Form.Select
                    value={formData.managerId}
                    onChange={(e) => setFormData({ ...formData, managerId: e.target.value })}
                  >
                    <option value="">-- Select Budget Manager --</option>
                    {employees.map((emp) => (
                      <option key={emp._id} value={emp._id}>
                        {formatEmployeeOptionLabel(emp)}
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
                <Form.Group>
                  <Form.Label>Cost Center Description / Purpose</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    placeholder="General ledger mapping or project budget classification notes"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
      </CrudModal>

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> Delete Cost Center</>}
        message={<>Are you sure you want to delete cost center <strong>{deletingName}</strong>?</>}
        onConfirm={handleDelete}
        loading={modalLoading}
      />
    </div>
  );
}

export default CostCentersSection;
