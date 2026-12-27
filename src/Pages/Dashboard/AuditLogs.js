import React, { useState, useEffect, useCallback } from 'react';
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import { Row, Col, Card, Form } from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import { MdRefresh, MdVisibility } from 'react-icons/md';
import DataTable from '../../Components/Common/DataTable';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import EmptyState from '../../Components/Common/EmptyState';
import { toastAlert } from '../../Components/Common/StateToast';
import PaginationBar from '../../Components/Common/PaginationBar';
import SearchInput from '../../Components/Common/SearchInput';
import { getAuditLogs } from '../../services/auditLogService';
import './AuditLogs.css';

const MODULES = [
  'ALL',
  'ATTENDANCE',
  'PROJECTS',
  'USER_MANAGEMENT',
  'LEAVE',
  'ASSETS',
  'ORGANISATION',
  'APPROVAL_WORKFLOW',
  'AUTH',
  'ONBOARDING',
  'RESIGNATION',
  'OFFBOARDING',
  'REIMBURSEMENT',
  'PLATFORM',
];

// ── Helpers that turn raw audit snapshots into a readable "what changed" list ──
const HIDDEN_KEYS = new Set(['_id', '__v', 'id', 'createdAt', 'updatedAt', 'organizationId', 'tenantId', 'createdBy', 'updatedBy']);

const isBufferId = (v) =>
  v && typeof v === 'object' && !Array.isArray(v) && v.buffer && typeof v.buffer === 'object' &&
  Object.keys(v).length === 1;

// Older entries stored ObjectIds as {buffer:{0:..,11:..}}: turn them back into hex ids.
export const normalizeAuditValue = (v) => {
  if (v === null || v === undefined || typeof v !== 'object') return v;
  if (isBufferId(v)) {
    return Object.values(v.buffer).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  }
  if (Array.isArray(v)) return v.map(normalizeAuditValue);
  const out = {};
  Object.entries(v).forEach(([k, val]) => {
    out[k] = normalizeAuditValue(val);
  });
  return out;
};

const flatten = (obj, prefix = '', depth = 0, out = {}) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  Object.entries(obj).forEach(([k, v]) => {
    if (HIDDEN_KEYS.has(k)) return;
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && depth < 2) {
      flatten(v, path, depth + 1, out);
    } else {
      out[path] = v;
    }
  });
  return out;
};

export const humanizeKey = (path) =>
  path
    .split('.')
    .map((part) =>
      part
        .replace(/Id$/, '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .replace(/^./, (c) => c.toUpperCase())
    )
    .join(' › ');

const humanizeCode = (code = '') =>
  String(code)
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());

const formatValue = (v) => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (Array.isArray(v)) {
    if (v.length === 0) return '—';
    if (v.every((x) => typeof x !== 'object')) return v.join(', ');
    return `${v.length} item${v.length === 1 ? '' : 's'}`;
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

export const buildAuditChanges = (prevRaw, nextRaw) => {
  const prev = flatten(normalizeAuditValue(prevRaw) || {});
  const next = flatten(normalizeAuditValue(nextRaw) || {});
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)]));
  return keys
    .filter((k) => JSON.stringify(prev[k] ?? null) !== JSON.stringify(next[k] ?? null))
    .map((k) => ({ key: k, label: humanizeKey(k), before: formatValue(prev[k]), after: formatValue(next[k]) }));
};

function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [alert, setAlert] = useState(null);
  useEffect(() => {
    if (alert) {
      toastAlert(alert);
      setAlert(null);
    }
  }, [alert]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [showRaw, setShowRaw] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: 15,
      };
      if (moduleFilter !== 'ALL') params.module = moduleFilter;
      if (search) params.action = search;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await getAuditLogs(params);
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setLogs(list);
      setTotal(res.pagination?.total || list.length);
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Failed to load audit logs.' });
    } finally {
      setLoading(false);
    }
  }, [page, moduleFilter, search, startDate, endDate]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) =>
        row.createdAt ? (
          <div className="audit-when">
            <div>{new Date(row.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
            <small>{new Date(row.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</small>
          </div>
        ) : '—',
    },
    {
      key: 'module',
      header: 'Module',
      render: (row) => <span className="audit-module-chip">{humanizeCode(row.module || 'SYSTEM')}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => <span className="audit-action-text">{humanizeCode(row.action)}</span>,
    },
    {
      key: 'performedBy',
      header: 'User',
      render: (row) => (
        <div>
          <div>
            {row.performedBy?.firstName
              ? `${row.performedBy.firstName} ${row.performedBy.lastName || ''}`
              : 'System / Background'}
          </div>
          <small className="text-muted">{row.performedBy?.email || row.ipAddress || ''}</small>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      render: (row) => (
        <div className="audit-details-cell" title={row.details}>
          {row.details || 'N/A'}
        </div>
      ),
    },
    {
      key: 'view',
      header: '',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setShowRaw(false);
            setSelectedLog(row);
          }}
          className="d-flex align-items-center gap-1"
        >
          <MdVisibility /> View
        </Button>
      ),
    },
  ];

  return (
    <PageShell className="audit-logs-page-shell">
        <PageHeader
        title="Audit Logs"
        subtitle="A record of who changed what, and when. Use it to trace a wrong change or show proof during an audit. Entries can't be edited or deleted."
        actions={
          <Button variant="outline" onClick={loadLogs} className="d-flex align-items-center gap-1">
            <MdRefresh /> Refresh Logs
          </Button>
        }
      />


        <Card className="audit-logs-card">
          <Row className="mb-3 g-2 align-items-center">
            <Col md={4}>
              <SearchInput
                value={search}
                onChange={(val) => setSearch(val)}
                placeholder="Search by action name (e.g. UPDATE, CREATE)..."
              />
            </Col>
            <Col md={3}>
              <Form.Select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
              >
                {MODULES.map((m) => (
                  <option key={m} value={m}>{m === 'ALL' ? 'All Modules' : m}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={2}>
              <Form.Control
                type="date"
                placeholder="From Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Col>
            <Col md={2}>
              <Form.Control
                type="date"
                placeholder="To Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Col>
            <Col md={1}>
              {(startDate || endDate || search || moduleFilter !== 'ALL') && (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setSearch('');
                    setModuleFilter('ALL');
                    setStartDate('');
                    setEndDate('');
                  }}
                  title="Clear Filters"
                >
                  Reset
                </Button>
              )}
            </Col>
          </Row>

          <DataTable
            columns={columns}
            rows={logs}
            loading={loading}
            loadingComponent={<LoadingSpinner variant="table" />}
            emptyComponent={<EmptyState message="No audit logs matched the criteria." variant="table" />}
            className="align-middle"
          />

          {total > 15 && (
            <PaginationBar
              page={page}
              totalPages={Math.ceil(total / 15)}
              onPageChange={(p) => setPage(p)}
            />
          )}
        </Card>

        {/* Inspect Log Details Modal */}
        <Modal show={Boolean(selectedLog)} onHide={() => setSelectedLog(null)} size="lg" centered>
          <Modal.Header closeButton>
            <Modal.Title>Change details</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedLog && (() => {
              const changes = buildAuditChanges(selectedLog.previousState, selectedLog.newState);
              const who = selectedLog.performedBy?.firstName
                ? `${selectedLog.performedBy.firstName} ${selectedLog.performedBy.lastName || ''}`.trim()
                : 'System';
              return (
                <>
                  <p className="audit-modal-summary">{selectedLog.details || humanizeCode(selectedLog.action)}</p>
                  <dl className="audit-meta-grid">
                    <div><dt>Who</dt><dd>{who}{selectedLog.performedBy?.email ? <small>{selectedLog.performedBy.email}</small> : null}</dd></div>
                    <div><dt>When</dt><dd>{selectedLog.createdAt ? new Date(selectedLog.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</dd></div>
                    <div><dt>Area</dt><dd>{humanizeCode(selectedLog.module)}</dd></div>
                    <div><dt>Action</dt><dd>{humanizeCode(selectedLog.action)}</dd></div>
                  </dl>

                  {(selectedLog.previousState || selectedLog.newState) && (
                    <>
                      <h6 className="audit-section-title">What changed</h6>
                      {changes.length === 0 ? (
                        <p className="text-muted small mb-0">No field values changed.</p>
                      ) : (
                        <div className="audit-changes-wrap">
                          <table className="audit-changes-table">
                            <thead>
                              <tr><th>Field</th><th>Before</th><th>After</th></tr>
                            </thead>
                            <tbody>
                              {changes.map((c) => (
                                <tr key={c.key}>
                                  <td className="audit-change-field">{c.label}</td>
                                  <td className="audit-change-before">{c.before}</td>
                                  <td className="audit-change-after">{c.after}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      <button type="button" className="audit-raw-toggle" onClick={() => setShowRaw((v) => !v)}>
                        {showRaw ? 'Hide technical data' : 'Show technical data'}
                      </button>
                      {showRaw && (
                        <pre className="audit-diff-pre">
                          {JSON.stringify(
                            {
                              resourceId: selectedLog.resourceId,
                              ip: selectedLog.ipAddress,
                              before: normalizeAuditValue(selectedLog.previousState),
                              after: normalizeAuditValue(selectedLog.newState),
                            },
                            null,
                            2
                          )}
                        </pre>
                      )}
                    </>
                  )}
                </>
              );
            })()}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline" onClick={() => setSelectedLog(null)}>
              Close
            </Button>
          </Modal.Footer>
        </Modal>
    </PageShell>
  );
}

export default AuditLogs;
