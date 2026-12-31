import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Modal, Form } from "react-bootstrap";
import FeedbackAlert from "../../../Components/Common/FeedbackAlert";
import AppModal from "../../../Components/Common/AppModal";
import { fetchAttendanceSettings, updateAttendanceSettings } from "../../../Api/Attendance/attendance";
import { PF_WAGE_CEILING, formatInr } from "../../../utils/payRules";
import { MdRule, MdExpandMore, MdExpandLess, MdEdit, MdCheckCircle, MdInfoOutline } from "react-icons/md";
import Button from "../../../Components/Common/Button";
import { selectAuthMenus, selectAuthPermissions, selectAuthUser } from "../../../redux/slices/authSlice";
import { buildAccessContext, getRouteAccess } from "../../../config/accessRules";

export const PAY_RULES_EDIT_PATH = "/settings/organization?tab=attendance";

const useCanEditRules = () => {
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  return useMemo(() => {
    const access = buildAccessContext(user, menus, permissions);
    return getRouteAccess("/settings/organization", access).allowed;
  }, [user, menus, permissions]);
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";

export function PayRulesList({ rules = [] }) {
  return (
    <dl className="fin-rules">
      {rules.map((rule) => (
        <div key={rule.key} className="fin-rule">
          <dt>{rule.label}</dt>
          <dd>
            <span className="fin-rule-value">{rule.value}</span>
            {rule.note && <span className="fin-rule-note">{rule.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Always-visible summary of the rules this payroll uses. */
export function PayRulesCard({ data, onEdit }) {
  const [open, setOpen] = useState(false);
  const canEdit = useCanEditRules();
  if (!data?.rules?.length) return null;
  return (
    <div className="fin-card fin-rules-card mb-3">
      <div className="fin-rules-head">
        <button
          type="button"
          className="fin-rules-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="pay-rules-list"
        >
          <MdRule aria-hidden="true" className="me-2" />
          <span className="fw-semibold">Pay rules used</span>
          <span className="small text-muted ms-2 d-none d-sm-inline">
            Full day, half day, late cut, overtime, PF limit
          </span>
          {open ? <MdExpandLess className="ms-2" aria-hidden="true" /> : <MdExpandMore className="ms-2" aria-hidden="true" />}
        </button>
        <div className="d-flex align-items-center gap-2">
          {!data.confirmed && data.changedSinceConfirm && (
            <span className="small text-warning-emphasis d-inline-flex align-items-center">
              <MdInfoOutline className="me-1" aria-hidden="true" />
              Rules changed. HR will be asked to check them at the next run.
            </span>
          )}
          {data.confirmed && (
            <span className="small text-success d-inline-flex align-items-center">
              <MdCheckCircle className="me-1" aria-hidden="true" />
              Checked{data.confirmed.byName ? ` by ${data.confirmed.byName}` : ""} on {formatDate(data.confirmed.at)}
            </span>
          )}
          {canEdit && onEdit && (
            <Button size="sm" variant="secondary" onClick={onEdit}>
              <MdEdit className="me-1" aria-hidden="true" /> Edit rules
            </Button>
          )}
        </div>
      </div>
      {open && (
        <div id="pay-rules-list" className="mt-3">
          <PayRulesList rules={data.rules} />
        </div>
      )}
    </div>
  );
}

/** One-time check before the company's first payroll run. */
export function PayRulesCheckModal({ show, data, busy, onConfirm, onHide, onEdit }) {
  const canEdit = useCanEditRules();
  return (
    <Modal show={show} onHide={onHide} centered size="lg">
      <Modal.Header closeButton>
        <Modal.Title>{data?.changedSinceConfirm ? "Your pay rules changed" : "Check your pay rules"}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="small text-muted mb-3">
          {data?.changedSinceConfirm
            ? "Someone changed a pay rule since the last check. Please check the rules below before this payroll."
            : "Payroll will cut or add pay using these rules. Please check them once before your first payroll."}{" "}
          You can change them here with Edit rules, any time.
        </p>
        <PayRulesList rules={data?.rules || []} />
      </Modal.Body>
      <Modal.Footer>
        {canEdit && onEdit && (
          <Button variant="secondary" className="me-auto" onClick={onEdit}>
            <MdEdit className="me-1" aria-hidden="true" /> Edit rules
          </Button>
        )}
        <Button variant="secondary" onClick={onHide}>Cancel</Button>
        <Button onClick={onConfirm} disabled={busy}>
          <MdCheckCircle className="me-1" aria-hidden="true" /> These are correct, run payroll
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

const toHours = (minutes) =>
  Number(minutes) > 0 ? String(Math.round((Number(minutes) / 60) * 100) / 100) : "";
const toMinutes = (hours) => {
  const value = Number(hours);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 60) : null;
};

/**
 * Small editor for only the rules that change pay. Saves to the same
 * attendance settings, sending just these fields, so nothing else changes.
 */
export function PayRulesEditModal({ show, onHide, onSaved }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return undefined;
    let alive = true;
    setForm(null);
    setError("");
    fetchAttendanceSettings()
      .then((res) => {
        if (!alive) return;
        const pol = res?.data?.policy || res?.data || res?.policy || {};
        setForm({
          fullDayHours: toHours(pol.fullDayMinutes),
          halfDayHours: toHours(pol.halfDayMinutes) || "4.5",
          graceMinutes: String(pol.gracePeriodMinutes ?? 15),
          lateDeductionEnabled: pol.lateDeductionEnabled === true,
          latesPerHalfDay: String(pol.latesPerHalfDay || 3),
          overtimeEnabled: pol.overtimeEnabled !== false,
          minimumOvertimeMinutes: String(pol.minimumOvertimeMinutes ?? 30),
          maximumOvertimeHours: toHours(pol.maximumOvertimeMinutes ?? 240) || "4",
        });
      })
      .catch((err) => alive && setError(err?.message || "Could not load the rules."));
    return () => {
      alive = false;
    };
  }, [show]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async () => {
    setError("");
    const fullDay = form.fullDayHours.trim() === "" ? null : toMinutes(form.fullDayHours);
    const halfDay = toMinutes(form.halfDayHours);
    if (!halfDay) return setError("Enter the half-day hours.");
    if (form.fullDayHours.trim() !== "" && !fullDay) return setError("Enter the full-day hours, or leave it empty for 7 hours.");
    if ((fullDay ?? 420) <= halfDay) return setError("Full-day hours must be more than the half-day hours.");
    const lates = Number(form.latesPerHalfDay);
    if (form.lateDeductionEnabled && (!Number.isInteger(lates) || lates < 1 || lates > 31)) {
      return setError("Late marks per half day must be a whole number from 1 to 31.");
    }
    setSaving(true);
    try {
      await updateAttendanceSettings({
        fullDayMinutes: fullDay,
        halfDayMinutes: halfDay,
        gracePeriodMinutes: Math.max(0, Number(form.graceMinutes) || 0),
        lateDeductionEnabled: form.lateDeductionEnabled,
        ...(form.lateDeductionEnabled ? { latesPerHalfDay: lates } : {}),
        overtimeEnabled: form.overtimeEnabled,
        minimumOvertimeMinutes: Math.max(0, Number(form.minimumOvertimeMinutes) || 0),
        maximumOvertimeMinutes: toMinutes(form.maximumOvertimeHours) || 240,
      });
      onSaved?.();
    } catch (err) {
      setError(err?.message || "Could not save the rules.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppModal
      show={show}
      onHide={onHide}
      size="md"
      icon={<MdRule />}
      title="Edit pay rules"
      subtitle="Only the rules that change pay. Saved for the whole company."
      footer={
        <>
          <Link className="small me-auto" to={PAY_RULES_EDIT_PATH}>More attendance settings</Link>
          <Button variant="secondary" onClick={onHide}>Cancel</Button>
          <Button onClick={save} disabled={!form || saving}>{saving ? "Saving..." : "Save rules"}</Button>
        </>
      }
    >
        <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError("")} />
        {!form ? (
          !error && <p className="text-muted small mb-0">Loading rules...</p>
        ) : (
          <div className="d-grid gap-3">
            <Form.Group controlId="pr-full-day">
              <Form.Label className="fw-semibold small mb-1">Full day = how many hours of work?</Form.Label>
              <Form.Control type="number" min="1" max="24" step="0.5" placeholder="7" value={form.fullDayHours} onChange={set("fullDayHours")} />
              <Form.Text>Lunch break is not counted. Empty = 7 hours.</Form.Text>
            </Form.Group>
            <Form.Group controlId="pr-half-day">
              <Form.Label className="fw-semibold small mb-1">Half day = at least how many hours?</Form.Label>
              <Form.Control type="number" min="1" max="12" step="0.5" value={form.halfDayHours} onChange={set("halfDayHours")} />
              <Form.Text>Less than this is absent (full day's pay cut).</Form.Text>
            </Form.Group>
            <Form.Group controlId="pr-grace">
              <Form.Label className="fw-semibold small mb-1">Late after how many minutes?</Form.Label>
              <Form.Control type="number" min="0" max="120" value={form.graceMinutes} onChange={set("graceMinutes")} />
              <Form.Text>Minutes after the shift starts before someone is marked late.</Form.Text>
            </Form.Group>
            <div>
              <Form.Check type="switch" id="pr-late-cut" label="Cut half a day's pay for repeated late coming" checked={form.lateDeductionEnabled} onChange={set("lateDeductionEnabled")} />
              {form.lateDeductionEnabled && (
                <div className="d-flex align-items-center gap-2 mt-2 ms-4">
                  <span className="small">Every</span>
                  <Form.Control type="number" min="1" max="31" style={{ width: 80 }} aria-label="Late marks per half day" value={form.latesPerHalfDay} onChange={set("latesPerHalfDay")} />
                  <span className="small">late marks in a month = half day cut</span>
                </div>
              )}
            </div>
            <div>
              <Form.Check type="switch" id="pr-overtime" label="Pay overtime" checked={form.overtimeEnabled} onChange={set("overtimeEnabled")} />
              {form.overtimeEnabled && (
                <div className="d-flex flex-wrap gap-3 mt-2 ms-4">
                  <Form.Group controlId="pr-ot-min">
                    <Form.Label className="small mb-1">Counts after (minutes)</Form.Label>
                    <Form.Control type="number" min="0" max="240" style={{ width: 120 }} value={form.minimumOvertimeMinutes} onChange={set("minimumOvertimeMinutes")} />
                  </Form.Group>
                  <Form.Group controlId="pr-ot-max">
                    <Form.Label className="small mb-1">Up to (hours a day)</Form.Label>
                    <Form.Control type="number" min="0.5" max="12" step="0.5" style={{ width: 120 }} value={form.maximumOvertimeHours} onChange={set("maximumOvertimeHours")} />
                  </Form.Group>
                </div>
              )}
              <Form.Text className="d-block ms-4">Paid at 2x the hourly wage, only for employees with overtime turned on.</Form.Text>
            </div>
            <p className="small text-muted mb-0">
              Fixed by law, not editable: one day's pay = monthly salary / days in the month; PF is 12% of Basic up to {formatInr(PF_WAGE_CEILING)} a month.
            </p>
          </div>
        )}
    </AppModal>
  );
}
