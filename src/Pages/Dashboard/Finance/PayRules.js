import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Modal } from "react-bootstrap";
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
export function PayRulesCard({ data }) {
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
          {canEdit && (
            <Link className="btn btn-sm btn-outline-secondary" to={PAY_RULES_EDIT_PATH}>
              <MdEdit className="me-1" aria-hidden="true" /> Edit rules
            </Link>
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
export function PayRulesCheckModal({ show, data, busy, onConfirm, onHide }) {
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
          You can change them any time in Attendance settings.
        </p>
        <PayRulesList rules={data?.rules || []} />
      </Modal.Body>
      <Modal.Footer>
        {canEdit && (
          <Link className="btn btn-outline-secondary me-auto" to={PAY_RULES_EDIT_PATH}>
            <MdEdit className="me-1" aria-hidden="true" /> Edit rules
          </Link>
        )}
        <Button variant="secondary" onClick={onHide}>Cancel</Button>
        <Button onClick={onConfirm} disabled={busy}>
          <MdCheckCircle className="me-1" aria-hidden="true" /> These are correct, run payroll
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
