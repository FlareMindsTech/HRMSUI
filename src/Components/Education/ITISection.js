import React from "react";
import Button from "../Common/Button";
import { Card, Form, Badge } from "react-bootstrap";
import { FaTools, FaPlus, FaTrash, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function ITISection({
  data = {},
  onChange,
  errors = {},
  file = null,
  docUrl = "",
  onFileChange,
  onFileRemove,
  isOpen = false,
  onToggle,
  onClear,
}) {
  const hasData = Boolean(
    data.itiinstituteName?.trim() ||
    data.iticourse?.trim() ||
    data.itiduration?.trim() ||
    data.itiyearOfPassing ||
    data.itipercentage ||
    file ||
    docUrl ||
    data.itiDocumentUrl ||
    data.itiDocument
  );

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-iti"
          >
            <FaTools size={14} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Industrial Training Institute (ITI)</h6>
              <Badge bg="secondary-subtle" className="text-secondary border border-secondary-subtle extra-small rounded-pill">
                Optional Qualification
              </Badge>
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          {hasData && (
            <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small py-1 px-2 rounded-pill">
              <FaCheckCircle className="me-1" /> Added
            </Badge>
          )}
          {!isOpen ? (
            <Button
              variant="outline-primary"
              size="sm"
              className="rounded-pill px-3 py-1 extra-small fw-semibold"
              onClick={onToggle}
            >
              <FaPlus className="me-1" /> {hasData ? "Edit ITI Details" : "Add ITI Details"}
            </Button>
          ) : (
            <Button
              variant="outline-danger"
              size="sm"
              className="rounded-pill px-2.5 py-1 extra-small fw-semibold d-inline-flex align-items-center gap-1"
              onClick={onClear || onToggle}
              title="Remove this qualification"
            >
              <FaTrash size={10} /> Remove
            </Button>
          )}
        </div>
      </div>

      {isOpen && (
        <Card.Body className="p-4 border-top">
          <div className="d-flex justify-content-end mb-2">
            {hasData && (
              <Button
                variant="outline-danger"
                size="sm"
                className="py-0 px-2.5 extra-small rounded-pill"
                onClick={onClear}
              >
                <FaTrash className="me-1" /> Clear ITI Section
              </Button>
            )}
          </div>

          <div className="edu-form-grid">
            {/* Institute Name */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                ITI Institute Name
              </Form.Label>
              <Form.Control
                placeholder="Enter ITI Institute Name"
                value={data.itiinstituteName || ""}
                onChange={(e) => onChange("itiinstituteName", e.target.value)}
                isInvalid={Boolean(errors.itiinstituteName)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.itiinstituteName}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Trade / Course */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Trade / Course
              </Form.Label>
              <Form.Control
                placeholder="e.g., Electrician, Fitter, Mechanic"
                value={data.iticourse || ""}
                onChange={(e) => onChange("iticourse", e.target.value)}
                isInvalid={Boolean(errors.iticourse)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.iticourse}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Duration */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Duration
              </Form.Label>
              <Form.Control
                placeholder="e.g., 2 Years"
                value={data.itiduration || ""}
                onChange={(e) => onChange("itiduration", e.target.value)}
                isInvalid={Boolean(errors.itiduration)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.itiduration}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Year of Passing */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Year of Passing
              </Form.Label>
              <PassingYearSelect
                value={data.itiyearOfPassing}
                onChange={(val) => onChange("itiyearOfPassing", val)}
                isInvalid={Boolean(errors.itiyearOfPassing)}
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.itiyearOfPassing}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Percentage / Grade */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Percentage / Grade
              </Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Enter Percentage (%)"
                value={data.itipercentage || ""}
                onChange={(e) => onChange("itipercentage", e.target.value)}
                isInvalid={Boolean(errors.itipercentage)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.itipercentage}
              </Form.Control.Feedback>
            </Form.Group>
          </div>

          {/* Compact Document Upload */}
          {(onFileChange || docUrl || file || data.itiDocumentUrl || data.itiDocument) && (
            <div className="mt-3 pt-3 border-top">
              <DocumentUploadBox
                compact
                label="Marksheet / Certificate (Optional)"
                docUrl={docUrl || data.itiDocumentUrl || data.itiDocument}
                file={file}
                onFileChange={onFileChange}
                onFileRemove={onFileRemove}
                fieldName="itiDocument"
                required={false}
              />
            </div>
          )}
        </Card.Body>
      )}
    </Card>
  );
}

export default ITISection;
