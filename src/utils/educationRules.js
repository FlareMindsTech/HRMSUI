/**
 * Client-side mirror of HRMS_SERVER/Utils/EducationRules.js:
 * - Rule A1: Per-level completeness & score/year ranges whenever any field/file is entered.
 * - Rule A3: When education is MANDATORY, require >= 1 complete qualification of any level.
 * - Rule A4: Non-blocking chronology warning if a higher qualification has an earlier year.
 */

export const CLIENT_EDUCATION_LEVELS = [
  {
    key: "SSLC",
    label: "SSLC",
    stage: 1,
    requiredFields: [
      { key: "sslcSchoolName", label: "school name" },
      { key: "sslcBoard", label: "board" },
      { key: "sslcYearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "sslcPercentage",
      "sslcDocumentFile",
      "sslcDocumentUrl",
      "sslcDocument",
      "sslcDoc",
      "sslcCertificate",
    ],
    scoreField: { key: "sslcPercentage", max: 100, label: "percentage" },
  },
  {
    key: "HSC",
    label: "HSC",
    stage: 2,
    requiredFields: [
      { key: "hscSchoolName", label: "school name" },
      { key: "hscBoard", label: "board" },
      { key: "hscYearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "hscPercentage",
      "hscDocumentFile",
      "hscDocumentUrl",
      "hscDocument",
      "hscDoc",
      "hscCertificate",
    ],
    scoreField: { key: "hscPercentage", max: 100, label: "percentage" },
  },
  {
    key: "ITI",
    label: "ITI",
    stage: 2,
    requiredFields: [
      { key: "itiinstituteName", label: "institute" },
      { key: "iticourse", label: "course" },
      { key: "itiyearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "itiduration",
      "itipercentage",
      "itiDocumentFile",
      "itiDocumentUrl",
      "itiDocument",
    ],
    scoreField: { key: "itipercentage", max: 100, label: "percentage" },
  },
  {
    key: "DIPLOMA",
    label: "Diploma",
    stage: 2,
    requiredFields: [
      { key: "diplomainstitution", label: "institute" },
      { key: "diplomacourse", label: "course" },
      { key: "diplomayearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "diplomaduration",
      "diplomapercentage",
      "diplomaDocumentFile",
      "diplomaDocumentUrl",
      "diplomaDocument",
    ],
    scoreField: { key: "diplomapercentage", max: 100, label: "percentage" },
  },
  {
    key: "UG",
    label: "UG",
    stage: 3,
    requiredFields: [
      { key: "ugInstituteName", label: "institute" },
      { key: "ugDegree", label: "degree" },
      { key: "ugYearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "ugUniversityName",
      "ugDepartmentCourse",
      "ugCgpa",
      "ugDocumentFile",
      "ugDocumentUrl",
      "ugDocument",
      "ugDoc",
      "ugCertificate",
    ],
    scoreField: { key: "ugCgpa", max: 10, label: "CGPA" },
  },
  {
    key: "PG",
    label: "PG",
    stage: 4,
    requiredFields: [
      { key: "pgInstituteName", label: "institute" },
      { key: "pgDegree", label: "degree" },
      { key: "pgYearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "pgUniversityName",
      "pgDepartmentCourse",
      "pgCgpa",
      "pgDocumentFile",
      "pgDocumentUrl",
      "pgDocument",
      "pgDoc",
      "pgCertificate",
    ],
    scoreField: { key: "pgCgpa", max: 10, label: "CGPA" },
  },
  {
    key: "PhD",
    label: "PhD",
    stage: 5,
    requiredFields: [
      { key: "phdInstituteName", label: "institute" },
      { key: "phdYearOfPassing", label: "year of passing", isYear: true },
    ],
    optionalFields: [
      "phdUniversityName",
      "phdResearchArea",
      "phdDocumentFile",
      "phdDocumentUrl",
      "phdDocument",
      "phdDoc",
      "phdCertificate",
    ],
    scoreField: null,
  },
];

const isFilledValue = (val) => {
  if (val === undefined || val === null) return false;
  if (typeof File !== "undefined" && val instanceof File) return true;
  if (typeof Blob !== "undefined" && val instanceof Blob) return true;
  if (typeof val === "number") return !Number.isNaN(val);
  return String(val).trim() !== "";
};

export const hasAnyEducationInput = (formData = {}) => {
  if (!formData || typeof formData !== "object") return false;
  return CLIENT_EDUCATION_LEVELS.some((spec) =>
    [...spec.requiredFields.map((f) => f.key), ...spec.optionalFields].some((k) =>
      isFilledValue(formData[k])
    )
  );
};

export const validateEducationForm = (formData = {}, { isMandatory = false } = {}) => {
  const maxYear = new Date().getFullYear() + 1;
  const fieldErrors = {};
  const warnings = [];
  const completeLevels = [];
  const enteredLevels = [];
  const validLevelYears = [];

  for (const spec of CLIENT_EDUCATION_LEVELS) {
    const levelKeys = [
      ...spec.requiredFields.map((f) => f.key),
      ...spec.optionalFields,
    ];
    const isEntered = levelKeys.some((k) => isFilledValue(formData[k]));

    let levelComplete = true;
    if (isEntered) {
      enteredLevels.push(spec.key);
      for (const reqField of spec.requiredFields) {
        const val = formData[reqField.key];
        if (!isFilledValue(val)) {
          levelComplete = false;
          fieldErrors[reqField.key] = `${spec.label}: ${reqField.label} is required`;
        } else if (reqField.isYear) {
          const yearNum = Number(String(val).trim());
          if (!Number.isInteger(yearNum) || yearNum < 1950 || yearNum > maxYear) {
            levelComplete = false;
            fieldErrors[reqField.key] = `${spec.label}: passing year must be between 1950 and ${maxYear}`;
          } else {
            validLevelYears.push({ key: spec.key, label: spec.label, stage: spec.stage, year: yearNum });
          }
        }
      }
      if (levelComplete) {
        completeLevels.push(spec.key);
      }
    }

    if (spec.scoreField && isFilledValue(formData[spec.scoreField.key])) {
      const scoreNum = Number(String(formData[spec.scoreField.key]).trim());
      if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > spec.scoreField.max) {
        fieldErrors[spec.scoreField.key] = `${spec.label}: ${spec.scoreField.label} must be between 0 and ${spec.scoreField.max}`;
      }
    }
  }

  for (let i = 0; i < validLevelYears.length; i++) {
    for (let j = i + 1; j < validLevelYears.length; j++) {
      const lower = validLevelYears[i];
      const higher = validLevelYears[j];
      if (higher.stage > lower.stage && higher.year < lower.year) {
        warnings.push(
          `Passing year check: ${higher.label} (${higher.year}) is earlier than ${lower.label} (${lower.year}).`
        );
      }
    }
  }

  const sectionError =
    isMandatory && completeLevels.length === 0 && Object.keys(fieldErrors).length === 0
      ? "At least one qualification is required"
      : null;

  return {
    isValid: Object.keys(fieldErrors).length === 0 && !sectionError,
    fieldErrors,
    sectionError,
    warnings,
    enteredLevels,
    completeLevels,
    hasAnyInput: enteredLevels.length > 0,
  };
};
