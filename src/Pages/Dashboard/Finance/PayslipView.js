import React, { useState } from "react";
import { MdPrint, MdPictureAsPdf } from "react-icons/md";
import Button from "../../../Components/Common/Button";
import { formatINR, monthLabel } from "../../../Api/Finance/financeBasicApi";
import { downloadPayslipPdf } from "../../../utils/payslipPdf";

const formatDate = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/** Printable monthly payslip built from the salary structure. */
export default function PayslipView({ data, organizationName = "", onBack }) {
  const [pdfError, setPdfError] = useState("");
  if (!data) return null;
  const { employee, payslip } = data;

  if (!payslip.hasStructure) {
    return (
      <div className="fin-card fin-empty">
        <p className="fw-semibold mb-1">No salary structure for {employee?.name || "this employee"}</p>
        <p className="small mb-0">HR adds it in the employee profile (Compensation). The payslip appears here after that.</p>
        {onBack && (
          <Button variant="secondary" className="mt-3 fin-no-print" onClick={onBack}>
            Back to register
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="fin-card fin-slip">
      <div className="fin-slip-head">
        <div>
          <p className="fin-slip-title">
            Payslip for {monthLabel(payslip.month)}{" "}
            {payslip.status === "PUBLISHED" ? (
              <span className="fin-pill fin-pill--ok">Final</span>
            ) : (
              <span className="fin-pill fin-pill--muted">Estimate</span>
            )}
          </p>
          {organizationName && <div className="small text-muted">{organizationName}</div>}
        </div>
        <div className="d-flex gap-2 fin-no-print">
          {onBack && (
            <Button variant="secondary" onClick={onBack}>
              Back to register
            </Button>
          )}
          <Button variant="secondary" onClick={() => window.print()}>
            <MdPrint className="me-1" aria-hidden="true" /> Print
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setPdfError("");
              try {
                downloadPayslipPdf({ data, organizationName });
              } catch (err) {
                setPdfError("Could not create the PDF. Please try Print instead.");
              }
            }}
          >
            <MdPictureAsPdf className="me-1" aria-hidden="true" /> Download PDF
          </Button>
        </div>
      </div>
      {pdfError && <div className="text-danger small mb-2 fin-no-print" role="alert">{pdfError}</div>}

      <div className="fin-slip-meta">
        <div><span>Employee</span>{employee.name}</div>
        <div><span>Employee ID</span>{employee.employeeCode || "-"}</div>
        <div><span>Designation</span>{employee.designation || "-"}</div>
        <div><span>Department</span>{employee.department || "-"}</div>
        <div><span>Branch</span>{employee.branch || "-"}</div>
        <div><span>Date of joining</span>{formatDate(employee.joiningDate)}</div>
        <div><span>Paid days</span>{payslip.paidDays ?? payslip.payableDays} of {payslip.daysInMonth}</div>
        <div><span>Loss of pay</span>{payslip.lopDays ? `${payslip.lopDays} day(s)` : "None"}</div>
      </div>

      <div className="fin-slip-cols">
        <table className="fin-table">
          <thead>
            <tr><th>Earnings</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            {payslip.earnings.map((row) => (
              <tr key={row.key}><td>{row.label}</td><td className="num">{formatINR(row.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td>Gross earnings</td><td className="num">{formatINR(payslip.gross)}</td></tr>
          </tfoot>
        </table>
        <table className="fin-table">
          <thead>
            <tr><th>Deductions</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            {payslip.deductions.length === 0 && (
              <tr><td colSpan={2} className="text-muted">No deductions in the salary structure</td></tr>
            )}
            {payslip.deductions.map((row) => (
              <tr key={row.key}><td>{row.label}</td><td className="num">{formatINR(row.amount)}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td>Total deductions</td><td className="num">{formatINR(payslip.totalDeductions)}</td></tr>
          </tfoot>
        </table>
      </div>

      {payslip.adjustments?.length > 0 && (
        <table className="fin-table mt-3">
          <thead>
            <tr><th>Adjustments</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            {payslip.adjustments.map((row, i) => (
              <tr key={`${row.label}-${i}`}>
                <td>{row.label}{row.reason ? <span className="text-muted small"> ({row.reason})</span> : null}</td>
                <td className="num">{formatINR(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="fin-slip-net">
        <span>Net pay</span>
        <strong>{formatINR(payslip.netPay)}</strong>
      </div>

      <p className="small text-muted mt-3 mb-0">
        Prepared from the salary structure{payslip.derivedSplit ? " (standard split: basic 50%, HRA 20%)" : ""}.
        {payslip.employerContributions.pf > 0 && ` Employer PF: ${formatINR(payslip.employerContributions.pf)}.`}
        {payslip.lopDays > 0 && ` Salary reduced for ${payslip.lopDays} loss-of-pay day(s).`}
        {payslip.status !== "PUBLISHED" && " This is an estimate until payroll for the month is locked."}
      </p>
    </div>
  );
}
