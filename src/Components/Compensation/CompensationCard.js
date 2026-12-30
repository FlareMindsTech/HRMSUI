import React, { useEffect, useMemo, useRef } from "react";
import Button from "../Common/Button";
import { Form } from "react-bootstrap";
import {
  FaMoneyBillWave,
  FaInfoCircle,
  FaLock,
  FaUserGraduate,
  FaFileContract,
  FaHandHoldingHeart,
  FaCalculator,
} from "react-icons/fa";
import {
  PAY_TYPE_LABELS,
  PAY_TYPE_HINTS,
  allowedPayTypes,
  defaultPayType,
  defaultContractTds,
  contractTdsNote,
  defaultPfApplicable,
  calculateSalaryFromCtc,
  calculateContract,
  formatInr,
  DEFAULT_PROFESSIONAL_TAX,
} from "../../utils/payRules";
import "./CompensationCard.css";

const EMPLOYMENT_LABELS = {
  FULL_TIME: "Full Time",
  PART_TIME: "Part Time",
  INTERN: "Intern",
  CONTRACT: "Contract",
  CONSULTANT: "Consultant",
  APPRENTICE: "Apprentice",
  VOLUNTEER: "Volunteer",
};

const PAY_TYPE_ICONS = {
  SALARY: FaMoneyBillWave,
  STIPEND: FaUserGraduate,
  CONTRACT_PAYMENT: FaFileContract,
  UNPAID: FaHandHoldingHeart,
};

const numberOnly = (value) => String(value ?? "").replace(/[^0-9.]/g, "");

const toDateInput = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
};

/** One money input with a rupee prefix. */
const MoneyField = ({ label, value, onChange, error, required, hint, disabled, suffix = "₹" }) => (
  <Form.Group className="cc-field">
    <Form.Label className="cc-label">
      {label} {required && <span className="text-danger">*</span>}
    </Form.Label>
    <div className={`cc-money${error ? " is-invalid" : ""}`}>
      <span className="cc-money-prefix">{suffix}</span>
      <input
        type="text"
        inputMode="decimal"
        value={value ?? ""}
        onChange={(e) => onChange(numberOnly(e.target.value))}
        disabled={disabled}
        aria-label={label}
        aria-invalid={Boolean(error)}
      />
    </div>
    {error ? <div className="cc-error">{error}</div> : hint ? <div className="cc-hint">{hint}</div> : null}
  </Form.Group>
);

const Line = ({ label, amount, muted, strong, negative }) => (
  <div className={`cc-line${muted ? " is-muted" : ""}${strong ? " is-strong" : ""}`}>
    <span>{label}</span>
    <span>{negative && amount > 0 ? "- " : ""}{formatInr(amount)}</span>
  </div>
);

/**
 * Salary step of onboarding. The employment type (chosen in Company & Role)
 * decides how the person is paid; the card only offers the pay types that fit
 * and works out the monthly structure from the yearly CTC.
 */
const CompensationCard = ({
  data = {},
  errors = {},
  isEditMode = true,
  onChange = () => {},
  onSave = null,
  saving = false,
  readOnly = false,
  isMandatory = true,
}) => {
  const comp = useMemo(() => data.compensation || {}, [data.compensation]);
  const employmentType = String(
    data.employmentType || data.professional?.[0]?.employmentType || comp.employmentType || ""
  ).toUpperCase();
  const allowed = allowedPayTypes(employmentType);
  const storedType = comp.compensationType || data.compensationType || (data.isUnpaid ? "UNPAID" : "");
  const payType = allowed.includes(storedType) ? storedType : defaultPayType(employmentType);
  const editable = isEditMode && !readOnly;

  const pfApplicable =
    comp.pfApplicable === undefined ? defaultPfApplicable(employmentType) : comp.pfApplicable !== false;
  const autoCalc = comp.salaryAutoCalc !== false;
  const professionalTax =
    comp.professionalTax === undefined || comp.professionalTax === "" ? DEFAULT_PROFESSIONAL_TAX : comp.professionalTax;
  const contractTds =
    comp.contractTdsPercentage === undefined || comp.contractTdsPercentage === ""
      ? defaultContractTds(employmentType)
      : comp.contractTdsPercentage;

  // Write a change and keep the top-level fields the onboarding form reads in sync.
  const update = (changes) => {
    const next = { ...comp, employmentType: employmentType || comp.employmentType, ...changes };
    const type = next.compensationType || payType;
    if (type === "UNPAID") {
      next.isUnpaid = true;
      next.compensationAmount = 0;
    } else {
      next.isUnpaid = false;
      next.compensationAmount =
        type === "SALARY" ? next.annualCtc || "" : type === "STIPEND" ? next.stipendAmount || "" : next.contractRate || "";
    }
    onChange("compensation", next);
    if (changes.compensationType) {
      onChange("compensationType", changes.compensationType);
      onChange("isUnpaid", changes.compensationType === "UNPAID");
    }
  };

  const salaryFromCtc = (overrides = {}) => {
    const inputs = {
      annualCtc: comp.annualCtc,
      pfApplicable,
      professionalTax,
      tdsMonthly: comp.tdsMonthly,
      ...overrides,
    };
    const result = calculateSalaryFromCtc(inputs);
    if (!result) return { annualCtc: inputs.annualCtc };
    const { monthlyCtc, esiApplies, ...fields } = result;
    return { ...fields, annualCtc: inputs.annualCtc, pfApplicable: inputs.pfApplicable };
  };

  // When the employment type changes, move to a pay type that fits it.
  useEffect(() => {
    if (!editable || !employmentType) return;
    if (comp.compensationType !== payType) {
      const changes = { compensationType: payType };
      if (payType === "CONTRACT_PAYMENT" && (comp.contractTdsPercentage === undefined || comp.contractTdsPercentage === "")) {
        changes.contractTdsPercentage = defaultContractTds(employmentType);
      }
      if (payType === "SALARY" && comp.pfApplicable === undefined) {
        changes.pfApplicable = defaultPfApplicable(employmentType);
      }
      update(changes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employmentType, payType, editable]);

  // Employment type changed: redo the salary breakdown with the new PF default.
  const lastEmploymentType = useRef(employmentType);
  useEffect(() => {
    if (lastEmploymentType.current === employmentType) return;
    lastEmploymentType.current = employmentType;
    if (editable && payType === "SALARY" && autoCalc && comp.annualCtc) update(salaryFromCtc());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employmentType, pfApplicable]);

  // Pay starts on the joining date unless HR picked a later date.
  const joiningDate = toDateInput(data.joiningDate || data.professional?.[0]?.joiningDate);
  const startDate = toDateInput(comp.effectiveDate || comp.effectiveFrom);
  useEffect(() => {
    if (!editable || !joiningDate) return;
    if (!startDate || startDate < joiningDate) update({ effectiveDate: joiningDate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joiningDate, editable]);

  const salary = useMemo(() => {
    const n = (v) => parseFloat(v) || 0;
    const earnings = [
      ["Basic", n(comp.basicSalary)],
      ["House rent allowance", n(comp.hra)],
      ["Conveyance allowance", n(comp.conveyanceAllowance)],
      ["Medical allowance", n(comp.medicalAllowance)],
      ["Special allowance", n(comp.specialAllowance)],
      ["Other allowances", n(comp.otherAllowances)],
    ].filter(([, v]) => v > 0);
    const gross = earnings.reduce((s, [, v]) => s + v, 0);
    const deductions = [
      ["Provident fund (PF)", n(comp.pfEmployee)],
      ["ESI", n(comp.esiEmployee)],
      ["Professional tax", n(comp.professionalTax)],
      ["Income tax (TDS)", n(comp.tdsMonthly)],
    ].filter(([, v]) => v > 0);
    const totalDeductions = deductions.reduce((s, [, v]) => s + v, 0);
    const employer = [
      ["Employer PF", n(comp.pfEmployer)],
      ["Employer ESI", n(comp.esiEmployer)],
    ].filter(([, v]) => v > 0);
    return { earnings, gross, deductions, totalDeductions, employer, net: Math.max(0, gross - totalDeductions) };
  }, [comp]);

  const contract = calculateContract({ fee: comp.contractRate, tdsRate: contractTds });
  const stipend = parseFloat(comp.stipendAmount) || 0;
  const stipendMonths = parseFloat(comp.stipendDurationMonths) || 0;
  const PayIcon = PAY_TYPE_ICONS[payType] || FaMoneyBillWave;

  return (
    <div className="cc-card">
      <div className="cc-head">
        <span className="cc-head-icon" aria-hidden="true">
          <PayIcon />
        </span>
        <div className="cc-head-text">
          <h6>{PAY_TYPE_LABELS[payType]}</h6>
          <p>
            {employmentType
              ? `${EMPLOYMENT_LABELS[employmentType] || employmentType}: ${PAY_TYPE_HINTS[payType]}`
              : "Choose the employment type in Company & Role first. It decides how this person is paid."}
          </p>
        </div>
        <span className={`cc-tag${isMandatory ? " is-required" : ""}`}>{isMandatory ? "Required" : "Optional"}</span>
        {onSave && editable && (
          <Button variant="primary" size="sm" onClick={onSave} disabled={saving}>
            {saving ? "Saving..." : "Save salary"}
          </Button>
        )}
      </div>

      {/* Pay type: only the ones that fit the employment type */}
      <div className="cc-section">
        <span className="cc-label">How is this person paid?</span>
        {allowed.length > 1 && editable ? (
          <div className="cc-segment" role="radiogroup" aria-label="Pay type">
            {allowed.map((type) => {
              const Icon = PAY_TYPE_ICONS[type];
              return (
                <button
                  type="button"
                  key={type}
                  role="radio"
                  aria-checked={payType === type}
                  className={payType === type ? "is-active" : ""}
                  onClick={() => update({ compensationType: type })}
                >
                  <Icon aria-hidden="true" /> {PAY_TYPE_LABELS[type]}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="cc-locked">
            <FaLock aria-hidden="true" />
            <span>
              {PAY_TYPE_LABELS[payType]}
              {employmentType ? ` (set by employment type: ${EMPLOYMENT_LABELS[employmentType] || employmentType})` : ""}
            </span>
          </div>
        )}
      </div>

      {/* SALARY */}
      {payType === "SALARY" && (
        <div className="cc-body">
          <div className="cc-inputs">
            <div className="cc-grid">
              <MoneyField
                label="Yearly CTC"
                required={isMandatory}
                value={comp.annualCtc}
                error={errors.annualCtc || errors.compensationAmount || errors.salary}
                hint={comp.annualCtc ? `${formatInr((parseFloat(comp.annualCtc) || 0) / 12)} per month` : "Total yearly cost to company"}
                disabled={!editable}
                onChange={(v) => update(autoCalc ? salaryFromCtc({ annualCtc: v }) : { annualCtc: v })}
              />
              <Form.Group className="cc-field">
                <Form.Label className="cc-label">Salary starts from</Form.Label>
                <Form.Control
                  type="date"
                  className="cc-input"
                  value={startDate || joiningDate}
                  onChange={(e) => update({ effectiveDate: e.target.value })}
                  disabled={!editable}
                />
                <div className="cc-hint">Usually the joining date</div>
              </Form.Group>
              <MoneyField
                label="Professional tax per month"
                value={professionalTax}
                hint="Monthly share of your state / local body PT. Tamil Nadu charges it half-yearly by income slab."
                disabled={!editable}
                onChange={(v) => update(autoCalc ? salaryFromCtc({ professionalTax: v }) : { professionalTax: v })}
              />
              <MoneyField
                label="Income tax (TDS) per month"
                value={comp.tdsMonthly}
                hint="Leave empty if no tax is due"
                disabled={!editable}
                onChange={(v) => update(autoCalc ? salaryFromCtc({ tdsMonthly: v }) : { tdsMonthly: v })}
              />
            </div>

            <div className="cc-switches">
              <Form.Check
                type="switch"
                id="cc-pf"
                label="Deduct PF (12% of Basic, on wages up to ₹25,000)"
                checked={pfApplicable}
                disabled={!editable}
                onChange={(e) =>
                  update(
                    autoCalc
                      ? salaryFromCtc({ pfApplicable: e.target.checked })
                      : { pfApplicable: e.target.checked, ...(e.target.checked ? {} : { pfEmployee: 0, pfEmployer: 0 }) }
                  )
                }
              />
              <Form.Check
                type="switch"
                id="cc-overtime"
                label="Pay overtime (extra hours from attendance at 2x the hourly rate)"
                checked={comp.overtimeEligible === true}
                disabled={!editable}
                onChange={(e) => update({ overtimeEligible: e.target.checked })}
              />
              <Form.Check
                type="switch"
                id="cc-auto"
                label="Work out Basic, HRA, PF and ESI for me"
                checked={autoCalc}
                disabled={!editable}
                onChange={(e) =>
                  update(e.target.checked ? { salaryAutoCalc: true, ...salaryFromCtc() } : { salaryAutoCalc: false })
                }
              />
            </div>

            {!autoCalc && (
              <div className="cc-manual">
                <div className="cc-manual-title">Enter each monthly amount</div>
                <div className="cc-grid">
                  {[
                    ["basicSalary", "Basic"],
                    ["hra", "House rent allowance"],
                    ["conveyanceAllowance", "Conveyance allowance"],
                    ["medicalAllowance", "Medical allowance"],
                    ["specialAllowance", "Special allowance"],
                    ["otherAllowances", "Other allowances"],
                    ["pfEmployee", "PF (employee)"],
                    ["pfEmployer", "PF (employer)"],
                    ["esiEmployee", "ESI (employee)"],
                    ["esiEmployer", "ESI (employer)"],
                  ].map(([key, label]) => (
                    <MoneyField
                      key={key}
                      label={label}
                      value={comp[key]}
                      disabled={!editable || ((key === "pfEmployee" || key === "pfEmployer") && !pfApplicable)}
                      onChange={(v) => update({ [key]: v })}
                    />
                  ))}
                </div>
              </div>
            )}

            <MoneyField
              label="Yearly bonus or variable pay (optional)"
              value={comp.variablePay}
              hint="Not part of monthly pay"
              disabled={!editable}
              onChange={(v) => update({ variablePay: v })}
            />
          </div>

          <div className="cc-breakdown" aria-live="polite">
            <div className="cc-breakdown-title">
              <FaCalculator aria-hidden="true" /> Monthly pay
            </div>
            {salary.gross > 0 ? (
              <>
                <div className="cc-group-title">Earnings</div>
                {salary.earnings.map(([label, amount]) => (
                  <Line key={label} label={label} amount={amount} />
                ))}
                <Line label="Gross salary" amount={salary.gross} strong />

                <div className="cc-group-title">Deductions</div>
                {salary.deductions.length === 0 && <Line label="No deductions" amount={0} muted />}
                {salary.deductions.map(([label, amount]) => (
                  <Line key={label} label={label} amount={amount} negative />
                ))}

                <div className="cc-net">
                  <span>Take-home</span>
                  <strong>{formatInr(salary.net)}</strong>
                  <small>{formatInr(salary.net * 12)} per year</small>
                </div>

                {salary.employer.length > 0 && (
                  <>
                    <div className="cc-group-title">Paid by company (inside CTC)</div>
                    {salary.employer.map(([label, amount]) => (
                      <Line key={label} label={label} amount={amount} muted />
                    ))}
                  </>
                )}
                {(parseFloat(comp.esiEmployee) || 0) > 0 && (
                  <p className="cc-note">ESI applies because gross salary is ₹21,000 or less.</p>
                )}
              </>
            ) : (
              <p className="cc-note">Enter the yearly CTC to see the monthly breakdown.</p>
            )}
          </div>
        </div>
      )}

      {/* STIPEND */}
      {payType === "STIPEND" && (
        <div className="cc-body">
          <div className="cc-inputs">
            <div className="cc-grid">
              <MoneyField
                label="Stipend per month"
                required={isMandatory}
                value={comp.stipendAmount}
                error={errors.stipendAmount || errors.compensationAmount}
                disabled={!editable}
                onChange={(v) => update({ stipendAmount: v, monthlyStipend: v })}
              />
              <Form.Group className="cc-field">
                <Form.Label className="cc-label">Duration (months)</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  className="cc-input"
                  value={comp.stipendDurationMonths || ""}
                  onChange={(e) => update({ stipendDurationMonths: e.target.value, internshipDurationMonths: e.target.value })}
                  disabled={!editable}
                />
              </Form.Group>
              <Form.Group className="cc-field">
                <Form.Label className="cc-label">Stipend starts from</Form.Label>
                <Form.Control
                  type="date"
                  className="cc-input"
                  value={startDate || joiningDate}
                  onChange={(e) => update({ effectiveDate: e.target.value })}
                  disabled={!editable}
                />
              </Form.Group>
            </div>
          </div>
          <div className="cc-breakdown">
            <div className="cc-breakdown-title">
              <FaCalculator aria-hidden="true" /> Monthly pay
            </div>
            <Line label="Stipend" amount={stipend} />
            <Line label="PF / ESI" amount={0} muted />
            <div className="cc-net">
              <span>Paid each month</span>
              <strong>{formatInr(stipend)}</strong>
              {stipendMonths > 0 && <small>{formatInr(stipend * stipendMonths)} for {stipendMonths} months</small>}
            </div>
          </div>
        </div>
      )}

      {/* CONTRACT */}
      {payType === "CONTRACT_PAYMENT" && (
        <div className="cc-body">
          <div className="cc-inputs">
            <div className="cc-grid">
              <MoneyField
                label="Fee per month"
                required={isMandatory}
                value={comp.contractRate}
                error={errors.contractRate || errors.compensationAmount}
                disabled={!editable}
                onChange={(v) => update({ contractRate: v, contractFee: v, contractAmount: v })}
              />
              <MoneyField
                label="TDS rate"
                suffix="%"
                value={contractTds}
                hint={contractTdsNote(employmentType) || "Tax deducted from the fee"}
                disabled={!editable}
                onChange={(v) => update({ contractTdsPercentage: v, tdsRate: v })}
              />
              <Form.Group className="cc-field">
                <Form.Label className="cc-label">Contract starts from</Form.Label>
                <Form.Control
                  type="date"
                  className="cc-input"
                  value={startDate || joiningDate}
                  onChange={(e) => update({ effectiveDate: e.target.value })}
                  disabled={!editable}
                />
              </Form.Group>
              <Form.Group className="cc-field">
                <Form.Label className="cc-label">Contract ends on (optional)</Form.Label>
                <Form.Control
                  type="date"
                  className="cc-input"
                  value={toDateInput(comp.effectiveTo)}
                  onChange={(e) => update({ effectiveTo: e.target.value })}
                  disabled={!editable}
                />
              </Form.Group>
            </div>
          </div>
          <div className="cc-breakdown">
            <div className="cc-breakdown-title">
              <FaCalculator aria-hidden="true" /> Monthly payout
            </div>
            <Line label="Contract fee" amount={contract.fee} />
            <Line label={`TDS (${contract.rate}%)`} amount={contract.tds} negative />
            <div className="cc-net">
              <span>Paid each month</span>
              <strong>{formatInr(contract.net)}</strong>
            </div>
            <p className="cc-note">No PF or ESI for contract and consultant staff.</p>
          </div>
        </div>
      )}

      {/* UNPAID */}
      {payType === "UNPAID" && (
        <div className="cc-unpaid">
          <FaInfoCircle aria-hidden="true" />
          <div>
            <strong>No pay for this person</strong>
            <p>
              They are left out of payroll, and bank details are not required. Use this for volunteers and
              unpaid internships.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompensationCard;
