import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Form, ProgressBar, Row } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  MdArrowBack,
  MdBusiness,
  MdCheckCircle,
  MdHistory,
  MdPeople,
  MdRefresh,
  MdSave,
  MdShield,
  MdWarningAmber,
} from 'react-icons/md';
import Button from '../../Components/Common/Button';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import StatusBadge from '../../Components/Common/StatusBadge';
import {
  getPlatformOrganizationById,
  getPlatformPlans,
  updatePlatformOrganizationSubscription,
} from '../../services/platformService';
import OrgPaymentsCard from '../../Components/Platform/OrgPaymentsCard';
import './PlatformDashboard.css';

const STATUS_MAP = {
  ACTIVE: { label: 'Active', variant: 'success' },
  TRIAL: { label: 'Trial', variant: 'gold' },
  COMPLIMENTARY: { label: 'Complimentary', variant: 'success' },
  PAST_DUE: { label: 'Past due', variant: 'warning' },
  EXPIRED: { label: 'Expired', variant: 'danger' },
  SUSPENDED: { label: 'Suspended', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
  INACTIVE: { label: 'Inactive', variant: 'neutral' },
};

const SUBSCRIPTION_STATUS_OPTIONS = ['TRIAL', 'ACTIVE', 'COMPLIMENTARY', 'PAST_DUE', 'EXPIRED'];

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const toDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const formatCurrency = (value, currency = 'INR') => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${amount.toLocaleString('en-IN')}`;
  }
};

const percent = (used, limit) => {
  if (!limit || Number(limit) <= 0) return 0;
  return Math.min(Math.round((Number(used || 0) / Number(limit)) * 100), 100);
};

const actionLabel = (action = '') =>
  String(action)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

export default function PlatformOrganizationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    planCode: '',
    status: 'ACTIVE',
    billingCycle: 'MONTHLY',
    trialEndsAt: '',
    maxEmployees: '',
    maxBranches: '',
  });

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detailPayload, plansPayload] = await Promise.all([
        getPlatformOrganizationById(id),
        getPlatformPlans(),
      ]);
      const data = detailPayload?.data || null;
      setDetail(data);
      setPlans(Array.isArray(plansPayload?.data) ? plansPayload.data : []);
      if (data) {
        setForm((current) => ({
          ...current,
          planCode: data.organization?.subscriptionPlan || data.subscription?.planCode || '',
          status: data.organization?.subscriptionStatus || data.subscription?.status || 'ACTIVE',
          billingCycle: data.subscription?.billingCycle || 'MONTHLY',
          trialEndsAt: toDateInput(data.organization?.trialEndsAt),
        }));
      }
    } catch (err) {
      setError(err?.message || 'Failed to load organization details.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const organization = detail?.organization || null;
  const quota = detail?.quota || null;
  const limits = detail?.limits || quota?.limits || {};
  const usage = detail?.usage || quota?.usage || {};
  const plan = detail?.plan || quota?.plan || null;
  const isEnforced = (detail?.billingMode || quota?.billingMode) === 'ENFORCED';

  const planOptions = useMemo(() => {
    const options = [...plans];
    if (
      organization?.subscriptionPlan &&
      !options.some((item) => item.planCode === organization.subscriptionPlan)
    ) {
      options.push({
        _id: `legacy-${organization.subscriptionPlan}`,
        planCode: organization.subscriptionPlan,
        name: `${organization.subscriptionPlan} (legacy)`,
        monthlyPrice: 0,
      });
    }
    return options;
  }, [plans, organization]);

  const handleChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        planCode: form.planCode,
        status: form.status,
        billingCycle: form.billingCycle,
      };
      if (form.trialEndsAt) {
        payload.trialEndsAt = form.trialEndsAt;
      }
      if (form.maxEmployees !== '') {
        payload.maxEmployees = Number(form.maxEmployees);
      }
      if (form.maxBranches !== '') {
        payload.maxBranches = Number(form.maxBranches);
      }

      const response = await updatePlatformOrganizationSubscription(id, payload);
      setSuccess(response?.message || 'Subscription updated successfully.');
      setForm((current) => ({
        ...current,
        maxEmployees: '',
        maxBranches: '',
      }));
      await loadDetail();
    } catch (err) {
      setError(err?.message || 'Failed to update subscription.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="platform-dashboard">
        <LoadingSpinner message="Loading organization 360° view..." />
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="platform-dashboard">
        <FeedbackAlert variant="danger" message={error || 'Organization not found.'} />
        <Button variant="secondary" icon={MdArrowBack} onClick={() => navigate('/platform/organizations')}>
          Back to Organizations
        </Button>
      </div>
    );
  }

  const employeePercent = percent(usage.employees, limits.maxEmployees);
  const branchPercent = percent(usage.branches, limits.maxBranches);

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <Link to="/platform/organizations" className="platform-back-link">
            <MdArrowBack /> Back to Organizations
          </Link>
          <h1 className="platform-title mt-2">{organization.organizationName}</h1>
          <p className="platform-subtitle">
            <span className="platform-chip me-2">{organization.organizationCode || organization._id}</span>
            {organization.industry || 'Organization'} • {organization.city || organization.country || 'Location not set'}
          </p>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="platform-head-status">
            <span className="platform-head-status-label">Company</span>
            <StatusBadge status={organization.status} map={STATUS_MAP} />
          </span>
          <span className="platform-head-status">
            <span className="platform-head-status-label">Subscription</span>
            <StatusBadge status={organization.subscriptionStatus} map={STATUS_MAP} />
          </span>
          <Button variant="secondary" icon={MdRefresh} onClick={loadDetail} loading={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />
      <FeedbackAlert variant="success" message={success} dismissible onClose={() => setSuccess('')} />

      <Row className="g-3 mb-3">
        <Col xl={4}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Plan &amp; Billing</h2>
                <p className="platform-card-subtitle">
                  {isEnforced ? 'Enforced quotas' : 'Free beta: quotas visible, not enforced'}
                </p>
              </div>
              <MdShield className="platform-card-icon" />
            </div>
            <div className="platform-detail-body">
              <div className="platform-detail-row">
                <span>Plan</span>
                <strong>{plan?.name || organization.subscriptionPlan || 'Unassigned'}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Subscription status</span>
                <StatusBadge status={organization.subscriptionStatus} map={STATUS_MAP} />
              </div>
              <div className="platform-detail-row">
                <span>Monthly price</span>
                <strong>{formatCurrency(plan?.monthlyPrice, plan?.currency)}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Annual price</span>
                <strong>{formatCurrency(plan?.annualPrice, plan?.currency)}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Trial ends</span>
                <strong>{formatDate(organization.trialEndsAt)}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Subscription ends</span>
                <strong>{formatDate(organization.subscriptionEndsAt)}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Billing cycle</span>
                <strong>{detail?.subscription?.billingCycle || '—'}</strong>
              </div>
            </div>
          </div>
        </Col>

        <Col xl={4}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Usage vs Quota</h2>
                <p className="platform-card-subtitle">Live active seats and branches.</p>
              </div>
              <MdPeople className="platform-card-icon" />
            </div>
            <div className="platform-detail-body">
              <div className="platform-quota-block">
                <div className="platform-quota-head">
                  <span>Employees</span>
                  <strong>
                    {usage.employees || 0} / {limits.maxEmployees > 0 ? limits.maxEmployees : 'Unlimited'}
                  </strong>
                </div>
                <ProgressBar now={employeePercent} variant={employeePercent > 80 ? 'warning' : 'success'} style={{ height: 8 }} />
                <div className="platform-quota-foot">
                  {limits.maxEmployees > 0
                    ? `${Math.max(limits.maxEmployees - (usage.employees || 0), 0)} seats available`
                    : 'No seat cap'}
                </div>
              </div>
              <div className="platform-quota-block">
                <div className="platform-quota-head">
                  <span>Branches</span>
                  <strong>
                    {usage.branches || 0} / {limits.maxBranches > 0 ? limits.maxBranches : 'Unlimited'}
                  </strong>
                </div>
                <ProgressBar now={branchPercent} variant={branchPercent > 80 ? 'warning' : 'success'} style={{ height: 8 }} />
                <div className="platform-quota-foot">
                  {limits.maxBranches > 0
                    ? `${Math.max(limits.maxBranches - (usage.branches || 0), 0)} branches available`
                    : 'No branch cap'}
                </div>
              </div>
              <div className="platform-detail-row mt-2">
                <span>Projects</span>
                <strong>{detail?.statistics?.projectCount ?? 0}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Departments / Designations</span>
                <strong>
                  {detail?.statistics?.departmentCount ?? 0} / {detail?.statistics?.designationCount ?? 0}
                </strong>
              </div>
              <div className="platform-detail-row">
                <span>Onboarding employees</span>
                <strong>{detail?.statistics?.onboardingEmployees ?? 0}</strong>
              </div>
            </div>
          </div>
        </Col>

        <Col xl={4}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Organization Profile</h2>
                <p className="platform-card-subtitle">Safe tenant metadata only.</p>
              </div>
              <MdBusiness className="platform-card-icon" />
            </div>
            <div className="platform-detail-body">
              <div className="platform-detail-row">
                <span>Setup</span>
                <strong className={detail?.funnel?.setupCompleted ? 'text-success' : 'text-warning'}>
                  {detail?.funnel?.setupCompleted ? 'Completed' : 'Pending'}
                </strong>
              </div>
              <div className="platform-detail-row">
                <span>Contact email</span>
                <strong>{organization.email || '—'}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Contact phone</span>
                <strong>{organization.phone || '—'}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Currency / Time zone</span>
                <strong>
                  {organization.currency || 'INR'} / {organization.timeZone || '—'}
                </strong>
              </div>
              <div className="platform-detail-row">
                <span>Created</span>
                <strong>{formatDate(organization.createdAt)}</strong>
              </div>
              <div className="platform-detail-row">
                <span>Last tenant activity</span>
                <strong>{formatDateTime(detail?.activity?.lastTenantActivityAt)}</strong>
              </div>
            </div>
          </div>
        </Col>
      </Row>

      <Row className="g-3 mb-3">
        <Col xl={7}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Subscription Manager</h2>
                <p className="platform-card-subtitle">
                  Assign a plan, change status, set a trial end date or override quotas.
                </p>
              </div>
            </div>
            <Form className="platform-detail-body" onSubmit={handleSave}>
              <Row className="g-3">
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Plan</Form.Label>
                    <Form.Select value={form.planCode} onChange={handleChange('planCode')}>
                      {planOptions.map((option) => (
                        <option key={option._id || option.planCode} value={option.planCode}>
                          {option.name} ({option.planCode})
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Subscription status</Form.Label>
                    <Form.Select value={form.status} onChange={handleChange('status')}>
                      {SUBSCRIPTION_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Billing cycle</Form.Label>
                    <Form.Select value={form.billingCycle} onChange={handleChange('billingCycle')}>
                      <option value="MONTHLY">MONTHLY</option>
                      <option value="ANNUAL">ANNUAL</option>
                      <option value="LIFETIME">LIFETIME</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Trial ends at</Form.Label>
                    <Form.Control
                      type="date"
                      value={form.trialEndsAt}
                      onChange={handleChange('trialEndsAt')}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Employee override</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      placeholder={`Plan limit: ${limits.maxEmployees ?? 'unlimited'}`}
                      value={form.maxEmployees}
                      onChange={handleChange('maxEmployees')}
                    />
                    <Form.Text className="text-muted">
                      Leave blank to keep the plan limit. Enter 0 for unlimited.
                    </Form.Text>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label className="platform-form-label">Branch override</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      placeholder={`Plan limit: ${limits.maxBranches ?? 'unlimited'}`}
                      value={form.maxBranches}
                      onChange={handleChange('maxBranches')}
                    />
                    <Form.Text className="text-muted">
                      Leave blank to keep the plan limit. Enter 0 for unlimited.
                    </Form.Text>
                  </Form.Group>
                </Col>
              </Row>
              <div className="d-flex justify-content-end mt-3">
                <Button type="submit" variant="primary" icon={MdSave} loading={saving}>
                  Save subscription
                </Button>
              </div>
            </Form>
          </div>
        </Col>

        <Col xl={5}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Owners</h2>
                <p className="platform-card-subtitle">
                  Founding owner accounts. Non-owner employees are never listed.
                </p>
              </div>
              <MdPeople className="platform-card-icon" />
            </div>
            <div className="platform-detail-body">
              {(detail?.owners || []).length === 0 ? (
                <EmptyState
                  title="No owner account"
                  description="This organization has no founding owner account on record."
                />
              ) : (
                (detail?.owners || []).map((owner) => (
                  <div className="platform-owner-card" key={owner._id}>
                    <div className="platform-owner-avatar">
                      {(owner.name || owner.email || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="platform-owner-copy">
                      <div className="platform-owner-name">{owner.name || 'Unnamed owner'}</div>
                      <div className="platform-owner-email">{owner.email || '—'}</div>
                      <div className="platform-owner-meta">
                        Created {formatDate(owner.createdAt)} • Last login{' '}
                        {formatDateTime(owner.lastLoginAt)}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Col>
      </Row>

      <OrgPaymentsCard
        organizationId={id}
        organizationName={organization?.organizationName || ''}
        onChanged={loadDetail}
      />

      <div className="platform-card">
        <div className="platform-card-head">
          <div>
            <h2 className="platform-card-title">Platform Activity</h2>
            <p className="platform-card-subtitle">
              Governance events for this tenant. No employee HR data is included.
            </p>
          </div>
          <MdHistory className="platform-card-icon" />
        </div>
        <div className="platform-activity-list">
          {(detail?.activity?.platformAuditTrail || []).length === 0 ? (
            <div className="platform-empty-note">No platform events recorded for this tenant.</div>
          ) : (
            (detail?.activity?.platformAuditTrail || []).map((log) => (
              <div className="platform-activity-item" key={log._id}>
                <span className="platform-activity-icon">
                  {log.action === 'ORG_QUOTA_OVERRIDDEN' ? <MdWarningAmber /> : <MdCheckCircle />}
                </span>
                <div className="platform-activity-copy">
                  <div className="platform-activity-title">{actionLabel(log.action)}</div>
                  <div className="platform-activity-detail">
                    {log.details || '—'}{' '}
                    {log.actorEmail ? <span className="text-muted">• {log.actorEmail}</span> : null}
                  </div>
                </div>
                <div className="platform-activity-time">{formatDateTime(log.createdAt)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
