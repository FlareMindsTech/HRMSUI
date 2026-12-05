import React from "react";
import { Card, Form, Badge } from "react-bootstrap";
import { FaSchool, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function HSCSection({
  data = {},
  onChange,
  errors = {},
  file = null,
  docUrl = "",
  onFileChange,
  onFileRemove,
  isMandatory = true,
}) {
  const isFilled = Boolean(data.hscSchoolName?.trim() || data.hscBoard?.trim() || data.hscYearOfPassing || data.hscPercentage || file || docUrl || data.hscDocumentUrl || data.hscDocument);

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-hsc"
          >
            <FaSchool size={15} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Higher Secondary Certificate (HSC / 12th / PUC)</h6>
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
          {/* School / College Name */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              School / College Name {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="Enter School / College Name"
              value={data.hscSchoolName || ""}
              onChange={(e) => onChange("hscSchoolName", e.target.value)}
              isInvalid={Boolean(errors.hscSchoolName)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.hscSchoolName}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Board / Council */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Board / Council {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="e.g., State Board, CBSE, ISC, PUC"
              value={data.hscBoard || ""}
              onChange={(e) => onChange("hscBoard", e.target.value)}
              isInvalid={Boolean(errors.hscBoard)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.hscBoard}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Year of Passing */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Year of Passing {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <PassingYearSelect
              value={data.hscYearOfPassing}
              onChange={(val) => onChange("hscYearOfPassing", val)}
              isInvalid={Boolean(errors.hscYearOfPassing)}
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.hscYearOfPassing}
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
              value={data.hscPercentage || ""}
              onChange={(e) => onChange("hscPercentage", e.target.value)}
              isInvalid={Boolean(errors.hscPercentage)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.hscPercentage}
            </Form.Control.Feedback>
          </Form.Group>
        </div>

        {/* Compact Document Upload */}
        {(onFileChange || docUrl || file || data.hscDocumentUrl || data.hscDocument) && (
          <div className="mt-3 pt-3 border-top">
            <DocumentUploadBox
              compact
              label="Marksheet / Certificate (Optional)"
              docUrl={docUrl || data.hscDocumentUrl || data.hscDocument}
              file={file}
              onFileChange={onFileChange}
              onFileRemove={onFileRemove}
              fieldName="hscDocument"
              required={false}
            />
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

export default HSCSection;
