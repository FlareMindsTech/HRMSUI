import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  MdArrowBack,
  MdBlock,
  MdBusiness,
  MdCheckCircle,
  MdRefresh,
} from 'react-icons/md';
import AppModal from '../../Components/Common/AppModal';
import Button from '../../Components/Common/Button';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import SearchInput from '../../Components/Common/SearchInput';
import StatusBadge from '../../Components/Common/StatusBadge';
import {
  getPlatformOrganizations,
  getPlatformOverview,
  updatePlatformOrganizationStatus,
} from '../../services/platformService';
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

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'TRIAL', label: 'Trial' },
  { key: 'COMPLIMENTARY', label: 'Complimentary' },
  { key: 'SUSPENDED', label: 'Suspended' },
];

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

export default function PlatformOrganizations() {
  const [organizations, setOrganizations] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    active: 0,
    trial: 0,
    complimentary: 0,
    suspended: 0,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [countsLoading, setCountsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadSummaryCounts = useCallback(async () => {
    setCountsLoading(true);
    try {
      const payload = await getPlatformOverview();
      const orgSummary = payload?.data?.organizations || {};
      setCounts({
        total: orgSummary.total ?? payload?.data?.totalOrganizations ?? 0,
        active: orgSummary.active ?? payload?.data?.activeOrganizations ?? 0,
        trial: orgSummary.trial ?? 0,
        complimentary: orgSummary.complimentary ?? 0,
        suspended: orgSummary.suspended ?? payload?.data?.suspendedOrganizations ?? 0,
      });
    } catch {
      // Non-fatal: table still loads cleanly
    } finally {
      setCountsLoading(false);
    }
  }, []);

  const loadOrganizations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        search: search.trim(),
        limit: 100,
      };
      if (statusFilter !== 'ALL') {
        params.status = statusFilter;
      }
      const payload = await getPlatformOrganizations(params);
      setOrganizations(Array.isArray(payload?.data) ? payload.data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load organizations.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadSummaryCounts();
  }, [loadSummaryCounts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrganizations();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadOrganizations]);

  const handleRefresh = () => {
    loadSummaryCounts();
    loadOrganizations();
  };

  const handleConfirmStatusChange = async () => {
    if (!confirmTarget) return;
    const nextStatus = confirmTarget.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setActionLoading(true);
    setError('');
    try {
      const payload = await updatePlatformOrganizationStatus(confirmTarget._id, nextStatus);
      setSuccess(
        payload?.message ||
          `Organization '${confirmTarget.organizationName}' updated successfully.`
      );
      setConfirmTarget(null);
      await Promise.all([loadSummaryCounts(), loadOrganizations()]);
    } catch (err) {
      setError(err?.message || 'Failed to update organization status.');
    } finally {
      setActionLoading(false);
    }
  };

  const filterCountMap = useMemo(
    () => ({
      ALL: counts.total,
      ACTIVE: counts.active,
      TRIAL: counts.trial,
      COMPLIMENTARY: counts.complimentary,
      SUSPENDED: counts.suspended,
    }),
    [counts]
  );

  const willSuspend = confirmTarget ? confirmTarget.status !== 'SUSPENDED' : false;
  const actionLabelText = willSuspend ? 'Suspend' : 'Activate';

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <Link to="/platform" className="platform-back-link">
            <MdArrowBack /> Overview
          </Link>
          <h1 className="platform-title mt-2">Organizations</h1>
          <p className="platform-subtitle">
            Monitor tenant organizations, subscription plans, branch and seat usage,
            and workspace access. Select any organization to inspect its 360° view.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="secondary"
            icon={MdRefresh}
            onClick={handleRefresh}
            loading={loading || countsLoading}
          >
            Refresh
          </Button>
        </div>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />
      <FeedbackAlert variant="success" message={success} dismissible onClose={() => setSuccess('')} />

      <div className="platform-card">
        <div className="platform-card-head">
          <div className="platform-org-toolbar">
            <div>
              <h2 className="platform-card-title">Tenant Directory</h2>
              <p className="platform-card-subtitle">
                Showing {organizations.length} organization{organizations.length === 1 ? '' : 's'}
                {statusFilter !== 'ALL' ? ` in ${statusFilter.toLowerCase()} state` : ''}.
              </p>
            </div>
            <div className="platform-filter-pills" role="group" aria-label="Filter organizations by status">
              {STATUS_FILTERS.map((filter) => {
                const isSelected = statusFilter === filter.key;
                const badgeCount = filterCountMap[filter.key] ?? 0;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    className={`platform-filter-pill ${isSelected ? 'is-active' : ''}`}
                    onClick={() => setStatusFilter(filter.key)}
                  >
                    <span>{filter.label}</span>
                    <span className="platform-filter-count">
                      {countsLoading ? '—' : badgeCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="platform-card-tools">
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, code, or email..."
              ariaLabel="Search organizations"
            />
          </div>
        </div>

        <div className="table-responsive">
          <Table hover className="platform-table mb-0">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Founding Owner</th>
                <th>Plan</th>
                <th>Subscription</th>
                <th className="text-center">Branches</th>
                <th className="text-center">Employees</th>
                <th>Created</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    <LoadingSpinner message="Loading organizations..." />
                  </td>
                </tr>
              ) : organizations.length === 0 ? (
                <EmptyState
                  variant="table"
                  colSpan={8}
                  icon={MdBusiness}
                  title="No organizations found"
                  description={
                    search || statusFilter !== 'ALL'
                      ? 'Try clearing your search or choosing another status filter.'
                      : 'Organizations will appear here once tenants are provisioned.'
                  }
                />
              ) : (
                organizations.map((organization) => (
                  <tr key={organization._id}>
                    <td>
                      <Link
                        to={`/platform/organizations/${organization._id}`}
                        className="platform-org-link"
                      >
                        {organization.organizationName || 'Unnamed organization'}
                      </Link>
                      <div className="platform-org-code">
                        {organization.organizationCode || organization._id}
                      </div>
                    </td>
                    <td>
                      <div className="platform-owner-name">
                        {organization.ownerName || 'Not assigned'}
                      </div>
                      <div className="platform-owner-email">
                        {organization.ownerEmail || '—'}
                      </div>
                    </td>
                    <td>
                      <span className="platform-chip">
                        {organization.subscriptionPlan || 'TRIAL'}
                      </span>
                    </td>
                    <td>
                      <StatusBadge
                        status={
                          organization.status === 'SUSPENDED'
                            ? 'SUSPENDED'
                            : organization.subscriptionStatus || organization.status
                        }
                        map={STATUS_MAP}
                      />
                    </td>
                    <td className="text-center">{organization.branchCount ?? 0}</td>
                    <td className="text-center">{organization.employeeCount ?? 0}</td>
                    <td className="platform-date">{formatDate(organization.createdAt)}</td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-2">
                        <Link
                          to={`/platform/organizations/${organization._id}`}
                          className="platform-table-link"
                        >
                          Inspect (360°)
                        </Link>
                        <Button
                          size="sm"
                          variant={
                            organization.status === 'SUSPENDED'
                              ? 'outline-success'
                              : 'outline-danger'
                          }
                          onClick={() => setConfirmTarget(organization)}
                        >
                          {organization.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}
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
        show={Boolean(confirmTarget)}
        onClose={() => {
          if (!actionLoading) setConfirmTarget(null);
        }}
        size="sm"
        title={`${actionLabelText} organization`}
        subtitle={confirmTarget?.organizationName || ''}
        icon={willSuspend ? <MdBlock /> : <MdCheckCircle />}
        footer={
          <>
            <button
              type="button"
              className="fm-modal-btn-cancel"
              onClick={() => setConfirmTarget(null)}
              disabled={actionLoading}
            >
              Cancel
            </button>
            <button
              type="button"
              className="fm-modal-btn-submit"
              onClick={handleConfirmStatusChange}
              disabled={actionLoading}
            >
              {actionLoading ? 'Updating...' : actionLabelText}
            </button>
          </>
        }
      >
        <p className="mb-2">
          Are you sure you want to {actionLabelText.toLowerCase()}{' '}
          <strong>{confirmTarget?.organizationName}</strong>?
        </p>
        <p className="small text-muted mb-0">
          {willSuspend
            ? 'All users in this organization will be blocked from signing in until it is activated again.'
            : 'Users in this organization will be able to sign in again.'}
        </p>
      </AppModal>
    </div>
  );
}
