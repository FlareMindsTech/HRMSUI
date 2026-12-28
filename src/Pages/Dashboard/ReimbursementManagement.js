import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import { Row, Col, Card, Nav, Tab, Form } from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  MdReceiptLong,
  MdAddCircle,
  MdRefresh,
  MdPayments,
  MdAttachMoney,
  MdReceipt
} from 'react-icons/md';
import { useSelector } from 'react-redux';
import { selectAuthUser, selectIsSystemAdmin, useHasMenu, useHasPermission } from '../../redux/slices/authSlice';
import DataTable from '../../Components/Common/DataTable';
import StatusBadge from '../../Components/Common/StatusBadge';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import PaginationBar from '../../Components/Common/PaginationBar';
import SearchInput from '../../Components/Common/SearchInput';
import { openSecureDocument } from '../../utils/secureDocument';
import {
  submitReimbursement,
  getReimbursements,
  markReimbursementPaid,
  getAdvances,
  submitAdvanceRequest,
  updateAdvanceStatus,
} from '../../services/reimbursementService';
import './ReimbursementManagement.css';

const prettyLabel = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const formatDay = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const personName = (person) =>
  person?.firstName ? `${person.firstName} ${person.lastName || ''}`.trim() : person?.name || '—';

const STATUS_MAP = {
  PENDING: { label: 'Pending', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'gold' },
  PAID: { label: 'Paid', variant: 'success' },
  DISBURSED: { label: 'Disbursed', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
};

const CATEGORIES = ['TRAVEL', 'FOOD', 'MEDICAL', 'OFFICE_SUPPLIES', 'INTERNET', 'CLIENT_ENTERTAINMENT', 'OTHER'];

function ReimbursementManagement() {
  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const hasPermission = useHasPermission();
  const hasMenu = useHasMenu();
  const userRole = currentUser?.roleCode || currentUser?.role?.roleCode || '';
  // Backend 7.4 split: submit -> reimbursement.submit, list -> reimbursement.read,
  // pay -> reimbursement.pay (+ APPROVED-settlement gate server-side).
  // Role-code fallback kept for pre-seed backends without the module.
  const canSubmit = hasPermission('reimbursement.submit') || hasPermission('finance.reimbursements.create');
  const canReadAll = hasPermission('reimbursement.read') || hasPermission('reimbursement.read.all') || isSystemAdmin || ['OWNER', 'ADMIN', 'HR', 'HR_MANAGER', 'FINANCE'].includes(userRole);
  const canPay = hasPermission('reimbursement.pay') || isSystemAdmin || ['OWNER', 'ADMIN', 'FINANCE'].includes(userRole);
  // Employees are self-service even though their seed includes the generic
  // `reimbursement.read` code: they must not see or download other people's
  // claims, and must not get the org-wide tab.
  const canViewOrgClaims = canReadAll && userRole !== 'EMPLOYEE';
  const isHrOrAdmin = canViewOrgClaims;
  const canViewAdvances =
    hasPermission('finance.advances.view') ||
    hasPermission('finance.advances.create') ||
    hasPermission('finance.advances.update') ||
    canViewOrgClaims ||
    userRole === 'EMPLOYEE';
  const canSubmitAdvance =
    hasPermission('finance.advances.create') ||
    userRole === 'EMPLOYEE' ||
    isHrOrAdmin;
  const canManageAdvances =
    (isSystemAdmin || userRole === 'OWNER' || userRole === 'ADMIN' || hasPermission('finance.advances.update')) &&
    userRole !== 'EMPLOYEE';
  void hasMenu;
  void canSubmit;

  const [searchParams, setSearchParams] = useSearchParams();
  const urlTabParam = (searchParams.get('tab') || '').toLowerCase();
  const defaultClaimsTab = isHrOrAdmin ? 'all-claims' : 'my-claims';
  const resolveTabFromUrl = useCallback(
    (param) => {
      if (param === 'advances' && canViewAdvances) return 'advances';
      if (param === 'my-claims') return 'my-claims';
      if (param === 'all-claims' && isHrOrAdmin) return 'all-claims';
      return defaultClaimsTab;
    },
    [canViewAdvances, isHrOrAdmin, defaultClaimsTab]
  );

  const [activeTab, setActiveTab] = useState(() => resolveTabFromUrl(urlTabParam));

  useEffect(() => {
    const resolved = resolveTabFromUrl(urlTabParam);
    setActiveTab(resolved);
  }, [urlTabParam, resolveTabFromUrl]);

  const handleTabSelect = (nextTab) => {
    setActiveTab(nextTab);
    setPage(1);
    setSearchParams(
      (prev) => {
        const sp = new URLSearchParams(prev);
        if (nextTab === 'advances') {
          sp.set('tab', 'advances');
        } else {
          sp.delete('tab');
        }
        return sp;
      },
      { replace: true }
    );
  };

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  // Advances state
  const [advances, setAdvances] = useState([]);
  const [advancesLoading, setAdvancesLoading] = useState(false);
  const [advanceStatusFilter, setAdvanceStatusFilter] = useState('ALL');
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advanceSubmitting, setAdvanceSubmitting] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({
    purpose: '',
    amount: '',
    neededByDate: new Date().toISOString().slice(0, 10),
    repaymentMonths: '1',
    reason: '',
  });

  const [alert, setAlert] = useState(null);

  // Submit modal
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitForm, setSubmitForm] = useState({
    title: '',
    category: 'TRAVEL',
    amount: '',
    description: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    receiptUrl: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Pay modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentReference: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });

  const loadClaims = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: 10,
      };
      // Self-service roles must never download organization-wide claims for
      // client-side filtering — ask the API to scope the result to the caller.
      if (!canViewOrgClaims) params.selfOnly = 'true';
      if (categoryFilter !== 'ALL') params.category = categoryFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await getReimbursements(params);
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setClaims(list);
      setTotal(res.pagination?.total || list.length);
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to load reimbursements.' });
    } finally {
      setLoading(false);
    }
  }, [page, categoryFilter, statusFilter, canViewOrgClaims]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const loadAdvances = useCallback(async () => {
    if (!canViewAdvances) return;
    setAdvancesLoading(true);
    try {
      const params = {};
      if (!canViewOrgClaims) params.selfOnly = 'true';
      if (advanceStatusFilter !== 'ALL') params.status = advanceStatusFilter;
      const res = await getAdvances(params);
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setAdvances(list);
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to load advance requests.' });
    } finally {
      setAdvancesLoading(false);
    }
  }, [canViewAdvances, canViewOrgClaims, advanceStatusFilter]);

  useEffect(() => {
    if (activeTab === 'advances') {
      loadAdvances();
    }
  }, [activeTab, loadAdvances]);

  const handleSubmitAdvance = async (e) => {
    e.preventDefault();
    if (!advanceForm.purpose || !advanceForm.amount || !advanceForm.neededByDate) {
      setAlert({ type: 'warning', message: 'Purpose, amount, and needed-by date are required.' });
      return;
    }
    setAdvanceSubmitting(true);
    try {
      await submitAdvanceRequest({
        ...advanceForm,
        amount: Number(advanceForm.amount),
        repaymentMonths: Number(advanceForm.repaymentMonths) || 1,
      });
      setAlert({ type: 'success', message: 'Advance request submitted successfully.' });
      setShowAdvanceModal(false);
      setAdvanceForm({
        purpose: '',
        amount: '',
        neededByDate: new Date().toISOString().slice(0, 10),
        repaymentMonths: '1',
        reason: '',
      });
      loadAdvances();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to submit advance request.' });
    } finally {
      setAdvanceSubmitting(false);
    }
  };

  const handleUpdateAdvance = async (id, status) => {
    try {
      await updateAdvanceStatus(id, { status });
      setAlert({ type: 'success', message: `Advance request ${status.toLowerCase()} successfully.` });
      loadAdvances();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to update advance request.' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!submitForm.title || !submitForm.amount || !submitForm.expenseDate) {
      setAlert({ type: 'warning', message: 'Title, amount, and date are required.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitReimbursement({
        ...submitForm,
        amount: Number(submitForm.amount),
      });
      setAlert({ type: 'success', message: 'Reimbursement claim submitted successfully.' });
      setShowSubmitModal(false);
      setSubmitForm({
        title: '',
        category: 'TRAVEL',
        amount: '',
        description: '',
        expenseDate: new Date().toISOString().slice(0, 10),
        receiptUrl: '',
      });
      loadClaims();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to submit claim.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePay = async (e) => {
    e.preventDefault();
    if (!selectedClaim) return;
    try {
      await markReimbursementPaid(selectedClaim._id, payForm);
      setAlert({ type: 'success', message: 'Reimbursement marked as paid successfully.' });
      setShowPayModal(false);
      setSelectedClaim(null);
      loadClaims();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to record payout.' });
    }
  };

  const myClaims = claims.filter((c) => {
    // The list API populates `employeeId`; older responses use `userId`.
    const claimantId = c.employeeId?._id || c.employeeId || c.userId?._id ||
      c.userId || c.submittedBy?._id || c.submittedBy;
    return String(claimantId) === String(currentUser?._id || currentUser?.id);
  });

  const filteredClaims = (activeTab === 'my-claims' ? myClaims : claims).filter((c) => {
    if (!search) return true;
    const term = search.toLowerCase();
    const title = prettyLabel(c.category).toLowerCase();
    const desc = (c.description || '').toLowerCase();
    const person = c.employeeId || c.userId;
    const user = `${person?.firstName || ''} ${person?.lastName || ''}`.toLowerCase();
    return title.includes(term) || desc.includes(term) || user.includes(term);
  });

  const filteredAdvances = advances.filter((adv) => {
    if (!search) return true;
    const term = search.toLowerCase();
    const purpose = (adv.purpose || '').toLowerCase();
    const reason = (adv.reason || '').toLowerCase();
    const empName = `${adv.employeeId?.firstName || ''} ${adv.employeeId?.lastName || ''}`.toLowerCase();
    return purpose.includes(term) || reason.includes(term) || empName.includes(term);
  });

  const advanceColumns = [
    {
      key: 'purpose',
      header: 'Purpose & Notes',
      render: (row) => (
        <div>
          <div className="fw-semibold">{row.purpose || 'Salary Advance'}</div>
          <small className="text-muted">{row.reason || 'No notes provided'}</small>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => <span className="reimbursement-amount">₹{Number(row.amount || 0).toLocaleString()}</span>,
    },
    {
      key: 'repaymentMonths',
      header: 'Repayment',
      render: (row) => `${row.repaymentMonths || 1} mo`,
    },
    {
      key: 'neededByDate',
      header: 'Needed By',
      render: (row) => formatDay(row.neededByDate),
    },
    {
      key: 'employee',
      header: 'Requester',
      render: (row) => (
        <div>
          <div>{personName(row.employeeId)}</div>
          <small className="text-muted">{row.employeeId?.employeeCode || ''}</small>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} map={STATUS_MAP} />,
    },
    ...(canManageAdvances
      ? [
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="d-flex gap-2">
                {row.status === 'PENDING' && (
                  <>
                    <Button size="sm" variant="primary" onClick={() => handleUpdateAdvance(row._id, 'APPROVED')}>
                      Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleUpdateAdvance(row._id, 'REJECTED')}>
                      Reject
                    </Button>
                  </>
                )}
                {row.status === 'APPROVED' && (
                  <Button size="sm" variant="outline" onClick={() => handleUpdateAdvance(row._id, 'DISBURSED')}>
                    <MdPayments className="me-1" /> Mark Disbursed
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const columns = [
    {
      key: 'title',
      header: 'Claim & Details',
      render: (row) => (
        <div>
          <div className="fw-semibold">{row.description || `${prettyLabel(row.category)} expense`}</div>
          {row.rejectionReason && row.status === 'REJECTED' && (
            <small className="text-danger">Rejected: {row.rejectionReason}</small>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => <span className="reimbursement-category-badge">{prettyLabel(row.category || 'OTHER')}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => <span className="reimbursement-amount">₹{Number(row.amount || 0).toLocaleString()}</span>,
    },
    {
      key: 'expenseDate',
      header: 'Expense Date',
      render: (row) => formatDay(row.expenseDate),
    },
    {
      key: 'employee',
      header: 'Claimant',
      render: (row) => (
        <div>
          <div>{personName(row.employeeId || row.userId)}</div>
          <small className="text-muted">{(row.employeeId || row.userId)?.employeeCode || ''}</small>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} map={STATUS_MAP} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="d-flex gap-2">
          {canPay && row.status === 'APPROVED' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedClaim(row);
                setPayForm({
                  paymentReference: '',
                  paymentDate: new Date().toISOString().slice(0, 10),
                  remarks: '',
                });
                setShowPayModal(true);
              }}
            >
              <MdPayments className="me-1" /> Mark Paid
            </Button>
          )}
          {row.receiptUrl && (
            <Button
              size="sm"
              variant="outline-secondary"
              onClick={() => openSecureDocument(row.receiptUrl, { title: "Expense Receipt" })}
            >
              <MdReceipt className="me-1" /> Receipt
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageShell className="reimbursement-page-shell">
        <PageHeader
        title={activeTab === 'advances' ? 'Advance Requests' : 'Expense Reimbursements'}
        subtitle={
          activeTab === 'advances'
            ? 'Request salary or travel advances and track approval and disbursement status.'
            : 'Submit employee expense claims, review submissions, and manage payout disbursements.'
        }
        actions={
          <div className="d-flex gap-2">
            <Button
              variant="outline"
              onClick={activeTab === 'advances' ? loadAdvances : loadClaims}
              className="d-flex align-items-center gap-1"
            >
              <MdRefresh /> Refresh
            </Button>
            {activeTab === 'advances' ? (
              canSubmitAdvance && (
                <Button variant="primary" onClick={() => setShowAdvanceModal(true)} className="d-flex align-items-center gap-1">
                  <MdAddCircle /> Request Advance
                </Button>
              )
            ) : (
              canSubmit && (
                <Button variant="primary" onClick={() => setShowSubmitModal(true)} className="d-flex align-items-center gap-1">
                  <MdAddCircle /> Submit Claim
                </Button>
              )
            )}
          </div>
        }
      />

        {alert && (
          <FeedbackAlert variant={alert.type} message={alert.message} onClose={() => setAlert(null)} />
        )}

        <Card className="reimbursement-card">
          <Tab.Container activeKey={activeTab} onSelect={handleTabSelect}>
            <Nav variant="tabs" className="lifecycle-nav-tabs mb-3">
              {isHrOrAdmin && (
                <Nav.Item>
                  <Nav.Link eventKey="all-claims">
                    <MdReceiptLong className="me-1" /> All Expense Claims
                  </Nav.Link>
                </Nav.Item>
              )}
              <Nav.Item>
                <Nav.Link eventKey="my-claims">
                  <MdAttachMoney className="me-1" /> My Claims
                </Nav.Link>
              </Nav.Item>
              {canViewAdvances && (
                <Nav.Item>
                  <Nav.Link eventKey="advances">
                    <MdPayments className="me-1" /> Advance Requests
                  </Nav.Link>
                </Nav.Item>
              )}
            </Nav>

            {activeTab === 'advances' ? (
              <>
                <Row className="mb-3 g-2 align-items-center">
                  <Col md={6}>
                    <SearchInput
                      value={search}
                      onChange={(val) => setSearch(val)}
                      placeholder="Search by advance purpose, reason, or employee..."
                    />
                  </Col>
                  <Col md={3}>
                    <Form.Select
                      value={advanceStatusFilter}
                      onChange={(e) => setAdvanceStatusFilter(e.target.value)}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="DISBURSED">Disbursed</option>
                      <option value="REJECTED">Rejected</option>
                    </Form.Select>
                  </Col>
                </Row>

                <DataTable
                  columns={advanceColumns}
                  rows={filteredAdvances}
                  loading={advancesLoading}
                  loadingComponent={<LoadingSpinner variant="table" />}
                  emptyComponent={<EmptyState message="No advance requests found." variant="table" />}
                  className="align-middle"
                />
              </>
            ) : (
              <>
                <Row className="mb-3 g-2 align-items-center">
                  <Col md={5}>
                    <SearchInput
                      value={search}
                      onChange={(val) => setSearch(val)}
                      placeholder="Search by description or employee"
                    />
                  </Col>
                  <Col md={3}>
                    <Form.Select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="ALL">All Categories</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{prettyLabel(c)}</option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={3}>
                    <Form.Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="PAID">Paid</option>
                      <option value="REJECTED">Rejected</option>
                      <option value="CANCELLED">Cancelled</option>
                    </Form.Select>
                  </Col>
                </Row>

                <DataTable
                  columns={columns}
                  rows={filteredClaims}
                  loading={loading}
                  loadingComponent={<LoadingSpinner variant="table" />}
                  emptyComponent={<EmptyState message="No reimbursement claims found." variant="table" />}
                  className="align-middle"
                />

                {total > 10 && (
                  <PaginationBar
                    page={page}
                    totalPages={Math.ceil(total / 10)}
                    onPageChange={(p) => setPage(p)}
                  />
                )}
              </>
            )}
          </Tab.Container>
        </Card>

        {/* Submit Claim Modal */}
        <Modal show={showSubmitModal} onHide={() => setShowSubmitModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Submit Reimbursement Claim</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleSubmit}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Claim Title <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  type="text"
                  required
                  placeholder="e.g. Client Dinner, Travel Fare to Delhi"
                  value={submitForm.title}
                  onChange={(e) => setSubmitForm({ ...submitForm, title: e.target.value })}
                />
              </Form.Group>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Category <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      value={submitForm.category}
                      onChange={(e) => setSubmitForm({ ...submitForm, category: e.target.value })}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{prettyLabel(cat)}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Amount (₹) <span className="text-danger">*</span></Form.Label>
                    <Form.Control
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={submitForm.amount}
                      onChange={(e) => setSubmitForm({ ...submitForm, amount: e.target.value })}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Expense Date <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  type="date"
                  required
                  value={submitForm.expenseDate}
                  onChange={(e) => setSubmitForm({ ...submitForm, expenseDate: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Receipt / Invoice URL</Form.Label>
                <Form.Control
                  type="url"
                  placeholder="https://... (Link to receipt image/document)"
                  value={submitForm.receiptUrl}
                  onChange={(e) => setSubmitForm({ ...submitForm, receiptUrl: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Description / Business Justification</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Provide context on this business expense..."
                  value={submitForm.description}
                  onChange={(e) => setSubmitForm({ ...submitForm, description: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline" onClick={() => setShowSubmitModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Claim'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Request Advance Modal */}
        <Modal show={showAdvanceModal} onHide={() => setShowAdvanceModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Request Salary / Expense Advance</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleSubmitAdvance}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Purpose <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  type="text"
                  required
                  placeholder="e.g. Client Site Travel Advance, Relocation"
                  value={advanceForm.purpose}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, purpose: e.target.value })}
                />
              </Form.Group>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Amount (₹) <span className="text-danger">*</span></Form.Label>
                    <Form.Control
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={advanceForm.amount}
                      onChange={(e) => setAdvanceForm({ ...advanceForm, amount: e.target.value })}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Needed By <span className="text-danger">*</span></Form.Label>
                    <Form.Control
                      type="date"
                      required
                      value={advanceForm.neededByDate}
                      onChange={(e) => setAdvanceForm({ ...advanceForm, neededByDate: e.target.value })}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Repayment Tenure (Months)</Form.Label>
                <Form.Select
                  value={advanceForm.repaymentMonths}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, repaymentMonths: e.target.value })}
                >
                  {[1, 2, 3, 4, 6, 9, 12].map((m) => (
                    <option key={m} value={String(m)}>
                      {m} Month{m > 1 ? 's' : ''}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Notes / Justification</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Provide additional context for your advance request..."
                  value={advanceForm.reason}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline" onClick={() => setShowAdvanceModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={advanceSubmitting}>
                {advanceSubmitting ? 'Submitting...' : 'Submit Request'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>

        {/* Mark Paid Modal */}
        <Modal show={showPayModal} onHide={() => setShowPayModal(false)} centered>
          <Modal.Header closeButton>
            <Modal.Title>Disburse Reimbursement Payment</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handlePay}>
            <Modal.Body>
              <p className="text-muted mb-3">
                Confirm payout of <strong>₹{selectedClaim?.amount}</strong> for claim: <em>{selectedClaim?.title}</em>
              </p>
              <Form.Group className="mb-3">
                <Form.Label>Payment Reference / UTR / Cheque No <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  type="text"
                  required
                  placeholder="e.g. UTR-9823481239"
                  value={payForm.paymentReference}
                  onChange={(e) => setPayForm({ ...payForm, paymentReference: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Payment Date <span className="text-danger">*</span></Form.Label>
                <Form.Control
                  type="date"
                  required
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Remarks</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. Disbursed via standard bank transfer"
                  value={payForm.remarks}
                  onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline" onClick={() => setShowPayModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Record Payout
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
    </PageShell>
  );
}

export default ReimbursementManagement;
