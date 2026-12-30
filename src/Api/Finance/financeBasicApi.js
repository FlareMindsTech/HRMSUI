import { apiFetch } from "../../config/api";

const unwrap = async (promise, fallback) => {
  const res = await promise;
  if (!res.ok || res.data?.success === false) {
    throw new Error(res.data?.message || fallback);
  }
  return res.data?.data;
};

export const getMyPayslipApi = (month) =>
  unwrap(apiFetch(`/api/finance/payslip/me?month=${encodeURIComponent(month)}`), "Failed to load payslip.");

export const getEmployeePayslipApi = (userId, month) =>
  unwrap(
    apiFetch(`/api/finance/payslip/${encodeURIComponent(userId)}?month=${encodeURIComponent(month)}`),
    "Failed to load payslip."
  );

export const getSalaryRegisterApi = (month) =>
  unwrap(apiFetch(`/api/finance/salary-register?month=${encodeURIComponent(month)}`), "Failed to load salary register.");

export const getPfRegisterApi = (month) =>
  unwrap(apiFetch(`/api/finance/pf-register?month=${encodeURIComponent(month)}`), "Failed to load PF register.");

export const getMisSummaryApi = (month) =>
  unwrap(apiFetch(`/api/finance/mis?month=${encodeURIComponent(month)}`), "Failed to load MIS summary.");

export const getMyTaxDeclarationApi = (fy) =>
  unwrap(apiFetch(`/api/finance/tax/me?fy=${encodeURIComponent(fy)}`), "Failed to load declaration.");

export const submitMyTaxDeclarationApi = (body) =>
  unwrap(
    apiFetch("/api/finance/tax/me", { method: "POST", body: JSON.stringify(body) }),
    "Failed to submit declaration."
  );

export const listTaxDeclarationsApi = (fy, status = "") =>
  unwrap(
    apiFetch(`/api/finance/tax?fy=${encodeURIComponent(fy)}${status ? `&status=${encodeURIComponent(status)}` : ""}`),
    "Failed to load declarations."
  );

export const reviewTaxDeclarationApi = (id, decision, note) =>
  unwrap(
    apiFetch(`/api/finance/tax/${encodeURIComponent(id)}/review`, {
      method: "PATCH",
      body: JSON.stringify({ decision, note }),
    }),
    "Failed to save the review."
  );

// ── Monthly payroll run ──────────────────────────────────────────────────
const runUrl = (month, action = "") =>
  `/api/finance/payroll-runs/${encodeURIComponent(month)}${action ? `/${action}` : ""}`;

export const getPayrollRunApi = (month) => unwrap(apiFetch(runUrl(month)), "Failed to load payroll run.");

export const runPayrollApi = (month) =>
  unwrap(apiFetch(runUrl(month, "run"), { method: "POST" }), "Failed to run payroll.");

export const lockPayrollApi = (month) =>
  unwrap(apiFetch(runUrl(month, "lock"), { method: "POST" }), "Failed to lock payroll.");

export const unlockPayrollApi = (month, reason) =>
  unwrap(
    apiFetch(runUrl(month, "unlock"), { method: "POST", body: JSON.stringify({ reason }) }),
    "Failed to unlock payroll."
  );

export const setPayrollOvertimeApi = (lineId, body) =>
  unwrap(
    apiFetch(`/api/finance/payroll-runs/lines/${encodeURIComponent(lineId)}/overtime`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
    "Failed to update overtime."
  );

export const addPayrollAdjustmentApi = (lineId, body) =>
  unwrap(
    apiFetch(`/api/finance/payroll-runs/lines/${encodeURIComponent(lineId)}/adjustments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
    "Failed to add adjustment."
  );

export const removePayrollAdjustmentApi = (lineId, adjustmentId) =>
  unwrap(
    apiFetch(
      `/api/finance/payroll-runs/lines/${encodeURIComponent(lineId)}/adjustments/${encodeURIComponent(adjustmentId)}`,
      { method: "DELETE" }
    ),
    "Failed to remove adjustment."
  );

/** Shared helpers for the finance pages. */
export const formatINR = (value) =>
  `\u20B9${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

export const currentMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export const monthLabel = (key) => {
  const [y, m] = String(key || "").split("-").map(Number);
  if (!y || !m) return key;
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

export const currentFinancialYear = () => {
  const d = new Date();
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
};

export const downloadCsv = (filename, header, rows) => {
  const escape = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [header, ...rows].map((r) => r.map(escape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

// ── Salary revisions ──
export const listSalaryOverviewApi = () =>
  unwrap(apiFetch("/api/compensation/revisions"), "Failed to load salaries.");

export const getSalaryHistoryApi = async (userId) => {
  const res = await apiFetch(`/api/compensation/user/${encodeURIComponent(userId)}`);
  if (!res.ok || res.data?.success === false) throw new Error(res.data?.message || "Failed to load salary history.");
  return res.data?.data || [];
};

export const setOvertimeEligibilityApi = (userId, eligible) =>
  unwrap(
    apiFetch(`/api/compensation/overtime/${encodeURIComponent(userId)}`, {
      method: "PUT",
      body: JSON.stringify({ eligible }),
    }),
    "Failed to change overtime pay."
  );

export const reviseSalaryApi = (userId, body) =>
  unwrap(
    apiFetch(`/api/compensation/revise/${encodeURIComponent(userId)}`, { method: "POST", body: JSON.stringify(body) }),
    "Failed to save the salary revision."
  );

export const cancelSalaryRevisionApi = (id) =>
  unwrap(apiFetch(`/api/compensation/revise/${encodeURIComponent(id)}`, { method: "DELETE" }), "Failed to cancel the revision.");

export const getPayRulesApi = (month) =>
  unwrap(apiFetch(`/api/finance/pay-rules?month=${encodeURIComponent(month || "")}`), "Failed to load pay rules.");

export const confirmPayRulesApi = () =>
  unwrap(apiFetch("/api/finance/pay-rules/confirm", { method: "POST" }), "Failed to confirm pay rules.");
