import React from "react";
import Button from "../Common/Button";
import { Card, Form, Badge } from "react-bootstrap";
import { FaUserGraduate, FaPlus, FaTrash, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function PGSection({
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
    data.pgInstituteName?.trim() ||
    data.pgUniversityName?.trim() ||
    data.pgDegree?.trim() ||
    data.pgDepartmentCourse?.trim() ||
    data.pgYearOfPassing ||
    data.pgCgpa ||
    file ||
    docUrl ||
    data.pgDocumentUrl ||
    data.pgDocument
  );

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-pg"
          >
            <FaUserGraduate size={14} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Postgraduate Degree (PG / Master's)</h6>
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
              <FaPlus className="me-1" /> {hasData ? "Edit PG Details" : "Add PG Details"}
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
                <FaTrash className="me-1" /> Clear PG Section
              </Button>
            )}
          </div>

          <div className="edu-form-grid">
            {/* Institute Name */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                College / Institute Name
              </Form.Label>
              <Form.Control
                placeholder="Enter College / Institute Name"
                value={data.pgInstituteName || ""}
                onChange={(e) => onChange("pgInstituteName", e.target.value)}
                isInvalid={Boolean(errors.pgInstituteName)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgInstituteName}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Affiliated University */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Affiliated University
              </Form.Label>
              <Form.Control
                placeholder="Enter Affiliated University"
                value={data.pgUniversityName || ""}
                onChange={(e) => onChange("pgUniversityName", e.target.value)}
                isInvalid={Boolean(errors.pgUniversityName)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgUniversityName}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Degree Awarded */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Degree Awarded
              </Form.Label>
              <Form.Control
                placeholder="e.g., MBA, MCA, M.Tech, M.Sc"
                value={data.pgDegree || ""}
                onChange={(e) => onChange("pgDegree", e.target.value)}
                isInvalid={Boolean(errors.pgDegree)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgDegree}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Department / Specialization */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Department / Specialization
              </Form.Label>
              <Form.Control
                placeholder="e.g., Data Science, Finance"
                value={data.pgDepartmentCourse || ""}
                onChange={(e) => onChange("pgDepartmentCourse", e.target.value)}
                isInvalid={Boolean(errors.pgDepartmentCourse)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgDepartmentCourse}
              </Form.Control.Feedback>
            </Form.Group>

            {/* Year of Passing */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                Year of Passing
              </Form.Label>
              <PassingYearSelect
                value={data.pgYearOfPassing}
                onChange={(val) => onChange("pgYearOfPassing", val)}
                isInvalid={Boolean(errors.pgYearOfPassing)}
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgYearOfPassing}
              </Form.Control.Feedback>
            </Form.Group>

            {/* CGPA / Percentage */}
            <Form.Group className="edu-form-field">
              <Form.Label className="edu-form-label">
                CGPA / Percentage
              </Form.Label>
              <Form.Control
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="e.g., 8.5 or 85%"
                value={data.pgCgpa || ""}
                onChange={(e) => onChange("pgCgpa", e.target.value)}
                isInvalid={Boolean(errors.pgCgpa)}
                className="edu-form-control"
              />
              <Form.Control.Feedback type="invalid" className="extra-small">
                {errors.pgCgpa}
              </Form.Control.Feedback>
            </Form.Group>
          </div>

          {/* Compact Document Upload */}
          {(onFileChange || docUrl || file || data.pgDocumentUrl || data.pgDocument) && (
            <div className="mt-3 pt-3 border-top">
              <DocumentUploadBox
                compact
                label="Marksheet / Certificate (Optional)"
                docUrl={docUrl || data.pgDocumentUrl || data.pgDocument}
                file={file}
                onFileChange={onFileChange}
                onFileRemove={onFileRemove}
                fieldName="pgDocument"
                required={false}
              />
            </div>
          )}
        </Card.Body>
      )}
    </Card>
  );
}

export default PGSection;
