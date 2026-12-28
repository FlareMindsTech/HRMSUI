import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Nav } from "react-bootstrap";
import { MdReceipt, MdDownload, MdInfoOutline } from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import PaginationBar from "../../Components/Common/PaginationBar";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { selectAuthUser, useHasPermission } from "../../redux/slices/authSlice";
import {
  currentMonthKey,
  downloadCsv,
  formatINR,
  getEmployeePayslipApi,
  getMyPayslipApi,
  getSalaryRegisterApi,
  monthLabel,
} from "../../Api/Finance/financeBasicApi";
import PayslipView from "./Finance/PayslipView";
import TaxDeclarations from "./Finance/TaxDeclarations";
import PayrollRun from "./Finance/PayrollRun";
import SalaryRevisions from "./Finance/SalaryRevisions";
import "./Finance/FinanceBasic.css";

function MonthPicker({ value, onChange }) {
  return (
    <label className="fin-month">
      Month
      <input
        type="month"
        value={value}
        max={currentMonthKey()}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </label>
  );
}

function BasicNote() {
  return (
    <div className="fin-note">
      <MdInfoOutline size={18} aria-hidden="true" />
      <div>
        Live estimate from each employee's salary structure, pro-rated for joining or exit and reduced by loss of pay
        (absent working days and unpaid leave). The final figures are set in the Payroll run tab.
      </div>
    </div>
  );
}

function MyPayslip({ organizationName }) {
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getMyPayslipApi(month)
      .then((result) => !cancelled && setData(result))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [month]);

  return (
    <>
      <div className="fin-toolbar fin-no-print">
        <MonthPicker value={month} onChange={setMonth} />
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {loading ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : (
        data && <PayslipView data={data} organizationName={organizationName} />
      )}
    </>
  );
}

function SalaryRegister({ organizationName }) {
  const [month, setMonth] = useState(currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [openSlip, setOpenSlip] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    getSalaryRegisterApi(month)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.rows || [];
    if (!q) return list;
    return list.filter(
      (r) => r.employee.name.toLowerCase().includes(q) || r.employee.employeeCode.toLowerCase().includes(q)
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

  const openPayslip = async (row) => {
    try {
      setOpenSlip(await getEmployeePayslipApi(row.employee._id, month));
    } catch (err) {
      setError(err.message);
    }
  };

  if (openSlip) {
    return <PayslipView data={openSlip} organizationName={organizationName} onBack={() => setOpenSlip(null)} />;
  }

  const exportCsv = () =>
    downloadCsv(
      `salary-register-${month}.csv`,
      ["Employee ID", "Name", "Department", "Branch", "LOP days", "Paid days", "Gross", "Deductions", "Net pay"],
      (data?.rows || []).map((r) => [
        r.employee.employeeCode,
        r.employee.name,
        r.employee.department,
        r.employee.branch,
        r.lopDays ?? 0,
        r.paidDays ?? r.payableDays,
        r.gross,
        r.totalDeductions,
        r.netPay,
      ])
    );

  return (
    <>
      <div className="fin-toolbar">
        <div className="d-flex align-items-center gap-3 flex-wrap">
          <MonthPicker value={month} onChange={setMonth} />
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
        <Button variant="secondary" onClick={exportCsv} disabled={!data?.rows?.length}>
          <MdDownload className="me-1" aria-hidden="true" /> Export CSV
        </Button>
      </div>
      <BasicNote />
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}

      {data && (
        <div className="fin-kpis">
          <div className="fin-kpi">
            <div className="fin-kpi-label">Employees</div>
            <div className="fin-kpi-value">{data.employees}</div>
            <div className="fin-kpi-sub">{monthLabel(data.month)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Gross salary</div>
            <div className="fin-kpi-value">{formatINR(data.totals.gross)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Deductions</div>
            <div className="fin-kpi-value">{formatINR(data.totals.totalDeductions)}</div>
          </div>
          <div className="fin-kpi">
            <div className="fin-kpi-label">Net pay</div>
            <div className="fin-kpi-value">{formatINR(data.totals.netPay)}</div>
          </div>
          {data.missingStructure > 0 && (
            <div className="fin-kpi">
              <div className="fin-kpi-label">No salary structure</div>
              <div className="fin-kpi-value text-danger">{data.missingStructure}</div>
              <div className="fin-kpi-sub">Add it in the employee profile</div>
            </div>
          )}
        </div>
      )}

      <div className="fin-card">
        {loading ? (
          <div className="d-flex justify-content-center py-4"><LoadingSpinner /></div>
        ) : rows.length === 0 ? (
          <div className="fin-empty">No employees on payroll for this month.</div>
        ) : (
          <>
          <div className="table-responsive">
            <table className="fin-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th className="num">LOP days</th>
                  <th className="num">Paid days</th>
                  <th className="num">Gross</th>
                  <th className="num">Deductions</th>
                  <th className="num">Net pay</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr
                    key={r.employee._id}
                    className="is-clickable"
                    onClick={() => openPayslip(r)}
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && openPayslip(r)}
                    title="Open payslip"
                  >
                    <td>
                      <div className="fw-semibold">{r.employee.name}</div>
                      <div className="small text-muted">{r.employee.employeeCode}</div>
                    </td>
                    <td>{r.employee.department || "-"}</td>
                    <td className={`num ${r.lopDays > 0 ? "text-danger" : ""}`}>{r.lopDays ?? 0}</td>
                    <td className="num">{r.paidDays ?? r.payableDays}</td>
                    {r.hasStructure ? (
                      <>
                        <td className="num">{formatINR(r.gross)}</td>
                        <td className="num">{formatINR(r.totalDeductions)}</td>
                        <td className="num fw-semibold">{formatINR(r.netPay)}</td>
                      </>
                    ) : (
                      <td colSpan={3} className="num">
                        <span className="fin-pill fin-pill--warn">No salary structure</span>
                      </td>
                    )}
                  </tr>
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
    </>
  );
}

/**
 * Finance > Payslip (basic v1). Tabs: own payslip, salary register (payroll
 * managers), tax declarations. Tabs are addressable with ?tab=.
 */
export default function Payslip() {
  const user = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const canManage = hasPermission("finance.payroll.manage");
  // Read-only payroll viewers (e.g. Chairman) see the register and tax list, no review buttons.
  const canViewRegister = canManage || hasPermission("finance.payroll.view");
  const hasOwnPayslip = user?.isOwner !== true && hasPermission("finance.payslips.view");
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = useMemo(() => {
    const list = [];
    if (hasOwnPayslip) list.push({ key: "mine", label: "My payslip" });
    if (canViewRegister) list.push({ key: "run", label: "Payroll run" });
    if (canViewRegister) list.push({ key: "register", label: "Salary register" });
    if (canViewRegister) list.push({ key: "revisions", label: "Salary revisions" });
    list.push({ key: "tax", label: "Tax declarations" });
    return list;
  }, [hasOwnPayslip, canViewRegister]);

  const requested = searchParams.get("tab");
  const activeTab = tabs.some((t) => t.key === requested) ? requested : tabs[0].key;
  const organizationName = user?.organizationName || "";

  return (
    <PageShell>
      <PageHeader
        title={activeTab === "tax" ? "Tax Declarations" : "Payslip"}
        subtitle={
          activeTab === "tax"
            ? "Declare your investments for the financial year; HR reviews them."
            : canViewRegister
            ? "Monthly salary with loss of pay. Run, review and lock payroll each month."
            : "Your monthly salary statement. Download it as PDF or print it."
        }
        icon={<MdReceipt size={20} />}
      />
      <Nav
        variant="tabs"
        className="mb-3 fin-no-print"
        activeKey={activeTab}
        onSelect={(key) => setSearchParams({ tab: key }, { replace: true })}
      >
        {tabs.map((tab) => (
          <Nav.Item key={tab.key}>
            <Nav.Link eventKey={tab.key}>{tab.label}</Nav.Link>
          </Nav.Item>
        ))}
      </Nav>
      {activeTab === "mine" && <MyPayslip organizationName={organizationName} />}
      {activeTab === "run" && <PayrollRun canManage={canManage} isOwner={user?.isOwner === true} />}
      {activeTab === "register" && <SalaryRegister organizationName={organizationName} />}
      {activeTab === "revisions" && <SalaryRevisions canManage={canManage} />}
      {activeTab === "tax" && <TaxDeclarations canReview={canManage} canView={canViewRegister} canDeclare={hasOwnPayslip} />}
    </PageShell>
  );
}
