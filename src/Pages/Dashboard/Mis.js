import React, { useEffect, useMemo, useState } from "react";
import { Row, Col } from "react-bootstrap";
import {
  MdAssessment,
  MdPrint,
  MdPeople,
  MdTrendingDown,
  MdEventAvailable,
  MdPayments,
  MdPersonAdd,
  MdAccountBalanceWallet,
} from "react-icons/md";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { currentMonthKey, formatINR, getMisSummaryApi, monthLabel } from "../../Api/Finance/financeBasicApi";
import {
  BarList,
  ChartCard,
  ColumnChart,
  Donut,
  StackedBars,
  StatTile,
  formatCompactInr,
} from "../../Components/Charts/MisCharts";
import "./Finance/FinanceBasic.css";

const shortMonth = (key) => {
  const [y, m] = String(key).split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short" });
};

const pctChange = (now, before) => {
  if (!before || now === null || now === undefined) return null;
  return Math.round(((now - before) / before) * 1000) / 10;
};

const ATTENDANCE_SERIES = [
  { key: "present", label: "Present", color: "#0F766E" },
  { key: "leave", label: "On leave", color: "#0EA5E9" },
  { key: "absent", label: "Absent", color: "#EF4444" },
];

/** Finance > MIS Reporting: monthly management report with trends and breakdowns. */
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

  const a = data?.analytics;
  const trend = useMemo(() => a?.trend || [], [a]);
  const thisMonth = trend[trend.length - 1] || null;
  const lastMonth = trend[trend.length - 2] || null;

  const dailyDays = useMemo(() => {
    if (!data) return [];
    const [y, m] = data.month.split("-").map(Number);
    const days = new Date(y, m, 0).getDate();
    const byDate = new Map((a?.dailyAttendance || []).map((d) => [d.date, d]));
    return Array.from({ length: days }, (_, i) => {
      const key = `${data.month}-${String(i + 1).padStart(2, "0")}`;
      const row = byDate.get(key) || {};
      return {
        label: new Date(y, m - 1, i + 1).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
        short: String(i + 1),
        parts: [
          { key: "present", value: row.present || 0 },
          { key: "leave", value: row.leave || 0 },
          { key: "absent", value: row.absent || 0 },
        ],
      };
    });
  }, [data, a]);

  const runGross = thisMonth?.payrollGross;
  const payrollIsEstimate = runGross === null || runGross === undefined;
  const payrollGross = payrollIsEstimate ? data?.salaryCost?.gross || 0 : runGross;

  return (
    <PageShell>
      <PageHeader
        title="MIS Reporting"
        subtitle="Monthly management report: workforce, attendance, payroll cost and claims."
        icon={<MdAssessment size={20} />}
        actions={
          <Button variant="secondary" className="mis-no-print" onClick={() => window.print()}>
            <MdPrint className="me-1" aria-hidden="true" /> Print / PDF
          </Button>
        }
      />
      <div className="fin-toolbar mis-no-print">
        <label className="fin-month">
          Month
          <input type="month" value={month} max={currentMonthKey()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </label>
        {data && <span className="small text-muted">Report for {monthLabel(data.month)}</span>}
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}

      {loading ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : (
        data &&
        a && (
          <>
            <div className="mis-stat-grid">
              <StatTile
                label="Headcount"
                icon={MdPeople}
                value={data.headcount.active}
                delta={pctChange(thisMonth?.headcount, lastMonth?.headcount)}
                sub={`${data.headcount.onNotice} on notice`}
              />
              <StatTile
                label="Joiners / exits"
                icon={MdPersonAdd}
                value={`${data.headcount.joinedThisMonth} / ${data.headcount.exitsThisMonth}`}
                sub={`${data.headcount.onboarding} still onboarding`}
              />
              <StatTile label="Attrition (6 mo)" icon={MdTrendingDown} value={`${a.attritionRate}%`} sub="Exits ÷ average headcount" />
              <StatTile
                label="Attendance rate"
                icon={MdEventAvailable}
                value={a.attendanceRate === null ? "—" : `${a.attendanceRate}%`}
                sub="Present out of marked days"
              />
              <StatTile
                label="Payroll cost"
                icon={MdPayments}
                value={formatCompactInr(payrollGross)}
                delta={pctChange(thisMonth?.payrollGross, lastMonth?.payrollGross)}
                deltaGoodWhen="down"
                sub={payrollIsEstimate ? "Estimate, payroll not run" : thisMonth.payrollStatus === "LOCKED" ? "Locked run" : "Draft run"}
              />
              <StatTile label="Average salary" icon={MdAccountBalanceWallet} value={formatCompactInr(a.averageGross)} sub="Gross per employee a month" />
            </div>

            <Row className="g-3">
              <Col lg={6}>
                <ChartCard title="Headcount trend" subtitle="Employees at each month end, last 6 months">
                  <ColumnChart
                    items={trend.map((t) => ({
                      label: shortMonth(t.month),
                      value: t.headcount,
                      note: t.joiners || t.exits ? `+${t.joiners} / −${t.exits}` : "",
                    }))}
                  />
                </ChartCard>
              </Col>
              <Col lg={6}>
                <ChartCard title="Payroll cost trend" subtitle="Gross salary from payroll runs, last 6 months">
                  <ColumnChart
                    color="#0F766E"
                    format={formatCompactInr}
                    emptyText="No payroll run in the last 6 months."
                    items={trend.map((t) => ({
                      label: shortMonth(t.month),
                      value: t.payrollGross,
                      note: t.payrollStatus ? (t.payrollStatus === "LOCKED" ? "Locked" : "Draft") : "Not run",
                    }))}
                  />
                </ChartCard>
              </Col>
            </Row>

            <div className="mis-section-title">Attendance</div>
            <ChartCard title={`Daily attendance, ${monthLabel(data.month)}`} subtitle="Marked attendance per day across your branches">
              <StackedBars days={dailyDays} series={ATTENDANCE_SERIES} />
            </ChartCard>

            <div className="mis-section-title">Salary cost</div>
            <Row className="g-3">
              <Col lg={6}>
                <ChartCard title="Cost by department" subtitle={`Monthly gross, ${formatINR(data.salaryCost.gross)} in total`}>
                  <BarList items={a.costByDepartment} format={formatCompactInr} showShare emptyText="No salary structures yet." />
                </ChartCard>
              </Col>
              <Col lg={6}>
                <ChartCard title="Cost by branch" subtitle={`Employer PF ${formatINR(data.salaryCost.employerPf)} on top of gross`}>
                  <BarList items={a.costByBranch} format={formatCompactInr} showShare color="#0EA5E9" emptyText="No salary structures yet." />
                </ChartCard>
              </Col>
            </Row>

            <div className="mis-section-title">Workforce mix</div>
            <Row className="g-3">
              <Col md={6} xl={4}>
                <ChartCard title="By department">
                  <Donut items={data.headcount.byDepartment.map((r) => ({ label: r.label, value: r.count }))} centerLabel="people" />
                </ChartCard>
              </Col>
              <Col md={6} xl={4}>
                <ChartCard title="By gender">
                  <Donut items={a.gender.map((r) => ({ label: r.label, value: r.count }))} centerLabel="people" />
                </ChartCard>
              </Col>
              <Col md={6} xl={4}>
                <ChartCard title="By employment type">
                  <Donut items={a.employmentType.map((r) => ({ label: r.label, value: r.count }))} centerLabel="on payroll" />
                </ChartCard>
              </Col>
              <Col md={6} xl={4}>
                <ChartCard title="By branch">
                  <BarList items={data.headcount.byBranch.map((r) => ({ label: r.label, value: r.count }))} />
                </ChartCard>
              </Col>
              <Col md={6} xl={4}>
                <ChartCard title="By tenure">
                  <BarList items={a.tenure.map((r) => ({ label: r.label, value: r.count }))} color="#8B5CF6" />
                </ChartCard>
              </Col>
              <Col md={6} xl={4}>
                <ChartCard title="Today" subtitle={new Date(`${data.attendanceToday.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}>
                  <div className="mis-snapshot">
                    <div><b>{data.attendanceToday.present}</b><span>Present</span></div>
                    <div><b>{data.attendanceToday.onLeave}</b><span>On leave</span></div>
                    <div><b>{data.attendanceToday.notMarked}</b><span>Not marked</span></div>
                  </div>
                  <ul className="mis-action-list">
                    <li>Leave requests waiting <b>{data.leaves.pending}</b></li>
                    <li>Claims waiting <b>{formatINR(data.reimbursements.pendingAmount)}</b></li>
                  </ul>
                </ChartCard>
              </Col>
            </Row>

            <div className="mis-section-title">Leave and claims</div>
            <Row className="g-3 mb-3">
              <Col lg={6}>
                <ChartCard title="Leave taken by type" subtitle={`${data.leaves.approved} approved request${data.leaves.approved === 1 ? "" : "s"}, ${data.leaves.approvedDays} days this month`}>
                  <BarList items={a.leaveByType} format={(v) => `${v} day${v === 1 ? "" : "s"}`} color="#0EA5E9" emptyText="No approved leave this month." />
                </ChartCard>
              </Col>
              <Col lg={6}>
                <ChartCard
                  title="Claims by category"
                  subtitle={`${data.reimbursements.count} claims, paid ${formatINR(data.reimbursements.paidAmount)}, approved ${formatINR(data.reimbursements.approvedAmount)}`}
                >
                  <BarList items={a.claimsByCategory} format={formatCompactInr} showShare color="#F59E0B" emptyText="No claims this month." />
                </ChartCard>
              </Col>
            </Row>
          </>
        )
      )}
    </PageShell>
  );
}
