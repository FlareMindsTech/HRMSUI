import React from "react";
import Button from "../Common/Button";
import { Card, Form, Badge } from "react-bootstrap";
import { FaBook, FaPlus, FaTrash, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function PhDSection({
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
    data.phdInstituteName?.trim() ||
    data.phdUniversityName?.trim() ||
    data.phdResearchArea?.trim() ||
    data.phdYearOfPassing ||
    file ||
    docUrl ||
    data.phdDocumentUrl ||
    data.phdDocument
  );

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-phd"
          >
            <FaBook size={14} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Doctorate of Philosophy (PhD / Doctorate)</h6>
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
              <FaPlus className="me-1" /> {hasData ? "Edit PhD Details" : "Add PhD Details"}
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
                <FaTrash className="me-1" /> Clear PhD Section
              </Button>
            )}
          </div>

          <div className="edu-form-grid">
            {/* Institute Name */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Research Institute / Department
              </Form.Label>
              <Form.Control
                placeholder="Enter Institute / Research Centre Name"
                value={data.phdInstituteName || ""}
                onChange={(e) => onChange("phdInstituteName", e.target.value)}
                isInvalid={Boolean(errors.phdInstituteName)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.phdInstituteName}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Awarding University */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Awarding University
              </Form.Label>
              <Form.Control
                placeholder="Enter Awarding University"
                value={data.phdUniversityName || ""}
                onChange={(e) => onChange("phdUniversityName", e.target.value)}
                isInvalid={Boolean(errors.phdUniversityName)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.phdUniversityName}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Research Area */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Research Area / Field of Study
              </Form.Label>
              <Form.Control
                placeholder="Enter Research Area / Thesis Topic"
                value={data.phdResearchArea || ""}
                onChange={(e) => onChange("phdResearchArea", e.target.value)}
                isInvalid={Boolean(errors.phdResearchArea)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.phdResearchArea}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Year of Award */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Year of Award
              </Form.Label>
              <PassingYearSelect
                value={data.phdYearOfPassing}
                onChange={(val) => onChange("phdYearOfPassing", val)}
                isInvalid={Boolean(errors.phdYearOfPassing)}
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.phdYearOfPassing}
              </Form.Control.Feedback>
            </Form.Group>
          </div>

          {/* Compact Document Upload */}
          {(onFileChange || docUrl || file || data.phdDocumentUrl || data.phdDocument) && (
            <div className="mt-3 pt-3 border-top">
              <DocumentUploadBox
                compact
                label="Marksheet / Certificate (Optional)"
                docUrl={docUrl || data.phdDocumentUrl || data.phdDocument}
                file={file}
                onFileChange={onFileChange}
                onFileRemove={onFileRemove}
                fieldName="phdDocument"
                required={false}
              />
            </div>
          )}
        </Card.Body>
      )}
    </Card>
  );
}

export default PhDSection;
