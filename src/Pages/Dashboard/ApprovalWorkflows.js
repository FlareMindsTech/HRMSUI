import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import {
  Alert,
  Row,
  Col,
  Card,
  Nav,
  Tab,
  Form,
  OverlayTrigger,
  Tooltip,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  MdAccountTree,
  MdPendingActions,
  MdAddCircle,
  MdRefresh,
  MdLayers,
  MdWarningAmber,
  MdChevronRight,
} from 'react-icons/md';
import { LuArrowRight } from 'react-icons/lu';
import { FaQuestionCircle } from 'react-icons/fa';
import { useSelector } from 'react-redux';
import { selectAuthUser, useHasPermission } from '../../redux/slices/authSlice';
import DataTable from '../../Components/Common/DataTable';
import StatusBadge from '../../Components/Common/StatusBadge';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import EmptyState from '../../Components/Common/EmptyState';
import { toastAlert } from '../../Components/Common/StateToast';
import {
  configureWorkflow,
  getWorkflows,
  getPendingApprovals,
  processApprovalAction,
  getWorkflowPreviewEmployees,
  previewWorkflowForEmployee,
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
  name: `Step ${level}`,
  approverType: 'ROLE',
  roleId: '',
  requiredRole: '',
  roleName: '',
  minimumPriority: 4,
  isMandatory: true,
  ...overrides,
});

const formatDateValue = (value) => {
  if (!value) return 'N/A';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'N/A'
    : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const titleCaseLabel = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const toDateInputValue = (value) => {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}-${String(parsed.getUTCDate()).padStart(2, '0')}`;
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
  if (currentLevel?.approverType === 'REPORTING_MANAGER') return 'Reporting manager step';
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
        <div className="fw-semibold">{data.category ? titleCaseLabel(data.category) : 'Reimbursement'} · ₹{Number(data.amount || 0).toLocaleString('en-IN')}</div>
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

function ApprovalWorkflows({ inboxMode = false, moduleFilter = null, inboxTitle = null, inboxSubtitle = null }) {
  const { socket } = useSocket();
  const currentUser = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const isOwner =
    currentUser?.isOwner === true ||
    currentUser?.isPlatformAdmin === true ||
    currentUser?.scope === 'PLATFORM';
  const assignedBranchIds = useMemo(() => ([
    ...(currentUser?.branchId ? [String(currentUser.branchId?._id || currentUser.branchId)] : []),
    ...(Array.isArray(currentUser?.assignedBranchIds)
      ? currentUser.assignedBranchIds.map((b) => String(b?._id || b))
      : []),
  ].filter(Boolean)), [currentUser?.branchId, currentUser?.assignedBranchIds]);
  const canRead = isOwner || [
    'approval.read',
    'approval.process',
    'leave.read.team',
    'leave.read.all',
    'leave.approve',
    'leave.reject',
  ].some(hasPermission);
  const canProcess = isOwner || [
    'approval.process',
    'leave.approve',
    'leave.reject',
  ].some(hasPermission);
  // The "My Approvals" inbox only shows requests routed to this person.
  const canConfigure = !inboxMode && (isOwner || hasPermission('approval.configure'));

  const [activeTab, setActiveTab] = useState(canConfigure ? 'workflows' : 'pending-approvals');
  const [workflows, setWorkflows] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);
  useEffect(() => {
    if (alert) {
      toastAlert(alert);
      setAlert(null);
    }
  }, [alert]);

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
  const [previewEmployees, setPreviewEmployees] = useState([]);
  const [selectedPreviewEmployeeId, setSelectedPreviewEmployeeId] = useState('');
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Configure Modal
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [configForm, setConfigForm] = useState({
    module: 'LEAVE',
    branchId: '',
    title: '',
    description: '',
    allowSelfApproval: false,
    isActive: true,
    workflowId: null,
    approvalLevels: [createLevel(1, {
      name: 'Reporting Manager Approval',
      approverType: 'REPORTING_MANAGER',
    })],
  });

  // Action Modal
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionForm, setActionForm] = useState({
    action: 'APPROVED',
    comments: '',
    finalLastWorkingDate: '',
  });

  const loadData = useCallback(async () => {
    // Workflow configuration and the pending queue use separate permissions.
    // Without either permission the
    // page shows an access note instead of firing a 403 fetch.
    if (!canRead && !canConfigure) {
      setAlert({ type: 'warning', message: 'You do not have approval queue or workflow configuration access.' });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (canConfigure) {
        const wfRes = await getWorkflows();
        setWorkflows(wfRes.data || []);
      }
      if (canRead) {
        const pendingRes = await getPendingApprovals();
        const pList = Array.isArray(pendingRes.data) ? pendingRes.data : pendingRes.data?.data || [];
        setPendingRequests(
          moduleFilter
            ? pList.filter((r) => String(r?.module || '').toUpperCase() === moduleFilter)
            : pList
        );
      }
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to load workflow data.' });
    } finally {
      setLoading(false);
    }
  }, [canConfigure, canRead, moduleFilter]);

  useEffect(() => {
    loadData();
    if (canConfigure) {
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
  }, [loadData, canConfigure]);

  useEffect(() => {
    if (!showConfigModal || !canConfigure) return undefined;
    let active = true;
    const params = configForm.branchId ? { branchId: configForm.branchId } : {};
    getWorkflowPreviewEmployees(params)
      .then((response) => {
        if (active) {
          setPreviewEmployees(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((error) => {
        if (active) {
          setPreviewEmployees([]);
          setPreviewError(error.message || 'Failed to load employees for preview.');
        }
      });
    return () => {
      active = false;
    };
  }, [showConfigModal, canConfigure, configForm.branchId]);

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
    if (!canConfigure) {
      setAlert({ type: 'warning', message: 'Workflow configuration requires approval.configure.' });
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
          message: `Select a role for step ${stage}, or switch that step to Reporting Manager.`,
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
        return {
          level: lvlNum,
          name: lvl.name || (isReportingManager ? 'Reporting Manager Approval' : roleTitle) || `Step ${lvlNum}`,
          approverType: isReportingManager ? 'REPORTING_MANAGER' : 'ROLE',
          roleId: isReportingManager ? undefined : resolvedRoleId || undefined,
          requiredRole: isReportingManager ? null : resolvedRoleId || undefined,
          roleName: isReportingManager ? 'Reporting Manager' : (roleTitle || `Step ${lvlNum} Role`),
          minimumPriority: Number(lvl.minimumPriority) || 4,
          isMandatory: lvl.isMandatory !== undefined ? Boolean(lvl.isMandatory) : true,
        };
      });

      const payload = {
        ...configForm,
        _id: configForm.workflowId || undefined,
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
      setAlert({ type: 'warning', message: 'Processing approvals requires the module approval permission.' });
      return;
    }
    try {
      await processApprovalAction({
        requestId: selectedRequest._id,
        action: actionForm.action,
        comments: actionForm.comments,
        ...(selectedRequest?.module === 'RESIGNATION' && actionForm.action === 'APPROVED'
          ? { finalLastWorkingDate: actionForm.finalLastWorkingDate || undefined }
          : {}),
      });
      setAlert({ type: 'success', message: `Approval request processed: ${actionForm.action}` });
      setShowActionModal(false);
      setSelectedRequest(null);
      loadData();
      window.dispatchEvent(new Event('teamhub:approvals-updated'));
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to process approval action.' });
    }
  };

  const isResignationApproval =
    selectedRequest?.module === 'RESIGNATION' && actionForm.action === 'APPROVED';
  const requestedLwdKey = toDateInputValue(selectedRequest?.referenceData?.requestedLastWorkingDate);
  const isShortNotice = Boolean(
    selectedRequest?.referenceData?.shortNotice ||
    (requestedLwdKey && actionForm.finalLastWorkingDate && actionForm.finalLastWorkingDate < requestedLwdKey)
  );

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
          name: lvl.name || `Step ${idx + 1}`,
        })),
    }));
  };

  const handlePreviewEmployee = async () => {
    if (!configForm.workflowId) {
      setPreviewError('Save this workflow before testing its approvers.');
      return;
    }
    if (!selectedPreviewEmployeeId) {
      setPreviewError('Select an employee to preview the approvers.');
      return;
    }
    setPreviewLoading(true);
    setPreviewError('');
    try {
      const response = await previewWorkflowForEmployee(
        configForm.workflowId,
        selectedPreviewEmployeeId,
      );
      setPreviewResult(response.data || null);
    } catch (error) {
      setPreviewError(error.message || 'Failed to preview workflow approvers.');
      setPreviewResult(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const workflowPreviewSentence = useMemo(() => {
    const requestLabel = {
      LEAVE: 'Leave request',
      REIMBURSEMENT: 'Reimbursement request',
      RESIGNATION: 'Resignation request',
      OFFBOARDING: 'Offboarding request',
    }[configForm.module] || 'Request';
    const stepDescriptions = (configForm.approvalLevels || []).map((level, index) => {
      const step = level.level || index + 1;
      if (level.approverType === 'REPORTING_MANAGER') {
        return `Step ${step}: their reporting manager (if none: branch head, then anyone with the module's approval permission, then Owner)`;
      }
      const role = roles.find((item) =>
        String(item._id || item.id) === String(level.roleId || level.requiredRole || '')
      );
      const roleName = role?.roleName || role?.name || level.roleName || 'the chosen role';
      return `Step ${step}: ${roleName} members with the module's approval permission`;
    });
    return `${requestLabel} from an employee -> ${stepDescriptions.join(' -> ')}`;
  }, [configForm.approvalLevels, configForm.module, roles]);

  const workflowColumns = [
    {
      key: 'module',
      header: 'Request type',
      render: (row) => {
        const label = String(row.module || '')
          .toLowerCase()
          .replace(/_/g, ' ')
          .replace(/^./, (c) => c.toUpperCase());
        const autoDesc = /^Configurable reporting-manager approval workflow/i.test(row.description || '');
        return (
          <div className="workflow-type-cell">
            <div className="workflow-type-name">{label}</div>
            {row.description && !autoDesc && (
              <div className="workflow-type-desc">{row.description}</div>
            )}
          </div>
        );
      },
    },
    {
      key: 'branch',
      header: 'Applies to',
      render: (row) => {
        const branchObj = typeof row.branchId === 'object' && row.branchId !== null ? row.branchId : null;
        if (!row.branchId) {
          return <span className="workflow-scope-chip">All branches</span>;
        }
        return (
          <span className="workflow-scope-chip is-branch">
            {branchObj?.branchName || branchObj?.branchCode || 'One branch'}
          </span>
        );
      },
    },
    {
      key: 'levels',
      header: 'Who approves (in order)',
      render: (row) => (
        <div className="workflow-steps-chain">
          {row.approvalLevels?.map((l, idx) => {
            const isReportingManager = l.approverType === 'REPORTING_MANAGER';
            const roleObj = typeof l.requiredRole === 'object' && l.requiredRole !== null ? l.requiredRole : null;
            const roleIdStr = roleObj?._id || l.requiredRole || l.roleId;
            const matchedRole = roleObj || roles.find((r) => String(r._id || r.id) === String(roleIdStr));
            const displayRole = isReportingManager
              ? 'Reporting Manager'
              : roleObj?.roleName || matchedRole?.roleName || l.roleName || 'Selected role';
            return (
              <React.Fragment key={l.level}>
                {idx > 0 && <MdChevronRight className="workflow-steps-arrow" />}
                <span className="workflow-step-chip">
                  <span className="workflow-step-num">{l.level}</span>
                  {displayRole}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      ),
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
              workflowId: row._id,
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
                    return {
                      ...lvl,
                      level: lvl.level || idx + 1,
                      name: lvl.name || roleTitle || `Step ${lvl.level || idx + 1}`,
                      approverType: lvl.approverType === 'REPORTING_MANAGER' ? 'REPORTING_MANAGER' : 'ROLE',
                      roleId: resolvedRoleId,
                      requiredRole: resolvedRoleId,
                      roleName: roleTitle,
                      minimumPriority: lvl.minimumPriority ?? 4,
                      isMandatory: lvl.isMandatory !== undefined ? lvl.isMandatory : true,
                    };
                  })
                : [createLevel(1, { approverType: 'REPORTING_MANAGER' })],
            });
            setSelectedPreviewEmployeeId('');
            setPreviewResult(null);
            setPreviewError('');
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
      render: (row) => <span className="workflow-module-badge">{titleCaseLabel(row.module)}</span>,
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
      header: 'Pending Step',
      render: (row) => {
        const routingLabel = formatRoutingLabel(row);
        return (
          <div>
            <span className="workflow-step-chip">Step {row.currentLevel}</span>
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
      render: (row) => formatDateValue(row.createdAt),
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
              setActionForm({
                action: 'APPROVED',
                comments: '',
                finalLastWorkingDate: row.module === 'RESIGNATION'
                  ? toDateInputValue(row.referenceData?.requestedLastWorkingDate)
                  : '',
              });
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
        title={inboxMode ? inboxTitle || 'My Approvals' : "Approval Workflows"}
        subtitle={inboxMode
          ? inboxSubtitle || 'Requests from your team that are waiting for your decision.'
          : 'Decide who approves each request (leave, reimbursement and more) and in what order. Requests waiting for you are in Pending Approvals.'}
        actions={
          <div className="d-flex gap-2">
            <Button variant="outline" onClick={loadData} className="d-flex align-items-center gap-1">
              <MdRefresh /> Refresh
            </Button>
            {canConfigure && (
              <Button
                variant="primary"
                onClick={() => {
                  setConfigForm({
                    workflowId: null,
                    module: 'LEAVE',
                    branchId: defaultBranchId(),
                    title: '',
                    description: '',
                    allowSelfApproval: false,
                    isActive: true,
                    approvalLevels: [createLevel(1, {
                      name: 'Reporting Manager Approval',
                      approverType: 'REPORTING_MANAGER',
                    })],
                  });
                  setSelectedPreviewEmployeeId('');
                  setPreviewResult(null);
                  setPreviewError('');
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


        <Card className="approval-workflows-card">
          <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
            <Nav variant="tabs" className="lifecycle-nav-tabs mb-3">
              <Nav.Item>
                <Nav.Link eventKey="pending-approvals">
                  <MdPendingActions className="me-1" /> Pending Approvals ({pendingRequests.length})
                </Nav.Link>
              </Nav.Item>
              {canConfigure && (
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

              {canConfigure && (
                <Tab.Pane eventKey="workflows">
                  {!loading && workflows.length === 0 && (
                    <Alert variant="info">
                      Default: Step 1 = reporting manager (with fallback).
                    </Alert>
                  )}
                  <DataTable
                    columns={workflowColumns}
                    rows={workflows}
                    loading={loading}
                    loadingComponent={<LoadingSpinner variant="table" />}
                    emptyComponent={<EmptyState message="No custom approval workflows configured yet." variant="table" />}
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
                  onChange={(e) => {
                    setConfigForm({ ...configForm, branchId: e.target.value });
                    setSelectedPreviewEmployeeId('');
                    setPreviewResult(null);
                    setPreviewError('');
                  }}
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
                <div>
                  <h6 className="mb-0 fw-bold">
                    <MdLayers className="me-1" /> Approval Steps{" "}
                    <OverlayTrigger
                      placement="top"
                      overlay={
                        <Tooltip id="approval-steps-help">
                          Requests go through these steps in order. Each step
                          can be the employee's reporting manager or anyone
                          with a chosen role and the module's approval permission.
                        </Tooltip>
                      }
                    >
                      <span tabIndex={0} aria-label="About approval steps">
                        <FaQuestionCircle aria-hidden="true" />
                      </span>
                    </OverlayTrigger>
                  </h6>
                  <small className="text-muted">
                    Requests go through these steps in order. Each step uses the
                    reporting manager route or a chosen role.
                  </small>
                </div>
                <Button size="sm" variant="outline" onClick={addLevel} type="button">
                  + Add Next Step
                </Button>
              </div>

              <Alert variant="light" className="small">
                {workflowPreviewSentence}
              </Alert>

              {configForm.approvalLevels.map((lvl, index) => {
                const isReportingManager = lvl.approverType === 'REPORTING_MANAGER';
                return (
                <div key={index} className="workflow-level-item">
                  <Row className="align-items-center g-2">
                    <Col md={2}>
                      <strong>Step {lvl.level}</strong>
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
                            minimumPriority: Number(updated[index].minimumPriority) || 4,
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
                        <div className="d-flex align-items-center gap-2">
                          <Form.Control
                            value="Reporting manager (with fallback)"
                            disabled
                            readOnly
                          />
                          <OverlayTrigger
                            placement="top"
                            overlay={
                              <Tooltip id={`reporting-manager-fallback-${index}`}>
                                If there is no reporting manager: branch head, then users with the module approval permission, then Owner.
                              </Tooltip>
                            }
                          >
                            <span
                              className="text-muted flex-shrink-0"
                              aria-label="Show reporting manager fallback order"
                            >
                              <FaQuestionCircle aria-hidden="true" />
                            </span>
                          </OverlayTrigger>
                        </div>
                      ) : (
                        <Form.Select
                          value={lvl.roleId || (lvl.requiredRole?._id ? String(lvl.requiredRole._id) : (lvl.requiredRole ? String(lvl.requiredRole) : ''))}
                          onChange={(e) => {
                            const selectedVal = e.target.value;
                            const selected = roles.find((r) => String(r._id || r.id) === String(selectedVal));
                            const updated = [...configForm.approvalLevels];
                            const roleTitle = selected?.roleName || selected?.name || '';
                            updated[index] = {
                              ...updated[index],
                              roleId: selectedVal,
                              requiredRole: selectedVal,
                              roleName: roleTitle || 'Authority Role',
                              name: roleTitle || updated[index].name || `Step ${updated[index].level || index + 1}`,
                              minimumPriority: Number(updated[index].minimumPriority) || 4,
                            };
                            setConfigForm({ ...configForm, approvalLevels: updated });
                          }}
                        >
                          <option value="">Select a role...</option>
                          {roles.map((r) => (
                            <option key={r._id || r.id} value={r._id || r.id}>
                              {r.roleName || r.name}
                            </option>
                          ))}
                        </Form.Select>
                      )}
                    </Col>
                    <Col md={3}>
                      {configForm.approvalLevels.length > 1 && (
                        <Button size="sm" variant="danger" onClick={() => removeLevel(index)} type="button">
                          Remove
                        </Button>
                      )}
                    </Col>
                  </Row>
                </div>
                );
              })}

              <section className="mt-4">
                <h6 className="fw-bold">Test with an employee</h6>
                <p className="small text-muted">
                  Preview uses the saved workflow and current reporting, role,
                  permission, and branch data.
                </p>
                <Row className="align-items-end g-2">
                  <Col md={8}>
                    <Form.Group>
                      <Form.Label>Employee</Form.Label>
                      <Form.Select
                        value={selectedPreviewEmployeeId}
                        onChange={(event) => {
                          setSelectedPreviewEmployeeId(event.target.value);
                          setPreviewResult(null);
                          setPreviewError('');
                        }}
                        disabled={!configForm.workflowId || previewEmployees.length === 0}
                      >
                        <option value="">Choose an employee...</option>
                        {previewEmployees.map((employee) => (
                          <option key={employee._id} value={employee._id}>
                            {[employee.firstName, employee.lastName].filter(Boolean).join(' ') || 'Employee'}
                          </option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handlePreviewEmployee}
                      disabled={!configForm.workflowId || previewLoading || !selectedPreviewEmployeeId}
                    >
                      {previewLoading ? 'Checking...' : 'Preview approvers'}
                    </Button>
                  </Col>
                </Row>
                {!configForm.workflowId && (
                  <div className="small text-muted mt-2">
                    Save the workflow, then open it again to test approvers.
                  </div>
                )}
                {previewError && (
                  <div className="small text-danger mt-2" role="alert">{previewError}</div>
                )}
                {previewResult && (
                  <div className="mt-3">
                    <div className="small fw-semibold mb-2">
                      Approvers for {[previewResult.employee?.firstName, previewResult.employee?.lastName].filter(Boolean).join(' ')}
                    </div>
                    {previewResult.steps?.map((step) => (
                      <div className="small mb-1" key={step.level}>
                        <strong>Step {step.level}:</strong>{' '}
                        {step.approvers?.length
                          ? step.approvers.map((approver) => `${approver.name} (${approver.routedVia})`).join(', ')
                          : 'No eligible approver right now'}
                      </div>
                    ))}
                  </div>
                )}
              </section>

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
                <p className="mb-1"><strong>Current Step:</strong> Step {selectedRequest?.currentLevel}</p>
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
                  <option value="APPROVED">APPROVE (Advance to next step / Finalize)</option>
                  <option value="REJECTED">REJECT (Decline request)</option>
                  <option value="CANCELLED">CANCEL (Cancel processing)</option>
                </Form.Select>
              </Form.Group>

              {isResignationApproval && (
                <Form.Group className="mb-3">
                  <Form.Label>Final Last Working Day</Form.Label>
                  <Form.Control
                    type="date"
                    value={actionForm.finalLastWorkingDate}
                    min={toDateInputValue(new Date())}
                    onChange={(e) => setActionForm({ ...actionForm, finalLastWorkingDate: e.target.value })}
                  />
                  <Form.Text className="text-muted">
                    Defaults to the date requested by the employee. Offboarding starts on approval.
                  </Form.Text>
                  {isShortNotice && (
                    <div className="mt-2 d-flex align-items-center gap-2 text-warning">
                      <MdWarningAmber aria-hidden="true" />
                      <StatusBadge status="SHORT_NOTICE" map={{ SHORT_NOTICE: { label: 'Short notice', variant: 'warning' } }} />
                    </div>
                  )}
                </Form.Group>
              )}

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
