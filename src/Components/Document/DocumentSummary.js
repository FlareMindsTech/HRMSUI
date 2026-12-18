import React from "react";
import { Card, Row, Col, Badge } from "react-bootstrap";
import {
  FaUniversity,
  FaIdCard,
  FaFileContract,
  FaPaperclip,
  FaCheckCircle,
  FaClock,
  FaAward,
  FaLock,
} from "react-icons/fa";

const DocumentSummary = ({ docData, piiMasked = false }) => {
  const isMasked = Boolean(piiMasked || docData?.piiMasked);
  const isUnpaid = Boolean(
    docData?.compensationType === "UNPAID" ||
    docData?.isUnpaid ||
    (Array.isArray(docData?.professional) && docData.professional.some((p) => p.compensationType === "UNPAID" || p.isUnpaid))
  );
  const hasBank = isUnpaid || Boolean(docData?.accountNo && docData?.ifsc);
  const hasIdentity = Boolean(docData?.aadhaarNo && docData?.panNo);
  const hasStatutory = Boolean(docData?.uanNo || docData?.pfNo || docData?.esiNo);
  const attachedCount = [
    Boolean(docData?.passbookFile || docData?.passbookFileName || docData?.passbookUrl),
    Boolean(docData?.panCardFile || docData?.panCardUrl),
    Boolean(docData?.aadhaarCardFile || docData?.aadhaarCardUrl),
    Boolean(Array.isArray(docData?.attachments) && docData.attachments.length > 0),
  ].filter(Boolean).length;

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 overflow-hidden bg-white">
      <div
        style={{
          height: 3,
          background: "var(--ink-border, #E2E8F0)",
        }}
      />
      <Card.Body className="p-3">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-2 p-2 d-flex align-items-center justify-content-center"
              style={{
                background: "var(--ink-surface-subtle, #F1F5F9)",
                color: "var(--ink-primary, #0F172A)",
                border: "1px solid var(--ink-border, #E2E8F0)",
              }}
            >
              <FaAward size={14} />
            </div>
            <h6 className="fw-bold text-dark mb-0">Documents & Compliance Overview</h6>
          </div>
          <span className="extra-small text-muted">Real-time Verification Status</span>
        </div>

        <Row className="g-3">
          {/* Bank Account */}
          <Col md={3} sm={6} xs={12}>
            <div className="p-3 rounded-3 bg-light border border-light-subtle h-100 d-flex flex-column justify-content-between">
              <span className="extra-small text-muted fw-semibold text-uppercase tracking-wider">
                Bank Account
              </span>
              <div className="d-flex align-items-center gap-2 my-2">
                <div
                  className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                  style={{
                    background: isUnpaid || hasBank ? "#ECFDF5" : "rgba(245, 158, 11, 0.15)",
                    color: isUnpaid || hasBank ? "#059669" : "#D97706",
                    border: isUnpaid || hasBank ? "1px solid #A7F3D0" : "1px solid rgba(245, 158, 11, 0.3)",
                  }}
                >
                  <FaUniversity size={14} />
                </div>
                <div>
                  <div className="fw-bold text-dark small text-truncate" style={{ maxWidth: 130 }}>
                    {isUnpaid ? "Exempted (Unpaid)" : hasBank ? (docData?.bankName || "Bank Added") : "Not Added"}
                  </div>
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-between mt-auto">
                <span className="extra-small text-muted d-flex align-items-center gap-1">
                  {isUnpaid
                    ? "Unpaid Engagement"
                    : hasBank && docData?.accountNo
                      ? (isMasked ? <><FaLock size={10} /> {docData.accountNo}</> : `•••${String(docData.accountNo).slice(-4)}`)
                      : "Salary A/C"}
                </span>
                {isUnpaid ? (
                  <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="extra-small rounded-pill">
                    <FaCheckCircle className="me-1" /> Exempted
                  </Badge>
                ) : hasBank ? (
                  <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="extra-small rounded-pill">
                    <FaCheckCircle className="me-1" /> Added
                  </Badge>
                ) : (
                  <Badge bg="warning-subtle" className="text-warning-emphasis border border-warning-subtle extra-small rounded-pill">
                    <FaClock className="me-1" /> Pending
                  </Badge>
                )}
              </div>
            </div>
          </Col>

          {/* Identity Proofs */}
          <Col md={3} sm={6} xs={12}>
            <div className="p-3 rounded-3 bg-light border border-light-subtle h-100 d-flex flex-column justify-content-between">
              <span className="extra-small text-muted fw-semibold text-uppercase tracking-wider">
                Identity Details
              </span>
              <div className="d-flex align-items-center gap-2 my-2">
                <div
                  className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                  style={{
                    background: hasIdentity ? "#ECFDF5" : "rgba(239, 68, 68, 0.12)",
                    color: hasIdentity ? "#059669" : "#DC2626",
                    border: hasIdentity ? "1px solid #A7F3D0" : "1px solid rgba(239, 68, 68, 0.25)",
                  }}
                >
                  <FaIdCard size={14} />
                </div>
                <div>
                  <div className="fw-bold text-dark small">
                    {hasIdentity ? "PAN & Aadhaar" : "Pending"}
                  </div>
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-between mt-auto">
                <span className="extra-small text-muted d-flex align-items-center gap-1">
                  {isMasked ? (
                    <><FaLock size={10} /> Hidden: you don&apos;t have permission to view</>
                  ) : docData?.panNo ? (
                    `PAN: ${docData.panNo}`
                  ) : (
                    "Govt IDs"
                  )}
                </span>
                {hasIdentity ? (
                  <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="extra-small rounded-pill">
                    <FaCheckCircle className="me-1" /> Added
                  </Badge>
                ) : (
                  <Badge bg="danger-subtle" className="text-danger border border-danger-subtle extra-small rounded-pill">
                    Mandatory
                  </Badge>
                )}
              </div>
            </div>
          </Col>

          {/* Statutory Identifiers */}
          <Col md={3} sm={6} xs={12}>
            <div className="p-3 rounded-3 bg-light border border-light-subtle h-100 d-flex flex-column justify-content-between">
              <span className="extra-small text-muted fw-semibold text-uppercase tracking-wider">
                Statutory (EPF/ESI)
              </span>
              <div className="d-flex align-items-center gap-2 my-2">
                <div
                  className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                  style={{
                    background: hasStatutory ? "#ECFDF5" : "#F1F5F9",
                    color: hasStatutory ? "#059669" : "#64748B",
                    border: hasStatutory ? "1px solid #A7F3D0" : "1px solid #E2E8F0",
                  }}
                >
                  <FaFileContract size={14} />
                </div>
                <div>
                  <div className="fw-bold text-dark small">
                    {hasStatutory ? "Configured" : "Optional"}
                  </div>
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-between mt-auto">
                <span className="extra-small text-muted d-flex align-items-center gap-1">
                  {docData?.uanNo ? (isMasked ? <><FaLock size={10} /> {docData.uanNo}</> : `UAN: ${docData.uanNo}`) : "EPF / ESI"}
                </span>
                {hasStatutory ? (
                  <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="extra-small rounded-pill">
                    <FaCheckCircle className="me-1" /> Configured
                  </Badge>
                ) : (
                  <Badge bg="secondary-subtle" className="text-secondary border extra-small rounded-pill">
                    Optional
                  </Badge>
                )}
              </div>
            </div>
          </Col>

          {/* Attached Files */}
          <Col md={3} sm={6} xs={12}>
            <div className="p-3 rounded-3 bg-light border border-light-subtle h-100 d-flex flex-column justify-content-between">
              <span className="extra-small text-muted fw-semibold text-uppercase tracking-wider">
                Document Proofs
              </span>
              <div className="d-flex align-items-center gap-2 my-2">
                <div
                  className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                  style={{
                    background: attachedCount > 0 ? "#ECFDF5" : "#F1F5F9",
                    color: attachedCount > 0 ? "#059669" : "#64748B",
                    border: attachedCount > 0 ? "1px solid #A7F3D0" : "1px solid #E2E8F0",
                  }}
                >
                  <FaPaperclip size={14} />
                </div>
                <div>
                  <div className="fw-bold text-dark small">
                    {attachedCount > 0 ? `${attachedCount} Attached` : "0 Attached"}
                  </div>
                </div>
              </div>
              <div className="d-flex align-items-center justify-content-between mt-auto">
                <span className="extra-small text-muted">Passbook / Cheque</span>
                <Badge style={attachedCount > 0 ? { backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" } : {}} bg={attachedCount > 0 ? "" : "secondary-subtle"} className={attachedCount > 0 ? "extra-small rounded-pill" : "text-secondary border extra-small rounded-pill"}>
                  {attachedCount > 0 ? "Ready" : "Pending"}
                </Badge>
              </div>
            </div>
          </Col>
        </Row>
      </Card.Body>
    </Card>
  );
};

export default DocumentSummary;
