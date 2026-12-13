import React, { useState, useEffect, useCallback, useRef } from "react";
import Button from "../Common/Button";
import AppModal from "../Common/AppModal";
import { Card, Form, Row, Col, Spinner } from "react-bootstrap";
import {
  FaUsers,
  FaPlus,
  FaEdit,
  FaTrash,
  FaUserTie,
  FaSitemap,
  FaCodeBranch,
  FaCheck,
} from "react-icons/fa";
import {
  fetchTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  fetchDepartmentsDropdown,
  fetchBranchesDropdown,
  fetchEmployeesDropdown,
} from "../../services/organizationService";
import { useSelector } from "react-redux";
import {
  useHasPermission,
  selectIsSystemAdmin,
  selectAuthUser,
  selectAuthAccessLevel,
} from "../../redux/slices/authSlice";
import DataTable from "../Common/DataTable";
import EmptyState from "../Common/EmptyState";
import SearchInput from "../Common/SearchInput";
import PaginationBar from "../Common/PaginationBar";
import FeedbackAlert from "../Common/FeedbackAlert";
import ConfirmModal from "../Common/ConfirmModal";
import {
  extractUniqueEmployeeRoles,
  formatEmployeeOptionLabel,
  getEmployeeRoleMeta,
  matchesEmployeeSearchAndRole,
} from "../../utils/employeeDisplay";
import "./TeamsSection.css";

const PAGE_SIZE = 10;
const ALL_OPTION = "all";

const getEmployeeName = (employee) =>
  `${employee?.firstName || ""} ${employee?.lastName || ""}`.trim() || "Unnamed employee";

function TeamsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission();
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser =
    authUser?.isOwner === true ||
    String(authUser?.roleCode || "").toUpperCase() === "OWNER" ||
    authUser?.priority === 1;
  const isBranchScopedUser =
    !isOwnerUser && (accessLevel === "BRANCH" || Boolean(authUser?.branchId));
  const authBranchId = authUser?.branchId?._id || authUser?.branchId || "";

  const [teams, setTeams] = useState([]);
  const [branches, setBranches] = useState([]);
  const [toolbarDepartments, setToolbarDepartments] = useState([]);
  const [modalDepartments, setModalDepartments] = useState([]);
  const [modalEmployees, setModalEmployees] = useState([]);
  const [modalAuxLoading, setModalAuxLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Toolbar search & filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterDept, setFilterDept] = useState(ALL_OPTION);
  const [filterBranch, setFilterBranch] = useState(lockedBranchId || "");
  const [filterStatus, setFilterStatus] = useState(ALL_OPTION);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Create / edit modal
  const [showModal, setShowModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [memberIds, setMemberIds] = useState([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState("all");

  // Delete confirmation
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const requestSeqRef = useRef(0);
  const abortRef = useRef(null);
  const modalOptionsSeqRef = useRef(0);

  const initialForm = {
    teamName: "",
    teamCode: "",
    departmentId: "",
    branchId: lockedBranchId || "",
    teamLeadId: "",
    teamManagerId: "",
    description: "",
    status: "ACTIVE",
  };
  const [formData, setFormData] = useState(initialForm);

  const canCreate =
    isSystemAdmin || hasPermission("team.create");
  const canUpdate =
    isSystemAdmin || hasPermission("team.update");
  const canDelete =
    isSystemAdmin || hasPermission("team.delete");

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranch(lockedBranchId);
      setFilterDept(ALL_OPTION);
      setPage(1);
      setFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  useEffect(() => {
    let cancelled = false;
    fetchBranchesDropdown()
      .then((list) => {
        if (!cancelled) setBranches(list);
      })
      .catch(() => {
        if (!cancelled) setBranches([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const activeBranch = lockedBranchId || filterBranch;
    fetchDepartmentsDropdown(activeBranch ? { branchId: activeBranch } : {})
      .then((list) => {
        if (!cancelled) setToolbarDepartments(list);
      })
      .catch(() => {
        if (!cancelled) setToolbarDepartments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [lockedBranchId, filterBranch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadTeams = useCallback(async () => {
    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setLoading(true);
      setError("");
      const res = await fetchTeams(
        {
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch,
          departmentId: filterDept === ALL_OPTION ? "" : filterDept,
          branchId: lockedBranchId || filterBranch,
          status: filterStatus === ALL_OPTION ? "" : filterStatus,
        },
        { signal: controller.signal }
      );

      if (requestId !== requestSeqRef.current) return;

      if (res.success) {
        setTeams(res.data || []);
        if (res.pagination) {
          setTotalPages(res.pagination.totalPages || 1);
          setTotalRecords(res.pagination.totalRecords || 0);
        }
      }
    } catch (err) {
      if (requestId !== requestSeqRef.current) return;
      if (controller.signal.aborted || /abort/i.test(err.message || "")) return;
      setError(err.message || "Failed to load teams");
    } finally {
      if (requestId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [page, debouncedSearch, filterDept, filterBranch, filterStatus, lockedBranchId]);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  useEffect(
    () => () => {
      if (abortRef.current) abortRef.current.abort();
    },
    []
  );

  const loadModalOptions = useCallback(async (branchForScope) => {
    const requestId = modalOptionsSeqRef.current + 1;
    modalOptionsSeqRef.current = requestId;
    setModalAuxLoading(true);
    setModalDepartments([]);
    setModalEmployees([]);

    try {
      const params = branchForScope ? { branchId: branchForScope } : {};
      const [deptList, empList] = await Promise.all([
        fetchDepartmentsDropdown(params).catch(() => []),
        fetchEmployeesDropdown(params).catch(() => []),
      ]);
      if (requestId !== modalOptionsSeqRef.current) return;
      setModalDepartments(deptList);
      setModalEmployees(empList);
    } finally {
      if (requestId === modalOptionsSeqRef.current) {
        setModalAuxLoading(false);
      }
    }
  }, []);

  const handleFilterBranchChange = (value) => {
    setFilterBranch(value);
    // Departments are branch-specific: never leave a department selected for a
    // branch that the user just switched away from.
    setFilterDept(ALL_OPTION);
    setPage(1);
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    if (abortRef.current) abortRef.current.abort();
  };

  const handleResetFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setFilterDept(ALL_OPTION);
    setFilterBranch(lockedBranchId || "");
    setFilterStatus(ALL_OPTION);
    setPage(1);
  };

  const handleFormBranchChange = (selectedBranchId) => {
    setFormData((prev) => ({
      ...prev,
      branchId: selectedBranchId,
      departmentId: "",
      teamLeadId: "",
      teamManagerId: "",
    }));
    setMemberIds([]);
    setMemberSearch("");
    loadModalOptions(selectedBranchId);
  };

  const handleOpenCreate = () => {
    const scopedBranchId =
      authBranchId || (isBranchScopedUser && branches.length === 1 ? branches[0]._id : "");
    const defaultBranch = lockedBranchId || filterBranch || scopedBranchId;
    setEditingTeam(null);
    setFormData({ ...initialForm, branchId: defaultBranch });
    setMemberIds([]);
    setMemberSearch("");
    setModalError("");
    loadModalOptions(defaultBranch);
    setShowModal(true);
  };

  const handleOpenEdit = (team) => {
    const teamBranchId = team.branchId?._id || team.branchId || lockedBranchId || "";
    const leadId = team.teamLeadId?._id || team.teamLeadId || "";
    const managerId = team.teamManagerId?._id || team.teamManagerId || "";
    const existingMembers = Array.isArray(team.members)
      ? team.members.map((member) => member._id)
      : [];
    const seededMembers = Array.from(
      new Set(
        [...existingMembers, leadId, managerId]
          .filter(Boolean)
          .map((id) => id.toString())
      )
    );

    setEditingTeam(team);
    setFormData({
      teamName: team.teamName || "",
      teamCode: team.teamCode || "",
      departmentId: team.departmentId?._id || team.departmentId || "",
      branchId: teamBranchId,
      teamLeadId: leadId,
      teamManagerId: managerId,
      description: team.description || "",
      status: team.status || "ACTIVE",
    });
    setMemberIds(seededMembers);
    setMemberSearch("");
    setModalError("");
    loadModalOptions(teamBranchId);
    setShowModal(true);
  };

  const toggleMember = (employeeId) => {
    const id = employeeId.toString();
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((memberId) => memberId !== id) : [...prev, id]
    );
  };

  const handleLeadChange = (value) => {
    setFormData((prev) => ({ ...prev, teamLeadId: value }));
    if (value) {
      setMemberIds((prev) => (prev.includes(value) ? prev : [...prev, value]));
    }
  };

  const handleManagerChange = (value) => {
    setFormData((prev) => ({ ...prev, teamManagerId: value }));
    if (value) {
      setMemberIds((prev) => (prev.includes(value) ? prev : [...prev, value]));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        teamName: formData.teamName.trim(),
        teamCode: formData.teamCode.trim().toUpperCase(),
        departmentId: formData.departmentId || null,
        branchId: formData.branchId || null,
        teamLeadId: formData.teamLeadId || null,
        teamManagerId: formData.teamManagerId || null,
        description: formData.description ? formData.description.trim() : "",
        status: formData.status,
        memberIds: Array.from(
          new Set(
            [...memberIds, formData.teamLeadId, formData.teamManagerId]
              .filter(Boolean)
              .map((id) => id.toString())
          )
        ),
      };

      // On create, omitting branchId lets the server default a branch-scoped
      // user to their single assigned branch. Updates keep null to allow an
      // Owner to clear a branch deliberately.
      if (!editingTeam && !formData.branchId) {
        delete payload.branchId;
      }

      if (editingTeam) {
        const res = await updateTeam(editingTeam._id, payload);
        setSuccess(res.message || "Team updated successfully");
      } else {
        const res = await createTeam(payload);
        setSuccess(res.message || "Team created successfully");
      }
      setShowModal(false);
      loadTeams();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to save team");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      setModalLoading(true);
      const res = await deleteTeam(deletingId);
      setSuccess(res.message || "Team deleted successfully");
      setShowDeleteModal(false);
      loadTeams();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Failed to delete team");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  const hasActiveFilters = Boolean(
    search.trim() ||
      filterBranch ||
      filterDept !== ALL_OPTION ||
      filterStatus !== ALL_OPTION
  );

  const modalEmployeeRoles = extractUniqueEmployeeRoles(modalEmployees);
  const filteredModalEmployees = modalEmployees.filter((employee) =>
    matchesEmployeeSearchAndRole(employee, memberSearch, memberRoleFilter)
  );

  return (
    <div className="org-sub-section teams-section">
      {/* ── Section Header ── */}
      <div className="teams-section-header d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div>
          <h4 className="fw-bold mb-1 d-flex align-items-center gap-2">
            <FaUsers className="text-success" />
            Teams & Working Groups
          </h4>
          <p className="text-muted small mb-0">
            Organize functional units, cross-department squads, and project pods under branches.
          </p>
        </div>
        {canCreate && (
          <Button
            size="sm"
            className="d-flex align-items-center gap-1 shadow-sm teams-header-action"
            style={{ height: "36px", padding: "0 16px", fontSize: "13px" }}
            onClick={handleOpenCreate}
          >
            <FaPlus size={11} /> Add Team
          </Button>
        )}
      </div>

      {/* ── Alerts ── */}
      <FeedbackAlert variant="danger" dismissible onClose={() => setError("")} message={error} />
      <FeedbackAlert variant="success" dismissible onClose={() => setSuccess("")} message={success} />

      {/* ── Filters Toolbar ── */}
      <Card className="border-0 shadow-sm mb-3">
        <Card.Body className="p-2">
          <Row className="g-2 align-items-center">
            <Col md={lockedBranchId ? 4 : 3}>
              <SearchInput
                size="sm"
                iconClassName="text-muted"
                placeholder="Search team name or code..."
                value={search}
                onChange={handleSearchChange}
              />
            </Col>
            {!lockedBranchId && (
              <Col md={3}>
                <Form.Select
                  size="sm"
                  aria-label="Filter teams by branch"
                  value={filterBranch}
                  onChange={(e) => handleFilterBranchChange(e.target.value)}
                >
                  <option value="">All Branches</option>
                  {branches.map((branch) => (
                    <option key={branch._id} value={branch._id}>
                      {branch.branchName}
                    </option>
                  ))}
                </Form.Select>
              </Col>
            )}
            <Col md={lockedBranchId ? 4 : 3}>
              <Form.Select
                size="sm"
                aria-label="Filter teams by department"
                value={filterDept}
                onChange={(e) => {
                  setFilterDept(e.target.value);
                  setPage(1);
                }}
              >
                <option value={ALL_OPTION}>All Departments</option>
                {toolbarDepartments.map((department) => (
                  <option key={department._id} value={department._id}>
                    {department.departmentName}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={lockedBranchId ? 4 : 3}>
              <Form.Select
                size="sm"
                aria-label="Filter teams by status"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value={ALL_OPTION}>All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Form.Select>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* ── Teams Table ── */}
      <Card className="org-table-card">
        <DataTable
          hover
          className="org-table mb-0 align-middle teams-table"
          columns={[
            {
              key: "team",
              header: "Team & Code",
              headerClassName: "team-col-team",
              cellClassName: "team-col-team",
              render: (team) => (
                <div className="team-cell">
                  <div className="team-cell-primary">{team.teamName}</div>
                  <div className="team-cell-code">{team.teamCode || "—"}</div>
                </div>
              ),
            },
            {
              key: "branchDepartment",
              header: "Branch & Dept",
              headerClassName: "team-col-branch",
              cellClassName: "team-col-branch",
              render: (team) => (
                <div className="team-cell">
                  <div className="team-cell-line">
                    <FaCodeBranch className="team-cell-icon text-secondary" size={11} />
                    <span className="team-branch-pill">
                      {team.branchId
                        ? [team.branchId.branchName, team.branchId.branchCode]
                            .filter(Boolean)
                            .join(" · ")
                        : "All Branches"}
                    </span>
                  </div>
                  <div className="team-cell-line team-cell-muted">
                    <FaSitemap className="team-cell-icon text-success" size={11} />
                    <span>{team.departmentId?.departmentName || "Cross-Department"}</span>
                  </div>
                </div>
              ),
            },
            {
              key: "leadership",
              header: "Lead & Manager",
              headerClassName: "team-col-leadership",
              cellClassName: "team-col-leadership",
              render: (team) => (
                <div className="team-cell">
                  <div
                    className={`team-cell-line ${
                      team.teamLeadId ? "" : "team-cell-muted"
                    }`}
                  >
                    <FaUserTie className="team-cell-icon text-primary" size={11} />
                    <span>
                      {team.teamLeadId ? getEmployeeName(team.teamLeadId) : "Not assigned"}
                    </span>
                  </div>
                  <div className="team-cell-line team-cell-muted">
                    <FaUserTie className="team-cell-icon text-dark" size={11} />
                    <span>
                      {team.teamManagerId
                        ? getEmployeeName(team.teamManagerId)
                        : "Not assigned"}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              key: "membersStatus",
              header: "Members & Status",
              headerClassName: "team-col-members",
              cellClassName: "team-col-members",
              render: (team) => {
                const memberCount =
                  team.memberCount ?? (Array.isArray(team.members) ? team.members.length : 0);
                const isActive = team.status === "ACTIVE";
                return (
                  <div className="team-cell">
                    <div className="team-member-count">
                      <FaUsers size={11} />
                      <span>
                        {memberCount} {memberCount === 1 ? "Member" : "Members"}
                      </span>
                    </div>
                    <span
                      className={`team-status-pill ${
                        isActive ? "team-status-active" : "team-status-inactive"
                      }`}
                    >
                      <span className="team-status-dot" />
                      {isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                );
              },
            },
            {
              key: "actions",
              header: "Actions",
              headerClassName: "team-col-actions text-end",
              cellClassName: "team-col-actions text-end",
              render: (team) => (
                <div className="teams-row-actions">
                  {canUpdate && (
                    <Button
                      variant="link"
                      size="sm"
                      className="teams-action-btn teams-action-edit p-1"
                      title="Edit Team"
                      onClick={() => handleOpenEdit(team)}
                    >
                      <FaEdit />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="link"
                      size="sm"
                      className="teams-action-btn teams-action-delete p-1"
                      title="Delete Team"
                      onClick={() => {
                        setDeletingId(team._id);
                        setDeletingName(team.teamName);
                        setShowDeleteModal(true);
                      }}
                    >
                      <FaTrash />
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          rows={teams}
          rowKey={(team) => team._id}
          loading={loading}
          loadingComponent={
            <tr>
              <td colSpan={5} className="text-center py-5 text-muted">
                <Spinner animation="border" size="sm" variant="success" className="me-2" />
                Loading teams...
              </td>
            </tr>
          }
          emptyComponent={
            <EmptyState
              variant="table"
              colSpan={5}
              className="text-center py-5 text-muted"
              bodyClassName="p-3"
              icon={hasActiveFilters ? FaSitemap : FaUsers}
              title={
                hasActiveFilters
                  ? "No teams match your current filters."
                  : "No teams created yet."
              }
              description={
                hasActiveFilters
                  ? "Try a different branch, department, status, or search term."
                  : "Create your first team to start organizing employees under a branch."
              }
              titleAs="p"
              titleClassName="mb-2"
              actionLabel={
                hasActiveFilters ? "Reset Filters" : canCreate ? "Create Team" : undefined
              }
              onAction={hasActiveFilters ? handleResetFilters : handleOpenCreate}
              actionVariant="outline-success"
              actionClassName="teams-empty-action"
              actionIcon={hasActiveFilters ? undefined : <FaPlus className="me-1" />}
            />
          }
        />

        {/* Pagination & total count */}
        {!loading && totalRecords > 0 && (
          <PaginationBar
            size="sm"
            page={page}
            totalPages={totalPages}
            onPageChange={(nextPage) => setPage(nextPage)}
            info={`Showing ${(page - 1) * PAGE_SIZE + 1}-${Math.min(
              page * PAGE_SIZE,
              totalRecords
            )} of ${totalRecords} ${totalRecords === 1 ? "team" : "teams"}`}
            wrapperClassName="teams-table-footer"
            paginationClassName="mb-0"
          />
        )}
      </Card>

      {/* ── Create / Edit Modal ── */}
      <AppModal
        show={showModal}
        onClose={() => setShowModal(false)}
        size="md"
        title={editingTeam ? "Edit Team" : "Add New Team"}
        subtitle={
          editingTeam
            ? `Update team structure, leadership, and members for ${editingTeam.teamName}`
            : "Configure the squad, leadership, operational scope, and members"
        }
        icon={<FaUsers />}
        formId="team-modal-form"
        onSubmit={handleSubmit}
        footer={
          <>
            <button
              type="button"
              className="fm-modal-btn-cancel"
              onClick={() => setShowModal(false)}
              disabled={modalLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="team-modal-form"
              className="fm-modal-btn-submit"
              disabled={modalLoading}
            >
              {modalLoading ? (
                <>
                  <Spinner animation="border" size="sm" className="me-1" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <FaCheck size={12} />
                  <span>{editingTeam ? "Save Changes" : "Create Team"}</span>
                </>
              )}
            </button>
          </>
        }
      >
        <FeedbackAlert
              variant="danger"
              dismissible
              onClose={() => setModalError("")}
              message={modalError}
            />

            {lockedBranchId && (
              <div className="team-modal-notice">
                <div className="d-flex align-items-center gap-2">
                  <FaCodeBranch style={{ color: "var(--color-brand)" }} />
                  <div>
                    <strong className="text-dark small">Branch-Scoped Team:</strong>{" "}
                    <span className="small text-muted">
                      This squad is bound to{" "}
                      <strong>
                        {branches.find((branch) => branch._id === lockedBranchId)?.branchName ||
                          "Current Branch"}
                      </strong>
                      .
                    </span>
                  </div>
                </div>
                <span className="team-modal-lock-badge">LOCKED</span>
              </div>
            )}

            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="team-name">
                  <label className="team-modal-label" htmlFor="team-name">
                    Team Name <span className="text-danger">*</span>
                  </label>
                  <input
                    id="team-name"
                    type="text"
                    required
                    className="team-modal-input"
                    placeholder="e.g. Core Platform Team"
                    value={formData.teamName}
                    onChange={(e) => setFormData({ ...formData, teamName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="team-code">
                  <label className="team-modal-label" htmlFor="team-code">
                    Team Code <span className="text-muted extra-small">(auto-generated when blank)</span>
                  </label>
                  <input
                    id="team-code"
                    type="text"
                    className="team-modal-input font-monospace text-uppercase"
                    placeholder="Auto — e.g. CORE-PLAT"
                    value={formData.teamCode}
                    onChange={(e) =>
                      setFormData({ ...formData, teamCode: e.target.value.toUpperCase() })
                    }
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="team-branch">
                  <label className="team-modal-label" htmlFor="team-branch">
                    Branch{" "}
                    {lockedBranchId && <span className="badge bg-secondary ms-1">Locked</span>}
                  </label>
                  <select
                    id="team-branch"
                    className="team-modal-select"
                    value={formData.branchId}
                    disabled={Boolean(lockedBranchId)}
                    onChange={(e) => handleFormBranchChange(e.target.value)}
                  >
                    {!lockedBranchId && !isBranchScopedUser && (
                      <option value="">All Branches / Virtual</option>
                    )}
                    {branches.map((branch) => (
                      <option key={branch._id} value={branch._id}>
                        {branch.branchName} ({branch.branchCode})
                      </option>
                    ))}
                  </select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="team-department">
                  <label className="team-modal-label" htmlFor="team-department">
                    Department (Filtered by Branch)
                  </label>
                  <select
                    id="team-department"
                    className="team-modal-select"
                    value={formData.departmentId}
                    onChange={(e) =>
                      setFormData({ ...formData, departmentId: e.target.value })
                    }
                  >
                    <option value="">Cross-Department / None</option>
                    {modalDepartments.map((department) => (
                      <option key={department._id} value={department._id}>
                        {department.departmentName} ({department.departmentCode})
                      </option>
                    ))}
                  </select>
                  {!modalAuxLoading && modalDepartments.length === 0 && (
                    <div className="team-modal-empty-hint">
                      No departments are configured for this branch yet.
                    </div>
                  )}
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="team-lead">
                  <label className="team-modal-label" htmlFor="team-lead">
                    Team Lead (Filtered by Branch)
                  </label>
                  <select
                    id="team-lead"
                    className="team-modal-select"
                    value={formData.teamLeadId}
                    onChange={(e) => handleLeadChange(e.target.value)}
                  >
                    <option value="">Select Team Lead</option>
                    {modalEmployees.map((employee) => (
                      <option key={employee._id} value={employee._id}>
                        {formatEmployeeOptionLabel(employee)}
                      </option>
                    ))}
                  </select>
                  {!modalAuxLoading && modalEmployees.length === 0 && (
                    <div className="team-modal-empty-hint">
                      No employees are available in this branch yet.
                    </div>
                  )}
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="team-manager">
                  <label className="team-modal-label" htmlFor="team-manager">
                    Team Manager
                  </label>
                  <select
                    id="team-manager"
                    className="team-modal-select"
                    value={formData.teamManagerId}
                    onChange={(e) => handleManagerChange(e.target.value)}
                  >
                    <option value="">Select Team Manager</option>
                    {modalEmployees.map((employee) => (
                      <option key={employee._id} value={employee._id}>
                        {formatEmployeeOptionLabel(employee)}
                      </option>
                    ))}
                  </select>
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group controlId="team-members">
                  <label
                    id="team-members-label"
                    htmlFor="team-member-search"
                    className="team-modal-label"
                  >
                    Team Members
                    <span className="team-member-selected-count">
                      {memberIds.length} selected
                    </span>
                  </label>
                  <div className="team-member-search-controls">
                    <SearchInput
                      id="team-member-search"
                      size="sm"
                      placeholder="Search employees to add..."
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      wrapperClassName="team-member-search"
                    />
                    <select
                      className="team-modal-select team-member-role-filter"
                      aria-label="Filter team members by role"
                      value={memberRoleFilter}
                      onChange={(e) => setMemberRoleFilter(e.target.value)}
                    >
                      <option value="all">All Roles</option>
                      {modalEmployeeRoles.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div
                    className="team-member-picker"
                    role="group"
                    aria-labelledby="team-members-label"
                  >
                    {modalAuxLoading ? (
                      <div className="team-member-picker-state">
                        <Spinner animation="border" size="sm" variant="success" />
                        <span>Loading employees...</span>
                      </div>
                    ) : filteredModalEmployees.length === 0 ? (
                      <div className="team-member-picker-state">
                        {modalEmployees.length === 0
                          ? "No employees are available in this branch yet."
                          : "No employees match your search."}
                      </div>
                    ) : (
                      filteredModalEmployees.map((employee) => {
                        const employeeId = employee._id.toString();
                        const isSelected = memberIds.includes(employeeId);
                        const roleMeta = getEmployeeRoleMeta(employee);
                        return (
                          <label
                            key={employeeId}
                            className={`team-member-option ${
                              isSelected ? "team-member-option-selected" : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleMember(employeeId)}
                            />
                            <span className="team-member-option-copy">
                              <span className="team-member-option-name">
                                {getEmployeeName(employee)}
                              </span>
                              {(employee.designation || employee.department) && (
                                <span className="team-member-option-meta">
                                  {[employee.designation, employee.department].filter(Boolean).join(" · ")}
                                </span>
                              )}
                            </span>
                            {employee.employeeCode && (
                              <span className="team-member-option-code">
                                {employee.employeeCode}
                              </span>
                            )}
                            <span className={`employee-role-badge employee-role-badge--${roleMeta.tier}`}>
                              {roleMeta.label}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                  <div className="team-modal-empty-hint">
                    Team leads and managers are included automatically when selected.
                  </div>
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group controlId="team-description">
                  <label className="team-modal-label" htmlFor="team-description">
                    Description
                  </label>
                  <textarea
                    id="team-description"
                    rows={2}
                    className="team-modal-textarea"
                    placeholder="Team purpose and domain"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group controlId="team-status">
                  <label className="team-modal-label" htmlFor="team-status">
                    Status
                  </label>
                  <select
                    id="team-status"
                    className="team-modal-select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </Form.Group>
              </Col>
            </Row>
      </AppModal>

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={
          <>
            <FaTrash /> Delete Team
          </>
        }
        message={
          <>
            Are you sure you want to delete team <strong>{deletingName}</strong>?
            <p className="text-muted small mt-2">
              Team assignments for members will be cleared.
            </p>
          </>
        }
        onConfirm={handleDelete}
        loading={modalLoading}
      />
    </div>
  );
}

export default TeamsSection;
