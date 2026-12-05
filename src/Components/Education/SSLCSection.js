import React from "react";
import { Card, Form, Badge } from "react-bootstrap";
import { FaSchool, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function SSLCSection({
  data = {},
  onChange,
  errors = {},
  file = null,
  docUrl = "",
  onFileChange,
  onFileRemove,
  isMandatory = true,
}) {
  const isFilled = Boolean(data.sslcSchoolName?.trim() || data.sslcBoard?.trim() || data.sslcYearOfPassing || data.sslcPercentage || file || docUrl || data.sslcDocumentUrl || data.sslcDocument);

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-sslc"
          >
            <FaSchool size={15} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Secondary School Leaving Certificate (SSLC / 10th)</h6>
              <Badge
                bg={isMandatory ? "danger-subtle" : "secondary-subtle"}
                className={`${isMandatory ? "text-danger border-danger-subtle" : "text-secondary border-secondary-subtle"} border extra-small rounded-pill`}
              >
                {isMandatory ? "Mandatory" : "Optional"}
              </Badge>
            </div>
          </div>
        </div>

        {isFilled && (
          <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small py-1 px-2 rounded-pill">
            <FaCheckCircle className="me-1" /> Details Provided
          </Badge>
        )}
      </div>

      <Card.Body className="p-4">
        <div className="edu-form-grid">
          {/* School Name */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              School Name {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="Enter School Name"
              value={data.sslcSchoolName || ""}
              onChange={(e) => onChange("sslcSchoolName", e.target.value)}
              isInvalid={Boolean(errors.sslcSchoolName)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.sslcSchoolName}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Board / Examination Authority */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Board / Examination Authority {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="e.g., State Board, CBSE, ICSE"
              value={data.sslcBoard || ""}
              onChange={(e) => onChange("sslcBoard", e.target.value)}
              isInvalid={Boolean(errors.sslcBoard)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.sslcBoard}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Year of Passing */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Year of Passing {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <PassingYearSelect
              value={data.sslcYearOfPassing}
              onChange={(val) => onChange("sslcYearOfPassing", val)}
              isInvalid={Boolean(errors.sslcYearOfPassing)}
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.sslcYearOfPassing}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Percentage / Grade */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Percentage / Grade {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              min="0"
              max="100"
              placeholder="Enter Percentage (%)"
              value={data.sslcPercentage || ""}
              onChange={(e) => onChange("sslcPercentage", e.target.value)}
              isInvalid={Boolean(errors.sslcPercentage)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.sslcPercentage}
            </Form.Control.Feedback>
          </Form.Group>
        </div>

        {/* Compact Document Upload */}
        {(onFileChange || docUrl || file || data.sslcDocumentUrl || data.sslcDocument) && (
          <div className="mt-3 pt-3 border-top">
            <DocumentUploadBox
              compact
              label="Marksheet / Certificate (Optional)"
              docUrl={docUrl || data.sslcDocumentUrl || data.sslcDocument}
              file={file}
              onFileChange={onFileChange}
              onFileRemove={onFileRemove}
              fieldName="sslcDocument"
              required={false}
            />
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

export default SSLCSection;
