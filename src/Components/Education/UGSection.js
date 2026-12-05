import React from "react";
import { Card, Form, Badge } from "react-bootstrap";
import { FaGraduationCap, FaCheckCircle } from "react-icons/fa";
import DocumentUploadBox from "./DocumentUploadBox";
import PassingYearSelect from "./PassingYearSelect";
import "./Education.css";

function UGSection({
  data = {},
  onChange,
  errors = {},
  file = null,
  docUrl = "",
  onFileChange,
  onFileRemove,
  isMandatory = true,
}) {
  const isFilled = Boolean(
    data.ugInstituteName?.trim() ||
    data.ugUniversityName?.trim() ||
    data.ugDegree?.trim() ||
    data.ugDepartmentCourse?.trim() ||
    data.ugYearOfPassing ||
    data.ugCgpa ||
    file ||
    docUrl ||
    data.ugDocumentUrl ||
    data.ugDocument
  );

  return (
    <Card className="border-0 rounded-4 shadow-sm mb-4 bg-white overflow-hidden">
      <div className="p-3 bg-light border-bottom d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <div
            className="rounded-circle p-2 d-flex align-items-center justify-content-center edu-icon-ug"
          >
            <FaGraduationCap size={16} />
          </div>
          <div>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold text-dark mb-0">Undergraduate Degree (UG / Bachelor's)</h6>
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
          {/* College / Institute Name */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              College / Institute Name {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="Enter College / Institute Name"
              value={data.ugInstituteName || ""}
              onChange={(e) => onChange("ugInstituteName", e.target.value)}
              isInvalid={Boolean(errors.ugInstituteName)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugInstituteName}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Affiliated University */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Affiliated University {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="Enter Affiliated University"
              value={data.ugUniversityName || ""}
              onChange={(e) => onChange("ugUniversityName", e.target.value)}
              isInvalid={Boolean(errors.ugUniversityName)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugUniversityName}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Degree Awarded */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Degree Awarded {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="e.g., B.E, B.Tech, BCA, B.Sc, B.Com"
              value={data.ugDegree || ""}
              onChange={(e) => onChange("ugDegree", e.target.value)}
              isInvalid={Boolean(errors.ugDegree)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugDegree}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Department / Specialization */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Department / Specialization {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              placeholder="e.g., Computer Science"
              value={data.ugDepartmentCourse || ""}
              onChange={(e) => onChange("ugDepartmentCourse", e.target.value)}
              isInvalid={Boolean(errors.ugDepartmentCourse)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugDepartmentCourse}
            </Form.Control.Feedback>
          </Form.Group>

          {/* Year of Passing */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              Year of Passing {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <PassingYearSelect
              value={data.ugYearOfPassing}
              onChange={(val) => onChange("ugYearOfPassing", val)}
              isInvalid={Boolean(errors.ugYearOfPassing)}
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugYearOfPassing}
            </Form.Control.Feedback>
          </Form.Group>

          {/* CGPA / Percentage */}
          <Form.Group className="edu-form-field">
            <Form.Label className="edu-form-label">
              CGPA / Percentage {isMandatory && <span className="text-danger">*</span>}
            </Form.Label>
            <Form.Control
              type="number"
              step="0.01"
              min="0"
              max="100"
              placeholder="e.g., 8.5 or 85%"
              value={data.ugCgpa || ""}
              onChange={(e) => onChange("ugCgpa", e.target.value)}
              isInvalid={Boolean(errors.ugCgpa)}
              className="edu-form-control"
            />
            <Form.Control.Feedback type="invalid" className="extra-small">
              {errors.ugCgpa}
            </Form.Control.Feedback>
          </Form.Group>
        </div>

        {/* Compact Document Upload */}
        {(onFileChange || docUrl || file || data.ugDocumentUrl || data.ugDocument) && (
          <div className="mt-3 pt-3 border-top">
            <DocumentUploadBox
              compact
              label="Marksheet / Certificate (Optional)"
              docUrl={docUrl || data.ugDocumentUrl || data.ugDocument}
              file={file}
              onFileChange={onFileChange}
              onFileRemove={onFileRemove}
              fieldName="ugDocument"
              required={false}
            />
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

export default UGSection;
