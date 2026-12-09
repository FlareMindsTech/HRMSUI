import React, { useCallback, useEffect, useState } from 'react';
import { Col, Form, Row, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  MdAdd,
  MdArrowBack,
  MdBlock,
  MdCheckCircle,
  MdEdit,
  MdRefresh,
  MdRequestQuote,
  MdStar,
} from 'react-icons/md';
import AppModal from '../../Components/Common/AppModal';
import Button from '../../Components/Common/Button';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import StatusBadge from '../../Components/Common/StatusBadge';
import {
  createPlatformPlan,
  getPlatformPlans,
  updatePlatformPlan,
  updatePlatformPlanStatus,
} from '../../services/platformService';
import './PlatformDashboard.css';

const EMPTY_FORM = {
  planCode: '',
  name: '',
  description: '',
  monthlyPrice: '',
  annualPrice: '',
  currency: 'INR',
  trialDays: '14',
  billingCycle: 'MONTHLY',
  maxEmployees: '',
  maxBranches: '',
  maxStorageMB: '',
  maxAdmins: '',
  maxProjects: '',
  maxUsers: '',
  featuresText: '',
  modulesText: '*',
  isActive: true,
  isDefault: false,
};

const PLAN_STATUS_MAP = {
  true: { label: 'Active', variant: 'success' },
  false: { label: 'Inactive', variant: 'neutral' },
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

const toPlanForm = (plan) => ({
  planCode: plan.planCode || '',
  name: plan.name || '',
  description: plan.description || '',
  monthlyPrice: String(plan.monthlyPrice ?? plan.price ?? 0),
  annualPrice: String(plan.annualPrice ?? 0),
  currency: plan.currency || 'INR',
  trialDays: String(plan.trialDays ?? 14),
  billingCycle: plan.billingCycle || 'MONTHLY',
  maxEmployees: String(plan.featureLimits?.maxEmployees ?? plan.maxEmployees ?? 0),
  maxBranches: String(plan.featureLimits?.maxBranches ?? plan.maxBranches ?? 0),
  maxStorageMB: String(plan.featureLimits?.maxStorageMB ?? plan.maxStorageMB ?? 0),
  maxAdmins: String(plan.featureLimits?.maxAdmins ?? plan.maxAdmins ?? 0),
  maxProjects: String(plan.featureLimits?.maxProjects ?? plan.maxProjects ?? 0),
  maxUsers: String(plan.featureLimits?.maxUsers ?? plan.maxUsers ?? 0),
  featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
  modulesText: Array.isArray(plan.enabledModules)
    ? plan.enabledModules.join(', ')
    : '*',
  isActive: plan.isActive !== false,
  isDefault: Boolean(plan.isDefault),
});

export default function PlatformPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await getPlatformPlans();
      setPlans(Array.isArray(payload?.data) ? payload.data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load plans.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (plan) => {
    setEditingId(plan._id);
    setForm(toPlanForm(plan));
    setModalOpen(true);
  };

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: form.name,
        description: form.description,
        monthlyPrice: Number(form.monthlyPrice) || 0,
        annualPrice: Number(form.annualPrice) || 0,
        currency: form.currency || 'INR',
        trialDays: Number(form.trialDays) || 0,
        billingCycle: form.billingCycle,
        maxEmployees: Number(form.maxEmployees) || 0,
        maxBranches: Number(form.maxBranches) || 0,
        maxStorageMB: Number(form.maxStorageMB) || 0,
        maxAdmins: Number(form.maxAdmins) || 0,
        maxProjects: Number(form.maxProjects) || 0,
        maxUsers: Number(form.maxUsers) || 0,
        features: form.featuresText
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        enabledModules: form.modulesText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        isActive: Boolean(form.isActive),
        isDefault: Boolean(form.isDefault),
      };

      if (editingId) {
        await updatePlatformPlan(editingId, payload);
        setSuccess('Plan updated successfully.');
      } else {
        await createPlatformPlan({ ...payload, planCode: form.planCode });
        setSuccess('Plan created successfully.');
      }
      setModalOpen(false);
      await loadPlans();
    } catch (err) {
      setError(err?.message || 'Failed to save plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (plan) => {
    setError('');
    setSuccess('');
    try {
      await updatePlatformPlanStatus(plan._id, !plan.isActive);
      setSuccess(`Plan '${plan.planCode}' ${plan.isActive ? 'deactivated' : 'activated'}.`);
      await loadPlans();
    } catch (err) {
      setError(err?.message || 'Failed to update plan status.');
    }
  };

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <Link to="/platform" className="platform-back-link">
            <MdArrowBack /> Overview
          </Link>
          <h1 className="platform-title mt-2">Plans &amp; Pricing</h1>
          <p className="platform-subtitle">
            Create and tune subscription plans without a code change. Prices,
            trial length, seat/branch limits and enabled modules are live.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button variant="secondary" icon={MdRefresh} onClick={loadPlans} loading={loading}>
            Refresh
          </Button>
          <Button variant="primary" icon={MdAdd} onClick={openCreate}>
            Create plan
          </Button>
        </div>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />
      <FeedbackAlert variant="success" message={success} dismissible onClose={() => setSuccess('')} />

      <div className="platform-card">
        <div className="table-responsive">
          <Table hover className="platform-table mb-0">
            <thead>
              <tr>
                <th>Plan</th>
                <th>Pricing</th>
                <th>Seats / Branches</th>
                <th className="text-center">Organizations</th>
                <th>Status</th>
                <th>Default</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-4">
                    <LoadingSpinner message="Loading plans..." />
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <EmptyState
                  variant="table"
                  colSpan={7}
                  icon={MdRequestQuote}
                  title="No plans configured"
                  description="Create the first plan to start assigning subscriptions."
                />
              ) : (
                plans.map((plan) => (
                  <tr key={plan._id}>
                    <td>
                      <div className="platform-org-name">{plan.name}</div>
                      <div className="platform-org-code">{plan.planCode}</div>
                      {plan.description ? (
                        <div className="platform-plan-description">{plan.description}</div>
                      ) : null}
                    </td>
                    <td>
                      <div className="platform-plan-price">
                        {formatCurrency(plan.monthlyPrice, plan.currency)}
                        <span className="platform-plan-cycle">/mo</span>
                      </div>
                      <div className="platform-org-code">
                        {formatCurrency(plan.annualPrice, plan.currency)}/yr
                      </div>
                    </td>
                    <td>
                      <div>{plan.featureLimits?.maxEmployees ?? 0} seats</div>
                      <div className="platform-org-code">
                        {plan.featureLimits?.maxBranches ?? 0} branches
                      </div>
                    </td>
                    <td className="text-center">{plan.assignedOrganizations ?? 0}</td>
                    <td>
                      <StatusBadge
                        status={plan.isActive ? 'true' : 'false'}
                        map={PLAN_STATUS_MAP}
                      />
                    </td>
                    <td>
                      {plan.isDefault ? (
                        <span className="platform-chip is-gold">
                          <MdStar /> Default
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-2">
                        <Button size="sm" variant="outline-secondary" icon={MdEdit} onClick={() => openEdit(plan)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant={plan.isActive ? 'outline-danger' : 'outline-success'}
                          icon={plan.isActive ? MdBlock : MdCheckCircle}
                          onClick={() => handleToggleStatus(plan)}
                        >
                          {plan.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </div>

      <AppModal
        show={modalOpen}
        onClose={() => {
          if (!saving) setModalOpen(false);
        }}
        size="lg"
        title={editingId ? 'Edit plan' : 'Create plan'}
        subtitle={editingId ? 'Changes apply to new assignments and plan displays.' : 'Define pricing and limits.'}
        icon={<MdRequestQuote />}
        footer={
          <>
            <button
              type="button"
              className="fm-modal-btn-cancel"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="fm-modal-btn-submit"
              onClick={handleSave}
              disabled={saving || !form.name || (!editingId && !form.planCode)}
            >
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create plan'}
            </button>
          </>
        }
      >
        <Form>
          <Row className="g-3">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Plan code</Form.Label>
                <Form.Control
                  value={form.planCode}
                  onChange={handleChange('planCode')}
                  disabled={Boolean(editingId)}
                  placeholder="GROWTH"
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Plan name</Form.Label>
                <Form.Control value={form.name} onChange={handleChange('name')} placeholder="Growth Plan" />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Billing cycle</Form.Label>
                <Form.Select value={form.billingCycle} onChange={handleChange('billingCycle')}>
                  <option value="MONTHLY">MONTHLY</option>
                  <option value="ANNUAL">ANNUAL</option>
                  <option value="LIFETIME">LIFETIME</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Monthly price</Form.Label>
                <Form.Control type="number" min="0" value={form.monthlyPrice} onChange={handleChange('monthlyPrice')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Annual price</Form.Label>
                <Form.Control type="number" min="0" value={form.annualPrice} onChange={handleChange('annualPrice')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Currency / Trial days</Form.Label>
                <div className="d-flex gap-2">
                  <Form.Control value={form.currency} onChange={handleChange('currency')} maxLength={3} />
                  <Form.Control type="number" min="0" max="365" value={form.trialDays} onChange={handleChange('trialDays')} />
                </div>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Max employees</Form.Label>
                <Form.Control type="number" min="0" value={form.maxEmployees} onChange={handleChange('maxEmployees')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Max branches</Form.Label>
                <Form.Control type="number" min="0" value={form.maxBranches} onChange={handleChange('maxBranches')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Storage (MB)</Form.Label>
                <Form.Control type="number" min="0" value={form.maxStorageMB} onChange={handleChange('maxStorageMB')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Max admins</Form.Label>
                <Form.Control type="number" min="0" value={form.maxAdmins} onChange={handleChange('maxAdmins')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Max projects</Form.Label>
                <Form.Control type="number" min="0" value={form.maxProjects} onChange={handleChange('maxProjects')} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Max users</Form.Label>
                <Form.Control type="number" min="0" value={form.maxUsers} onChange={handleChange('maxUsers')} />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group>
                <Form.Label className="platform-form-label">Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={form.description}
                  onChange={handleChange('description')}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="platform-form-label">Features (one per line)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={form.featuresText}
                  onChange={handleChange('featuresText')}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="platform-form-label">Enabled modules (comma separated)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={form.modulesText}
                  onChange={handleChange('modulesText')}
                  placeholder="*"
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Check
                type="checkbox"
                id="plan-active"
                label="Active"
                checked={form.isActive}
                onChange={handleChange('isActive')}
              />
            </Col>
            <Col md={6}>
              <Form.Check
                type="checkbox"
                id="plan-default"
                label="Default signup plan"
                checked={form.isDefault}
                onChange={handleChange('isDefault')}
              />
            </Col>
          </Row>
        </Form>
      </AppModal>
    </div>
  );
}
