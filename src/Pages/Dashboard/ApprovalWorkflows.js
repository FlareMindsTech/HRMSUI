import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import { Row, Col, Card, Nav, Tab, Form } from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  MdAccountTree,
  MdPendingActions,
  MdAddCircle,
  MdRefresh,
  MdLayers
} from 'react-icons/md';
import { LuArrowRight } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { selectAuthUser, selectIsSystemAdmin, useHasPermission } from '../../redux/slices/authSlice';
import DataTable from '../../Components/Common/DataTable';
import StatusBadge from '../../Components/Common/StatusBadge';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import {
  configureWorkflow,
  getWorkflows,
  getPendingApprovals,
  processApprovalAction
} from '../../services/approvalWorkflowService';
import { fetchAllRoles } from '../../services/rbacService';
import { fetchBranchesDropdown } from '../../services/organizationService';
import { useSocket } from '../../context/SocketContext';
import './ApprovalWorkflows.css';

const WORKFLOW_MODULES = [
  { value: 'LEAVE', label: 'Leave Requests' },
  { value: 'REIMBURSEMENT', label: 'Expense Reimbursements' },
  { value: 'RESIGNATION', label: 'Resignations & Separations' },
  { value: 'OFFBOARDING', label: 'Offboarding Clearances' },
];

const APPROVER_TYPE_OPTIONS = [
  { value: 'ROLE', label: 'Role-Based' },
  { value: 'REPORTING_MANAGER', label: 'Reporting Manager' },
];

const createLevel = (level, overrides = {}) => ({
  level,
  name: `Level ${level}`,
  approverType: 'ROLE',
  roleId: '',
  requiredRole: '',
  roleName: '',
  minimumPriority: 3,
  isMandatory: true,
  ...overrides,
});

const formatDateValue = (value) => {
  if (!value) return 'N/A';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'N/A' : parsed.toLocaleDateString();
};

const formatRoutingLabel = (request) => {
  const via = request?.resolvedVia;
  const manager = request?.routingManager;
  const managerName = manager
    ? `${manager.firstName || ''} ${manager.lastName || ''}`.trim() || manager.employeeCode || ''
    : '';
  if (via === 'BRANCH_HEAD') return 'Routed to branch head (no reporting manager)';
  if (via === 'HR_FALLBACK') return 'Routed to HR / approvers (no reporting manager)';
  if (via === 'OWNER_FALLBACK') return 'Routed to owner (no approver found)';
  if (via === 'MANAGER') {
    return managerName ? `Reporting manager: ${managerName}` : 'Routed to reporting manager';
  }
  const currentLevel = Array.isArray(request?.snapshotLevels)
    ? request.snapshotLevels.find((lvl) => lvl.level === request.currentLevel)
    : null;
  if (currentLevel?.approverType === 'REPORTING_MANAGER') return 'Reporting manager level';
  return '';
};

function ReferenceDetails({ request }) {
  const data = request?.referenceData;
  if (!data) {
    return <span className="text-muted extra-small">No document details</span>;
  }

  if (request.module === 'LEAVE') {
    return (
      <div className="extra-small">
        <div className="fw-semibold">{data.leaveTypeId?.name || data.leaveType || 'Leave'}</div>
        <div className="d-inline-flex align-items-center flex-wrap gap-1">
          <span>{formatDateValue(data.startDate)}</span>
          <LuArrowRight size={11} aria-hidden="true" />
          <span>{formatDateValue(data.endDate)} ({data.totalDays || 0} day(s))</span>
        </div>
        {data.reason && <div className="text-muted">{data.reason}</div>}
      </div>
    );
  }

  if (request.module === 'REIMBURSEMENT') {
    return (
      <div className="extra-small">
        <div className="fw-semibold">{data.category || 'Reimbursement'} · ₹{Number(data.amount || 0).toLocaleString('en-IN')}</div>
        <div>Expense date: {formatDateValue(data.expenseDate)}</div>
        {data.description && <div className="text-muted">{data.description}</div>}
      </div>
    );
  }

  if (request.module === 'RESIGNATION') {
    return (
      <div className="extra-small">
        <div className="fw-semibold">Last working day: {formatDateValue(data.requestedLastWorkingDate)}</div>
        {data.reason && <div className="text-muted">Reason: {data.reason}</div>}
      </div>
    );
  }

  if (request.module === 'OFFBOARDING') {
    const clearances = Array.isArray(data.clearances) ? data.clearances : [];
    const cleared = clearances.filter((c) => c.isCleared).length;
    return (
      <div className="extra-small">
        <div className="fw-semibold">{data.exitType || 'Offboarding'} · LWD {formatDateValue(data.lastWorkingDay)}</div>
        <div>Clearances: {cleared}/{clearances.length} completed</div>
      </div>
    );
  }

  return <span className="text-muted extra-small">No document details</span>;
}

function ApprovalWorkflows() {
  const { socket } = useSocket();
  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const hasPermission = useHasPermission();
  const userRole = currentUser?.roleCode || currentUser?.role?.roleCode || '';
  const isOwner =
    currentUser?.priority === 1 ||
    userRole === 'OWNER' ||
    isSystemAdmin;
  const assignedBranchIds = useMemo(() => ([
    ...(currentUser?.branchId ? [String(currentUser.branchId?._id || currentUser.branchId)] : []),
    ...(Array.isArray(currentUser?.assignedBranchIds)
      ? currentUser.assignedBranchIds.map((b) => String(b?._id || b))
      : []),
  ].filter(Boolean)), [currentUser?.branchId, currentUser?.assignedBranchIds]);
  // Backend gates: workflows/pending need approval.read, process-action needs
  // approval.process, configure requires owner/admin + approval.configure.
  const canRead = hasPermission('approval.read') || hasPermission('approval.process') || isSystemAdmin || ['OWNER', 'ADMIN', 'HR_MANAGER', 'HR', 'PROJECT_MANAGER'].includes(userRole);
  const canProcess = hasPermission('approval.process') || isSystemAdmin || ['OWNER', 'ADMIN', 'HR_MANAGER', 'HR'].includes(userRole);
  const canConfigure = isSystemAdmin || ['OWNER', 'ADMIN'].includes(userRole) || hasPermission('approval.configure');
  const isAdmin = canConfigure;

  const [activeTab, setActiveTab] = useState(isAdmin ? 'workflows' : 'pending-approvals');
  const [workflows, setWorkflows] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

  // Available branches: Owners see every branch, Branch Admins only their assigned branches.
  const availableBranches = useMemo(() => {
    if (isOwner) return branches;
    const allowed = new Set(assignedBranchIds);
    return branches.filter((b) => allowed.has(String(b?._id || b?.id)));
  }, [branches, assignedBranchIds, isOwner]);

  const defaultBranchId = useCallback(() => {
    if (isOwner) return '';
    return assignedBranchIds[0] || '';
  }, [isOwner, assignedBranchIds]);

  // Available roles for config
  const [roles, setRoles] = useState([]);

  // Configure Modal
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configForm, setConfigForm] = useState({
    module: 'LEAVE',
    branchId: '',
    title: '',
    description: '',
    allowSelfApproval: false,
    isActive: true,
    approvalLevels: [createLevel(1)],
  });

  // Action Modal
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionForm, setActionForm] = useState({
    action: 'APPROVED',
    comments: '',
  });

  const loadData = useCallback(async () => {
    // Route gates mirror the backend: workflows need approval.configure
    // (isAdmin), pending queue needs approval.read. Without read rights the
    // page shows an access note instead of firing a 403 fetch.
    if (!canRead && !isAdmin) {
      setAlert({ type: 'warning', message: 'You do not have approval queue access (requires approval.read).' });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (isAdmin) {
        const wfRes = await getWorkflows();
        setWorkflows(wfRes.data || []);
      }
      if (canRead) {
        const pendingRes = await getPendingApprovals();
        const pList = Array.isArray(pendingRes.data) ? pendingRes.data : pendingRes.data?.data || [];
        setPendingRequests(pList);
      }
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to load workflow data.' });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, canRead]);

  useEffect(() => {
    loadData();
    if (isAdmin) {
      fetchAllRoles()
        .then((res) => {
          const list = Array.isArray(res) ? res : res.data || [];
          setRoles(list);
        })
        .catch(() => {});
      fetchBranchesDropdown()
        .then((list) => {
          setBranches(Array.isArray(list) ? list : list?.data || []);
        })
        .catch(() => setBranches([]));
    }
  }, [loadData, isAdmin]);

  // Approvers receive `approval:updated` when a request enters or advances in
  // their queue; requesters receive it when a decision is recorded. Refresh
  // both lists live instead of relying on manual refresh.
  useEffect(() => {
    if (!socket) return undefined;
    const handleApprovalUpdated = () => {
      loadData();
    };
    socket.on('approval:updated', handleApprovalUpdated);
    return () => socket.off('approval:updated', handleApprovalUpdated);
  }, [socket, loadData]);

  const handleSaveWorkflow = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      setAlert({ type: 'warning', message: 'Workflow configuration requires admin authority.' });
      return;
    }
    if (!configForm.module || !configForm.title) {
      setAlert({ type: 'warning', message: 'Module and title are required.' });
      return;
    }
    if (!isOwner && !configForm.branchId) {
      setAlert({ type: 'warning', message: 'Select one of your assigned branches for this workflow.' });
      return;
    }

    const levels = configForm.approvalLevels || [];
    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      const stage = lvl.level || i + 1;
      const isReportingManager = lvl.approverType === 'REPORTING_MANAGER';
      const resolvedRoleId = lvl.requiredRole?._id || lvl.requiredRole || lvl.roleId || '';
      if (!isReportingManager && !resolvedRoleId) {
        setAlert({
          type: 'warning',
          message: `Select a role for level ${stage}, or switch that level to Reporting Manager.`,
        });
        return;
      }
      if (Number(lvl.minimumPriority) < 1 || Number(lvl.minimumPriority) > 10) {
        setAlert({
          type: 'warning',
          message: `Minimum priority for level ${stage} must be between 1 and 10.`,
        });
        return;
      }
    }

    try {
      const sanitizedLevels = levels.map((lvl, index) => {
        const lvlNum = lvl.level || index + 1;
        const isReportingManager = lvl.approverType === 'REPORTING_MANAGER';
        const resolvedRoleId = lvl.requiredRole?._id || lvl.requiredRole || lvl.roleId || '';
        const matchedRole = roles.find((r) => String(r._id || r.id) === String(resolvedRoleId));
        const roleTitle = lvl.roleName || matchedRole?.roleName || matchedRole?.name || '';
        const rolePriority = isReportingManager
          ? 4
          : matchedRole?.priority !== undefined
          ? Number(matchedRole.priority)
          : 3;
        let minPriority = Number(lvl.minimumPriority) || rolePriority;
        if (!isReportingManager && resolvedRoleId && minPriority < rolePriority) {
          minPriority = rolePriority;
        }
        return {
          level: lvlNum,
          name: lvl.name || (isReportingManager ? 'Reporting Manager Approval' : roleTitle) || `Level ${lvlNum}`,
          approverType: isReportingManager ? 'REPORTING_MANAGER' : 'ROLE',
          roleId: isReportingManager ? undefined : resolvedRoleId || undefined,
          requiredRole: isReportingManager ? null : resolvedRoleId || undefined,
          roleName: isReportingManager ? 'Reporting Manager' : (roleTitle || `Level ${lvlNum} Authority`),
          minimumPriority: minPriority,
          isMandatory: lvl.isMandatory !== undefined ? Boolean(lvl.isMandatory) : true,
        };
      });

      const payload = {
        ...configForm,
        branchId: configForm.branchId || null,
        approvalLevels: sanitizedLevels,
      };

      await configureWorkflow(payload);
      setAlert({ type: 'success', message: 'Workflow configuration saved successfully.' });
      setShowConfigModal(false);
      loadData();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to configure workflow.' });
    }
  };

  const handleProcessAction = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;
    if (!canProcess) {
      setAlert({ type: 'warning', message: 'Processing approvals requires approval.process authority.' });
      return;
    }
    try {
      await processApprovalAction({
        requestId: selectedRequest._id,
        action: actionForm.action,
        comments: actionForm.comments,
      });
      setAlert({ type: 'success', message: `Approval request processed: ${actionForm.action}` });
      setShowActionModal(false);
      setSelectedRequest(null);
      loadData();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to process approval action.' });
    }
  };

  const addLevel = () => {
    setConfigForm((prev) => {
      const nextLvl = (prev.approvalLevels?.length || 0) + 1;
      return {
        ...prev,
        approvalLevels: [
          ...(prev.approvalLevels || []),
          createLevel(nextLvl),
        ],
      };
    });
  };

  const removeLevel = (index) => {
    if (configForm.approvalLevels.length <= 1) return;
    setConfigForm((prev) => ({
      ...prev,
      approvalLevels: prev.approvalLevels
        .filter((_, i) => i !== index)
        .map((lvl, idx) => ({
          ...lvl,
          level: idx + 1,
          name: lvl.name || `Level ${idx + 1}`,
        })),
    }));
  };

  const workflowColumns = [
    {
      key: 'module',
      header: 'Module',
      render: (row) => <span className="workflow-module-badge">{row.module}</span>,
    },
    {
      key: 'branch',
      header: 'Branch',
      render: (row) => {
        const branchObj = typeof row.branchId === 'object' && row.branchId !== null ? row.branchId : null;
        if (!row.branchId) {
          return <span className="badge bg-secondary">All Branches (Org Default)</span>;
        }
        return (
          <span className="badge bg-light text-dark border">
            {branchObj?.branchName || branchObj?.branchCode || 'Assigned Branch'}
          </span>
        );
      },
    },
    {
      key: 'title',
      header: 'Workflow Name',
      render: (row) => (
        <div>
          <div className="fw-semibold">{row.title}</div>
          <small className="text-muted">{row.description || 'Standard approval sequence'}</small>
        </div>
      ),
    },
    {
      key: 'levels',
      header: 'Approval Hierarchy',
      render: (row) => (
        <div>
          {row.approvalLevels?.map((l) => {
            const isReportingManager = l.approverType === 'REPORTING_MANAGER';
            const roleObj = typeof l.requiredRole === 'object' && l.requiredRole !== null ? l.requiredRole : null;
            const roleIdStr = roleObj?._id || l.requiredRole || l.roleId;
            const matchedRole = roleObj || roles.find((r) => String(r._id || r.id) === String(roleIdStr));
            const displayRole = isReportingManager
              ? 'Reporting Manager'
              : roleObj?.roleName || matchedRole?.roleName || l.roleName || (l.minimumPriority ? `Priority ≤ ${l.minimumPriority}` : '');
            return (
              <span key={l.level} className="badge bg-light text-dark border me-1">
                L{l.level}: {displayRole} (P≤{l.minimumPriority})
              </span>
            );
          })}
        </div>
      ),
    },
    {
      key: 'selfApproval',
      header: 'Self-Approval',
      render: (row) => (row.allowSelfApproval ? <span className="text-success">Allowed</span> : <span className="text-muted">Prohibited</span>),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => {
        const isOrgDefault = !row.branchId;
        if (isOrgDefault && !isOwner) {
          return <span className="text-muted extra-small">Owner-managed</span>;
        }
        return (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setConfigForm({
              module: row.module,
              branchId: row.branchId?._id
                ? String(row.branchId._id)
                : row.branchId
                ? String(row.branchId)
                : '',
              title: row.title,
              description: row.description || '',
              allowSelfApproval: Boolean(row.allowSelfApproval),
              isActive: row.isActive !== undefined ? row.isActive : true,
              approvalLevels: row.approvalLevels?.length
                ? row.approvalLevels.map((lvl, idx) => {
                    const resolvedRoleId = lvl.requiredRole?._id
                      ? String(lvl.requiredRole._id)
                      : lvl.requiredRole
                      ? String(lvl.requiredRole)
                      : lvl.roleId || '';
                    const matchedRole = roles.find((r) => String(r._id || r.id) === resolvedRoleId);
                    const roleTitle = lvl.requiredRole?.roleName || matchedRole?.roleName || lvl.roleName || '';
                    const fallbackPriority = matchedRole?.priority ?? 3;
                    return {
                      ...lvl,
                      level: lvl.level || idx + 1,
                      name: lvl.name || roleTitle || `Level ${lvl.level || idx + 1}`,
                      approverType: lvl.approverType === 'REPORTING_MANAGER' ? 'REPORTING_MANAGER' : 'ROLE',
                      roleId: resolvedRoleId,
                      requiredRole: resolvedRoleId,
                      roleName: roleTitle,
                      minimumPriority: lvl.minimumPriority ?? fallbackPriority,
                      isMandatory: lvl.isMandatory !== undefined ? lvl.isMandatory : true,
                    };
                  })
                : [createLevel(1)],
            });
            setShowConfigModal(true);
          }}
        >
          Edit
        </Button>
        );
      },
    },
  ];

  const pendingColumns = [
    {
      key: 'module',
      header: 'Module',
      render: (row) => <span className="workflow-module-badge">{row.module}</span>,
    },
    {
      key: 'requester',
      header: 'Requester',
      render: (row) => (
        <div>
          <div className="fw-semibold">
            {row.requester?.firstName ? `${row.requester.firstName} ${row.requester.lastName || ''}` : 'N/A'}
          </div>
          <small className="text-muted">{row.requester?.employeeCode || row.requester?.email || ''}</small>
        </div>
      ),
    },
    {
      key: 'reference',
      header: 'Request Details',
      render: (row) => <ReferenceDetails request={row} />,
    },
    {
      key: 'currentLevel',
      header: 'Pending Level',
      render: (row) => {
        const routingLabel = formatRoutingLabel(row);
        return (
          <div>
            <span className="badge bg-info text-white">Level {row.currentLevel}</span>
            {routingLabel && (
              <div className="extra-small text-muted mt-1">{routingLabel}</div>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'submittedAt',
      header: 'Date',
      render: (row) => (row.createdAt ? new Date(row.createdAt).toLocaleDateString() : 'N/A'),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        canProcess ? (
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              setSelectedRequest(row);
              setActionForm({ action: 'APPROVED', comments: '' });
              setShowActionModal(true);
            }}
          >
            Review & Decide
          </Button>
        ) : (
          <span className="text-muted extra-small">No authority</span>
        )
      ),
    },
  ];

  return (
    <PageShell className="approval-workflows-page-shell">
        <PageHeader
        title="Approval Workflows & Authorities"
        subtitle="Configure multi-level approval hierarchies and process pending authority requests."
        actions={
          <div className="d-flex gap-2">
            <Button variant="outline" onClick={loadData} className="d-flex align-items-center gap-1">
              <MdRefresh /> Refresh
            </Button>
            {isAdmin && (
              <Button
                variant="primary"
                onClick={() => {
                  setConfigForm({
                    module: 'LEAVE',
                    branchId: defaultBranchId(),
                    title: '',
                    description: '',
                    allowSelfApproval: false,
                    isActive: true,
                    approvalLevels: [createLevel(1)],
                  });
                  setShowConfigModal(true);
                }}
                className="d-flex align-items-center gap-1"
              >
                <MdAddCircle /> Configure Workflow
              </Button>
            )}
          </div>
        }
      />

        {alert && <FeedbackAlert variant={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

        <Card className="approval-workflows-card">
          <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
            <Nav variant="tabs" className="lifecycle-nav-tabs mb-3">
              <Nav.Item>
                <Nav.Link eventKey="pending-approvals">
                  <MdPendingActions className="me-1" /> Pending Approvals ({pendingRequests.length})
                </Nav.Link>
              </Nav.Item>
              {isAdmin && (
                <Nav.Item>
                  <Nav.Link eventKey="workflows">
                    <MdAccountTree className="me-1" /> Configured Workflows ({workflows.length})
                  </Nav.Link>
                </Nav.Item>
              )}
            </Nav>

            <Tab.Content>
              <Tab.Pane eventKey="pending-approvals">
                <DataTable
                  columns={pendingColumns}
                  rows={pendingRequests}
                  loading={loading}
                  loadingComponent={<LoadingSpinner variant="table" />}
                  emptyComponent={<EmptyState message="No pending approval requests requiring your decision." variant="table" />}
                  className="align-middle"
                />
              </Tab.Pane>

              {isAdmin && (
                <Tab.Pane eventKey="workflows">
                  <DataTable
                    columns={workflowColumns}
                    rows={workflows}
                    loading={loading}
                    loadingComponent={<LoadingSpinner variant="table" />}
                    emptyComponent={<EmptyState message="No approval workflows configured yet." variant="table" />}
                    className="align-middle"
                  />
                </Tab.Pane>
              )}
            </Tab.Content>
          </Tab.Container>
        </Card>

        {/* Configure Workflow Modal */}
        <Modal show={showConfigModal} onHide={() => setShowConfigModal(false)} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>Configure Approval Workflow</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleSaveWorkflow}>
            <Modal.Body>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Target Module <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      value={configForm.module}
                      onChange={(e) => setConfigForm({ ...configForm, module: e.target.value })}
                    >
                      {WORKFLOW_MODULES.map((m) => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Workflow Title <span className="text-danger">*</span></Form.Label>
                    <Form.Control
                      type="text"
                      required
                      placeholder="e.g. Standard Leave Approval"
                      value={configForm.title}
                      onChange={(e) => setConfigForm({ ...configForm, title: e.target.value })}
                    />
                  </Form.Group>
                </Col>
              </Row>

              <Form.Group className="mb-3">
                <Form.Label>Branch Scope <span className="text-danger">*</span></Form.Label>
                <Form.Select
                  value={configForm.branchId || ''}
                  onChange={(e) => setConfigForm({ ...configForm, branchId: e.target.value })}
                >
                  {isOwner && <option value="">All Branches (Organization Default)</option>}
                  {!isOwner && !configForm.branchId && <option value="">Select your branch...</option>}
                  {availableBranches.map((b) => (
                    <option key={b._id || b.id} value={b._id || b.id}>
                      {b.branchName || b.name || b.branchCode || 'Branch'}
                    </option>
                  ))}
                </Form.Select>
                <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {isOwner
                    ? 'Organization-default workflows apply to every branch without an override.'
                    : 'Branch admins can only configure workflows for their assigned branches.'}
                </small>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. Requires Manager sign-off followed by HR authorization"
                  value={configForm.description}
                  onChange={(e) => setConfigForm({ ...configForm, description: e.target.value })}
                />
              </Form.Group>

              <div className="d-flex justify-content-between align-items-center mb-2 mt-4">
                <h6 className="mb-0 fw-bold"><MdLayers className="me-1" /> Sequential Approval Levels</h6>
                <Button size="sm" variant="outline" onClick={addLevel}>
                  + Add Next Level
                </Button>
              </div>

              {configForm.approvalLevels.map((lvl, index) => {
                const isReportingManager = lvl.approverType === 'REPORTING_MANAGER';
                return (
                <div key={index} className="workflow-level-item">
                  <Row className="align-items-center g-2">
                    <Col md={2}>
                      <strong>Level {lvl.level}</strong>
                    </Col>
                    <Col md={3}>
                      <Form.Select
                        value={isReportingManager ? 'REPORTING_MANAGER' : 'ROLE'}
                        onChange={(e) => {
                          const updated = [...configForm.approvalLevels];
                          const nextType = e.target.value;
                          updated[index] = {
                            ...updated[index],
                            approverType: nextType,
                            minimumPriority:
                              nextType === 'REPORTING_MANAGER'
                                ? Number(updated[index].minimumPriority) || 4
                                : Number(updated[index].minimumPriority) || 3,
                          };
                          setConfigForm({ ...configForm, approvalLevels: updated });
                        }}
                      >
                        {APPROVER_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </Form.Select>
                    </Col>
                    <Col md={4}>
                      {isReportingManager ? (
                        <Form.Control
                          value="Requester's Reporting Manager (fallback: branch head, then approvers, then owner)"
                          disabled
                          readOnly
                        />
                      ) : (
                        <Form.Select
                          value={lvl.roleId || (lvl.requiredRole?._id ? String(lvl.requiredRole._id) : (lvl.requiredRole ? String(lvl.requiredRole) : ''))}
                          onChange={(e) => {
                            const selectedVal = e.target.value;
                            const selected = roles.find((r) => String(r._id || r.id) === String(selectedVal));
                            const updated = [...configForm.approvalLevels];
                            const roleTitle = selected?.roleName || selected?.name || '';
                            const rolePriority = selected?.priority !== undefined ? Number(selected.priority) : (updated[index].minimumPriority ?? 3);
                            updated[index] = {
                              ...updated[index],
                              roleId: selectedVal,
                              requiredRole: selectedVal,
                              roleName: roleTitle || 'Authority Role',
                              name: roleTitle || updated[index].name || `Level ${updated[index].level || index + 1}`,
                              minimumPriority: rolePriority,
                            };
                            setConfigForm({ ...configForm, approvalLevels: updated });
                          }}
                        >
                          <option value="">Select Role / Authority...</option>
                          {roles.map((r) => (
                            <option key={r._id || r.id} value={r._id || r.id}>
                              {r.roleName || r.name} (Priority: {r.priority ?? 'N/A'})
                            </option>
                          ))}
                        </Form.Select>
                      )}
                    </Col>
                    <Col md={3}>
                      <div className="d-flex gap-2 align-items-center">
                        <Form.Control
                          type="number"
                          min="1"
                          max="10"
                          placeholder="Min Priority"
                          value={lvl.minimumPriority}
                          onChange={(e) => {
                            const updated = [...configForm.approvalLevels];
                            updated[index] = { ...updated[index], minimumPriority: Number(e.target.value) };
                            setConfigForm({ ...configForm, approvalLevels: updated });
                          }}
                        />
                        {configForm.approvalLevels.length > 1 && (
                          <Button size="sm" variant="danger" onClick={() => removeLevel(index)}>
                            Remove
                          </Button>
                        )}
                      </div>
                      <small className="text-muted" style={{ fontSize: '0.75rem' }}>Max priority allowed</small>
                    </Col>
                  </Row>
                </div>
                );
              })}

              <Row className="mt-3">
                <Col md={6}>
                  <Form.Check
                    type="checkbox"
                    label="Allow Self-Approval (legacy setting; self-approval is always blocked)"
                    checked={configForm.allowSelfApproval}
                    disabled
                    onChange={(e) => setConfigForm({ ...configForm, allowSelfApproval: e.target.checked })}
                  />
                </Col>
                <Col md={6}>
                  <Form.Check
                    type="checkbox"
                    label="Workflow Active"
                    checked={configForm.isActive}
                    onChange={(e) => setConfigForm({ ...configForm, isActive: e.target.checked })}
                  />
                </Col>
              </Row>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline" onClick={() => setShowConfigModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Save Workflow Configuration
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Process Action Modal */}
        <Modal show={showActionModal} onHide={() => setShowActionModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Process Approval Request</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleProcessAction}>
            <Modal.Body>
              <div className="mb-3">
                <p className="mb-1"><strong>Module:</strong> {selectedRequest?.module}</p>
                <p className="mb-1"><strong>Requester:</strong> {selectedRequest?.requester?.firstName} {selectedRequest?.requester?.lastName}</p>
                <p className="mb-1"><strong>Current Level:</strong> Level {selectedRequest?.currentLevel}</p>
                {formatRoutingLabel(selectedRequest) && (
                  <p className="mb-1"><strong>Routing:</strong> {formatRoutingLabel(selectedRequest)}</p>
                )}
              </div>

              <Form.Group className="mb-3">
                <Form.Label>Decision <span className="text-danger">*</span></Form.Label>
                <Form.Select
                  value={actionForm.action}
                  onChange={(e) => setActionForm({ ...actionForm, action: e.target.value })}
                >
                  <option value="APPROVED">APPROVE (Advance to next level / Finalize)</option>
                  <option value="REJECTED">REJECT (Decline request)</option>
                  <option value="CANCELLED">CANCEL (Cancel processing)</option>
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Decision Remarks / Comments</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Add notes explaining this decision..."
                  value={actionForm.comments}
                  onChange={(e) => setActionForm({ ...actionForm, comments: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline" onClick={() => setShowActionModal(false)}>
                Cancel
              </Button>
              <Button
                variant={actionForm.action === 'APPROVED' ? 'success' : 'danger'}
                type="submit"
              >
                Submit Decision
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
    </PageShell>
  );
}

export default ApprovalWorkflows;
