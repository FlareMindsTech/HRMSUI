import React, { useState } from "react";
import Button from "../Common/Button";
import { Card, Row, Col, Form } from "react-bootstrap";
import {
  FaPaperclip,
  FaPlus,
  FaEye,
  FaDownload,
  FaCheckCircle,
  FaTimesCircle,
  FaExclamationCircle,
  FaShieldAlt,
  FaTrash,
  FaCalendarAlt,
  FaFilePdf,
} from "react-icons/fa";
import EmptyState from "../Common/EmptyState";
import StatusBadge from "../Common/StatusBadge";
import { openSecureDocument, downloadSecureDocument } from "../../utils/secureDocument";

const CATEGORY_LABELS = {
  OFFER_LETTER: "Offer Letter",
  JOINING_DOC: "Joining Document",
  ID_PROOF: "ID Proof",
  CERTIFICATE: "Certificate",
  EXPERIENCE_LETTER: "Experience Letter",
  PAYSLIP: "Payslip",
  RELIEVING_LETTER: "Relieving Letter",
  EXIT_DOC: "Exit Document",
  OTHER: "Other Document",
};

const EmployeeAttachments = ({
  attachments = [],
  isHrOrAdmin,
  onOpenUpload,
  onOpenVerify,
  onDeleteAttachment,
}) => {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAttachments = (attachments || []).filter((att) => {
    const matchesStatus = statusFilter === "ALL" || att.verificationStatus === statusFilter;
    const matchesCat = categoryFilter === "ALL" || att.category === categoryFilter;
    const matchesQuery =
      !searchQuery.trim() ||
      att.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      att.category?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesCat && matchesQuery;
  });

  // Verification-status → pill map. Same colors, classes, icons and text as
  // the previous inline switch (including PENDING-on-unknown default).
  const VERIFICATION_STATUS_MAP = {
    VERIFIED: {
      bg: "success-subtle",
      className: "text-success border border-success-subtle rounded-pill extra-small px-2.5 py-1",
      icon: FaCheckCircle,
      iconClassName: "me-1",
      label: "VERIFIED",
    },
    REJECTED: {
      bg: "danger-subtle",
      className: "text-danger border border-danger-subtle rounded-pill extra-small px-2.5 py-1",
      icon: FaTimesCircle,
      iconClassName: "me-1",
      label: "REJECTED",
    },
    EXPIRED: {
      bg: "secondary-subtle",
      className: "text-secondary border rounded-pill extra-small px-2.5 py-1",
      icon: FaExclamationCircle,
      iconClassName: "me-1",
      label: "EXPIRED",
    },
    PENDING: {
      bg: "warning-subtle",
      className: "text-warning-emphasis border border-warning-subtle rounded-pill extra-small px-2.5 py-1",
      icon: FaExclamationCircle,
      iconClassName: "me-1",
      label: "PENDING",
    },
  };

  const VERIFICATION_STATUS_DEFAULT = {
    bg: "warning-subtle",
    className: "text-warning-emphasis border border-warning-subtle rounded-pill extra-small px-2.5 py-1",
    icon: FaExclamationCircle,
    iconClassName: "me-1",
    label: "PENDING",
  };

  const getStatusBadge = (status) => (
    <StatusBadge status={status} map={VERIFICATION_STATUS_MAP} defaultEntry={VERIFICATION_STATUS_DEFAULT} />
  );

  return (
    <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white overflow-hidden">
      <Card.Header className="bg-white border-bottom py-3.5 px-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center" style={{ gap: "14px" }}>
            <div
              className="rounded-circle d-flex align-items-center justify-content-center me-3"
              style={{
                width: 36,
                height: 36,
                minWidth: 36,
                marginRight: "14px",
                background: "rgba(16, 185, 129, 0.12)",
                color: "#059669",
                fontSize: 16,
              }}
            >
              <FaPaperclip />
            </div>
            <div>
              <h6 className="fw-bold text-dark mb-0">Employee Documents & Attachments</h6>
              <span className="extra-small text-muted">
                {attachments.length} attached file{attachments.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <Button
            variant="success"
            size="sm"
            className="rounded-pill px-3.5 extra-small d-flex align-items-center gap-1.5 shadow-xs text-white"
            onClick={onOpenUpload}
          >
            <FaPlus /> Upload Document
          </Button>
        </div>

        {/* Filters */}
        <div className="d-flex flex-wrap align-items-center gap-2 mt-3 pt-2.5 border-top">
          <Form.Control
            size="sm"
            placeholder="Search by title or category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: 220, fontSize: "0.8rem" }}
          />

          <Form.Select
            size="sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ width: 170, fontSize: "0.8rem" }}
          >
            <option value="ALL">All Categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Form.Select>

          <Form.Select
            size="sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: 150, fontSize: "0.8rem" }}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="VERIFIED">VERIFIED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="EXPIRED">EXPIRED</option>
          </Form.Select>
        </div>
      </Card.Header>

      <Card.Body className="p-4">
        {filteredAttachments.length === 0 ? (
          <EmptyState
            variant="block"
            className="text-center py-5"
            icon={FaPaperclip}
            iconClassName="fs-1 text-muted opacity-50 mb-2"
            title="No Documents Found"
            titleAs="h6"
            titleClassName="fw-bold text-dark"
            description={
              attachments.length === 0
                ? "No employee document attachments have been uploaded yet."
                : "No documents matching the selected category or status filter."
            }
            descriptionClassName="text-muted extra-small mb-3"
            actionLabel="Upload First Document"
            onAction={onOpenUpload}
            actionVariant="outline-success"
            actionClassName="rounded-pill px-3.5 extra-small"
            actionIcon={<FaPlus className="me-1" />}
          />
        ) : (
          <Row className="g-3">
            {filteredAttachments.map((att, idx) => (
              <Col key={att._id || idx} lg={6} xs={12}>
                <div className="p-3.5 bg-light rounded-3 border border-light-subtle h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div className="d-flex align-items-center gap-1.5 flex-wrap">
                        <span className="badge bg-secondary-subtle text-secondary border extra-small rounded-pill">
                          {CATEGORY_LABELS[att.category] || att.category}
                        </span>
                        {getStatusBadge(att.verificationStatus)}
                      </div>
                      {att.expiryDate && (
                        <span className="extra-small text-muted d-flex align-items-center gap-1">
                          <FaCalendarAlt className="text-secondary" /> Exp: {new Date(att.expiryDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <div className="d-flex align-items-start mt-2" style={{ gap: "12px" }}>
                      <div
                        className="rounded p-2 text-danger bg-white border d-flex align-items-center justify-content-center flex-shrink-0 me-3"
                        style={{ width: 38, height: 38, minWidth: 38, marginRight: "12px" }}
                      >
                        <FaFilePdf className="fs-5" />
                      </div>
                      <div className="flex-grow-1 min-w-0">
                        <h6 className="fw-bold text-dark small mb-0 text-truncate" title={att.title}>
                          {att.title}
                        </h6>
                        <span className="extra-small text-muted text-truncate d-block mt-0.5">
                          {att.fileUrl?.split("/").pop() || "Document File"}
                        </span>
                      </div>
                    </div>

                    {att.rejectionReason && (
                      <div className="mt-2.5 p-2 bg-danger-subtle text-danger rounded-2 extra-small border border-danger-subtle">
                        <strong>Rejection Reason:</strong> {att.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-3 border-top">
                    <div className="d-flex align-items-center gap-2">
                      {att.fileUrl && (
                        <button
                          type="button"
                          onClick={() => openSecureDocument(att.fileUrl, { title: att.title || "Document File" })}
                          className="btn btn-outline-primary btn-sm py-0.5 px-2.5 extra-small rounded-pill d-flex align-items-center gap-1"
                        >
                          <FaEye /> View
                        </button>
                      )}
                      {att.fileUrl && (
                        <button
                          type="button"
                          onClick={() => downloadSecureDocument(att.fileUrl, att.title || "document")}
                          className="btn btn-outline-secondary btn-sm py-0.5 px-2.5 extra-small rounded-pill d-flex align-items-center gap-1"
                        >
                          <FaDownload /> Download
                        </button>
                      )}
                    </div>

                    <div className="d-flex align-items-center gap-1.5">
                      {isHrOrAdmin && (
                        <Button
                          variant="outline-info"
                          size="sm"
                          className="py-0.5 px-2.5 extra-small rounded-pill d-flex align-items-center gap-1 text-dark"
                          onClick={() => onOpenVerify(att, idx)}
                          title="Verify or Reject Document"
                        >
                          <FaShieldAlt className="text-primary" /> Verify
                        </Button>
                      )}
                      <Button
                        variant="outline-danger"
                        size="sm"
                        className="py-0.5 px-2 extra-small rounded-pill"
                        onClick={() => onDeleteAttachment(idx)}
                        title="Remove Attachment"
                      >
                        <FaTrash />
                      </Button>
                    </div>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        )}
      </Card.Body>
    </Card>
  );
};

export default EmployeeAttachments;
