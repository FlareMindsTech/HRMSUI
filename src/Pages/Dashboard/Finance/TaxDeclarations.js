import React, { useCallback, useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import Button from "../../../Components/Common/Button";
import FeedbackAlert from "../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../Components/Common/LoadingSpinner";
import {
  currentFinancialYear,
  formatINR,
  getMyTaxDeclarationApi,
  listTaxDeclarationsApi,
  reviewTaxDeclarationApi,
  submitMyTaxDeclarationApi,
} from "../../../Api/Finance/financeBasicApi";

export const TAX_ITEMS = [
  { key: "section80C", label: "Section 80C", hint: "PF, PPF, ELSS, LIC, tuition fees (limit 1,50,000)" },
  { key: "section80D", label: "Section 80D", hint: "Health insurance premium" },
  { key: "nps80CCD1B", label: "NPS 80CCD(1B)", hint: "Extra NPS contribution (limit 50,000)" },
  { key: "hraRentPaid", label: "Rent paid (HRA)", hint: "Annual rent paid" },
  { key: "homeLoanInterest", label: "Home loan interest (24b)", hint: "Interest on housing loan" },
  { key: "otherDeductions", label: "Other deductions", hint: "80E, 80G and others" },
];

const STATUS_PILL = {
  SUBMITTED: { cls: "fin-pill--warn", label: "Submitted" },
  APPROVED: { cls: "fin-pill--ok", label: "Approved" },
  REJECTED: { cls: "fin-pill--bad", label: "Rejected" },
};

const fyOptions = () => {
  const current = currentFinancialYear();
  const start = Number(current.slice(0, 4));
  return [start - 1, start, start + 1].map((y) => `${y}-${String((y + 1) % 100).padStart(2, "0")}`);
};

const emptyItems = () => Object.fromEntries(TAX_ITEMS.map((i) => [i.key, ""]));

function MyDeclaration({ fy }) {
  const [regime, setRegime] = useState("NEW");
  const [items, setItems] = useState(emptyItems());
  const [notes, setNotes] = useState("");
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setAlert(null);
    getMyTaxDeclarationApi(fy)
      .then((data) => {
        if (cancelled) return;
        const d = data?.declaration;
        setRecord(d);
        setRegime(d?.regime || "NEW");
        setItems(d ? Object.fromEntries(TAX_ITEMS.map((i) => [i.key, d.items?.[i.key] ? String(d.items[i.key]) : ""])) : emptyItems());
        setNotes(d?.notes || "");
      })
      .catch((err) => !cancelled && setAlert({ variant: "danger", message: err.message }))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [fy]);

  const locked = record?.status === "APPROVED";
  const total = TAX_ITEMS.reduce((sum, i) => sum + (Number(items[i.key]) || 0), 0);

  const submit = async (event) => {
    event.preventDefault();
    if (TAX_ITEMS.some((i) => items[i.key] !== "" && (!(Number(items[i.key]) >= 0)))) {
      setAlert({ variant: "warning", message: "Amounts must be zero or more." });
      return;
    }
    setSaving(true);
    try {
      const saved = await submitMyTaxDeclarationApi({ financialYear: fy, regime, items, notes });
      setRecord(saved);
      setAlert({ variant: "success", message: "Declaration submitted. HR will review it." });
    } catch (err) {
      setAlert({ variant: "danger", message: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="d-flex justify-content-center py-4"><LoadingSpinner /></div>;

  return (
    <div className="fin-card">
      {alert && <FeedbackAlert variant={alert.variant} message={alert.message} dismissible onClose={() => setAlert(null)} className="mb-3" />}
      {record && (
        <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
          <span className={`fin-pill ${STATUS_PILL[record.status]?.cls || "fin-pill--muted"}`}>
            {STATUS_PILL[record.status]?.label || record.status}
          </span>
          {record.reviewNote && <span className="small text-muted">HR note: {record.reviewNote}</span>}
        </div>
      )}
      <Form onSubmit={submit}>
        <Form.Group className="mb-3">
          <Form.Label className="fw-semibold">Tax regime</Form.Label>
          <div className="d-flex gap-4">
            {[["NEW", "New regime"], ["OLD", "Old regime"]].map(([value, label]) => (
              <Form.Check
                key={value}
                type="radio"
                id={`regime-${value}`}
                name="regime"
                label={label}
                checked={regime === value}
                disabled={locked}
                onChange={() => setRegime(value)}
              />
            ))}
          </div>
          {regime === "NEW" && (
            <Form.Text className="text-muted">Most deductions below do not apply in the new regime; you can still record them.</Form.Text>
          )}
        </Form.Group>
        <div className="fin-form-grid mb-3">
          {TAX_ITEMS.map((item) => (
            <Form.Group key={item.key}>
              <Form.Label className="mb-1">{item.label} (annual)</Form.Label>
              <Form.Control
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={items[item.key]}
                disabled={locked}
                onChange={(e) => setItems({ ...items, [item.key]: e.target.value })}
                placeholder="0"
              />
              <Form.Text className="text-muted">{item.hint}</Form.Text>
            </Form.Group>
          ))}
        </div>
        <Form.Group className="mb-3">
          <Form.Label>Notes for HR (optional)</Form.Label>
          <Form.Control as="textarea" rows={2} maxLength={1000} value={notes} disabled={locked} onChange={(e) => setNotes(e.target.value)} />
        </Form.Group>
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <span className="fw-semibold">Total declared: {formatINR(total)}</span>
          {!locked && (
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? "Submitting..." : record ? "Update and resubmit" : "Submit declaration"}
            </Button>
          )}
        </div>
      </Form>
    </div>
  );
}

function ReviewList({ fy, readOnly = false }) {
  const [status, setStatus] = useState("SUBMITTED");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    listTaxDeclarationsApi(fy, status)
      .then(setRows)
      .catch((err) => setAlert({ variant: "danger", message: err.message }))
      .finally(() => setLoading(false));
  }, [fy, status]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row, decision, note = "") => {
    try {
      await reviewTaxDeclarationApi(row._id, decision, note);
      setAlert({ variant: "success", message: `Declaration ${decision === "APPROVED" ? "approved" : "rejected"}.` });
      setRejecting(null);
      setReason("");
      load();
    } catch (err) {
      setAlert({ variant: "danger", message: err.message });
    }
  };

  return (
    <div className="fin-card mt-3">
      <div className="fin-toolbar">
        <h6 className="fw-bold mb-0">Employee declarations</h6>
        <label className="fin-month">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="SUBMITTED">Waiting for review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="">All</option>
          </select>
        </label>
      </div>
      {alert && <FeedbackAlert variant={alert.variant} message={alert.message} dismissible onClose={() => setAlert(null)} className="mb-3" />}
      {loading ? (
        <div className="d-flex justify-content-center py-4"><LoadingSpinner /></div>
      ) : rows.length === 0 ? (
        <div className="fin-empty">No declarations in this view.</div>
      ) : (
        <div className="table-responsive">
          <table className="fin-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Regime</th>
                <th className="num">80C</th>
                <th className="num">80D</th>
                <th className="num">Rent</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const total = TAX_ITEMS.reduce((sum, i) => sum + (Number(row.items?.[i.key]) || 0), 0);
                return (
                  <tr key={row._id}>
                    <td>
                      <div className="fw-semibold">{row.employee?.name || "Employee"}</div>
                      <div className="small text-muted">{row.employee?.employeeCode}</div>
                    </td>
                    <td>{row.regime === "OLD" ? "Old" : "New"}</td>
                    <td className="num">{formatINR(row.items?.section80C)}</td>
                    <td className="num">{formatINR(row.items?.section80D)}</td>
                    <td className="num">{formatINR(row.items?.hraRentPaid)}</td>
                    <td className="num fw-semibold">{formatINR(total)}</td>
                    <td>
                      <span className={`fin-pill ${STATUS_PILL[row.status]?.cls || "fin-pill--muted"}`}>
                        {STATUS_PILL[row.status]?.label || row.status}
                      </span>
                    </td>
                    <td>
                      {!readOnly && row.status === "SUBMITTED" && rejecting !== row._id && (
                        <div className="d-flex gap-2 justify-content-end">
                          <Button size="sm" variant="primary" onClick={() => decide(row, "APPROVED")}>Approve</Button>
                          <Button size="sm" variant="secondary" onClick={() => setRejecting(row._id)}>Reject</Button>
                        </div>
                      )}
                      {rejecting === row._id && (
                        <div className="d-flex gap-2 justify-content-end">
                          <Form.Control
                            size="sm"
                            placeholder="Reason"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            style={{ width: 160 }}
                            aria-label="Rejection reason"
                          />
                          <Button size="sm" variant="primary" disabled={!reason.trim()} onClick={() => decide(row, "REJECTED", reason.trim())}>
                            Confirm
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setRejecting(null)}>Cancel</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Tax declarations: employees declare for a financial year; payroll managers review. */
export default function TaxDeclarations({ canReview = false, canView = false, canDeclare = true }) {
  const [fy, setFy] = useState(currentFinancialYear());
  return (
    <>
      <div className="fin-toolbar">
        <label className="fin-month">
          Financial year
          <select value={fy} onChange={(e) => setFy(e.target.value)}>
            {fyOptions().map((option) => (
              <option key={option} value={option}>FY {option}</option>
            ))}
          </select>
        </label>
      </div>
      {canDeclare && <MyDeclaration fy={fy} />}
      {(canReview || canView) && <ReviewList fy={fy} readOnly={!canReview} />}
    </>
  );
}
