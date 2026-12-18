import React, { useState } from "react";
import Button from "../Common/Button";
import { Card, Form, Row, Col, Badge } from "react-bootstrap";
import { FaFileContract, FaCheck, FaSave, FaLock } from "react-icons/fa";

const StatutoryDetailsCard = ({
  data,
  isEditMode,
  onChange,
  onSave,
  saving,
  errors: externalErrors = {},
  piiMasked = false,
}) => {
  const [errors, setErrors] = useState({});
  const isMasked = Boolean(piiMasked || data?.piiMasked);

  const displayErrors = { ...errors, ...externalErrors };

  const validate = () => {
    const errs = {};
    const uan = String(data?.uanNo || "").trim();
    const pf = String(data?.pfNo || "").trim();
    const esi = String(data?.esiNo || "").trim();

    if (uan && !/^[0-9]{12}$/.test(uan)) {
      errs.uanNo = "UAN must be exactly 12 digits (numbers only)";
    }

    if (pf && (pf.length < 5 || pf.length > 22)) {
      errs.pfNo = "PF Number must be between 5 and 22 characters";
    }

    if (esi && !/^[0-9]{17}$/.test(esi)) {
      errs.esiNo = "ESI Number must be exactly 17 digits (numbers only)";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveClick = () => {
    if (validate()) {
      onSave();
    }
  };

  const hasAnyStatutory = Boolean(data?.uanNo || data?.pfNo || data?.esiNo);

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
            <FaFileContract />
          </div>
          <div>
            <h6 className="fw-bold text-dark mb-0">Statutory Details</h6>
            <span className="extra-small text-muted">Employee Provident Fund (EPF), UAN, and ESIC identifiers</span>
          </div>
        </div>
        <div>
          {hasAnyStatutory ? (
            <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="rounded-pill extra-small px-2.5 py-1">
              <FaCheck className="me-1" /> Configured
            </Badge>
          ) : (
            <Badge bg="secondary-subtle" className="text-secondary border rounded-pill extra-small px-2.5 py-1">
              Optional / None
            </Badge>
          )}
        </div>
      </Card.Header>

      <Card.Body className="p-4">
        {isMasked && (
          <div className="p-2.5 mb-3 rounded-3 border bg-light extra-small text-muted d-flex align-items-center gap-2">
            <FaLock className="text-secondary flex-shrink-0" />
            <span>Hidden: you don&apos;t have permission to view. Statutory identifiers are masked and read-only.</span>
          </div>
        )}
        {isEditMode && !isMasked ? (
          <div>
            <Row className="g-3 mb-3">
              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    UAN Number
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. 100123456789 (12 digits)"
                    maxLength={12}
                    value={data?.uanNo || ""}
                    isInvalid={Boolean(displayErrors.uanNo)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      onChange("uanNo", val);
                      if (errors.uanNo) setErrors({ ...errors, uanNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.uanNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    12 digits EPF identifier
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    PF Number
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. MH/BAN/0012345/000/0012345"
                    maxLength={22}
                    value={data?.pfNo || ""}
                    isInvalid={Boolean(displayErrors.pfNo)}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      onChange("pfNo", val);
                      if (errors.pfNo) setErrors({ ...errors, pfNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.pfNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    5-22 alphanumeric characters
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={4} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    ESI Number
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. 31000123450000101 (17 digits)"
                    maxLength={17}
                    value={data?.esiNo || ""}
                    isInvalid={Boolean(displayErrors.esiNo)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      onChange("esiNo", val);
                      if (errors.esiNo) setErrors({ ...errors, esiNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.esiNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    17 digits insurance number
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
                  <FaSave /> {saving ? "Saving..." : "Save Statutory Details"}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Row className="g-3">
            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold">UAN Number</div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">{data?.uanNo || "Not Provided"}</div>
            </Col>

            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold">PF Number</div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">{data?.pfNo || "Not Provided"}</div>
            </Col>

            <Col md={4} xs={12}>
              <div className="extra-small text-muted text-uppercase fw-bold">ESI Number</div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">{data?.esiNo || "Not Provided"}</div>
            </Col>
          </Row>
        )}
      </Card.Body>
    </Card>
  );
};

export default StatutoryDetailsCard;
