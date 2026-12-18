import React, { useState } from "react";
import Button from "../Common/Button";
import { Card, Form, Row, Col, Badge } from "react-bootstrap";
import { FaIdCard, FaCheck, FaEye, FaEyeSlash, FaSave, FaLock } from "react-icons/fa";

const IdentityDetailsCard = ({
  data,
  isEditMode,
  onChange,
  onSave,
  saving,
  errors: externalErrors = {},
  isMandatory = true,
  piiMasked = false,
}) => {
  const [showAadhaar, setShowAadhaar] = useState(false);
  const [showPan, setShowPan] = useState(false);
  const [showPassport, setShowPassport] = useState(false);
  const [errors, setErrors] = useState({});
  const isMasked = Boolean(piiMasked || data?.piiMasked);

  const displayErrors = { ...errors, ...externalErrors };

  const validate = () => {
    if (isMasked) return true;
    const errs = {};
    const aadhaar = String(data?.aadhaarNo || "").trim();
    const pan = String(data?.panNo || "").trim().toUpperCase();
    const passport = String(data?.passportNo || "").trim().toUpperCase();

    if (aadhaar && !/^[0-9]{12}$/.test(aadhaar)) {
      errs.aadhaarNo = "Aadhaar must be exactly 12 digits (numbers only)";
    }

    if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan)) {
      errs.panNo = "Invalid PAN format (e.g. ABCDE1234F: 5 letters + 4 digits + 1 letter)";
    }

    if (passport && !/^[A-Z]{1}[0-9]{7}$/.test(passport)) {
      errs.passportNo = "Invalid Indian Passport format (e.g. A1234567: 1 letter + 7 digits)";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveClick = () => {
    if (validate()) {
      onSave();
    }
  };

  const maskAadhaar = (val) => {
    if (!val) return "—";
    const str = String(val).replace(/\s/g, "");
    if (str.length !== 12) return str;
    return `XXXX XXXX ${str.slice(-4)}`;
  };

  const maskPan = (val) => {
    if (!val) return "—";
    const str = String(val);
    if (str.length !== 10) return str;
    return `XXXXX${str.slice(-5)}`;
  };

  const maskPassport = (val) => {
    if (!val) return "—";
    const str = String(val);
    if (str.length < 4) return str;
    return `${str[0]}••••••${str.slice(-1)}`;
  };

  const formatAadhaarInput = (val) => {
    const raw = val.replace(/\D/g, "").slice(0, 12);
    return raw;
  };

  return (
    <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white overflow-hidden">
      <Card.Header className="bg-white border-bottom py-3 px-4 d-flex justify-content-between align-items-center">
        <div className="d-flex align-items-center" style={{ gap: "14px" }}>
          <div
            className="rounded-circle d-flex align-items-center justify-content-center me-3"
            style={{
              width: 38,
              height: 38,
              minWidth: 38,
              marginRight: "14px",
              background: "var(--ink-surface-subtle, #F1F5F9)",
              color: "var(--ink-primary, #0F172A)",
              fontSize: 18,
              border: "1px solid var(--ink-border, #E2E8F0)",
            }}
          >
            <FaIdCard />
          </div>
          <div>
            <h6 className="fw-bold text-dark mb-0">Identity Details</h6>
            <span className="extra-small text-muted">Government-issued identity cards and travel documents</span>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <Badge bg="light" className="text-muted border rounded-pill extra-small px-2 py-0.5">
            <FaLock className="me-1 text-secondary" />
            {isMasked ? "Hidden: you don't have permission to view" : "Masked in View"}
          </Badge>
          {data?.aadhaarNo && data?.panNo ? (
            <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="rounded-pill extra-small px-2.5 py-1">
              <FaCheck className="me-1" /> Added
            </Badge>
          ) : isMandatory ? (
            <Badge bg="warning-subtle" className="text-warning-emphasis border border-warning-subtle rounded-pill extra-small px-2.5 py-1">
              Mandatory
            </Badge>
          ) : (
            <Badge bg="secondary-subtle" className="text-secondary border border-secondary-subtle rounded-pill extra-small px-2.5 py-1">
              Optional
            </Badge>
          )}
        </div>
      </Card.Header>

      <Card.Body className="p-4">
        {isMasked && (
          <div className="p-2.5 mb-3 rounded-3 border bg-light extra-small text-muted d-flex align-items-center gap-2">
            <FaLock className="text-secondary flex-shrink-0" />
            <span>Hidden: you don&apos;t have permission to view. Values below are masked and read-only.</span>
          </div>
        )}
        {isEditMode && !isMasked ? (
          <div>
            <Row className="g-3 mb-3">
              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    Aadhaar Number {isMandatory && <span className="text-danger">*</span>}
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. 5432 1234 6789 (12 digits)"
                    maxLength={12}
                    value={data?.aadhaarNo || ""}
                    isInvalid={Boolean(displayErrors.aadhaarNo)}
                    onChange={(e) => {
                      const val = formatAadhaarInput(e.target.value);
                      onChange("aadhaarNo", val);
                      if (errors.aadhaarNo) setErrors({ ...errors, aadhaarNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.aadhaarNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    Exact 12 digits (unique)
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    PAN Number {isMandatory && <span className="text-danger">*</span>}
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. ABCDE1234F (10 characters)"
                    maxLength={10}
                    value={data?.panNo || ""}
                    isInvalid={Boolean(displayErrors.panNo)}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      onChange("panNo", val);
                      if (errors.panNo) setErrors({ ...errors, panNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.panNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    5 Letters + 4 Digits + 1 Letter
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    Passport Number (Optional)
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. A1234567 (8 characters)"
                    maxLength={8}
                    value={data?.passportNo || ""}
                    isInvalid={Boolean(displayErrors.passportNo)}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      onChange("passportNo", val);
                      if (errors.passportNo) setErrors({ ...errors, passportNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.passportNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    1 Letter + 7 Digits
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            {onSave && (
              <div className="d-flex justify-content-end pt-2 border-top">
                <Button
                  variant="primary"
                  size="sm"
                  className="rounded-pill px-4 extra-small d-flex align-items-center gap-1.5 shadow-xs"
                  onClick={handleSaveClick}
                  disabled={saving}
                >
                  <FaSave /> {saving ? "Saving..." : "Save Identity Details"}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Row className="g-3">
            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold d-flex align-items-center gap-1">
                Aadhaar Number
                {!isMasked ? (
                  <span
                    className="cursor-pointer text-secondary"
                    onClick={() => setShowAadhaar(!showAadhaar)}
                    title={showAadhaar ? "Hide" : "Show"}
                  >
                    {showAadhaar ? <FaEyeSlash /> : <FaEye />}
                  </span>
                ) : (
                  <FaLock className="text-secondary" title="Hidden: you don't have permission to view" />
                )}
              </div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">
                {isMasked ? data?.aadhaarNo || "—" : (showAadhaar ? data?.aadhaarNo || "—" : maskAadhaar(data?.aadhaarNo))}
              </div>
            </Col>

            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold d-flex align-items-center gap-1">
                PAN Number
                {!isMasked ? (
                  <span
                    className="cursor-pointer text-secondary"
                    onClick={() => setShowPan(!showPan)}
                    title={showPan ? "Hide" : "Show"}
                  >
                    {showPan ? <FaEyeSlash /> : <FaEye />}
                  </span>
                ) : (
                  <FaLock className="text-secondary" title="Hidden: you don't have permission to view" />
                )}
              </div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">
                {isMasked ? data?.panNo || "—" : (showPan ? data?.panNo || "—" : maskPan(data?.panNo))}
              </div>
            </Col>

            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold d-flex align-items-center gap-1">
                Passport Number
                {data?.passportNo && (!isMasked ? (
                  <span
                    className="cursor-pointer text-secondary"
                    onClick={() => setShowPassport(!showPassport)}
                    title={showPassport ? "Hide" : "Show"}
                  >
                    {showPassport ? <FaEyeSlash /> : <FaEye />}
                  </span>
                ) : (
                  <FaLock className="text-secondary" title="Hidden: you don't have permission to view" />
                ))}
              </div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">
                {data?.passportNo ? (isMasked ? data.passportNo : (showPassport ? data.passportNo : maskPassport(data.passportNo))) : "Not Provided"}
              </div>
            </Col>
          </Row>
        )}
      </Card.Body>
    </Card>
  );
};

export default IdentityDetailsCard;
