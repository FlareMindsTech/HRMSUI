import React, { useCallback, useEffect, useState } from 'react';
import { Col, Form, Row, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  MdArrowBack,
  MdHistory,
  MdRefresh,
  MdSearch,
} from 'react-icons/md';
import Button from '../../Components/Common/Button';
import EmptyState from '../../Components/Common/EmptyState';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import { getPlatformAuditLogs } from '../../services/platformService';
import './PlatformDashboard.css';

const PAGE_SIZE = 25;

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

const actionLabel = (action = '') =>
  String(action)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const resolveOrgLabel = (organizationId) => {
  if (!organizationId) return 'Platform';
  if (typeof organizationId === 'object') {
    return organizationId.organizationName || organizationId.organizationCode || '—';
  }
  return String(organizationId);
};

export default function PlatformAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ source: 'platform', action: '', organizationId: '' });
  const [applied, setApplied] = useState({ source: 'platform', action: '', organizationId: '' });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await getPlatformAuditLogs({
        page,
        limit: PAGE_SIZE,
        source: applied.source,
        action: applied.action.trim(),
        organizationId: applied.organizationId.trim(),
      });
      setLogs(Array.isArray(payload?.data) ? payload.data : []);
      setPagination(payload?.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      setError(err?.message || 'Failed to load audit logs.');
      setLogs([]);
      setPagination({ page: 1, pages: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  }, [page, applied]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleApply = (event) => {
    event.preventDefault();
    setPage(1);
    setApplied({ ...filters });
  };

  const handleReset = () => {
    const reset = { source: 'platform', action: '', organizationId: '' };
    setFilters(reset);
    setApplied(reset);
    setPage(1);
  };

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <Link to="/platform" className="platform-back-link">
            <MdArrowBack /> Overview
          </Link>
          <h1 className="platform-title mt-2">Audit Logs</h1>
          <p className="platform-subtitle">
            Immutable governance trail for billing mode changes, plan changes,
            subscription assignments, status changes and quota overrides.
          </p>
        </div>
        <Button variant="secondary" icon={MdRefresh} onClick={loadLogs} loading={loading}>
          Refresh
        </Button>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />

      <div className="platform-card mb-3">
        <div className="platform-card-head">
          <div>
            <h2 className="platform-card-title">Filters</h2>
            <p className="platform-card-subtitle">
              {pagination.total || 0} event{pagination.total === 1 ? '' : 's'} match the current filter.
            </p>
          </div>
        </div>
        <Form className="platform-filter-body" onSubmit={handleApply}>
          <Row className="g-3 align-items-end">
            <Col md={3}>
              <Form.Group>
                <Form.Label className="platform-form-label">Source</Form.Label>
                <Form.Select
                  value={filters.source}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, source: event.target.value }))
                  }
                >
                  <option value="platform">Platform governance</option>
                  <option value="tenant">Tenant audit trail</option>
                  <option value="all">All sources</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="platform-form-label">Action</Form.Label>
                <Form.Control
                  value={filters.action}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, action: event.target.value }))
                  }
                  placeholder="BILLING_MODE_CHANGED"
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="platform-form-label">Organization ID</Form.Label>
                <Form.Control
                  value={filters.organizationId}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, organizationId: event.target.value }))
                  }
                  placeholder="MongoDB organization id"
                />
              </Form.Group>
            </Col>
            <Col md={2} className="d-flex gap-2">
              <Button type="submit" variant="primary" icon={MdSearch}>
                Apply
              </Button>
              <Button type="button" variant="outline-secondary" onClick={handleReset}>
                Reset
              </Button>
            </Col>
          </Row>
        </Form>
      </div>

      <div className="platform-card">
        <div className="table-responsive">
          <Table hover className="platform-table mb-0">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Source</th>
                <th>Organization</th>
                <th>Actor</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-4">
                    <LoadingSpinner message="Loading audit logs..." />
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <EmptyState
                  variant="table"
                  colSpan={6}
                  icon={MdHistory}
                  title="No audit events found"
                  description="Platform governance actions will appear here as they happen."
                />
              ) : (
                logs.map((log) => (
                  <tr key={`${log.source}-${log._id}`}>
                    <td className="platform-date">{formatDateTime(log.createdAt)}</td>
                    <td>
                      <div className="platform-org-name">{actionLabel(log.action)}</div>
                      <div className="platform-org-code">{log.action}</div>
                    </td>
                    <td>
                      <span className={`platform-chip ${log.source === 'PLATFORM' ? 'is-gold' : ''}`}>
                        {log.source === 'PLATFORM' ? 'PLATFORM' : 'TENANT'}
                      </span>
                    </td>
                    <td>{resolveOrgLabel(log.organizationId)}</td>
                    <td>
                      <div className="platform-owner-name">{log.actorName || '—'}</div>
                      <div className="platform-owner-email">{log.actorEmail || ''}</div>
                    </td>
                    <td className="platform-audit-details">{log.details || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
        <div className="platform-pagination">
          <span>
            Page {pagination.page || 1} of {pagination.pages || 1} • {pagination.total || 0} events
          </span>
          <div className="d-flex gap-2">
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={loading || (pagination.page || 1) <= 1}
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={loading || (pagination.page || 1) >= (pagination.pages || 1)}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
