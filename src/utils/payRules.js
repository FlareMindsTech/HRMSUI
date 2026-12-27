/**
 * Pay rules used by the onboarding Salary step.
 *
 * Employment type decides how a person is paid:
 *   Full time / Part time      -> monthly salary (CTC split, PF, ESI, PT)
 *   Intern / Apprentice        -> stipend (one fixed amount, no PF or ESI), or unpaid
 *   Contract / Consultant      -> contract fee with TDS, no PF or ESI
 *   Volunteer                  -> unpaid
 *
 * The salary split matches the server payroll (PayrollBasicService):
 * Basic 50% of gross, HRA 40% of Basic, Special allowance the rest.
 */

export const PAY_TYPE_LABELS = {
  SALARY: "Monthly salary",
  STIPEND: "Stipend",
  CONTRACT_PAYMENT: "Contract fee",
  UNPAID: "Unpaid",
};

export const PAY_TYPE_HINTS = {
  SALARY: "Enter the yearly CTC. Basic, HRA, PF, ESI and take-home are worked out for you.",
  STIPEND: "A fixed monthly amount. No PF or ESI is deducted.",
  CONTRACT_PAYMENT: "A fixed fee per month. TDS is deducted; no PF or ESI.",
  UNPAID: "No pay. This person is left out of payroll and bank checks.",
};

const RULES = {
  FULL_TIME: { allowed: ["SALARY"], pfDefault: true },
  PART_TIME: { allowed: ["SALARY"], pfDefault: true },
  INTERN: { allowed: ["STIPEND", "UNPAID"] },
  APPRENTICE: { allowed: ["STIPEND", "UNPAID"] },
  CONTRACT: { allowed: ["CONTRACT_PAYMENT"], tdsDefault: 1, tdsNote: "Contractor TDS: 1% for an individual or HUF, 2% for a firm or company (sec. 393, earlier 194C)" },
  CONSULTANT: { allowed: ["CONTRACT_PAYMENT"], tdsDefault: 10, tdsNote: "Professional fees: 10%, technical services 2% (sec. 393, earlier 194J)" },
  VOLUNTEER: { allowed: ["UNPAID"] },
};

const DEFAULT_RULE = { allowed: ["SALARY", "STIPEND", "CONTRACT_PAYMENT", "UNPAID"], pfDefault: true };

export const payRuleFor = (employmentType) =>
  RULES[String(employmentType || "").toUpperCase()] || DEFAULT_RULE;

export const allowedPayTypes = (employmentType) => payRuleFor(employmentType).allowed;

export const defaultPayType = (employmentType) => allowedPayTypes(employmentType)[0];

export const defaultContractTds = (employmentType) => payRuleFor(employmentType).tdsDefault ?? 10;

export const contractTdsNote = (employmentType) => payRuleFor(employmentType).tdsNote || "";

export const defaultPfApplicable = (employmentType) => payRuleFor(employmentType).pfDefault !== false;

// Statutory constants (India).
export const PF_RATE = 0.12;
// EPFO wage ceiling raised from 15,000 to 25,000 on 17 Sep 2026.
export const PF_WAGE_CEILING = 25000;
export const ESI_GROSS_LIMIT = 21000;
export const ESI_EMPLOYEE_RATE = 0.0075;
export const ESI_EMPLOYER_RATE = 0.0325;
// Professional tax depends on the state and local body (Tamil Nadu: half-yearly
// slabs collected by the corporation), so it starts empty and HR enters it.
export const DEFAULT_PROFESSIONAL_TAX = 0;

const n = (value) => {
  const parsed = parseFloat(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

/**
 * Split a yearly CTC into the monthly salary structure.
 * Employer PF and ESI are part of CTC, so they come out of the monthly CTC
 * before the gross salary is split.
 */
export const calculateSalaryFromCtc = ({
  annualCtc,
  pfApplicable = true,
  professionalTax = DEFAULT_PROFESSIONAL_TAX,
  tdsMonthly = 0,
}) => {
  const monthlyCtc = Math.round(n(annualCtc) / 12);
  if (!monthlyCtc) return null;

  let gross = monthlyCtc;
  let basic = 0;
  let pfWage = 0;
  let pfEmployer = 0;
  let esiApplies = false;
  let esiEmployer = 0;
  for (let i = 0; i < 12; i += 1) {
    basic = Math.round(gross * 0.5);
    pfWage = Math.min(basic, PF_WAGE_CEILING);
    pfEmployer = pfApplicable ? Math.round(pfWage * PF_RATE) : 0;
    esiApplies = gross <= ESI_GROSS_LIMIT;
    esiEmployer = esiApplies ? Math.round(gross * ESI_EMPLOYER_RATE) : 0;
    const next = monthlyCtc - pfEmployer - esiEmployer;
    if (Math.abs(next - gross) < 1) {
      gross = next;
      break;
    }
    gross = next;
  }
  gross = Math.max(0, Math.round(gross));
  basic = Math.round(gross * 0.5);
  pfWage = Math.min(basic, PF_WAGE_CEILING);
  const hra = Math.round(basic * 0.4);
  const specialAllowance = Math.max(0, gross - basic - hra);

  const pfEmployee = pfApplicable ? Math.round(pfWage * PF_RATE) : 0;
  const esiEmployee = esiApplies ? Math.ceil(gross * ESI_EMPLOYEE_RATE) : 0;
  const pt = n(professionalTax);
  const tds = n(tdsMonthly);
  const totalDeductions = pfEmployee + esiEmployee + pt + tds;
  const netTakeHome = Math.max(0, gross - totalDeductions);

  return {
    monthlyCtc,
    monthlyGross: gross,
    basicSalary: basic,
    hra,
    specialAllowance,
    conveyanceAllowance: 0,
    medicalAllowance: 0,
    otherAllowances: 0,
    pfEmployer,
    esiEmployer,
    pfEmployee,
    esiEmployee,
    esiApplies,
    professionalTax: pt,
    tdsMonthly: tds,
    totalDeductions,
    netTakeHome,
  };
};

/** Contract fee: TDS and net payout. */
export const calculateContract = ({ fee, tdsRate }) => {
  const amount = n(fee);
  const rate = Number.isFinite(Number(tdsRate)) ? Number(tdsRate) : 10;
  const tds = Math.round((amount * rate) / 100);
  return { fee: amount, rate, tds, net: Math.max(0, amount - tds) };
};

export const formatInr = (value) =>
  `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
