import React, { useEffect, useState } from "react";
import { Card, Col, Row } from "react-bootstrap";
import { Link } from "react-router-dom";
import { MdCalendarToday, MdArrowForward } from "react-icons/md";
import StatusBadge from "./StatusBadge";
import { getMyNotice } from "../../services/separationService";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

/** Self-contained notice card reused on Dashboard and My Leave. */
export default function NoticePeriodCard() {
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;
    getMyNotice()
      .then((result) => {
        if (active) setNotice(result?.data || null);
      })
      .catch(() => {
        if (active) setNotice(null);
      });
    return () => { active = false; };
  }, []);

  if (!notice?.hasNotice) return null;

  const lastWorkingDate = notice.lastWorkingDate || notice.requestedLastWorkingDate;
  const daysLeft = Number.isFinite(notice.daysLeft) ? notice.daysLeft : null;
  const pending = notice.status === "PENDING";

  return (
    <Row className="g-3 mb-4">
      <Col xs={12}>
        <Card className="lifecycle-notice-card">
          <Card.Body className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="d-flex align-items-center justify-content-center rounded-circle p-2">
                <MdCalendarToday size={22} aria-hidden="true" />
              </span>
              <div>
                <div className="fw-semibold">
                  Your last working day is {formatDate(lastWorkingDate)}
                  {daysLeft !== null && ` (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`}
                </div>
                <div className="text-muted extra-small">
                  {pending
                    ? "Your resignation is awaiting approval."
                    : "Your resignation has been approved. Offboarding is in progress."}
                  {notice.shortNotice && " Short notice was flagged for your approver."}
                </div>
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              <StatusBadge
                status={notice.status}
                map={{ PENDING: { label: "Pending approval", variant: "warning" } }}
              />
              <Link to="/my-resignation" className="d-flex align-items-center gap-1 text-decoration-none">
                View resignation status <MdArrowForward aria-hidden="true" />
              </Link>
            </div>
          </Card.Body>
        </Card>
      </Col>
    </Row>
  );
}
