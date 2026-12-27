import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import { MdCheckCircleOutline, MdUpdate, MdWarningAmber, MdEventAvailable } from "react-icons/md";
import Button from "../Common/Button";
import DataTable from "../Common/DataTable";
import EmptyState from "../Common/EmptyState";
import FeedbackAlert from "../Common/FeedbackAlert";
import LoadingSpinner from "../Common/LoadingSpinner";
import SearchInput from "../Common/SearchInput";
import { AppModal } from "../Common/AppModal";
import { confirmProbation, extendProbation, listProbation, startProbation } from "../../services/offboardingService";
import "./ProbationPanel.css";

const fmt = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};
const today = () => new Date().toISOString().slice(0, 10);

const VIEWS = [
  { key: "open", label: "On probation" },
  { key: "confirmed", label: "Confirmed" },
  { key: "none", label: "Not set" },
];

const dueText = (days) => {
  if (days === null || days === undefined) return { text: "-", tone: "" };
  if (days < 0) return { text: `Ended ${Math.abs(days)} day(s) ago`, tone: "is-overdue" };
  if (days === 0) return { text: "Ends today", tone: "is-overdue" };
  if (days <= 15) return { text: `${days} day(s) left`, tone: "is-soon" };
  return { text: `${days} day(s) left`, tone: "" };
};

/** HR list of probation reviews: confirm, extend, or set probation for older employees. */
export default function ProbationPanel({ onChanged }) {
  const [view, setView] = useState("open");
  const [data, setData] = useState({ rows: [], summary: {} });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [alert, setAlert] = useState(null);
  const [action, setAction] = useState(null); // { type, row }
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listProbation(view));
    } catch (err) {
      setAlert({ type: "danger", message: err.message || "Could not load probation list." });
    } finally {
      setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.rows || [];
    return (data.rows || []).filter((r) => `${r.name} ${r.employeeCode || ""} ${r.designation || ""}`.toLowerCase().includes(q));
  }, [data.rows, search]);

  const open = (type, row) => {
    setAction({ type, row });
    setFormError("");
    setForm(type === "confirm" ? { confirmationDate: today(), remarks: "" } : type === "extend" ? { months: 3, remarks: "" } : { months: 6 });
  };

  const submit = async () => {
    const { type, row } = action;
    if (type === "extend" && !form.remarks?.trim()) {
      setFormError("Please give a reason for the extension.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (type === "confirm") await confirmProbation(row._id, form);
      else if (type === "extend") await extendProbation(row._id, { months: Number(form.months), remarks: form.remarks });
      else await startProbation(row._id, { months: Number(form.months) });
      setAlert({
        type: "success",
        message:
          type === "confirm"
            ? `${row.name} is confirmed. They have been notified.`
            : type === "extend"
            ? `${row.name}'s probation is extended by ${form.months} month(s).`
            : `Probation set for ${row.name}.`,
      });
      setAction(null);
      await load();
      onChanged?.();
    } catch (err) {
      setFormError(err.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.name}</div>
          <small className="text-muted">{[r.employeeCode, r.designation].filter(Boolean).join(" · ")}</small>
        </div>
      ),
    },
    { key: "joiningDate", header: "Joined", render: (r) => fmt(r.joiningDate) },
    ...(view === "open"
      ? [
          {
            key: "end",
            header: "Probation ends",
            render: (r) => {
              const d = dueText(r.daysLeft);
              return (
                <div>
                  <div className="fw-semibold">{fmt(r.probationEndDate)}</div>
                  <small className={`prb-due ${d.tone}`}>{d.text}</small>
                </div>
              );
            },
          },
          {
            key: "status",
            header: "Status",
            render: (r) => <span className={`prb-pill prb-pill--${r.probationStatus.toLowerCase()}`}>{r.probationStatus === "EXTENDED" ? "Extended" : "On probation"}</span>,
          },
          { key: "manager", header: "Manager", render: (r) => r.manager || <span className="text-muted">-</span> },
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <div className="d-flex gap-2">
                <Button size="sm" variant="success" onClick={() => open("confirm", r)}>
                  <MdCheckCircleOutline aria-hidden="true" /> Confirm
                </Button>
                <Button size="sm" variant="outline-secondary" onClick={() => open("extend", r)}>
                  <MdUpdate aria-hidden="true" /> Extend
                </Button>
              </div>
            ),
          },
        ]
      : view === "confirmed"
      ? [
          { key: "confirmed", header: "Confirmed on", render: (r) => fmt(r.confirmationDate) },
          { key: "months", header: "Probation served", render: (r) => (r.probationMonths ? `${r.probationMonths} month(s)` : "-") },
        ]
      : [
          {
            key: "actions",
            header: "Actions",
            render: (r) => (
              <Button size="sm" variant="outline-dark" onClick={() => open("start", r)}>
                Set probation
              </Button>
            ),
          },
        ]),
  ];

  const summary = data.summary || {};

  return (
    <div className="prb">
      {alert && <FeedbackAlert variant={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {view === "open" && (summary.overdue > 0 || summary.dueSoon > 0) && (
        <div className="prb-summary">
          {summary.overdue > 0 && (
            <span className="prb-summary-item is-overdue">
              <MdWarningAmber aria-hidden="true" /> {summary.overdue} review(s) overdue
            </span>
          )}
          {summary.dueSoon > 0 && (
            <span className="prb-summary-item is-soon">
              <MdEventAvailable aria-hidden="true" /> {summary.dueSoon} ending in the next 15 days
            </span>
          )}
        </div>
      )}

      <div className="prb-toolbar">
        <div className="prb-views" role="tablist" aria-label="Probation view">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              className={`prb-view${view === v.key ? " is-active" : ""}`}
              onClick={() => setView(v.key)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="prb-search">
          <SearchInput value={search} onChange={setSearch} placeholder="Search employee..." />
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        loadingComponent={<LoadingSpinner variant="table" />}
        emptyComponent={
          <EmptyState
            variant="table"
            message={
              view === "open"
                ? "No one is on probation right now."
                : view === "confirmed"
                ? "No confirmed employees yet."
                : "Every active employee has probation set or confirmed."
            }
          />
        }
        className="align-middle"
      />

      <AppModal
        show={Boolean(action)}
        onClose={() => !saving && setAction(null)}
        title={action?.type === "confirm" ? "Confirm employee" : action?.type === "extend" ? "Extend probation" : "Set probation"}
        subtitle={action?.row ? `${action.row.name}${action.row.employeeCode ? ` (${action.row.employeeCode})` : ""}` : ""}
        footer={
          <div className="d-flex gap-2 justify-content-end w-100">
            <Button variant="secondary" disabled={saving} onClick={() => setAction(null)}>Cancel</Button>
            <Button variant={action?.type === "confirm" ? "success" : "primary"} loading={saving} onClick={submit}>
              {action?.type === "confirm" ? "Confirm" : action?.type === "extend" ? "Extend" : "Save"}
            </Button>
          </div>
        }
      >
        {formError && <FeedbackAlert variant="danger" message={formError} className="mb-3" />}
        {action?.type === "confirm" && (
          <>
            <p className="text-muted small">
              Probation ends on {fmt(action.row.probationEndDate)}. After you confirm, {action.row.name} becomes a permanent employee and gets a notification.
            </p>
            <Form.Group className="mb-3" controlId="prb-confirm-date">
              <Form.Label>Confirmed from</Form.Label>
              <Form.Control type="date" value={form.confirmationDate} onChange={(e) => setForm({ ...form, confirmationDate: e.target.value })} />
            </Form.Group>
            <Form.Group controlId="prb-confirm-remarks">
              <Form.Label>Remarks (optional)</Form.Label>
              <Form.Control as="textarea" rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
            </Form.Group>
          </>
        )}
        {action?.type === "extend" && (
          <>
            <p className="text-muted small">Current end date: {fmt(action.row.probationEndDate)}. The extension starts the next day.</p>
            <Form.Group className="mb-3" controlId="prb-extend-months">
              <Form.Label>Extend by</Form.Label>
              <Form.Select value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })}>
                {[1, 2, 3, 6].map((m) => (
                  <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="prb-extend-remarks">
              <Form.Label>Reason <span className="text-danger">*</span></Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={form.remarks}
                placeholder="e.g. Needs more time on client handling"
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              />
              <Form.Text>The employee sees this reason in their notification.</Form.Text>
            </Form.Group>
          </>
        )}
        {action?.type === "start" && (
          <>
            <p className="text-muted small">Joined on {fmt(action.row.joiningDate)}. Probation counts from the joining date.</p>
            <Form.Group controlId="prb-start-months">
              <Form.Label>Probation length</Form.Label>
              <Form.Select value={form.months} onChange={(e) => setForm({ ...form, months: Number(e.target.value) })}>
                {[1, 3, 6, 12].map((m) => (
                  <option key={m} value={m}>{m} month{m > 1 ? "s" : ""}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </>
        )}
      </AppModal>
    </div>
  );
}
