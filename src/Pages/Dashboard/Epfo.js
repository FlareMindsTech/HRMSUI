import React, { useEffect, useMemo, useState } from "react";
import { MdAccountBalance, MdDownload, MdInfoOutline } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import PaginationBar from "../../Components/Common/PaginationBar";
import {
  currentMonthKey,
  downloadCsv,
  formatINR,
  getPfRegisterApi,
  monthLabel,
} from "../../Api/Finance/financeBasicApi";
import "./Finance/FinanceBasic.css";

/** Finance > EPFO (basic v1): monthly PF register from the salary structure. */
// PF wage ceiling: Rs 15,000, raised to Rs 25,000 from October 2026 (same rule as the backend).
const pfCeilingFor = (monthKey) => (String(monthKey) >= "2026-10" ? 25000 : 15000);
const PAGE_SIZE = 15;

export default function Epfo() {
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getPfRegisterApi(month)
      .then((result) => !cancelled && setData(result))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const rows = useMemo(() => data?.rows || [], [data]);
  useEffect(() => setPage(1), [month]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const exportCsv = () =>
    downloadCsv(
      `pf-register-${month}.csv`,
      ["Employee ID", "Name", "PF wages", "Employee 12%", "Employer EPS 8.33%", "Employer EPF 3.67%", "Total", "Source"],
      rows.map((r) => [
        r.employee.employeeCode,
        r.employee.name,
        r.pfWages,
        r.employeeShare,
        r.eps,
        r.epf,
        r.total,
        r.source === "CALCULATED" ? "Calculated" : "Salary structure",
      ])
    );

  return (
    <PageShell>
      <PageHeader
        title="EPFO"
        subtitle="Monthly provident fund register: employee and employer contributions."
        icon={<MdAccountBalance size={20} />}
      />
      <div className="fin-toolbar">
        <label className="fin-month">
          Month
          <input type="month" value={month} max={currentMonthKey()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </label>
        <Button variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>
          <MdDownload className="me-1" aria-hidden="true" /> Export CSV
        </Button>
      </div>
      <div className="fin-note">
        <MdInfoOutline size={18} aria-hidden="true" />
        <div>
          PF wages are basic salary capped at {formatINR(pfCeilingFor(month))} for {monthLabel(month)}. Where the salary structure has no PF amount,
          the statutory 12% is calculated and marked "Calculated". Use the CSV to prepare the ECR upload.
        </div>
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}

      {data && (
        <div className="fin-kpis">
          <div className="fin-kpi">
            <div className="fin-kpi-label">Members</div>
            <div className="fin-kpi-value">{rows.length}</div>
            <div className="fin-kpi-sub">{monthLabel(data.month)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Employee share</div>
            <div className="fin-kpi-value">{formatINR(data.totals.employeeShare)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Employer share</div>
            <div className="fin-kpi-value">{formatINR(data.totals.eps + data.totals.epf)}</div>
            <div className="fin-kpi-sub">EPS {formatINR(data.totals.eps)} + EPF {formatINR(data.totals.epf)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Total to deposit</div>
            <div className="fin-kpi-value">{formatINR(data.totals.total)}</div>
          </div>
        </div>
      )}

      <div className="fin-card">
        {loading ? (
          <div className="d-flex justify-content-center py-4"><LoadingSpinner /></div>
        ) : rows.length === 0 ? (
          <div className="fin-empty">No employees with a salary structure for this month.</div>
        ) : (
          <div className="table-responsive">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="num">PF wages</th>
                  <th className="num">Employee 12%</th>
                  <th className="num">EPS 8.33%</th>
                  <th className="num">EPF 3.67%</th>
                  <th className="num">Total</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.employee._id}>
                    <td>
                      <div className="fw-semibold">{r.employee.name}</div>
                      <div className="small text-muted">{r.employee.employeeCode}</div>
                    </td>
                    <td className="num">{formatINR(r.pfWages)}</td>
                    <td className="num">{formatINR(r.employeeShare)}</td>
                    <td className="num">{formatINR(r.eps)}</td>
                    <td className="num">{formatINR(r.epf)}</td>
                    <td className="num fw-semibold">{formatINR(r.total)}</td>
                    <td>
                      <span className={`fin-pill ${r.source === "CALCULATED" ? "fin-pill--warn" : "fin-pill--muted"}`}>
                        {r.source === "CALCULATED" ? "Calculated" : "Salary structure"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{formatINR(data.totals.pfWages)}</td>
                  <td className="num">{formatINR(data.totals.employeeShare)}</td>
                  <td className="num">{formatINR(data.totals.eps)}</td>
                  <td className="num">{formatINR(data.totals.epf)}</td>
                  <td className="num">{formatINR(data.totals.total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            {totalPages > 1 && (
              <PaginationBar
                size="sm"
                variant="prev-next"
                page={safePage}
                totalPages={totalPages}
                onPageChange={setPage}
                info={`${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, rows.length)} of ${rows.length} members`}
              />
            )}
          </div>
        )}
      </div>
    </PageShell>
  );
}
