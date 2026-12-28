import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Form, Row } from 'react-bootstrap';
import { MdAdd, MdPrint, MdReceiptLong } from 'react-icons/md';
import Button from '../Common/Button';
import StatusBadge from '../Common/StatusBadge';
import LoadingSpinner from '../Common/LoadingSpinner';
import { AppModal } from '../Common/AppModal';
import { toast } from '../Common/StateToast';
import {
  getOrganizationPayments,
  recordOrganizationPayment,
  voidOrganizationPayment,
} from '../../services/platformService';
import './OrgPaymentsCard.css';

const METHODS = [
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
];
const MONTH_CHOICES = [1, 3, 6, 12];
const DAY = 86400000;

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const day = (v) =>
  v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const todayKey = () => new Date().toISOString().slice(0, 10);
const methodLabel = (m) => METHODS.find((x) => x.value === m)?.label || m;

const addMonths = (date, months) => {
  const d = new Date(date);
  const dd = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + Number(months));
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dd, last));
  return d;
};

const suggested = (plan, months) => {
  if (!plan) return 0;
  if (months % 12 === 0 && plan.annualPrice > 0) return plan.annualPrice * (months / 12);
  return (plan.monthlyPrice || 0) * months;
};

/** Opens a printable receipt in a new window. */
const printReceipt = (payment, orgName) => {
  const w = window.open('', '_blank', 'width=720,height=820');
  if (!w) return;
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  w.document.write(`<!DOCTYPE html><html><head><title>${esc(payment.invoiceNumber)}</title>
<style>body{font-family:Arial,sans-serif;color:#0F172A;padding:40px;max-width:640px;margin:auto}
h1{font-size:22px;margin:0}.muted{color:#64748B;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:24px}
td{padding:10px 0;border-bottom:1px solid #E2E8F0;font-size:14px}td:last-child{text-align:right;font-weight:600}
.total td{font-size:18px;border-bottom:2px solid #0F172A}</style></head><body>
<h1>Payment receipt</h1><div class="muted">FM-HRMS subscription</div>
<p class="muted" style="margin-top:20px">Receipt no. <b>${esc(payment.invoiceNumber)}</b><br/>Date ${esc(day(payment.paidOn))}</p>
<p><b>Billed to:</b> ${esc(orgName)}</p>
<table>
<tr><td>Plan</td><td>${esc(payment.planName || '—')}</td></tr>
<tr><td>Period</td><td>${esc(day(payment.periodStart))} to ${esc(day(payment.periodEnd))} (${payment.months} month${payment.months === 1 ? '' : 's'})</td></tr>
<tr><td>Payment method</td><td>${esc(methodLabel(payment.method))}${payment.reference ? ` · ${esc(payment.reference)}` : ''}</td></tr>
<tr class="total"><td>Amount received</td><td>${esc(inr(payment.amount))}</td></tr>
</table>
${payment.status === 'VOID' ? '<p style="color:#B91C1C;font-weight:700;margin-top:20px">VOID</p>' : ''}
<p class="muted" style="margin-top:32px">This is a computer generated receipt.</p>
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
};

export default function OrgPaymentsCard({ organizationId, organizationName, onChanged }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [voiding, setVoiding] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [form, setForm] = useState({ planId: '', months: 1, amount: '', method: 'UPI', reference: '', paidOn: todayKey(), notes: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getOrganizationPayments(organizationId));
    } catch (err) {
      toast.error('Could not load payments', err.message);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    load();
  }, [load]);

  const plans = useMemo(() => data?.plans || [], [data]);
  const selectedPlan = plans.find((p) => p._id === form.planId) || null;

  const openForm = () => {
    const planId = data?.subscription?.plan?._id || plans[0]?._id || '';
    const plan = plans.find((p) => p._id === planId);
    setForm({ planId, months: 1, amount: String(suggested(plan, 1) || ''), method: 'UPI', reference: '', paidOn: todayKey(), notes: '' });
    setOpen(true);
  };

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const pickMonths = (months) =>
    setForm((f) => ({ ...f, months, amount: String(suggested(plans.find((p) => p._id === f.planId), months) || f.amount) }));
  const pickPlan = (e) => {
    const planId = e.target.value;
    setForm((f) => ({ ...f, planId, amount: String(suggested(plans.find((p) => p._id === planId), f.months) || f.amount) }));
  };

  // Same rule as the server: extend from the current end date if it is still running.
  const preview = useMemo(() => {
    const end = data?.subscription?.endDate ? new Date(data.subscription.endDate) : null;
    const paid = new Date(form.paidOn || todayKey());
    const start = end && end > paid ? new Date(end.getTime() + DAY) : paid;
    return { start, end: new Date(addMonths(start, form.months).getTime() - DAY) };
  }, [data, form.paidOn, form.months]);

  const submit = async () => {
    if (form.amount === '' || Number(form.amount) < 0) {
      toast.error('Enter the amount received');
      return;
    }
    setSaving(true);
    try {
      const res = await recordOrganizationPayment(organizationId, { ...form, amount: Number(form.amount), months: Number(form.months) });
      toast.success('Payment recorded', res?.message);
      setOpen(false);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error('Could not record the payment', err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmVoid = async () => {
    if (!voidReason.trim()) {
      toast.error('Give a reason for voiding');
      return;
    }
    setSaving(true);
    try {
      const res = await voidOrganizationPayment(voiding._id, voidReason.trim());
      toast.success('Payment voided', res?.message);
      setVoiding(null);
      setVoidReason('');
      await load();
      onChanged?.();
    } catch (err) {
      toast.error('Could not void the payment', err.message);
    } finally {
      setSaving(false);
    }
  };

  const payments = data?.payments || [];
  const totalPaid = payments.filter((p) => p.status === 'RECORDED').reduce((s, p) => s + p.amount, 0);

  return (
    <div className="platform-card mb-3">
      <div className="platform-card-head">
        <div>
          <h2 className="platform-card-title">Payments</h2>
          <p className="platform-card-subtitle">
            {data?.subscription?.endDate
              ? `Paid till ${day(data.subscription.endDate)} · ${inr(totalPaid)} received in total`
              : 'Record UPI, bank or cash payments. Each payment extends the subscription.'}
          </p>
        </div>
        <Button variant="primary" icon={MdAdd} onClick={openForm} disabled={loading}>
          Record payment
        </Button>
      </div>

      {loading ? (
        <div className="py-4 text-center"><LoadingSpinner /></div>
      ) : payments.length === 0 ? (
        <div className="platform-empty-note">No payments recorded yet.</div>
      ) : (
        <div className="table-responsive">
          <table className="orgpay-table">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Paid on</th>
                <th>Plan and period</th>
                <th>Method</th>
                <th className="num">Amount</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id} className={p.status === 'VOID' ? 'is-void' : ''}>
                  <td className="fw-semibold">{p.invoiceNumber}</td>
                  <td>{day(p.paidOn)}</td>
                  <td>
                    <div>{p.planName || '—'} · {p.months} mo</div>
                    <div className="orgpay-sub">{day(p.periodStart)} to {day(p.periodEnd)}</div>
                  </td>
                  <td>
                    <div>{methodLabel(p.method)}</div>
                    {p.reference && <div className="orgpay-sub">{p.reference}</div>}
                  </td>
                  <td className="num fw-semibold">{inr(p.amount)}</td>
                  <td>
                    <StatusBadge
                      status={p.status}
                      map={{ RECORDED: { label: 'Received', variant: 'success' }, VOID: { label: 'Void', variant: 'danger' } }}
                    />
                    {p.status === 'VOID' && p.voidReason && <div className="orgpay-sub">{p.voidReason}</div>}
                  </td>
                  <td className="text-end text-nowrap">
                    <Button size="sm" variant="outline" icon={MdPrint} onClick={() => printReceipt(p, organizationName)}>
                      Receipt
                    </Button>
                    {data.latestPaymentId === p._id && (
                      <Button size="sm" variant="danger" className="ms-2" onClick={() => setVoiding(p)}>
                        Void
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AppModal show={open} onHide={() => !saving && setOpen(false)} centered>
        <AppModal.Header closeButton>
          <AppModal.Title>Record payment: {organizationName}</AppModal.Title>
        </AppModal.Header>
        <AppModal.Body>
          <Row className="g-3">
            <Col md={6}>
              <Form.Label className="platform-form-label">Plan</Form.Label>
              <Form.Select value={form.planId} onChange={pickPlan}>
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({inr(p.monthlyPrice)}/month)
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label className="platform-form-label">Paid for</Form.Label>
              <div className="orgpay-chips">
                {MONTH_CHOICES.map((m) => (
                  <button
                    type="button"
                    key={m}
                    className={`orgpay-chip ${Number(form.months) === m ? 'is-active' : ''}`}
                    onClick={() => pickMonths(m)}
                  >
                    {m === 12 ? '1 year' : `${m} month${m === 1 ? '' : 's'}`}
                  </button>
                ))}
              </div>
            </Col>
            <Col md={6}>
              <Form.Label className="platform-form-label">Amount received (₹)</Form.Label>
              <Form.Control type="number" min="0" step="1" value={form.amount} onChange={setField('amount')} />
              {selectedPlan && Number(form.amount) !== suggested(selectedPlan, Number(form.months)) && (
                <Form.Text className="text-muted">Plan price: {inr(suggested(selectedPlan, Number(form.months)))}</Form.Text>
              )}
            </Col>
            <Col md={6}>
              <Form.Label className="platform-form-label">Paid on</Form.Label>
              <Form.Control type="date" max={todayKey()} value={form.paidOn} onChange={setField('paidOn')} />
            </Col>
            <Col md={6}>
              <Form.Label className="platform-form-label">Method</Form.Label>
              <Form.Select value={form.method} onChange={setField('method')}>
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label className="platform-form-label">Reference (UTR / cheque no.)</Form.Label>
              <Form.Control value={form.reference} maxLength={120} onChange={setField('reference')} />
            </Col>
            <Col xs={12}>
              <Form.Label className="platform-form-label">Notes</Form.Label>
              <Form.Control as="textarea" rows={2} maxLength={500} value={form.notes} onChange={setField('notes')} />
            </Col>
          </Row>
          <div className="orgpay-preview">
            <MdReceiptLong aria-hidden="true" />
            <div>
              Subscription will be <b>Active</b> from <b>{day(preview.start)}</b> to <b>{day(preview.end)}</b>.
              A receipt number is created automatically.
            </div>
          </div>
        </AppModal.Body>
        <AppModal.Footer>
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="primary" onClick={submit} loading={saving}>Save payment</Button>
        </AppModal.Footer>
      </AppModal>

      <AppModal show={Boolean(voiding)} onHide={() => !saving && setVoiding(null)} centered>
        <AppModal.Header closeButton>
          <AppModal.Title>Void {voiding?.invoiceNumber}</AppModal.Title>
        </AppModal.Header>
        <AppModal.Body>
          <p className="mb-2">
            The subscription goes back to how it was before this payment
            {voiding?.periodStart ? ` (paid till before ${day(voiding.periodStart)})` : ''}. The receipt stays in the list marked Void.
          </p>
          <Form.Label className="platform-form-label">Reason</Form.Label>
          <Form.Control value={voidReason} maxLength={300} onChange={(e) => setVoidReason(e.target.value)} />
        </AppModal.Body>
        <AppModal.Footer>
          <Button variant="secondary" onClick={() => setVoiding(null)} disabled={saving}>Cancel</Button>
          <Button variant="danger" onClick={confirmVoid} loading={saving}>Void payment</Button>
        </AppModal.Footer>
      </AppModal>
    </div>
  );
}
