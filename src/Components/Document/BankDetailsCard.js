import React, { useState } from "react";
import Button from "../Common/Button";
import { Card, Form, Row, Col, Badge } from "react-bootstrap";
import { FaUniversity, FaCheck, FaEye, FaEyeSlash, FaSave, FaFileAlt, FaLock } from "react-icons/fa";
import DocumentUploadBox from "../Education/DocumentUploadBox";
import { openSecureDocument } from "../../utils/secureDocument";

const deriveBankName = (ifsc) => {
  if (!ifsc || typeof ifsc !== "string") return "";
  const code = ifsc.trim().toUpperCase().slice(0, 4);
  const bankMap = {
    HDFC: "HDFC Bank",
    SBIN: "State Bank of India",
    ICIC: "ICICI Bank",
    UTIB: "Axis Bank",
    KKBK: "Kotak Mahindra Bank",
    PUNB: "Punjab National Bank",
    BARB: "Bank of Baroda",
    CNRB: "Canara Bank",
    UBIN: "Union Bank of India",
    IDIB: "Indian Bank",
    IOBA: "Indian Overseas Bank",
    YESB: "Yes Bank",
    INDB: "IndusInd Bank",
    FDRL: "Federal Bank",
    IDFB: "IDFC FIRST Bank",
    BKID: "Bank of India",
    CBIN: "Central Bank of India",
    MAHB: "Bank of Maharashtra",
    PSIB: "Punjab & Sind Bank",
    UCOB: "UCO Bank",
    CITI: "Citibank",
    HSBC: "HSBC Bank",
    SCBL: "Standard Chartered Bank",
    DBSS: "DBS Bank",
    RATN: "RBL Bank",
    KVBL: "Karur Vysya Bank",
    SIBL: "South Indian Bank",
    TMBL: "Tamilnad Mercantile Bank",
    CSBK: "CSB Bank",
    DCBL: "DCB Bank",
    BDBL: "Bandhan Bank",
  };
  return bankMap[code] || (code && code.length >= 4 ? `${code} Bank` : "");
};

const BankDetailsCard = ({
  data,
  isEditMode,
  onChange,
  onSave,
  saving,
  onPassbookChange,
  onPassbookPreview,
  onPassbookRemove,
  errors: externalErrors = {},
  isMandatory = true,
  piiMasked = false,
  compactUpload = false,
}) => {
  const [showAccountNo, setShowAccountNo] = useState(false);
  const [errors, setErrors] = useState({});
  const isMasked = Boolean(piiMasked || data?.piiMasked);

  const passbookDocUrl =
    (typeof data?.passbookFile === "string" ? data.passbookFile : data?.passbookFile?.url || "") ||
    data?.passbookUrl ||
    data?.passbookDoc?.url ||
    (typeof data?.passbookDoc === "string" ? data.passbookDoc : "") ||
    data?.cancelledCheque ||
    data?.fileUrl ||
    "";
  const passbookFileObj = data?.passbookFile instanceof File ? data.passbookFile : null;

  const displayErrors = { ...errors, ...externalErrors };

  const validate = () => {
    if (isMasked) return true;
    const errs = {};
    const acc = String(data?.accountNo || "").trim();
    const ifsc = String(data?.ifsc || "").trim().toUpperCase();

    if (acc && !/^[0-9]{9,18}$/.test(acc)) {
      errs.accountNo = "Account number must be between 9 and 18 digits (numbers only)";
    }

    if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      errs.ifsc = "Invalid IFSC format (e.g. SBIN0001234: 4 letters + 0 + 6 alphanumeric)";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveClick = () => {
    if (validate()) {
      if (!data?.bankName && data?.ifsc) {
        const inferred = deriveBankName(data.ifsc);
        if (inferred) onChange("bankName", inferred);
      }
      onSave();
    }
  };

  const maskAccountNo = (acc) => {
    if (!acc) return "—";
    const str = String(acc);
    if (str.length <= 4) return str;
    return `•••• •••• ${str.slice(-4)}`;
  };

  const isUnpaid = Boolean(
    data?.compensationType === "UNPAID" ||
    data?.isUnpaid ||
    (Array.isArray(data?.professional) && data.professional.some((p) => p.compensationType === "UNPAID" || p.isUnpaid))
  );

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
            <FaUniversity />
          </div>
          <div>
            <h6 className="fw-bold text-dark mb-0">Bank Details</h6>
            <span className="extra-small text-muted">Primary banking and salary disbursement account details</span>
          </div>
        </div>
        <div>
          {isUnpaid ? (
            <Badge style={{ backgroundColor: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" }} className="rounded-pill extra-small px-2.5 py-1">
              <FaCheck className="me-1" /> Exempted (Unpaid)
            </Badge>
          ) : data?.accountNo && data?.ifsc ? (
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
        {isUnpaid && (
          <div className="p-2.5 mb-3 rounded-3 border extra-small d-flex align-items-center gap-2" style={{ background: "#F8FAFC", borderColor: "var(--ink-border, #E2E8F0)", color: "var(--ink-primary, #0F172A)" }}>
            <span className="badge" style={{ background: "var(--theme-nav-bg, #1E293B)", color: "#FFFFFF" }}>UNPAID</span>
            <span>Bank details are exempted for Unpaid engagements. (Optional: you may still enter bank details below if needed).</span>
          </div>
        )}
        {isMasked && (
          <div className="p-2.5 mb-3 rounded-3 border bg-light extra-small text-muted d-flex align-items-center gap-2">
            <FaLock className="text-secondary flex-shrink-0" />
            <span>Hidden: you don&apos;t have permission to view. Account numbers are masked and read-only.</span>
          </div>
        )}
        {isEditMode && !isMasked ? (
          <div>
            <Row className="g-3 mb-3">
              <Col md={6} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    Bank Name
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. HDFC Bank, State Bank of India, ICICI Bank"
                    value={data?.bankName || ""}
                    onChange={(e) => onChange("bankName", e.target.value)}
                  />
                </Form.Group>
              </Col>
              <Col md={6} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    Branch Name
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. Koramangala Branch, Bangalore"
                    value={data?.branchName || ""}
                    onChange={(e) => onChange("branchName", e.target.value)}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3 mb-3">
              <Col md={6} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    Account Number {isMandatory && <span className="text-danger">*</span>}
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. 50100234567890 (9 to 18 digits)"
                    maxLength={18}
                    value={data?.accountNo || ""}
                    isInvalid={Boolean(displayErrors.accountNo)}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      onChange("accountNo", val);
                      if (errors.accountNo) setErrors({ ...errors, accountNo: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.accountNo}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    Digits only (9-18 characters)
                  </Form.Text>
                </Form.Group>
              </Col>

              <Col md={6} xs={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                    IFSC Code {isMandatory && <span className="text-danger">*</span>}
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. HDFC0001234 (11 characters)"
                    maxLength={11}
                    value={data?.ifsc || ""}
                    isInvalid={Boolean(displayErrors.ifsc)}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      onChange("ifsc", val);
                      if (!data?.bankName) {
                        const inferred = deriveBankName(val);
                        if (inferred) onChange("bankName", inferred);
                      }
                      if (errors.ifsc) setErrors({ ...errors, ifsc: null });
                    }}
                  />
                  <Form.Control.Feedback type="invalid" className="extra-small">
                    {displayErrors.ifsc}
                  </Form.Control.Feedback>
                  <Form.Text className="extra-small text-muted">
                    11 characters uppercase (e.g. HDFC0000123)
                  </Form.Text>
                </Form.Group>
              </Col>
            </Row>

            {/* Optional Passbook / Cancelled Cheque Upload */}
            <div className="mt-3 pt-3 border-top mb-3">
              <DocumentUploadBox
                compact={compactUpload}
                label={compactUpload ? "Attach bank passbook / cancelled cheque (optional)" : "Upload Bank Passbook / Cancelled Cheque (Optional)"}
                docUrl={passbookDocUrl}
                file={passbookFileObj}
                onFileChange={(file) => {
                  if (onPassbookChange) onPassbookChange(file);
                  else if (onChange) onChange("passbookFile", file);
                }}
                onFileRemove={() => {
                  if (onPassbookRemove) {
                    onPassbookRemove();
                  } else if (onPassbookChange) {
                    onPassbookChange(null);
                  } else if (onChange) {
                    onChange("passbookFile", null);
                  }
                }}
                fieldName="passbookFile"
                accept=".pdf,.png,.jpg,.jpeg"
                required={false}
              />
            </div>

            {onSave && (
              <div className="d-flex justify-content-end pt-2 border-top">
                <Button
                  variant="primary"
                  size="sm"
                  className="rounded-pill px-4 extra-small d-flex align-items-center gap-1.5 shadow-xs"
                  onClick={handleSaveClick}
                  disabled={saving}
                >
                  <FaSave /> {saving ? "Saving..." : "Save Bank Details"}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Row className="g-3">
            <Col md={3} xs={6}>
              <div className="extra-small text-muted text-uppercase fw-bold">Bank Name</div>
              <div className="fw-semibold text-dark small mt-0.5">{data?.bankName || "—"}</div>
            </Col>
            <Col md={3} xs={6}>
              <div className="extra-small text-muted text-uppercase fw-bold">Branch</div>
              <div className="fw-semibold text-dark small mt-0.5">{data?.branchName || "—"}</div>
            </Col>
            <Col md={3} xs={6}>
              <div className="extra-small text-muted text-uppercase fw-bold d-flex align-items-center gap-1">
                Account Number
                {!isMasked ? (
                  <span
                    className="cursor-pointer text-secondary"
                    onClick={() => setShowAccountNo(!showAccountNo)}
                    title={showAccountNo ? "Hide" : "Show"}
                  >
                    {showAccountNo ? <FaEyeSlash /> : <FaEye />}
                  </span>
                ) : (
                  <FaLock className="text-secondary" title="Hidden: you don't have permission to view" />
                )}
              </div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">
                {isMasked ? data?.accountNo || "—" : (showAccountNo ? data?.accountNo || "—" : maskAccountNo(data?.accountNo))}
              </div>
            </Col>
            <Col md={3} xs={6}>
              <div className="extra-small text-muted text-uppercase fw-bold">IFSC Code</div>
              <div className="fw-semibold text-dark small font-monospace mt-0.5">{data?.ifsc || "—"}</div>
            </Col>
            {(passbookDocUrl || passbookFileObj || data?.passbookFileName) && (
              <Col xs={12} className="pt-2 border-top">
                <div className="d-flex align-items-center justify-content-between p-2 rounded-2 bg-light border border-light-subtle flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <FaFileAlt style={{ color: "var(--ink-primary, #0F172A)" }} />
                    <span className="extra-small fw-semibold text-dark">
                      Bank Passbook / Cheque: {data?.passbookFileName || "Attached Document"}
                    </span>
                  </div>
                  {(onPassbookPreview || passbookDocUrl) && (
                    <Button
                      variant="outline-primary"
                      size="sm"
                      className="py-0 px-2.5 extra-small rounded-pill"
                      onClick={() => {
                        if (onPassbookPreview) {
                          onPassbookPreview(passbookFileObj || passbookDocUrl, data?.passbookFileName || "Bank Passbook");
                        } else if (passbookDocUrl) {
                          openSecureDocument(passbookDocUrl, { title: data?.passbookFileName || "Bank Passbook" });
                        }
                      }}
                    >
                      <FaEye className="me-1" /> View
                    </Button>
                  )}
                </div>
              </Col>
            )}
          </Row>
        )}
      </Card.Body>
    </Card>
  );
};

export default BankDetailsCard;
