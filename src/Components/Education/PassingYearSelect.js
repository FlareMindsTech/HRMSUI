import React from "react";
import { Form } from "react-bootstrap";

export const PASSING_YEAR_OPTIONS = Array.from(
  { length: 2026 - 1980 + 1 },
  (_, index) => String(2026 - index)
);

/**
 * Shared 40px passing-year dropdown (2026 down to 1980) for qualification cards.
 */
function PassingYearSelect({
  value = "",
  onChange,
  isInvalid = false,
  placeholder = "Select Year",
  className = "",
}) {
  const stringValue = value !== undefined && value !== null ? String(value).trim() : "";
  const hasOutOfRangeValue = Boolean(stringValue) && !PASSING_YEAR_OPTIONS.includes(stringValue);

  return (
    <Form.Select
      value={stringValue}
      onChange={(e) => onChange(e.target.value)}
      isInvalid={isInvalid}
      className={`edu-form-control ${className}`.trim()}
    >
      <option value="">{placeholder}</option>
      {hasOutOfRangeValue && <option value={stringValue}>{stringValue}</option>}
      {PASSING_YEAR_OPTIONS.map((yr) => (
        <option key={yr} value={yr}>
          {yr}
        </option>
      ))}
    </Form.Select>
  );
}

export default PassingYearSelect;
