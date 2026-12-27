import React, { useEffect, useState } from "react";
import { MdAssessment } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { currentMonthKey, formatINR, getMisSummaryApi, monthLabel } from "../../Api/Finance/financeBasicApi";
import "./Finance/FinanceBasic.css";

function Kpi({ label, value, sub, tone = "" }) {
  return (
    <div className="fin-kpi">
      <div className="fin-kpi-label">{label}</div>
      <div className={`fin-kpi-value ${tone}`}>{value}</div>
      {sub && <div className="fin-kpi-sub">{sub}</div>}
    </div>
  );
}

function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="fin-card">
      <h6 className="fw-bold mb-3">{title}</h6>
      {rows.length === 0 ? (
        <div className="small text-muted">No active employees yet.</div>
      ) : (
        <div className="fin-bars">
          {rows.slice(0, 8).map((row) => (
            <div className="fin-bar-row" key={row.label}>
              <span className="text-truncate" title={row.label}>{row.label}</span>
              <div className="fin-bar-track" aria-hidden="true">
                <div className="fin-bar-fill" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
              <span className="text-end fw-semibold">{row.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Finance > MIS (basic v1): one-page monthly management summary. */
export default function Mis() {
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getMisSummaryApi(month)
      .then((result) => !cancelled && setData(result))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [month]);

  return (
    <PageShell>
      <PageHeader
        title="MIS Reporting"
        subtitle="People, attendance, leave, claims and salary cost for the month."
        icon={<MdAssessment size={20} />}
      />
      <div className="fin-toolbar">
        <label className="fin-month">
          Month
          <input type="month" value={month} max={currentMonthKey()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </label>
        {data && <span className="small text-muted">{monthLabel(data.month)}</span>}
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}

      {loading ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : (
        data && (
          <>
            <h6 className="fw-bold text-muted text-uppercase small mb-2">People</h6>
            <div className="fin-kpis">
              <Kpi label="Active employees" value={data.headcount.active} sub={`${data.headcount.onNotice} on notice period`} />
              <Kpi label="Joined this month" value={data.headcount.joinedThisMonth} sub={`${data.headcount.onboarding} still onboarding`} />
              <Kpi label="Exits this month" value={data.headcount.exitsThisMonth} />
            </div>

            <h6 className="fw-bold text-muted text-uppercase small mb-2">Attendance today ({data.attendanceToday.date})</h6>
            <div className="fin-kpis">
              <Kpi label="Present" value={data.attendanceToday.present} />
              <Kpi label="On leave" value={data.attendanceToday.onLeave} />
              <Kpi
                label="Not marked yet"
                value={data.attendanceToday.notMarked}
                tone={data.attendanceToday.notMarked > 0 ? "text-warning" : ""}
              />
            </div>

            <h6 className="fw-bold text-muted text-uppercase small mb-2">Leave and claims this month</h6>
            <div className="fin-kpis">
              <Kpi label="Leaves approved" value={data.leaves.approved} sub={`${data.leaves.approvedDays} days`} />
              <Kpi label="Leaves pending" value={data.leaves.pending} tone={data.leaves.pending > 0 ? "text-warning" : ""} />
              <Kpi label="Claims pending" value={formatINR(data.reimbursements.pendingAmount)} sub={`${data.reimbursements.count} claims this month`} />
              <Kpi label="Claims approved / paid" value={formatINR(data.reimbursements.approvedAmount + data.reimbursements.paidAmount)} sub={`Paid ${formatINR(data.reimbursements.paidAmount)}`} />
            </div>

            <h6 className="fw-bold text-muted text-uppercase small mb-2">Salary cost (as per salary structure)</h6>
            <div className="fin-kpis">
              <Kpi label="Gross salary" value={formatINR(data.salaryCost.gross)} sub={`${data.salaryCost.employees} employees`} />
              <Kpi label="Net pay" value={formatINR(data.salaryCost.net)} />
              <Kpi label="Employer PF" value={formatINR(data.salaryCost.employerPf)} />
              {data.salaryCost.missingStructure > 0 && (
                <Kpi label="No salary structure" value={data.salaryCost.missingStructure} tone="text-danger" sub="Not included in the cost" />
              )}
            </div>

            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <Breakdown title="Active employees by branch" rows={data.headcount.byBranch} />
              </div>
              <div className="col-12 col-lg-6">
                <Breakdown title="Active employees by department" rows={data.headcount.byDepartment} />
              </div>
            </div>
          </>
        )
      )}
    </PageShell>
  );
}
