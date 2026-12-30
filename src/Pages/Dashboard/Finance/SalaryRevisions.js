import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import { MdTrendingUp, MdHistory } from "react-icons/md";
import Button from "../../../Components/Common/Button";
import DataTable from "../../../Components/Common/DataTable";
import EmptyState from "../../../Components/Common/EmptyState";
import LoadingSpinner from "../../../Components/Common/LoadingSpinner";
import SearchInput from "../../../Components/Common/SearchInput";
import { AppModal } from "../../../Components/Common/AppModal";
import { toast } from "../../../Components/Common/StateToast";
import { calculateSalaryFromCtc } from "../../../utils/payRules";
import {
  cancelSalaryRevisionApi,
  formatINR,
  getSalaryHistoryApi,
  listSalaryOverviewApi,
  monthLabel,
  reviseSalaryApi,
  setOvertimeEligibilityApi,
} from "../../../Api/Finance/financeBasicApi";
import "./SalaryRevisions.css";

const REASONS = ["Annual increment", "Promotion", "Market correction", "Probation confirmed", "Role change"];

const nextMonthKey = () => {
  const d = new Date();
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
};

const fmtDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};

const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const payType = (comp) => String(comp?.compensationType || "SALARY").toUpperCase();

/** What the record pays, as a sentence fragment. */
const payText = (comp) => {
  if (!comp) return "No salary set";
  const t = payType(comp);
  if (t === "UNPAID") return "Unpaid";
  if (t === "STIPEND") return `${formatINR(comp.stipendAmount || comp.monthlyStipend || comp.monthlyGross)} / month stipend`;
  if (t === "CONTRACT_PAYMENT") return `${formatINR(comp.contractRate || comp.contractFee || comp.contractAmount || comp.monthlyGross)} / month fee`;
  const ctc = Number(comp.annualCtc) || Number(comp.monthlyGross) * 12;
  return `${formatINR(ctc)} / year`;
};

const currentAmount = (comp) => {
  const t = payType(comp);
  if (t === "STIPEND") return Number(comp.stipendAmount || comp.monthlyStipend || comp.monthlyGross) || 0;
  if (t === "CONTRACT_PAYMENT") return Number(comp.contractRate || comp.contractFee || comp.contractAmount || comp.monthlyGross) || 0;
  return Number(comp.annualCtc) || Number(comp.monthlyGross) * 12 || 0;
};

const pickCurrent = (records) => {
  const now = Date.now();
  const sorted = [...records].sort((a, b) => new Date(a.effectiveFrom) - new Date(b.effectiveFrom));
  let chosen = null;
  for (const r of sorted) if (new Date(r.effectiveFrom).getTime() <= now) chosen = r;
  return chosen || sorted[0] || null;
};

/** Finance > Payslip > Salary revisions: raise or change pay from a chosen month, with history. */
export default function SalaryRevisions({ canManage }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null); // overview row
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [overtimeSaving, setOvertimeSaving] = useState(false);
  const [form, setForm] = useState({ amount: "", month: nextMonthKey(), reason: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows((await listSalaryOverviewApi()) || []);
    } catch (err) {
      toast.error(err.message || "Could not load salaries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openRow = async (row) => {
    setOpen(row);
    setForm({ amount: "", month: nextMonthKey(), reason: "" });
    setFormError("");
    setHistory([]);
    setHistoryLoading(true);
    try {
      setHistory(await getSalaryHistoryApi(row.userId));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const current = useMemo(() => pickCurrent(history), [history]);
  const type = payType(current);
  const sortedHistory = useMemo(
    () => [...history].sort((a, b) => new Date(b.effectiveFrom) - new Date(a.effectiveFrom)),
    [history]
  );

  // Preview of the new pay, using the same rules as onboarding.
  const preview = useMemo(() => {
    const amount = num(form.amount);
    if (!current || !amount) return null;
    if (type === "SALARY") {
      const calc = calculateSalaryFromCtc({
        annualCtc: amount,
        pfApplicable: current.pfApplicable !== false,
        professionalTax: current.professionalTax || 0,
        tdsMonthly: current.tdsMonthly || 0,
      });
      if (!calc) return null;
      return {
        gross: calc.monthlyGross,
        net: calc.netTakeHome,
        amounts: {
          annualCtc: amount,
          compensationAmount: amount,
          monthlyGross: calc.monthlyGross,
          basicSalary: calc.basicSalary,
          hra: calc.hra,
          specialAllowance: calc.specialAllowance,
          pfEmployer: calc.pfEmployer,
          esiEmployer: calc.esiEmployer,
          pfEmployee: calc.pfEmployee,
          esiEmployee: calc.esiEmployee,
          professionalTax: calc.professionalTax,
          tdsMonthly: calc.tdsMonthly,
          totalDeductions: calc.totalDeductions,
          netTakeHome: calc.netTakeHome,
        },
      };
    }
    if (type === "STIPEND") {
      const tds = Number(current.tdsMonthly) || 0;
      return {
        gross: amount,
        net: Math.max(0, amount - tds),
        amounts: { stipendAmount: amount, monthlyStipend: amount, monthlyGross: amount, compensationAmount: amount, tdsMonthly: tds },
      };
    }
    if (type === "CONTRACT_PAYMENT") {
      const rate = Number(current.contractTdsPercentage ?? current.tdsRate ?? 10);
      const tds = Math.round((amount * rate) / 100);
      return {
        gross: amount,
        net: Math.max(0, amount - tds),
        amounts: { contractRate: amount, contractFee: amount, contractAmount: amount, monthlyGross: amount, compensationAmount: amount },
      };
    }
    return null;
  }, [form.amount, current, type]);

  const oldAmount = current ? currentAmount(current) : 0;
  const change = preview && oldAmount ? ((num(form.amount) - oldAmount) / oldAmount) * 100 : null;

  const submit = async () => {
    setFormError("");
    if (!preview) return setFormError("Enter the new amount.");
    if (!form.month) return setFormError("Choose the month the new salary starts.");
    if (!form.reason.trim()) return setFormError("Add a short reason.");
    setSaving(true);
    try {
      await reviseSalaryApi(open.userId, { effectiveMonth: form.month, reason: form.reason.trim(), amounts: preview.amounts });
      toast.success(`Salary revised for ${open.name}`, `New pay starts ${monthLabel(form.month)}.`);
      setOpen(null);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelRevision = async (record) => {
    setSaving(true);
    try {
      await cancelSalaryRevisionApi(record._id);
      toast.success("Revision cancelled", "The previous salary continues.");
      setHistory(await getSalaryHistoryApi(open.userId));
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => [r.name, r.employeeCode, r.designation, r.branchName].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [rows, search]);

  const columns = [
    {
      key: "name",
      header: "Employee",
      render: (r) => (
        <div>
          <div className="sr-name">{r.name}</div>
          <div className="sr-sub">{[r.employeeCode, r.designation].filter(Boolean).join(" · ")}</div>
        </div>
      ),
    },
    { key: "branch", header: "Branch", render: (r) => r.branchName || "—" },
    {
      key: "pay",
      header: "Current pay",
      render: (r) => {
        if (!r.records) return <span className="sr-sub">No salary set</span>;
        const t = String(r.compensationType || "SALARY").toUpperCase();
        if (t === "UNPAID") return <span className="sr-pay">Unpaid</span>;
        return (
          <span className="sr-pay">
            {formatINR(r.payAmount)} {t === "SALARY" ? "/ year" : "/ month"}
          </span>
        );
      },
    },
    { key: "since", header: "Since", render: (r) => fmtDate(r.effectiveFrom) },
    {
      key: "upcoming",
      header: "Next change",
      render: (r) =>
        r.upcoming ? (
          <span className="sr-upcoming">
            {formatINR(r.upcoming.payAmount)} from {fmtDate(r.upcoming.effectiveFrom)}
          </span>
        ) : (
          <span className="sr-sub">—</span>
        ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <Button size="sm" variant="outline" onClick={() => openRow(r)} disabled={!r.records}>
          {canManage ? (
            <>
              <MdTrendingUp className="me-1" /> Revise
            </>
          ) : (
            <>
              <MdHistory className="me-1" /> History
            </>
          )}
        </Button>
      ),
    },
  ];

  return (
    <div className="sr-wrap">
      <div className="sr-toolbar">
        <p className="sr-intro">
          Change an employee's pay from a chosen month. Past months and locked payroll keep the old pay.
        </p>
        <div className="sr-search">
          <SearchInput value={search} onChange={setSearch} placeholder="Search employee" />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        loadingComponent={<LoadingSpinner variant="table" />}
        emptyComponent={<EmptyState message="No active employees found." variant="table" />}
        className="align-middle"
      />

      <AppModal show={Boolean(open)} onHide={() => !saving && setOpen(null)} size="lg" centered>
        <AppModal.Header closeButton>
          <AppModal.Title>{canManage ? "Revise salary" : "Salary history"}: {open?.name}</AppModal.Title>
        </AppModal.Header>
        <AppModal.Body>
          {historyLoading ? (
            <LoadingSpinner />
          ) : (
            <>
              <div className="sr-current">
                <div>
                  <div className="sr-label">Current pay</div>
                  <div className="sr-current-amount">{payText(current)}</div>
                </div>
                {current && (
                  <div>
                    <div className="sr-label">Monthly gross</div>
                    <div className="sr-current-amount">{formatINR(current.monthlyGross || current.stipendAmount || current.contractRate)}</div>
                  </div>
                )}
                <div>
                  <div className="sr-label">Since</div>
                  <div className="sr-current-amount">{fmtDate(current?.effectiveFrom)}</div>
                </div>
              </div>

              {canManage && type === "SALARY" && current && (
                <Form.Check
                  type="switch"
                  id="sr-overtime"
                  className="mb-3"
                  label="Pay overtime (extra hours from attendance at 2x the hourly rate)"
                  checked={current.overtimeEligible === true}
                  disabled={overtimeSaving}
                  onChange={async (e) => {
                    const eligible = e.target.checked;
                    setOvertimeSaving(true);
                    try {
                      await setOvertimeEligibilityApi(open.userId, eligible);
                      setHistory(await getSalaryHistoryApi(open.userId));
                      toast.success(eligible ? "Overtime pay is on" : "Overtime pay is off", eligible ? "Re-run the draft payroll to include it." : undefined);
                    } catch (err) {
                      toast.error(err.message);
                    } finally {
                      setOvertimeSaving(false);
                    }
                  }}
                />
              )}

              {canManage && type !== "UNPAID" && (
                <div className="sr-form">
                  <div className="sr-form-grid">
                    <Form.Group>
                      <Form.Label>
                        {type === "SALARY" ? "New annual CTC" : type === "STIPEND" ? "New monthly stipend" : "New monthly fee"}
                      </Form.Label>
                      <div className="sr-money">
                        <span>₹</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "") })}
                          aria-label="New amount"
                        />
                      </div>
                      {change !== null && (
                        <div className={`sr-change ${change < 0 ? "is-down" : "is-up"}`}>
                          {change >= 0 ? "+" : ""}
                          {change.toFixed(1)}% vs current
                        </div>
                      )}
                    </Form.Group>
                    <Form.Group>
                      <Form.Label>Starts from</Form.Label>
                      <Form.Control
                        type="month"
                        value={form.month}
                        onChange={(e) => setForm({ ...form, month: e.target.value })}
                      />
                      <div className="sr-hint">Starts on the 1st of this month.</div>
                    </Form.Group>
                  </div>
                  <Form.Group className="mt-3">
                    <Form.Label>Reason</Form.Label>
                    <div className="sr-reasons">
                      {REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          className={`sr-reason-chip ${form.reason === r ? "is-active" : ""}`}
                          onClick={() => setForm({ ...form, reason: r })}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <Form.Control
                      className="mt-2"
                      value={form.reason}
                      maxLength={300}
                      onChange={(e) => setForm({ ...form, reason: e.target.value })}
                      aria-label="Reason"
                    />
                  </Form.Group>

                  {preview && (
                    <div className="sr-preview">
                      <div>
                        <div className="sr-label">New monthly gross</div>
                        <div className="sr-preview-amount">{formatINR(preview.gross)}</div>
                      </div>
                      <div>
                        <div className="sr-label">New take-home (approx.)</div>
                        <div className="sr-preview-amount">{formatINR(preview.net)}</div>
                      </div>
                      {type === "SALARY" && (
                        <div className="sr-hint sr-preview-note">
                          Split as in onboarding: Basic 50%, HRA 40% of Basic, PF and ESI from current settings.
                        </div>
                      )}
                    </div>
                  )}
                  {formError && <div className="sr-error">{formError}</div>}
                </div>
              )}
              {canManage && type === "UNPAID" && (
                <p className="sr-hint">This employee is unpaid. Change the pay type in their onboarding details first.</p>
              )}

              <h6 className="sr-history-title">History</h6>
              <div className="sr-history">
                {sortedHistory.map((rec, idx) => {
                  const isLatestRevision = idx === 0 && rec.previousCompensationId;
                  return (
                    <div key={rec._id} className="sr-history-row">
                      <div className="sr-history-dates">
                        {fmtDate(rec.effectiveFrom)} – {rec.effectiveTo ? fmtDate(rec.effectiveTo) : "now"}
                      </div>
                      <div className="sr-history-pay">{payText(rec)}</div>
                      <div className="sr-history-reason">{rec.revisionReason || (rec.previousCompensationId ? "" : "Joining salary")}</div>
                      {canManage && isLatestRevision && (
                        <button type="button" className="sr-cancel-link" onClick={() => cancelRevision(rec)} disabled={saving}>
                          Cancel
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </AppModal.Body>
        <AppModal.Footer>
          <Button variant="outline" onClick={() => setOpen(null)} disabled={saving}>
            Close
          </Button>
          {canManage && type !== "UNPAID" && !historyLoading && (
            <Button variant="primary" onClick={submit} disabled={saving}>
              {saving ? "Saving..." : "Save revision"}
            </Button>
          )}
        </AppModal.Footer>
      </AppModal>
    </div>
  );
}
