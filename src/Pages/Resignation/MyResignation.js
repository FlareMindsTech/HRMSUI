import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Card, Col, Form, Row } from "react-bootstrap";
import { LuCalendarClock, LuClock, LuFileText } from "react-icons/lu";
import Button from "../../Components/Common/Button";
import StatusBadge from "../../Components/Common/StatusBadge";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import ConfirmModal from "../../Components/Common/ConfirmModal";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import {
  getMyResignation,
  submitResignation,
  withdrawResignation,
} from "../../services/resignationService";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 24 * 60 * 60 * 1000;

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

const toInputDate = (date) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const daysUntil = (value) => {
  if (!value) return null;
  const target = new Date(value);
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / DAY_MS);
};

const STATUS_MAP = {
  PENDING: { label: "Pending approval", variant: "warning" },
  APPROVED: { label: "Approved - notice period", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
  WITHDRAWN: { label: "Withdrawn", variant: "neutral" },
  CANCELLED: { label: "Cancelled", variant: "neutral" },
};

/**
 * Employee self-service resignation (the Resignation tab of My Account):
 * submit, follow the status, withdraw. Any employee may resign; My Account
 * hides this tab from Owner / platform identities.
 */
export default function ResignationPanel() {

  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState(null);
  const [noticeDays, setNoticeDays] = useState(60);
  const [alert, setAlert] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [form, setForm] = useState({ reason: "", lastDay: "", comments: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getMyResignation();
      setRecord(result?.data || null);
      setNoticeDays(Number(result?.noticePeriodDays) || 60);
    } catch (err) {
      setAlert({ variant: "danger", message: err.message || "Failed to load your resignation." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const policyLastDay = useMemo(() => new Date(Date.now() + noticeDays * DAY_MS), [noticeDays]);

  useEffect(() => {
    setForm((prev) => (prev.lastDay ? prev : { ...prev, lastDay: toInputDate(policyLastDay) }));
  }, [policyLastDay]);

  const isOpen = record && ["PENDING", "APPROVED"].includes(record.status);
  const lastDay = record?.approvedLastWorkingDate || record?.requestedLastWorkingDate;
  const daysLeft = daysUntil(lastDay);
  const canWithdraw =
    isOpen && (record.status === "PENDING" || (daysLeft !== null && daysLeft > 0));
  const shortNotice = form.lastDay && new Date(form.lastDay) < new Date(toInputDate(policyLastDay));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.reason.trim() || !form.lastDay) {
      setAlert({ variant: "warning", message: "Reason and last working day are required." });
      return;
    }
    setSubmitting(true);
    try {
      await submitResignation({
        reason: form.reason.trim(),
        comments: form.comments.trim(),
        requestedLastWorkingDate: form.lastDay,
      });
      setAlert({ variant: "success", message: "Resignation submitted. Your manager has been notified." });
      setForm({ reason: "", lastDay: "", comments: "" });
      await load();
    } catch (err) {
      setAlert({ variant: "danger", message: err.message || "Failed to submit resignation." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!record?._id) return;
    try {
      await withdrawResignation(record._id);
      setAlert({ variant: "success", message: "Resignation withdrawn. Your status is back to active." });
      setShowWithdraw(false);
      await load();
    } catch (err) {
      setShowWithdraw(false);
      setAlert({ variant: "danger", message: err.message || "Failed to withdraw resignation." });
    }
  };

  return (
    <>
      {alert && (
        <FeedbackAlert
          variant={alert.variant}
          message={alert.message}
          dismissible
          onClose={() => setAlert(null)}
          className="mb-3"
        />
      )}

      {loading ? (
        <div className="text-center py-5"><LoadingSpinner size="sm" /></div>
      ) : isOpen ? (
        <Card className="border-0 shadow-sm rounded-4 p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
            <div>
              <div className="extra-small text-muted text-uppercase mb-1">Current resignation</div>
              <StatusBadge status={record.status} map={STATUS_MAP} />
            </div>
            {canWithdraw && (
              <Button variant="outline-danger" onClick={() => setShowWithdraw(true)}>
                Withdraw resignation
              </Button>
            )}
          </div>
          <Row className="g-3">
            <Col md={4}>
              <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                <LuFileText size={15} aria-hidden="true" /> Submitted on
              </div>
              <div className="fw-semibold">{formatDate(record.resignationDate || record.createdAt)}</div>
            </Col>
            <Col md={4}>
              <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                <LuCalendarClock size={15} aria-hidden="true" />
                {record.approvedLastWorkingDate ? "Approved last working day" : "Requested last working day"}
              </div>
              <div className="fw-semibold">{formatDate(lastDay)}</div>
            </Col>
            <Col md={4}>
              <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                <LuClock size={15} aria-hidden="true" /> Days left
              </div>
              <div className="fw-semibold">
                {daysLeft === null ? "-" : daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"}` : "Last day reached"}
              </div>
            </Col>
            <Col xs={12}>
              <div className="text-muted small mb-1">Reason</div>
              <div>{record.reason}</div>
              {record.shortNotice && (
                <div className="small text-warning mt-2">
                  Shorter than the {noticeDays}-day notice period. Your manager decides the final last day.
                </div>
              )}
            </Col>
          </Row>
        </Card>
      ) : (
        <Card className="border-0 shadow-sm rounded-4 p-4">
          {record && (
            <div className="small text-muted mb-3">
              Last request: <StatusBadge status={record.status} map={STATUS_MAP} /> on {formatDate(record.updatedAt || record.createdAt)}
            </div>
          )}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Reason for leaving <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="text"
                required
                maxLength={300}
                placeholder="For example: higher studies, relocation, a new opportunity"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Last working day you request <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="date"
                required
                min={toInputDate(new Date())}
                value={form.lastDay}
                onChange={(e) => setForm({ ...form, lastDay: e.target.value })}
              />
              <Form.Text className={shortNotice ? "text-warning" : "text-muted"}>
                {shortNotice
                  ? `Earlier than your ${noticeDays}-day notice period (${formatDate(policyLastDay)}). Your manager will see it marked as short notice.`
                  : `Your notice period is ${noticeDays} days (${formatDate(policyLastDay)}).`}
              </Form.Text>
            </Form.Group>
            <Form.Group className="mb-4">
              <Form.Label>Comments / handover notes</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                maxLength={1000}
                placeholder="Anything your manager should know about the handover"
                value={form.comments}
                onChange={(e) => setForm({ ...form, comments: e.target.value })}
              />
            </Form.Group>
            <Button variant="danger" type="submit" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit resignation"}
            </Button>
          </Form>
        </Card>
      )}

      <ConfirmModal
        show={showWithdraw}
        title="Withdraw resignation?"
        message="Your resignation request will be cancelled and your status goes back to active."
        confirmLabel="Withdraw"
        onConfirm={handleWithdraw}
        onClose={() => setShowWithdraw(false)}
      />
    </>
  );
}
