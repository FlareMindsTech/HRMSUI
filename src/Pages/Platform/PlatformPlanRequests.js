import React, { useCallback, useEffect, useState } from 'react';
import { Form, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { MdArrowBack } from 'react-icons/md';
import Button from '../../Components/Common/Button';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import { getPlatformPlanRequests, updatePlatformPlanRequest } from '../../services/platformService';
import './PlatformDashboard.css';

const fmtDate = (v) =>
  v ? new Date(v).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
const money = (amount, currency = 'INR') =>
  currency === 'INR' ? `₹${Number(amount || 0).toLocaleString('en-IN')}` : `${currency} ${Number(amount || 0).toLocaleString('en-IN')}`;
const STATUS_LABEL = { PENDING: 'Waiting', DONE: 'Done', REJECTED: 'Declined' };
const STATUS_TONE = { PENDING: 'warning', DONE: 'success', REJECTED: 'secondary' };

export default function PlatformPlanRequests() {
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getPlatformPlanRequests({ status });
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load plan requests.');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const mark = async (row, next) => {
    setBusyId(row._id);
    try {
      await updatePlatformPlanRequest(row._id, { status: next });
      window.dispatchEvent(new CustomEvent('fmhrms:plan-requests-changed'));
      await load();
    } catch (err) {
      setError(err?.message || 'Could not update the request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <Link to="/platform" className="platform-back-link">
            <MdArrowBack /> Overview
          </Link>
          <h1 className="platform-title mt-2">Plan requests</h1>
          <p className="platform-subtitle">
            Companies asking for a paid plan. Collect the payment, change their plan on the company page, then mark the request Done.
          </p>
        </div>
        <Form.Select style={{ maxWidth: 200 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Show requests">
          <option value="PENDING">Waiting</option>
          <option value="DONE">Done</option>
          <option value="REJECTED">Declined</option>
          <option value="">All</option>
        </Form.Select>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />

      {loading ? (
        <LoadingSpinner />
      ) : rows.length === 0 ? (
        <div className="text-center text-muted py-5">No {status ? STATUS_LABEL[status]?.toLowerCase() : ''} requests.</div>
      ) : (
        <div className="table-responsive bg-white rounded-3 border">
          <Table hover className="mb-0 align-middle">
            <thead>
              <tr>
                <th>Company</th>
                <th>Wants</th>
                <th>Asked by</th>
                <th>Note</th>
                <th>When</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td>
                    <Link to={`/platform/organizations/${r.organizationId}`} className="fw-semibold">
                      {r.organizationName || 'Company'}
                    </Link>
                    <div className="small text-muted">Now on {r.currentPlanCode || '-'}</div>
                  </td>
                  <td>
                    <div className="fw-semibold">{r.requestedPlanName || r.requestedPlanCode}</div>
                    <div className="small text-muted">{money(r.requestedPrice, r.currency)}/month</div>
                  </td>
                  <td>
                    <div>{r.requestedByName || '-'}</div>
                    <div className="small text-muted">{[r.requestedByEmail, r.requestedByPhone].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td className="small" style={{ maxWidth: 240 }}>{r.note || '-'}</td>
                  <td className="small text-muted">{fmtDate(r.createdAt)}</td>
                  <td>
                    <span className={`badge bg-${STATUS_TONE[r.status] || 'secondary'}`}>{STATUS_LABEL[r.status] || r.status}</span>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-2">
                      <Link to={`/platform/organizations/${r.organizationId}`} className="btn btn-sm btn-outline-secondary">
                        Change plan
                      </Link>
                      {r.status === 'PENDING' ? (
                        <>
                          <Button size="sm" variant="primary" disabled={busyId === r._id} onClick={() => mark(r, 'DONE')}>
                            Mark done
                          </Button>
                          <Button size="sm" variant="secondary" disabled={busyId === r._id} onClick={() => mark(r, 'REJECTED')}>
                            Decline
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="secondary" disabled={busyId === r._id} onClick={() => mark(r, 'PENDING')}>
                          Reopen
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}
