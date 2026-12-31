import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { MdLock, MdLockOpen, MdPlayArrow, MdRefresh, MdDelete, MdAdd, MdDownload } from "react-icons/md";
import Button from "../../../Components/Common/Button";
import FeedbackAlert from "../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../Components/Common/LoadingSpinner";
import PaginationBar from "../../../Components/Common/PaginationBar";
import {
  addPayrollAdjustmentApi,
  currentMonthKey,
  downloadCsv,
  formatINR,
  getPayrollRunApi,
  lockPayrollApi,
  monthLabel,
  removePayrollAdjustmentApi,
  runPayrollApi,
  setPayrollOvertimeApi,
  unlockPayrollApi,
  getPayRulesApi,
  confirmPayRulesApi,
} from "../../../Api/Finance/financeBasicApi";
import { PayRulesCard, PayRulesCheckModal, PayRulesEditModal } from "./PayRules";

const previousMonthKey = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const formatDateTime = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

const LOP_KIND_LABEL = {
  ABSENT: "Absent",
  UNPAID_LEAVE: "Unpaid leave",
  UNPAID_HALF_LEAVE_HALF_ABSENT: "Unpaid half-day leave + absent",
  HALF_DAY: "Half day",
  HALF_DAY_UNPAID_LEAVE: "Half day + unpaid leave",
  HALF_LEAVE_HALF_ABSENT: "Half-day leave + absent",
  UNPAID_HALF_LEAVE: "Unpaid half-day leave",
  LATE_MARKS: "Late marks",
};

const monthIsOver = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date() >= new Date(y, m, 2);
};

function StatusPill({ status }) {
  if (status === "LOCKED") return <span className="fin-pill fin-pill--ok">Locked, payslips published</span>;
  if (status === "DRAFT") return <span className="fin-pill fin-pill--warn">Draft</span>;
  return <span className="fin-pill fin-pill--muted">Not run yet</span>;
}

function OvertimePanel({ row, editable, onChanged, onError }) {
  const ot = row.overtime;
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  if (!ot?.eligible) return null;

  const save = async (body) => {
    setSaving(true);
    try {
      await setPayrollOvertimeApi(row.lineId, body);
      setHours("");
      setReason("");
      onChanged();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fin-run-ot">
      <div className="fin-run-detail-title">Overtime</div>
      <div className="small">
        Paid: <strong>{ot.hours} h</strong> x {formatINR(ot.hourlyRate)} = <strong>{formatINR(ot.amount)}</strong>
        <span className="text-muted"> (attendance recorded {ot.recordedHours} h; rate is 2x Basic / 26 / 8)</span>
      </div>
      {row.overtimeOverride && (
        <div className="small text-muted">
          Changed by {row.overtimeOverride.byName || "HR"}: {row.overtimeOverride.reason}
        </div>
      )}
      {ot.overQuarterLimit && (
        <div className="small text-danger">
          {ot.quarterHours} h this quarter, above the {ot.quarterLimit} h limit. Check before you lock.
        </div>
      )}
      {(ot.days || []).length > 0 && (
        <ul className="fin-run-list">
          {ot.days.map((d) => (
            <li key={d.date}>
              {new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", weekday: "short" })}
              {" · "}
              {d.hours} h
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <form
          className="fin-run-adj-form"
          onSubmit={(e) => {
            e.preventDefault();
            save({ hours: Number(hours), reason });
          }}
        >
          <label className="fin-run-ot-field">
            <span>Approved hours</span>
            <input
              className="form-control form-control-sm"
              type="number"
              min="0"
              step="0.5"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              required
            />
          </label>
          <label className="fin-run-ot-field">
            <span>Reason</span>
            <input
              className="form-control form-control-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={3}
            />
          </label>
          <Button type="submit" size="sm" disabled={saving}>
            Set hours
          </Button>
          {row.overtimeOverride && (
            <Button type="button" size="sm" variant="secondary" disabled={saving} onClick={() => save({ reset: true })}>
              Use attendance hours
            </Button>
          )}
        </form>
      )}
    </div>
  );
}

function AdjustmentPanel({ row, editable, onChanged, onError }) {
  const [form, setForm] = useState({ label: "", amount: "", reason: "" });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addPayrollAdjustmentApi(row.lineId, { ...form, amount: Number(form.amount) });
      setForm({ label: "", amount: "", reason: "" });
      onChanged();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (adjustmentId) => {
    try {
      await removePayrollAdjustmentApi(row.lineId, adjustmentId);
      onChanged();
    } catch (err) {
      onError(err.message);
    }
  };

  const lopDates = row.lopDetail?.dates || [];

  return (
    <div className="fin-run-detail">
      <div>
        <div className="fin-run-detail-title">Loss of pay</div>
        {lopDates.length === 0 ? (
          <div className="small text-muted">No LOP days this month.</div>
        ) : (
          <ul className="fin-run-list">
            {lopDates.map((d) => (
              <li key={d.date}>
                {new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", weekday: "short" })}
                {" · "}
                {d.kind === "LATE_MARKS" && row.lopDetail?.latesPerHalfDay
                  ? `${row.lopDetail.latesPerHalfDay} late marks`
                  : LOP_KIND_LABEL[d.kind] || d.kind}{" "}
                ({d.lop} day)
              </li>
            ))}
          </ul>
        )}
        {row.lopDetail?.latesPerHalfDay > 0 && row.lopDetail?.lateMarks > 0 && (
          <div className="small text-muted mt-1">
            Late {row.lopDetail.lateMarks} time(s) this month. Every {row.lopDetail.latesPerHalfDay} late marks cut half a day.
          </div>
        )}
        {row.lopDetail?.notTrackedDays > 0 && (
          <div className="small text-muted mt-1">
            {row.lopDetail.notTrackedDays} day(s) before attendance was set up are not counted as LOP.
          </div>
        )}
        <OvertimePanel row={row} editable={editable} onChanged={onChanged} onError={onError} />
      </div>
      <div>
        <div className="fin-run-detail-title">Adjustments</div>
        {row.adjustments.length === 0 && <div className="small text-muted mb-2">None.</div>}
        <ul className="fin-run-list">
          {row.adjustments.map((a) => (
            <li key={a._id}>
              <span className={a.amount < 0 ? "text-danger" : "text-success"}>
                {a.amount < 0 ? "-" : "+"}
                {formatINR(Math.abs(a.amount))}
              </span>{" "}
              {a.label} <span className="text-muted">({a.reason})</span>
              {editable && (
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 ms-2 text-danger"
                  onClick={() => remove(a._id)}
                  aria-label={`Remove ${a.label}`}
                  title="Remove"
                >
                  <MdDelete aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
        {editable && (
          <form className="fin-run-adj-form" onSubmit={submit}>
            <input
              className="form-control form-control-sm"
              placeholder="Name (Bonus, Advance recovery)"
              aria-label="Adjustment name"
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              required
            />
            <input
              className="form-control form-control-sm"
              type="number"
              placeholder="Amount (minus to deduct)"
              aria-label="Adjustment amount"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
            <input
              className="form-control form-control-sm"
              placeholder="Reason (required)"
              aria-label="Adjustment reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              required
              minLength={3}
            />
            <Button type="submit" size="sm" disabled={saving}>
              <MdAdd className="me-1" aria-hidden="true" /> Add
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * Finance > Payslip > Payroll run. Run the month (draft), review LOP and add
 * adjustments, then lock to publish payslips. Only the Owner can unlock.
 */
export default function PayrollRun({ canManage, isOwner }) {
  const [month, setMonth] = useState(previousMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [openLine, setOpenLine] = useState(null);
  const [confirm, setConfirm] = useState(null); // "lock" | "unlock"
  const [unlockReason, setUnlockReason] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getPayrollRunApi(month)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    setOpenLine(null);
    setNotice("");
    load();
  }, [load]);

  const [payRules, setPayRules] = useState(null);
  const [showRulesCheck, setShowRulesCheck] = useState(false);
  // "card" or "check": where Edit rules was opened from, so saving returns there.
  const [rulesEditFrom, setRulesEditFrom] = useState(null);
  const [rulesVersion, setRulesVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    getPayRulesApi(month)
      .then((d) => alive && setPayRules(d))
      .catch(() => alive && setPayRules(null));
    return () => {
      alive = false;
    };
  }, [month, rulesVersion]);

  const run = data?.run || null;
  const status = run?.status || "NOT_RUN";
  const editable = canManage && status === "DRAFT";

  const runNow = () => act(() => runPayrollApi(month), "Payroll calculated. Review the lines, then lock.");
  // First payroll: show the pay rules once and ask HR to confirm them.
  const startRun = () => {
    if (payRules && !payRules.confirmed && payRules.canConfirm) setShowRulesCheck(true);
    else runNow();
  };
  const confirmRulesAndRun = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await confirmPayRulesApi();
      setPayRules((prev) => (prev ? { ...prev, confirmed: res?.confirmed || { at: new Date().toISOString() } } : prev));
      setShowRulesCheck(false);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    setBusy(false);
    runNow();
  };

  const act = async (fn, message) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setData(await fn());
      setNotice(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirm(null);
      setUnlockReason("");
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.rows || [];
    if (!q) return list;
    return list.filter(
      (r) => r.employee.name?.toLowerCase().includes(q) || r.employee.employeeCode?.toLowerCase().includes(q)
    );
  }, [data, search]);

  const PAGE_SIZE = 15;
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [search, month]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const exportCsv = () =>
    downloadCsv(
      `payroll-${month}.csv`,
      ["Employee ID", "Name", "Branch", "Days on payroll", "LOP days", "Paid days", "Overtime hours", "Overtime pay", "Gross", "Deductions", "Adjustments", "Net pay"],
      (data?.rows || []).map((r) => [
        r.employee.employeeCode,
        r.employee.name,
        r.employee.branch,
        r.payableDays,
        r.lopDays,
        r.paidDays,
        r.overtime?.hours || 0,
        r.overtime?.amount || 0,
        r.gross,
        r.totalDeductions,
        r.adjustmentTotal,
        r.finalNetPay,
      ])
    );

  return (
    <>
      <div className="fin-toolbar">
        <div className="d-flex align-items-center gap-3 flex-wrap">
          <label className="fin-month">
            Month
            <input
              type="month"
              value={month}
              max={currentMonthKey()}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
            />
          </label>
          <StatusPill status={status} />
          {run?.lastRunAt && <span className="small text-muted">Last run {formatDateTime(run.lastRunAt)}</span>}
        </div>
        <div className="d-flex gap-2 flex-wrap">
          {canManage && status !== "LOCKED" && (
            <Button onClick={startRun} disabled={busy}>
              {run ? <MdRefresh className="me-1" aria-hidden="true" /> : <MdPlayArrow className="me-1" aria-hidden="true" />}
              {run ? "Re-run" : "Run payroll"}
            </Button>
          )}
          {canManage && status === "DRAFT" && (
            <Button
              variant="secondary"
              onClick={() => setConfirm("lock")}
              disabled={busy || !monthIsOver(month)}
              title={monthIsOver(month) ? "Lock and publish payslips" : "You can lock after the month ends"}
            >
              <MdLock className="me-1" aria-hidden="true" /> Lock and publish
            </Button>
          )}
          {isOwner && status === "LOCKED" && (
            <Button variant="secondary" onClick={() => setConfirm("unlock")} disabled={busy}>
              <MdLockOpen className="me-1" aria-hidden="true" /> Unlock
            </Button>
          )}
          <Button variant="secondary" onClick={exportCsv} disabled={!data?.rows?.length}>
            <MdDownload className="me-1" aria-hidden="true" /> Export CSV
          </Button>
        </div>
      </div>

      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {notice && <FeedbackAlert variant="success" message={notice} className="mb-3" />}

      <PayRulesCard data={payRules} onEdit={() => setRulesEditFrom("card")} />

      {run && (
        <div className="fin-kpis">
          <div className="fin-kpi">
            <div className="fin-kpi-label">Employees</div>
            <div className="fin-kpi-value">{run.employeeCount}</div>
            <div className="fin-kpi-sub">{monthLabel(run.month)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">LOP days</div>
            <div className="fin-kpi-value">{run.totals.lopDays}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Gross salary</div>
            <div className="fin-kpi-value">{formatINR(run.totals.gross)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Adjustments</div>
            <div className="fin-kpi-value">{formatINR(run.totals.adjustments)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Net pay</div>
            <div className="fin-kpi-value">{formatINR(run.totals.netPay)}</div>
          </div>
          {run.missingStructure > 0 && (
            <div className="fin-kpi">
              <div className="fin-kpi-label">No salary structure</div>
              <div className="fin-kpi-value text-danger">{run.missingStructure}</div>
              <div className="fin-kpi-sub">Paid 0 until added</div>
            </div>
          )}
        </div>
      )}

      <div className="fin-card">
        {loading ? (
          <div className="d-flex justify-content-center py-4"><LoadingSpinner /></div>
        ) : !run ? (
          <div className="fin-empty">
            Payroll for {monthLabel(month)} has not been run yet.
            {canManage ? " Click Run payroll to calculate salaries with loss of pay." : ""}
          </div>
        ) : (
          <>
            <div className="p-2">
              <input
                type="search"
                className="form-control form-control-sm"
                style={{ width: 220 }}
                placeholder="Search name or ID"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search employees"
              />
            </div>
            <div className="table-responsive">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Branch</th>
                    <th className="num">LOP days</th>
                    <th className="num">Paid days</th>
                    <th className="num">Overtime</th>
                    <th className="num">Gross</th>
                    <th className="num">Deductions</th>
                    <th className="num">Adjustments</th>
                    <th className="num">Net pay</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <Fragment key={r.lineId}>
                      <tr
                        className="is-clickable"
                        onClick={() => setOpenLine(openLine === r.lineId ? null : r.lineId)}
                        tabIndex={0}
                        onKeyDown={(e) => e.key === "Enter" && setOpenLine(openLine === r.lineId ? null : r.lineId)}
                        title="Show LOP days, overtime and adjustments"
                        aria-expanded={openLine === r.lineId}
                      >
                        <td>
                          <div className="fw-semibold">{r.employee.name}</div>
                          <div className="small text-muted">{r.employee.employeeCode}</div>
                        </td>
                        <td>{String(r.employee.branch || "-").replace(/\s*branch$/i, "") || r.employee.branch}</td>
                        <td className={`num ${r.lopDays > 0 ? "text-danger fw-semibold" : ""}`}>{r.lopDays}</td>
                        <td className="num">{r.paidDays} / {r.payableDays}</td>
                        <td className={`num ${r.overtime?.overQuarterLimit ? "text-danger fw-semibold" : ""}`}>
                          {r.overtime?.hours ? `${r.overtime.hours} h` : "-"}
                        </td>
                        {r.hasStructure ? (
                          <>
                            <td className="num">{formatINR(r.gross)}</td>
                            <td className="num">{formatINR(r.totalDeductions)}</td>
                            <td className="num">{r.adjustmentTotal ? formatINR(r.adjustmentTotal) : "-"}</td>
                            <td className="num fw-semibold">{formatINR(r.finalNetPay)}</td>
                          </>
                        ) : (
                          <td colSpan={4} className="num">
                            <span className="fin-pill fin-pill--warn">No salary structure</span>
                          </td>
                        )}
                      </tr>
                      {openLine === r.lineId && (
                        <tr className="fin-run-detail-row">
                          <td colSpan={9}>
                            <AdjustmentPanel row={r} editable={editable} onChanged={load} onError={setError} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > PAGE_SIZE && (
              <PaginationBar
                size="sm"
                variant="prev-next"
                page={safePage}
                totalPages={totalPages}
                onPageChange={(p) => setPage(p)}
                info={
                  <span className="small text-muted">
                    {`${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, rows.length)} of ${rows.length} employees`}
                  </span>
                }
                wrapperClassName="d-flex justify-content-between align-items-center px-2 pt-3"
                paginationClassName="mb-0"
              />
            )}
          </>
        )}
      </div>

      <PayRulesCheckModal
        show={showRulesCheck}
        data={payRules}
        busy={busy}
        onConfirm={confirmRulesAndRun}
        onHide={() => setShowRulesCheck(false)}
        onEdit={() => {
          setShowRulesCheck(false);
          setRulesEditFrom("check");
        }}
      />

      <PayRulesEditModal
        show={Boolean(rulesEditFrom)}
        onHide={() => {
          if (rulesEditFrom === "check") setShowRulesCheck(true);
          setRulesEditFrom(null);
        }}
        onSaved={() => {
          setRulesVersion((v) => v + 1);
          if (rulesEditFrom === "check") setShowRulesCheck(true);
          else setNotice("Pay rules saved.");
          setRulesEditFrom(null);
        }}
      />

      <Modal show={confirm === "lock"} onHide={() => setConfirm(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Lock payroll for {monthLabel(month)}?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">
            {run?.employeeCount} payslips will be published to employees, net pay {formatINR(run?.totals?.netPay)}.
          </p>
          <p className="mb-0 small text-muted">
            Attendance for this month will also be locked, so no one can change punches or regularizations.
            Only the Owner can unlock it later.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button onClick={() => act(() => lockPayrollApi(month), "Payroll locked. Employees can see their payslips now.")} disabled={busy}>
            <MdLock className="me-1" aria-hidden="true" /> Lock and publish
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={confirm === "unlock"} onHide={() => setConfirm(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Unlock payroll for {monthLabel(month)}?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="small text-muted">
            Payslips go back to draft and attendance for the month opens again. The reason is kept in the audit log.
          </p>
          <label className="form-label" htmlFor="unlock-reason">Reason</label>
          <textarea
            id="unlock-reason"
            className="form-control"
            rows={2}
            value={unlockReason}
            onChange={(e) => setUnlockReason(e.target.value)}
            placeholder="For example: wrong LOP for two employees"
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button
            onClick={() => act(() => unlockPayrollApi(month, unlockReason.trim()), "Payroll unlocked and back to draft.")}
            disabled={busy || unlockReason.trim().length < 5}
          >
            <MdLockOpen className="me-1" aria-hidden="true" /> Unlock
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
