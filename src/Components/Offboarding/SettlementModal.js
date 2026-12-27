import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import { MdAdd, MdDeleteOutline, MdRefresh, MdInfoOutline, MdEventAvailable } from "react-icons/md";
import { AppModal } from "../Common/AppModal";
import Button from "../Common/Button";
import FeedbackAlert from "../Common/FeedbackAlert";
import LoadingSpinner from "../Common/LoadingSpinner";
import { getSettlement, saveSettlement } from "../../services/offboardingService";
import "./SettlementModal.css";

const inr = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const dateText = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const STATUS_LABELS = { DRAFT: "Draft", APPROVED: "Approved", PAID: "Paid" };

/**
 * Full & final settlement for one exit. Starts from the calculated draft
 * (salary to the last day, leave encashment, gratuity, claims, notice
 * recovery, unreturned assets); HR can change any amount, add lines and save.
 */
export default function SettlementModal({ show, offboarding, onClose, onSaved }) {
  const [data, setData] = useState(null);
  const [lines, setLines] = useState([]);
  const [options, setOptions] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [paidDate, setPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [usingSaved, setUsingSaved] = useState(false);

  const id = offboarding?._id;

  const load = useCallback(
    async (opts = null, preferSaved = true) => {
      if (!id) return;
      setLoading(true);
      setError("");
      try {
        const result = await getSettlement(id, opts);
        setData(result);
        const saved = preferSaved ? result.saved : null;
        if (saved && saved.lines?.length) {
          setLines(saved.lines.map((l, i) => ({ ...l, uid: `s${i}` })));
          setRemarks(saved.remarks || "");
          setUsingSaved(true);
        } else {
          setLines(result.calculated.lines.map((l, i) => ({ ...l, uid: `c${i}` })));
          setUsingSaved(false);
        }
        setOptions(result.calculated.options);
      } catch (err) {
        setError(err.message || "Could not load the settlement.");
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (show) load();
  }, [show, load]);

  const totals = useMemo(() => {
    const earn = lines.filter((l) => l.type === "EARNING").reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const ded = lines.filter((l) => l.type === "DEDUCTION").reduce((s, l) => s + (Number(l.amount) || 0), 0);
    return { earn, ded, net: earn - ded };
  }, [lines]);

  const status = data?.saved?.status || "NONE";
  const locked = status === "PAID";
  const calc = data?.calculated;
  const leaveCodes = (calc?.leaveBalances || []).map((b) => b.code).filter(Boolean);

  const setLine = (uid, changes) => setLines((prev) => prev.map((l) => (l.uid === uid ? { ...l, ...changes, auto: false } : l)));
  const removeLine = (uid) => setLines((prev) => prev.filter((l) => l.uid !== uid));
  const addLine = (type) =>
    setLines((prev) => [
      ...prev,
      { uid: `n${Date.now()}`, key: `custom_${Date.now()}`, type, label: type === "EARNING" ? "Other payment" : "Other recovery", amount: 0, note: "", auto: false },
    ]);

  const changeOption = (changes) => {
    const next = { ...options, ...changes };
    setOptions(next);
    load(next, false);
  };

  const save = async (nextStatus) => {
    setSaving(nextStatus);
    setError("");
    try {
      await saveSettlement(id, {
        status: nextStatus,
        lines: lines.map(({ uid, ...l }) => l),
        options,
        remarks,
        paidDate: nextStatus === "PAID" ? paidDate : undefined,
      });
      onSaved?.(nextStatus);
      await load();
    } catch (err) {
      setError(err.message || "Could not save the settlement.");
    } finally {
      setSaving("");
    }
  };

  const renderGroup = (type, title) => {
    const rows = lines.filter((l) => l.type === type);
    return (
      <div className="fnf-group">
        <div className="fnf-group-head">
          <span>{title}</span>
          {!locked && (
            <Button size="sm" variant="ghost" onClick={() => addLine(type)}>
              <MdAdd aria-hidden="true" /> Add line
            </Button>
          )}
        </div>
        {rows.length === 0 && <div className="fnf-empty">Nothing here</div>}
        {rows.map((l) => (
          <div className="fnf-row" key={l.uid}>
            <div className="fnf-row-text">
              {l.auto || locked ? (
                <div className="fnf-row-label">{l.label}</div>
              ) : (
                <Form.Control
                  size="sm"
                  value={l.label}
                  aria-label="Line name"
                  onChange={(e) => setLine(l.uid, { label: e.target.value })}
                />
              )}
              {l.note && <div className="fnf-row-note">{l.note}</div>}
            </div>
            <div className="fnf-row-amount">
              <span aria-hidden="true">₹</span>
              <input
                type="text"
                inputMode="numeric"
                value={l.amount}
                disabled={locked}
                aria-label={`${l.label} amount`}
                onChange={(e) => setLine(l.uid, { amount: e.target.value.replace(/[^0-9]/g, "") })}
              />
            </div>
            {!locked && (
              <button type="button" className="fnf-remove" aria-label={`Remove ${l.label}`} onClick={() => removeLine(l.uid)}>
                <MdDeleteOutline />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  const footer = (
    <div className="fnf-footer">
      <Button variant="secondary" onClick={onClose}>Close</Button>
      {!locked && (
        <>
          <Button variant="outline-primary" loading={saving === "DRAFT"} disabled={!!saving || loading} onClick={() => save("DRAFT")}>
            Save draft
          </Button>
          <Button variant="primary" loading={saving === "APPROVED"} disabled={!!saving || loading} onClick={() => save("APPROVED")}>
            Approve
          </Button>
        </>
      )}
    </div>
  );

  return (
    <AppModal
      show={show}
      onClose={onClose}
      size="lg"
      title="Full & final settlement"
      subtitle={data?.employee ? `${data.employee.name}${data.employee.employeeCode ? ` (${data.employee.employeeCode})` : ""}` : ""}
      footer={footer}
      dialogClassName="fnf-dialog"
    >
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {loading && !data ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : calc ? (
        <div className="fnf">
          <div className="fnf-facts">
            <div><span>Last working day</span>{dateText(calc.lastWorkingDay)}</div>
            <div><span>Service</span>{calc.service.years} yr {calc.service.months} mo</div>
            <div><span>Monthly basic / gross</span>{inr(calc.basic)} / {inr(calc.gross)}</div>
            <div className="fnf-due">
              <span>Pay by</span>
              <MdEventAvailable aria-hidden="true" /> {dateText(calc.dueBy)}
            </div>
          </div>
          <p className="fnf-law">
            <MdInfoOutline aria-hidden="true" />
            The Labour Codes require dues on exit to be paid within 2 working days. Public holidays are not counted here, so check the date.
          </p>

          {status !== "NONE" && (
            <div className={`fnf-status fnf-status--${status.toLowerCase()}`}>
              {STATUS_LABELS[status]}
              {data.saved?.updatedAt ? ` on ${dateText(data.saved.updatedAt)}` : ""}
              {usingSaved && !locked && (
                <Button size="sm" variant="ghost" onClick={() => load(options, false)}>
                  <MdRefresh aria-hidden="true" /> Recalculate from latest data
                </Button>
              )}
            </div>
          )}

          {!calc.hasCompensation && (
            <FeedbackAlert variant="warning" message="No salary structure for this employee, so salary, encashment and gratuity are 0. Add lines by hand or add the salary first." className="mb-3" />
          )}

          {!locked && options && (
            <div className="fnf-options">
              <div className="fnf-option">
                <span className="fnf-option-title">Leave paid out</span>
                <div className="fnf-chips">
                  {leaveCodes.length === 0 && <span className="text-muted small">No leave balances</span>}
                  {leaveCodes.map((code) => {
                    const on = options.encashLeaveCodes.includes(code);
                    return (
                      <button
                        type="button"
                        key={code}
                        className={`fnf-chip${on ? " is-on" : ""}`}
                        aria-pressed={on}
                        onClick={() =>
                          changeOption({
                            encashLeaveCodes: on ? options.encashLeaveCodes.filter((c) => c !== code) : [...options.encashLeaveCodes, code],
                          })
                        }
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Form.Group className="fnf-option">
                <Form.Label className="fnf-option-title" htmlFor="fnf-divisor">Per-day pay for leave</Form.Label>
                <Form.Select id="fnf-divisor" size="sm" value={options.encashDivisor} onChange={(e) => changeOption({ encashDivisor: Number(e.target.value) })}>
                  <option value={26}>Basic / 26 (working days)</option>
                  <option value={30}>Basic / 30 (calendar days)</option>
                </Form.Select>
              </Form.Group>
              {data.exitType === "RESIGNATION" && (
                <Form.Group className="fnf-option">
                  <Form.Label className="fnf-option-title" htmlFor="fnf-notice">Notice days not served</Form.Label>
                  <Form.Select
                    id="fnf-notice"
                    size="sm"
                    value={options.noticeRecovery ? options.noticeBasis : "WAIVE"}
                    onChange={(e) =>
                      e.target.value === "WAIVE"
                        ? changeOption({ noticeRecovery: false })
                        : changeOption({ noticeRecovery: true, noticeBasis: e.target.value })
                    }
                  >
                    <option value="GROSS">Recover on gross pay</option>
                    <option value="BASIC">Recover on basic pay</option>
                    <option value="WAIVE">Waive recovery</option>
                  </Form.Select>
                  <Form.Text>
                    {calc.notice.shortfall > 0 ? `${calc.notice.served} of ${calc.notice.required} days served` : "Full notice served"}
                  </Form.Text>
                </Form.Group>
              )}
              <Form.Check
                type="switch"
                id="fnf-gratuity"
                className="fnf-option fnf-switch"
                label="Include gratuity"
                checked={options.includeGratuity}
                onChange={(e) => changeOption({ includeGratuity: e.target.checked })}
              />
              <Form.Check
                type="switch"
                id="fnf-fixed-term"
                className="fnf-option fnf-switch"
                label="Fixed-term contract (gratuity after 1 year)"
                checked={Boolean(options.fixedTerm)}
                onChange={(e) => changeOption({ fixedTerm: e.target.checked })}
              />
            </div>
          )}

          <div className="fnf-lines">
            {renderGroup("EARNING", "Payable to employee")}
            {renderGroup("DEDUCTION", "Recoveries")}
          </div>

          <div className="fnf-total">
            <div><span>Total payable</span>{inr(totals.earn)}</div>
            <div><span>Total recoveries</span>{inr(totals.ded)}</div>
            <div className={`fnf-net${totals.net < 0 ? " is-negative" : ""}`}>
              <span>{totals.net < 0 ? "Employee owes the company" : "Net to pay"}</span>
              <strong>{inr(Math.abs(totals.net))}</strong>
            </div>
          </div>

          <Form.Group className="mt-3">
            <Form.Label className="fnf-option-title" htmlFor="fnf-remarks">Remarks (optional)</Form.Label>
            <Form.Control
              id="fnf-remarks"
              as="textarea"
              rows={2}
              value={remarks}
              disabled={locked}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Laptop returned on 2 Jan, recovery removed"
            />
          </Form.Group>

          {status === "APPROVED" && (
            <div className="fnf-paid">
              <Form.Group>
                <Form.Label className="fnf-option-title" htmlFor="fnf-paid-date">Paid on</Form.Label>
                <Form.Control id="fnf-paid-date" type="date" size="sm" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
              </Form.Group>
              <Button variant="success" loading={saving === "PAID"} disabled={!!saving} onClick={() => save("PAID")}>
                Mark as paid
              </Button>
            </div>
          )}
          {locked && (
            <p className="fnf-law mt-3">
              <MdInfoOutline aria-hidden="true" /> Marked as paid. A paid settlement cannot be changed.
            </p>
          )}
        </div>
      ) : null}
    </AppModal>
  );
}
