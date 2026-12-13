import React, { useState, useRef, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import { SAAS_NAME, SAAS_LOGO } from "../../config/brand";
import { Row, Col, Form, InputGroup, Card } from "react-bootstrap";
import {
  FaBuilding,
  FaShieldAlt,
  FaMapMarkerAlt,
  FaSitemap,
  FaCalendarAlt,
  FaCrown,
  FaCheckCircle,
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
  FaChevronDown,
  FaCloudUploadAlt,
  FaUpload,
  FaTrash,
  FaLock,
  FaExclamationTriangle,
  FaBarcode,
  FaQuestionCircle,
  FaTimes,
  FaPlus,
  FaRocket,
  FaCrosshairs,
  FaNetworkWired,
  FaUserCheck,
} from "react-icons/fa";
import {
  createOrganization,
  fetchSystemSetupStatus,
  resolveMediaUrl,
  compressImageFile,
  uploadOrganizationLogo,
  setupHeadOffice as saveHeadOfficeSetup,
  fetchPostalCodesForCity,
  checkOrganizationAvailability,
} from "../../services/organizationService";
import { useDispatch, useSelector } from "react-redux";
import { selectAuthUser, fetchAuth, updateAuthUser } from "../../redux/slices/authSlice";
import { invalidateOrgResource } from "../../redux/slices/organizationSlice";
import { toast } from "../Common/StateToast";
import { useBranch } from "../../context/BranchContext";
import { setAuthToken } from "../../config/api";
import { getCurrentCoordinates } from "../../utils/geolocation";
import {
  searchPlaces,
  reverseGeocode,
  formatPlaceAddress,
  fetchPublicIp,
  stripLeadingStreetNumber,
} from "../../utils/locationLookup";
import "../../Pages/Dashboard/HrOnboarding.css";
import "./OrgSetupHero.css";

const DEFAULT_LOCATION_NAME = "Head Office Workplace";

/** A freshly picked logo is an in-memory data URI; persisted logos are CDN URLs. */
const isLocalLogoValue = (value) =>
  typeof value === "string" && value.trim().startsWith("data:");

const PRIVATE_IP_ERROR =
  "This is a local router/LAN IP (e.g. 192.168.x.x). Enter your public Static IPv4 assigned by your ISP.";

const isPrivateOrReservedIpv4 = (value) => {
  const ip = String(value || "").trim();
  if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
  const parts = ip.split(".").map(Number);
  if (parts.some((part) => part < 0 || part > 255)) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 127) return true;
  if (ip === "0.0.0.0" || a === 0) return true;
  return false;
};

const isValidIp = (value) => {
  const ip = String(value || "").trim();
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    const parts = ip.split(".").map(Number);
    if (!parts.every((part) => part >= 0 && part <= 255)) return false;
    return !isPrivateOrReservedIpv4(ip);
  }
  // Basic IPv6 shape (colon-separated hex groups).
  return /^[0-9a-fA-F:]+$/.test(ip) && ip.includes(":");
};

const isCoordinate = (value, min, max) => {
  if (value === "" || value === undefined || value === null) return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max;
};

const ORG_TYPES = [
  { value: "COMPANY", label: "Private / Public Limited Company" },
  { value: "PUBLIC_LIMITED", label: "Public Limited Company" },
  { value: "LLP", label: "Limited Liability Partnership (LLP)" },
  { value: "PARTNERSHIP", label: "Partnership Firm" },
  { value: "PROPRIETORSHIP", label: "Sole Proprietorship" },
  { value: "TRUST", label: "Trust / Society" },
  { value: "NGO", label: "Non-Profit / NGO (Section 8)" },
  { value: "STARTUP", label: "Startup / Incubated Entity" },
  { value: "GOVERNMENT", label: "Government / PSU" },
  { value: "OTHER", label: "Other Corporate Enterprise" },
];

const FALLBACK_CURRENCY_OPTIONS = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"];

const FALLBACK_TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "UTC",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];

const FINANCIAL_YEAR_OPTIONS = [
  { value: "04-01", label: "April 1st (IN / UK)" },
  { value: "01-01", label: "January 1st (Calendar Year)" },
  { value: "07-01", label: "July 1st (AU)" },
  { value: "10-01", label: "October 1st" },
];

const APRIL_FINANCIAL_YEAR_COUNTRIES = new Set(["IN", "GB", "JP", "ZA", "NZ"]);
const JULY_FINANCIAL_YEAR_COUNTRIES = new Set(["AU"]);

const PRIMARY_TIMEZONE_BY_COUNTRY = {
  IN: "Asia/Kolkata",
  US: "America/New_York",
  GB: "Europe/London",
  AE: "Asia/Dubai",
  SG: "Asia/Singapore",
  AU: "Australia/Sydney",
  CA: "America/Toronto",
  NZ: "Pacific/Auckland",
  JP: "Asia/Tokyo",
  ZA: "Africa/Johannesburg",
  CN: "Asia/Shanghai",
  BR: "America/Sao_Paulo",
  MX: "America/Mexico_City",
  ID: "Asia/Jakarta",
  MY: "Asia/Kuala_Lumpur",
  PH: "Asia/Manila",
  TH: "Asia/Bangkok",
  VN: "Asia/Ho_Chi_Minh",
  PK: "Asia/Karachi",
  BD: "Asia/Dhaka",
  LK: "Asia/Colombo",
  NP: "Asia/Kathmandu",
  SA: "Asia/Riyadh",
  QA: "Asia/Qatar",
  KW: "Asia/Kuwait",
  BH: "Asia/Bahrain",
  OM: "Asia/Muscat",
  TR: "Europe/Istanbul",
  EG: "Africa/Cairo",
  NG: "Africa/Lagos",
  KE: "Africa/Nairobi",
  CH: "Europe/Zurich",
  NO: "Europe/Oslo",
  SE: "Europe/Stockholm",
  DK: "Europe/Copenhagen",
  FI: "Europe/Helsinki",
  IE: "Europe/Dublin",
  PT: "Europe/Lisbon",
  ES: "Europe/Madrid",
  IT: "Europe/Rome",
  FR: "Europe/Paris",
  DE: "Europe/Berlin",
  NL: "Europe/Amsterdam",
  BE: "Europe/Brussels",
  AT: "Europe/Vienna",
  PL: "Europe/Warsaw",
  CZ: "Europe/Prague",
  GR: "Europe/Athens",
  IL: "Asia/Jerusalem",
  KR: "Asia/Seoul",
  HK: "Asia/Hong_Kong",
  TW: "Asia/Taipei",
};

let geoDataPromise = null;

/**
 * country-state-city carries a large global city dataset. Load it lazily so
 * the main application bundle stays small and the data is fetched only when
 * the admin reaches the HQ/localization step.
 */
const loadGeoData = () => {
  if (!geoDataPromise) {
    geoDataPromise = import("country-state-city").then(({ Country, State, City }) => {
      const countries = Country.getAllCountries();
      const countryByName = new Map(
        countries.map((country) => [country.name.trim().toLowerCase(), country])
      );
      const countryOptions = countries
        .map((country) => ({ value: country.name, label: country.name, key: country.isoCode }))
        .sort((left, right) => left.label.localeCompare(right.label));
      const currencyOptions = Array.from(
        new Set(
          FALLBACK_CURRENCY_OPTIONS
            .concat(countries.map((country) => String(country.currency || "").trim()))
            .filter(Boolean)
        )
      ).sort();
      const timezoneOptions = Array.from(
        new Set(
          FALLBACK_TIMEZONE_OPTIONS
            .concat(
              countries.reduce((zones, country) => {
                (country.timezones || []).forEach((timezone) => {
                  if (timezone.zoneName) zones.push(timezone.zoneName);
                });
                return zones;
              }, [])
            )
            .filter(Boolean)
        )
      ).sort();
      return { Country, State, City, countryByName, countryOptions, currencyOptions, timezoneOptions };
    });
  }
  return geoDataPromise;
};

const getCountryByName = (name, countryByName) =>
  countryByName?.get(String(name || "").trim().toLowerCase()) || null;

const getPrimaryTimezoneForCountry = (country) => {
  if (!country) return "Asia/Kolkata";
  const preferred = PRIMARY_TIMEZONE_BY_COUNTRY[country.isoCode];
  if (preferred) return preferred;
  const fallback = (country.timezones || [])
    .map((timezone) => timezone.zoneName)
    .find(Boolean);
  return fallback || "UTC";
};

const getFinancialYearStartForCountry = (country) => {
  if (!country) return "04-01";
  if (APRIL_FINANCIAL_YEAR_COUNTRIES.has(country.isoCode)) return "04-01";
  if (JULY_FINANCIAL_YEAR_COUNTRIES.has(country.isoCode)) return "07-01";
  return "01-01";
};

/**
 * Searchable single-select / combobox used for Country, State, City, and Postal Code.
 * Supports type-to-filter, keyboard navigation, chevron toggle, optional custom input
 * (`allowCustom`), and secondary metadata lines (e.g. area/district for PIN codes).
 */
const SearchableSelect = ({
  value,
  options,
  onChange,
  placeholder,
  isInvalid = false,
  disabled = false,
  loading = false,
  inputId,
  allowCustom = false,
  emptyMessage = "",
  maxVisible = 150,
  inputClassName = "",
}) => {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
  const rootRef = React.useRef(null);
  const inputRef = React.useRef(null);
  const listRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
        setQuery("");
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const normalizedQuery = query.trim().toLowerCase();
  const normalizedValue = String(value || "").trim().toLowerCase();
  const showAll = !normalizedQuery || normalizedQuery === normalizedValue;
  const matchedOptions = showAll
    ? options
    : options
        .filter((option) => {
          const labelMatch = String(option.label || "").toLowerCase().includes(normalizedQuery);
          const metaMatch = option.meta && String(option.meta).toLowerCase().includes(normalizedQuery);
          return labelMatch || metaMatch;
        })
        .sort((left, right) => {
          const rank = (option) => {
            const normalizedLabel = String(option.label || "").toLowerCase();
            if (normalizedLabel === normalizedQuery) return 0;
            if (normalizedLabel.startsWith(normalizedQuery)) return 1;
            if (normalizedLabel.includes(normalizedQuery)) return 2;
            return 3;
          };
          return rank(left) - rank(right) || String(left.label || "").localeCompare(String(right.label || ""));
        });

  const visibleOptions = matchedOptions.slice(0, maxVisible);
  const hasMoreOptions = matchedOptions.length > maxVisible;

  React.useEffect(() => {
    if (!open || !listRef.current) return;
    if (highlightedIndex >= 0) {
      const target = listRef.current.querySelector(`[data-option-index="${highlightedIndex}"]`);
      if (target) target.scrollIntoView({ block: "nearest" });
      return;
    }
    const selectedEl = listRef.current.querySelector('[aria-selected="true"]');
    if (selectedEl) selectedEl.scrollIntoView({ block: "nearest" });
  }, [open, highlightedIndex]);

  const handleSelectOption = (option) => {
    onChange(option.value);
    setOpen(false);
    setQuery("");
    setHighlightedIndex(-1);
  };

  return (
    <div className="org-searchable-select position-relative" ref={rootRef}>
      <Form.Control
        id={inputId}
        ref={inputRef}
        className={`org-searchable-select-input ${inputClassName}`.trim()}
        value={open ? query : value}
        placeholder={placeholder}
        autoComplete="off"
        disabled={disabled}
        isInvalid={isInvalid}
        aria-expanded={open}
        aria-haspopup="listbox"
        onBlur={() => {
          window.setTimeout(() => {
            if (rootRef.current && !rootRef.current.contains(document.activeElement)) {
              setOpen(false);
              setQuery("");
              setHighlightedIndex(-1);
            }
          }, 140);
        }}
        onFocus={() => {
          if (disabled) return;
          setOpen(true);
          setQuery(String(value || ""));
          setHighlightedIndex(-1);
          window.requestAnimationFrame(() => inputRef.current?.select());
        }}
        onClick={() => {
          if (disabled) return;
          if (!open) {
            setOpen(true);
            setQuery(String(value || ""));
            setHighlightedIndex(-1);
          }
        }}
        onChange={(event) => {
          const nextQuery = event.target.value;
          setQuery(nextQuery);
          setOpen(true);
          setHighlightedIndex(0);
          if (allowCustom) {
            onChange(nextQuery);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            setQuery("");
            setHighlightedIndex(-1);
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            if (!open) {
              setOpen(true);
              setQuery(String(value || ""));
              setHighlightedIndex(0);
            } else if (visibleOptions.length > 0) {
              setHighlightedIndex((prev) => (prev + 1) % visibleOptions.length);
            }
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (open && visibleOptions.length > 0) {
              setHighlightedIndex((prev) => (prev <= 0 ? visibleOptions.length - 1 : prev - 1));
            }
          } else if (event.key === "Enter" && open && visibleOptions.length > 0) {
            const chosenIndex =
              highlightedIndex >= 0 && highlightedIndex < visibleOptions.length
                ? highlightedIndex
                : !showAll
                  ? 0
                  : -1;
            if (chosenIndex >= 0) {
              event.preventDefault();
              handleSelectOption(visibleOptions[chosenIndex]);
            }
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Toggle ${placeholder || "options"}`}
        disabled={disabled}
        className={`org-searchable-select-toggle${open ? " is-open" : ""}`}
        onMouseDown={(event) => {
          event.preventDefault();
          if (disabled) return;
          if (open) {
            setOpen(false);
            setQuery("");
            setHighlightedIndex(-1);
          } else {
            setOpen(true);
            setQuery(String(value || ""));
            setHighlightedIndex(-1);
            inputRef.current?.focus();
          }
        }}
      >
        <FaChevronDown size={11} />
      </button>
      {open && (
        <div className="org-place-results" role="listbox" aria-label={placeholder} ref={listRef}>
          {visibleOptions.length === 0 ? (
            <div className="org-place-result-empty">
              {loading ? "Loading options..." : emptyMessage || "No matches found."}
            </div>
          ) : (
            <>
              {visibleOptions.map((option, idx) => {
                const isSelected = String(option.value || "").toLowerCase() === normalizedValue;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    type="button"
                    key={option.key || option.value}
                    data-option-index={idx}
                    role="option"
                    aria-selected={isSelected}
                    className={`org-place-result${isSelected ? " is-selected" : ""}${isHighlighted ? " is-highlighted" : ""}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelectOption(option)}
                  >
                    <span className="org-place-result-body">
                      <span className="org-place-result-title">{option.label}</span>
                      {option.meta && <span className="org-place-result-meta">{option.meta}</span>}
                    </span>
                  </button>
                );
              })}
              {hasMoreOptions && (
                <div className="org-place-result-hint">
                  Showing first {maxVisible} of {matchedOptions.length} — type to filter faster
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

const STEP_LABELS = [
  { num: 1, label: "Entity & Brand", subtitle: "Legal identity, logo and brand essentials", icon: FaBuilding },
  { num: 2, label: "Tax & Compliance", subtitle: "GST, PAN, TAN and statutory registrations", icon: FaShieldAlt },
  { num: 3, label: "HQ & Localization", subtitle: "Head Office address, timezone and locale", icon: FaMapMarkerAlt },
  { num: 4, label: "Org Structure", subtitle: "Departments, designations and teams", icon: FaSitemap },
  { num: 5, label: "Shifts & Policies", subtitle: "Shifts, calendars, holidays and leave types", icon: FaCalendarAlt },
  { num: 6, label: "Owner & Launch", subtitle: "Permanent Owner and final go-live", icon: FaCrown },
];

/**
 * One-click standard templates for Head Office masters. Every master is
 * optional; templates only save time when the Owner wants them.
 */
export const HQ_STANDARD_PRESETS = {
  departments: [
    { name: "Human Resources" },
    { name: "Operations" },
    { name: "Finance" },
  ],
  designations: [
    { name: "Manager" },
    { name: "Executive" },
  ],
  teams: [{ name: "Core Team" }],
  shifts: [{ name: "General Shift", startTime: "09:00", endTime: "18:00" }],
  workCalendars: [{
    name: "Standard 5-Day Week",
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  }],
  holidayCalendars: [{ name: "National Holidays", year: String(new Date().getFullYear()) }],
  leaveTypes: [
    { name: "Casual Leave", category: "CASUAL" },
    { name: "Sick Leave", category: "SICK" },
    { name: "Earned Leave", category: "EARNED" },
  ],
};

export const DEFAULT_LEAVE_ENTITLEMENTS = { "Casual Leave": 12, "Sick Leave": 10, "Earned Leave": 15 };

const MASTER_SECTIONS = [
  {
    key: "departments",
    label: "Departments",
    required: false,
    grid: "two",
    fields: [
      { key: "name", label: "Department Name", placeholder: "e.g. Human Resources" },
    ],
  },
  {
    key: "designations",
    label: "Designations",
    required: false,
    grid: "three",
    fields: [
      { key: "name", label: "Designation Name", placeholder: "e.g. Manager" },
      { key: "departmentCode", label: "Department" },
    ],
  },
  {
    key: "teams",
    label: "Teams",
    required: false,
    grid: "three",
    fields: [
      { key: "name", label: "Team Name", placeholder: "e.g. Operations Team" },
      { key: "departmentCode", label: "Department" },
    ],
  },
  {
    key: "shifts",
    label: "Shifts",
    required: false,
    grid: "four",
    fields: [
      { key: "name", label: "Shift Name", placeholder: "e.g. General Shift" },
      { key: "startTime", label: "Start Time", type: "time" },
      { key: "endTime", label: "End Time", type: "time" },
    ],
  },
  {
    key: "workCalendars",
    label: "Work Calendar",
    required: false,
    grid: "two",
    fields: [
      { key: "name", label: "Calendar Name", placeholder: "e.g. Standard 5-Day Week" },
    ],
  },
  {
    key: "holidayCalendars",
    label: "Holiday Calendar",
    subtitle: "Company-wide closed days (public holidays & festivals). Everyone gets these days off automatically.",
    required: false,
    grid: "three",
    fields: [
      { key: "name", label: "Calendar Name", placeholder: "e.g. 2026 Office Holidays" },
      { key: "year", label: "Year", type: "number", placeholder: String(new Date().getFullYear()) },
    ],
  },
  {
    key: "leaveTypes",
    label: "Leave Types",
    required: false,
    grid: "four",
    fields: [
      { key: "name", label: "Leave Name", placeholder: "e.g. Casual Leave" },
      { key: "category", label: "Category", type: "category" },
      { key: "daysPerYear", label: "Days / Year", type: "days" },
    ],
  },
];

const CURRENT_YEAR = new Date().getFullYear();
const HOLIDAY_YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 1 + i);

const PART_A_KEYS = ["departments", "designations", "teams"];
const PART_B_KEYS = ["shifts", "workCalendars", "holidayCalendars", "leaveTypes"];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEEKDAY_SHORT = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };

const LEAVE_CATEGORIES = ["CASUAL", "SICK", "EARNED", "UNPAID", "MATERNITY", "PATERNITY", "COMPENSATORY", "OTHER"];

const INDIA_NATIONAL_HOLIDAY_TEMPLATE = [
  { monthDay: "01-26", name: "Republic Day", type: "NATIONAL" },
  { monthDay: "03-04", name: "Holi", type: "REGIONAL" },
  { monthDay: "04-03", name: "Good Friday", type: "NATIONAL" },
  { monthDay: "08-15", name: "Independence Day", type: "NATIONAL" },
  { monthDay: "10-02", name: "Gandhi Jayanti", type: "NATIONAL" },
  { monthDay: "11-08", name: "Diwali", type: "REGIONAL" },
  { monthDay: "12-25", name: "Christmas", type: "NATIONAL" },
];

const resolveCalendarYear = (rawYear) => {
  const parsed = Number.parseInt(String(rawYear || "").trim(), 10);
  return Number.isFinite(parsed) && parsed >= 2000 && parsed <= 2100
    ? parsed
    : new Date().getFullYear();
};

const buildIndiaHolidaysForYear = (rawYear) => {
  const yr = resolveCalendarYear(rawYear);
  return INDIA_NATIONAL_HOLIDAY_TEMPLATE.map((item) => ({
    date: `${yr}-${item.monthDay}`,
    name: item.name,
    type: item.type,
  }));
};

const SETUP_HOLIDAY_TYPES = [
  { value: "NATIONAL", label: "National" },
  { value: "REGIONAL", label: "Regional / Festival" },
  { value: "COMPANY_HOLIDAY", label: "Company" },
  { value: "OPTIONAL", label: "Optional" },
];

const createBlankMasterRow = (key) => {
  if (key === "shifts") {
    return { name: "", startTime: "09:00", endTime: "18:00" };
  }
  if (key === "workCalendars") {
    return { name: "", workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] };
  }
  if (key === "holidayCalendars") {
    return { name: "", year: String(new Date().getFullYear()), holidays: [] };
  }
  if (key === "leaveTypes") {
    return { name: "", category: "CASUAL", daysPerYear: 12 };
  }
  if (key === "designations" || key === "teams") {
    return { name: "", departmentCode: "" };
  }
  return { name: "" };
};

const emptyMasters = () => ({
  departments: [],
  designations: [],
  teams: [],
  shifts: [],
  workCalendars: [],
  holidayCalendars: [],
  leaveTypes: [],
  leaveEntitlements: {},
});

// Masters start empty: the Owner can skip them and add them later from the
// dashboard setup checklist. Empty starter rows are never sent.
const createInitialMasters = () => emptyMasters();

const INITIAL_FORM = {
  // Step 1 — Entity & Brand Identity
  organizationName: "",
  organizationCode: "",
  legalName: "",
  displayName: "",
  organizationType: "",
  industry: "",
  website: "",
  email: "",
  phone: "",
  logo: "",

  // Step 5 — editable owner name (single-word names are valid)
  ownerFirstName: "",
  ownerLastName: "",

  // Step 2 — Tax & Regulatory Compliance (exact schema keys)
  registrationNumber: "",
  pan: "",
  tan: "",
  gstin: "",
  incorporationDate: "",
  pfNumber: "",
  esiNumber: "",
  msmeNumber: "",
  lin: "",
  professionalTaxNumber: "",

  // Step 3 — HQ & Localization
  address: "",
  city: "",
  state: "",
  country: "India",
  pincode: "",
  currency: "INR",
  timeZone: "Asia/Kolkata",
  financialYearStart: "04-01",
  locationName: DEFAULT_LOCATION_NAME,
  locationCode: "",
  locationAddress: "",
  latitude: "",
  longitude: "",
  radiusMeters: "200",
  staticIp: "",
  attendanceVerificationMode: "GEOFENCE",

  // Step 4 — Head Office Structure & Policies (blank starter rows — no auto-filled sample data)
  masters: createInitialMasters(),
};

const readStoredForm = () => {
  try {
    const saved = sessionStorage.getItem("org_setup_form");
    if (!saved) return INITIAL_FORM;
    const parsed = JSON.parse(saved);
    const masters = {
      ...emptyMasters(),
      ...(parsed.masters || {}),
    };
    // No starter rows: every master is optional and blank rows are discarded.
    if (!masters.leaveEntitlements || typeof masters.leaveEntitlements !== "object") {
      masters.leaveEntitlements = {};
    }
    return {
      ...INITIAL_FORM,
      ...parsed,
      // Keep a usable default when an older draft saved an empty location name.
      locationName: parsed.locationName || DEFAULT_LOCATION_NAME,
      masters,
    };
  } catch (e) {
    return INITIAL_FORM;
  }
};

export default function OrgSetupWizard({ onOrgCreated, isStandalone = false }) {
  const dispatch = useDispatch();
  const currentUser = useSelector(selectAuthUser);
  const { refreshOrganization, refreshBranches } = useBranch();

  const effectiveUser = currentUser || (() => {
    try {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })();

  const ownerNameParts = (() => {
    const fullName =
      [effectiveUser?.firstName, effectiveUser?.lastName].filter(Boolean).join(" ").trim() ||
      effectiveUser?.name ||
      effectiveUser?.fullName ||
      "";
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    return {
      firstName: effectiveUser?.firstName || parts[0] || "Owner",
      lastName: effectiveUser?.lastName || parts.slice(1).join(" ") || "",
    };
  })();
  const ownerEmail = effectiveUser?.email || "";
  const ownerMobile =
    effectiveUser?.mobileNo || effectiveUser?.phoneNumber || effectiveUser?.phone || "";

  const [stage, setStage] = useState(() => sessionStorage.getItem("org_setup_stage") || "welcome");
  const [currentStep, setCurrentStep] = useState(() => {
    const saved = parseInt(sessionStorage.getItem("org_setup_step") || "1", 10);
    return saved >= 1 && saved <= 6 ? saved : 1;
  });
  const [formData, setFormData] = useState(readStoredForm);
  const [ownerForm, setOwnerForm] = useState(() => ({
    firstName: formData.ownerFirstName || ownerNameParts.firstName,
    lastName:
      formData.ownerLastName !== undefined ? formData.ownerLastName : ownerNameParts.lastName,
  }));
  const [existingOrg, setExistingOrg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const [logoError, setLogoError] = useState("");
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [expandedHolidayCalendars, setExpandedHolidayCalendars] = useState({ 0: true });
  const fileInputRef = useRef(null);
  const logoFileRef = useRef(null);

  // Step 3 — shared, Light-Mode attendance verification / GPS / IP / Manual helpers
  const [locationNotice, setLocationNotice] = useState(null);
  const [locationMode, setLocationMode] = useState(() => {
    const savedMode = String(formData.attendanceVerificationMode || "").trim().toUpperCase();
    if (["NONE", "MANUAL", "STANDARD", "UNRESTRICTED"].includes(savedMode)) return "manual";
    if (savedMode === "STATIC_IP") return "staticIp";
    return "gps";
  });
  const [locating, setLocating] = useState(false);
  const [detectingIp, setDetectingIp] = useState(false);
  const hqStreetRequestRef = useRef(null);
  const [hqStreetSuggestions, setHqStreetSuggestions] = useState([]);
  const [hqStreetSuggestionsOpen, setHqStreetSuggestionsOpen] = useState(false);
  const [hqStreetSearching, setHqStreetSearching] = useState(false);
  const [geoData, setGeoData] = useState(null);
  const [postalCodes, setPostalCodes] = useState([]);
  const [postalCodesLoading, setPostalCodesLoading] = useState(false);

  // All page-level setup feedback uses the global unified StateToast system.
  useEffect(() => {
    if (error) toast.error("Setup could not be completed", error);
  }, [error]);

  useEffect(() => {
    if (successMessage) toast.success("Setup complete", successMessage);
  }, [successMessage]);

  useEffect(() => {
    if (!locationNotice?.message) return;
    const kind = locationNotice.variant === "danger" ? "error" : "success";
    toast[kind]("Location", locationNotice.message);
  }, [locationNotice]);

  useEffect(() => {
    fetchSystemSetupStatus()
      .then((status) => {
        if (status?.organization) setExistingOrg(status.organization);
      })
      .catch((e) => console.warn("Notice checking system setup status:", e.message));
  }, []);

  useEffect(() => {
    if (currentStep !== 3 || geoData) return undefined;
    let active = true;
    loadGeoData()
      .then((data) => {
        if (active) setGeoData(data);
      })
      .catch((error) => console.warn("Country/state/city data could not be loaded:", error));
    return () => {
      active = false;
    };
  }, [currentStep, geoData]);

  useEffect(() => {
    if (stage === "welcome") {
      const previous = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previous;
      };
    }
    document.body.style.overflow = "";
    return undefined;
  }, [stage]);

  const updateField = (field, value) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem("org_setup_form", JSON.stringify(next));
      } catch (e) {
        try {
          const { logo, ...serializable } = next;
          sessionStorage.setItem("org_setup_form", JSON.stringify(serializable));
        } catch (err) {
          /* storage is best-effort */
        }
      }
      return next;
    });
    if (validationErrors[field]) {
      setValidationErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const persistForm = (next) => {
    try {
      sessionStorage.setItem("org_setup_form", JSON.stringify(next));
    } catch (e) {
      try {
        const { logo, ...serializable } = next;
        sessionStorage.setItem("org_setup_form", JSON.stringify(serializable));
      } catch (err) {
        /* best-effort */
      }
    }
    return next;
  };

  const updateFields = (patch) => {
    setFormData((prev) => persistForm({ ...prev, ...patch }));
    setValidationErrors((prev) => {
      if (!Object.keys(patch).some((key) => prev[key])) return prev;
      const next = { ...prev };
      Object.keys(patch).forEach((key) => delete next[key]);
      return next;
    });
  };

  // Country -> State -> City cascading options (official HQ address only).
  const countryOptions = geoData?.countryOptions || [];

  const selectedCountryObj = React.useMemo(
    () => (geoData ? getCountryByName(formData.country, geoData.countryByName) : null),
    [geoData, formData.country]
  );

  const countryIso = React.useMemo(() => {
    if (selectedCountryObj?.isoCode) return selectedCountryObj.isoCode.toLowerCase();
    return String(formData.country || "").trim().toLowerCase() === "india" ? "in" : "";
  }, [selectedCountryObj, formData.country]);

  const countryStates = React.useMemo(() => {
    if (!geoData) return [];
    const country = getCountryByName(formData.country, geoData.countryByName);
    return country ? geoData.State.getStatesOfCountry(country.isoCode) : [];
  }, [geoData, formData.country]);

  const selectedStateObj = React.useMemo(() => {
    if (!countryStates.length) return null;
    const stateLower = String(formData.state || "").trim().toLowerCase();
    return countryStates.find((item) => item.name.trim().toLowerCase() === stateLower) || null;
  }, [countryStates, formData.state]);

  const stateCities = React.useMemo(() => {
    if (!geoData || !selectedCountryObj || !selectedStateObj) return [];
    return geoData.City.getCitiesOfState(selectedCountryObj.isoCode, selectedStateObj.isoCode);
  }, [geoData, selectedCountryObj, selectedStateObj]);

  const stateOptions = React.useMemo(() => {
    const options = countryStates
      .map((state) => ({
        value: state.name,
        label: state.name,
        key: `${state.countryCode}-${state.isoCode}`,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
    const current = String(formData.state || "").trim();
    if (current && !options.some((option) => option.value.toLowerCase() === current.toLowerCase())) {
      options.unshift({ value: current, label: current, key: `current-state-${current}` });
    }
    return options;
  }, [countryStates, formData.state]);

  const cityOptions = React.useMemo(() => {
    const seen = new Set();
    const options = [];
    stateCities.forEach((city) => {
      const name = String(city.name || "").trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return;
      seen.add(key);
      options.push({
        value: name,
        label: name,
        key: `${city.countryCode}-${city.stateCode}-${name}`,
      });
    });
    options.sort((left, right) => left.label.localeCompare(right.label));
    const current = String(formData.city || "").trim();
    if (current && !seen.has(current.toLowerCase())) {
      options.unshift({ value: current, label: current, key: `current-city-${current}` });
    }
    return options;
  }, [stateCities, formData.city]);

  const currencyOptions = React.useMemo(() => {
    const values = new Set(geoData?.currencyOptions || FALLBACK_CURRENCY_OPTIONS);
    if (formData.currency) values.add(formData.currency);
    return Array.from(values).sort();
  }, [geoData, formData.currency]);

  const timezoneOptions = React.useMemo(() => {
    const values = new Set(geoData?.timezoneOptions || FALLBACK_TIMEZONE_OPTIONS);
    if (formData.timeZone) values.add(formData.timeZone);
    return Array.from(values).sort();
  }, [geoData, formData.timeZone]);

  const postalCodeOptions = React.useMemo(() => {
    const seen = new Set();
    const options = [];
    postalCodes.forEach((item) => {
      const code = String(item?.code || "").trim();
      if (!code || seen.has(code)) return;
      seen.add(code);
      const meta = [item.area, item.district].filter(Boolean).join(", ");
      options.push({
        value: code,
        label: code,
        meta,
        key: code,
      });
    });
    const current = String(formData.pincode || "").trim();
    if (current && !seen.has(current)) {
      options.unshift({ value: current, label: current, meta: "Entered code", key: `current-pin-${current}` });
    }
    return options;
  }, [postalCodes, formData.pincode]);

  const handleCountryChange = (countryName) => {
    const country = getCountryByName(countryName, geoData?.countryByName);
    const patch = { country: countryName, state: "", city: "", pincode: "" };
    if (country) {
      patch.currency = country.currency || "INR";
      patch.timeZone = getPrimaryTimezoneForCountry(country);
      patch.financialYearStart = getFinancialYearStartForCountry(country);
    }
    setHqStreetSuggestions([]);
    setPostalCodes([]);
    updateFields(patch);
  };

  const handleStateChange = (stateName) => {
    setHqStreetSuggestions([]);
    setPostalCodes([]);
    updateFields({ state: stateName, city: "", pincode: "" });
  };

  const handleCityChange = (cityName) => {
    setHqStreetSuggestions([]);
    if (String(cityName || "").trim() !== String(formData.city || "").trim()) {
      setPostalCodes([]);
      updateFields({ city: cityName, pincode: "" });
    } else {
      updateFields({ city: cityName });
    }
  };

  // Load available postal / PIN codes whenever State + City are selected in Step 3.
  useEffect(() => {
    if (currentStep !== 3) return undefined;
    const city = String(formData.city || "").trim();
    const state = String(formData.state || "").trim();
    const country = String(formData.country || "").trim();
    if (city.length < 2 || !country) {
      setPostalCodes([]);
      setPostalCodesLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setPostalCodesLoading(true);
    fetchPostalCodesForCity({
      countryIso,
      country,
      state,
      stateCode: selectedStateObj?.isoCode || "",
      city,
      signal: controller.signal,
    })
      .then((list) => {
        if (!controller.signal.aborted) {
          setPostalCodes(Array.isArray(list) ? list : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setPostalCodes([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setPostalCodesLoading(false);
      });

    return () => controller.abort();
  }, [currentStep, countryIso, formData.country, formData.state, formData.city, selectedStateObj?.isoCode]);

  const clearFieldErrors = (keys) => {
    setValidationErrors((prev) => {
      const next = { ...prev };
      keys.forEach((key) => delete next[key]);
      return next;
    });
  };

  const updateOwnerField = (field, value) => {
    setOwnerForm((prev) => ({ ...prev, [field]: value }));
    updateField(field === "firstName" ? "ownerFirstName" : "ownerLastName", value);
  };

  const filterPlacesByCountry = useCallback(
    (places = []) => {
      const selectedCountryLower = String(formData.country || "").trim().toLowerCase();
      return (Array.isArray(places) ? places : []).filter((place) => {
        if (countryIso && place.countryCode) {
          return place.countryCode.toLowerCase() === countryIso;
        }
        if (selectedCountryLower && place.country) {
          return place.country.trim().toLowerCase() === selectedCountryLower;
        }
        return true;
      });
    },
    [countryIso, formData.country]
  );

  // Optional Nominatim suggestions for the official HQ street address.
  // The lookup is scoped by city + state + country (with countrycodes & English) and never requests GPS.
  useEffect(() => {
    if (currentStep !== 3) return undefined;
    const street = String(formData.address || "").trim();
    const city = String(formData.city || "").trim();
    const state = String(formData.state || "").trim();
    const country = String(formData.country || "").trim();
    if (street.length < 3 || !city || !state || !country) {
      setHqStreetSuggestions([]);
      setHqStreetSearching(false);
      return undefined;
    }
    const timer = setTimeout(async () => {
      if (hqStreetRequestRef.current) hqStreetRequestRef.current.abort();
      const controller = new AbortController();
      hqStreetRequestRef.current = controller;
      setHqStreetSearching(true);
      try {
        const searchOpts = {
          signal: controller.signal,
          countryCode: countryIso,
          acceptLanguage: "en",
        };
        let places = filterPlacesByCountry(
          await searchPlaces(`${street}, ${city}, ${state}, ${country}`, searchOpts)
        );
        if (!controller.signal.aborted && places.length === 0) {
          const cleanedStreet = stripLeadingStreetNumber(street);
          if (cleanedStreet && cleanedStreet !== street) {
            places = filterPlacesByCountry(
              await searchPlaces(`${cleanedStreet}, ${city}, ${state}, ${country}`, searchOpts)
            );
          }
        }
        if (!controller.signal.aborted) setHqStreetSuggestions(places);
      } catch (error) {
        if (error?.name !== "AbortError") setHqStreetSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setHqStreetSearching(false);
      }
    }, 600);
    return () => {
      clearTimeout(timer);
      if (hqStreetRequestRef.current) hqStreetRequestRef.current.abort();
    };
  }, [currentStep, formData.address, formData.city, formData.state, formData.country, countryIso, filterPlacesByCountry]);

  const handleSelectLocationMode = (nextMode) => {
    const resolvedVerificationMode =
      nextMode === "manual" ? "NONE" : nextMode === "staticIp" ? "STATIC_IP" : "GEOFENCE";
    setLocationMode(nextMode);
    setLocationNotice(null);
    updateFields({ attendanceVerificationMode: resolvedVerificationMode });
    clearFieldErrors(["locationName", "locationCode", "latitude", "longitude", "radiusMeters", "staticIp"]);
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setLocationNotice(null);
    try {
      const { latitude, longitude } = await getCurrentCoordinates({ purpose: "fill your Head Office location" });
      const lat = Number(Number(latitude).toFixed(6));
      const lng = Number(Number(longitude).toFixed(6));

      // Best-effort reverse geocoding in English populates ONLY attendance/geofence
      // fields. It must never overwrite the official HQ postal address above.
      let place = null;
      try {
        place = await reverseGeocode(lat, lng, { acceptLanguage: "en" });
      } catch (e) {
        /* coordinates are still usable */
      }
      const addressLine = place ? formatPlaceAddress(place) || place.displayName || "" : "";
      const fallbackCoordLabel = `GPS Coordinates Captured (${lat}, ${lng})`;

      setFormData((prev) => {
        const next = {
          ...prev,
          latitude: lat,
          longitude: lng,
          staticIp: "",
          attendanceVerificationMode: "GEOFENCE",
          locationAddress: addressLine || fallbackCoordLabel,
          workplaceAddress: addressLine || fallbackCoordLabel,
          ...(place
            ? {
                locationName: place.name || prev.locationName || DEFAULT_LOCATION_NAME,
              }
            : {}),
        };
        return persistForm(next);
      });

      clearFieldErrors(["locationName", "locationCode", "latitude", "longitude", "radiusMeters", "staticIp"]);
      setLocationNotice({
        variant: "success",
        message: addressLine
          ? `Current location captured: ${addressLine}`
          : `Current location captured (${lat}, ${lng}).`,
      });
    } catch (err) {
      setLocationNotice({
        variant: "danger",
        message: err.message || "Unable to capture your current location. Enter coordinates manually.",
      });
    } finally {
      setLocating(false);
    }
  };

  const handleUseCurrentIp = async () => {
    setDetectingIp(true);
    setLocationNotice(null);
    try {
      const ip = await fetchPublicIp();
      setFormData((prev) => persistForm({ ...prev, staticIp: ip, latitude: "", longitude: "" }));
      clearFieldErrors(["staticIp", "latitude", "longitude", "radiusMeters"]);
      toast.warning(
        "Verify this is your office Static IP",
        "Detected IP will change on router restart if you are on standard broadband, hotspot, or VPN."
      );
    } catch (err) {
      setLocationNotice({ variant: "danger", message: err.message || "Unable to detect your public IP. Enter it manually." });
    } finally {
      setDetectingIp(false);
    }
  };

  const setStagePersisted = (next) => {
    setStage(next);
    sessionStorage.setItem("org_setup_stage", next);
  };

  const setStepPersisted = (next) => {
    const step = Math.max(1, Math.min(6, next));
    setCurrentStep(step);
    sessionStorage.setItem("org_setup_step", String(step));
  };

  const updateMasterRow = (key, index, field, value) => {
    setFormData((prev) => {
      const rows = (prev.masters[key] || []).map((row, i) =>
        i === index ? { ...row, [field]: value } : row
      );
      const nextMasters = { ...prev.masters, [key]: rows };
      if (key === "leaveTypes" && field === "name") {
        const currentRow = rows[index] || {};
        const previousName = String(prev.masters.leaveTypes?.[index]?.name || "").trim();
        const entitlements = { ...(prev.masters.leaveEntitlements || {}) };
        if (previousName && entitlements[previousName] !== undefined) {
          delete entitlements[previousName];
        }
        if (String(value || "").trim()) {
          entitlements[String(value).trim()] = Number(currentRow.daysPerYear ?? 12);
        }
        nextMasters.leaveEntitlements = entitlements;
      }
      return persistForm({ ...prev, masters: nextMasters });
    });
    if (validationErrors[key]) clearFieldErrors([key]);
  };

  const addMasterRow = (key) => {
    const blankRow = createBlankMasterRow(key);
    let addedIndex = 0;
    setFormData((prev) => {
      const currentRows = prev.masters[key] || [];
      addedIndex = currentRows.length;
      const rows = [...currentRows, blankRow];
      return persistForm({ ...prev, masters: { ...prev.masters, [key]: rows } });
    });
    if (key === "holidayCalendars") {
      setExpandedHolidayCalendars((prev) => ({ ...prev, [addedIndex]: true }));
    }
    if (validationErrors[key]) clearFieldErrors([key]);
  };

  const removeMasterRow = (key, index) => {
    setFormData((prev) => {
      const rows = (prev.masters[key] || []).filter((_, i) => i !== index);
      return persistForm({ ...prev, masters: { ...prev.masters, [key]: rows } });
    });
    if (key === "holidayCalendars") {
      setExpandedHolidayCalendars((prev) => {
        const next = {};
        Object.entries(prev).forEach(([k, v]) => {
          const num = Number(k);
          if (num < index) next[num] = v;
          else if (num > index) next[num - 1] = v;
        });
        return next;
      });
    }
  };

  const toggleWorkingDay = (index, day) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.masters.workCalendars?.[index]?.workingDays)
        ? prev.masters.workCalendars[index].workingDays
        : [];
      const nextDays = current.includes(day)
        ? current.filter((item) => item !== day)
        : WEEKDAYS.filter((item) => current.includes(item) || item === day);
      const rows = (prev.masters.workCalendars || []).map((row, i) =>
        i === index ? { ...row, workingDays: nextDays } : row
      );
      return persistForm({ ...prev, masters: { ...prev.masters, workCalendars: rows } });
    });
  };

  const updateLeaveEntitlement = (index, name, value) => {
    const numericVal = value === "" ? "" : Number(value);
    const key = String(name || "").trim();
    setFormData((prev) => {
      const rows = (prev.masters.leaveTypes || []).map((row, i) =>
        i === index ? { ...row, daysPerYear: numericVal } : row
      );
      const entitlements = { ...(prev.masters.leaveEntitlements || {}) };
      if (key) entitlements[key] = numericVal;
      return persistForm({
        ...prev,
        masters: {
          ...prev.masters,
          leaveTypes: rows,
          leaveEntitlements: entitlements,
        },
      });
    });
  };

  const addHolidayDateRow = (calIndex) => {
    setFormData((prev) => {
      const rows = (prev.masters.holidayCalendars || []).map((row, i) => {
        if (i !== calIndex) return row;
        const yearStr = String(row.year || new Date().getFullYear());
        const existingHolidays = Array.isArray(row.holidays) ? row.holidays : [];
        return {
          ...row,
          holidays: [...existingHolidays, { date: `${yearStr}-01-01`, name: "", type: "NATIONAL" }],
        };
      });
      return persistForm({ ...prev, masters: { ...prev.masters, holidayCalendars: rows } });
    });
  };

  const updateHolidayDateRow = (calIndex, holidayIndex, field, value) => {
    setFormData((prev) => {
      const rows = (prev.masters.holidayCalendars || []).map((row, i) => {
        if (i !== calIndex) return row;
        const nextHolidays = (row.holidays || []).map((h, hIdx) =>
          hIdx === holidayIndex ? { ...h, [field]: value } : h
        );
        return { ...row, holidays: nextHolidays };
      });
      return persistForm({ ...prev, masters: { ...prev.masters, holidayCalendars: rows } });
    });
  };

  const removeHolidayDateRow = (calIndex, holidayIndex) => {
    setFormData((prev) => {
      const rows = (prev.masters.holidayCalendars || []).map((row, i) => {
        if (i !== calIndex) return row;
        return {
          ...row,
          holidays: (row.holidays || []).filter((_, hIdx) => hIdx !== holidayIndex),
        };
      });
      return persistForm({ ...prev, masters: { ...prev.masters, holidayCalendars: rows } });
    });
  };

  const applyIndiaNationalHolidays = (calIndex) => {
    let appliedYear = new Date().getFullYear();
    setFormData((prev) => {
      const rows = (prev.masters.holidayCalendars || []).map((row, i) => {
        if (i !== calIndex) return row;
        appliedYear = resolveCalendarYear(row.year);
        const presets = buildIndiaHolidaysForYear(appliedYear);
        const existing = Array.isArray(row.holidays) ? row.holidays : [];
        const existingDates = new Set(existing.map((h) => h.date));
        const merged = [
          ...existing.filter((h) => h.date || h.name),
          ...presets.filter((h) => !existingDates.has(h.date)).map((h) => ({ ...h })),
        ].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
        return {
          ...row,
          year: String(row.year || appliedYear),
          holidays: merged,
        };
      });
      return persistForm({ ...prev, masters: { ...prev.masters, holidayCalendars: rows } });
    });
    toast.success(`India ${appliedYear} National Holidays added. You can edit or remove any row before saving.`);
  };

  const syncHolidayDatesToYear = (calIndex, targetYear) => {
    const yr = resolveCalendarYear(targetYear);
    setFormData((prev) => {
      const rows = (prev.masters.holidayCalendars || []).map((row, i) => {
        if (i !== calIndex) return row;
        const nextHolidays = (row.holidays || []).map((h) => {
          const dStr = String(h?.date || "").trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(dStr)) {
            return { ...h, date: `${yr}-${dStr.slice(5)}` };
          }
          return h;
        });
        return { ...row, year: String(yr), holidays: nextHolidays };
      });
      return persistForm({ ...prev, masters: { ...prev.masters, holidayCalendars: rows } });
    });
    toast.success(`Holiday dates updated to ${yr}.`);
  };

  const handleLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo image size must be less than 5MB");
      return;
    }
    logoFileRef.current = file;
    setLogoError("");
    try {
      updateField("logo", await compressImageFile(file));
    } catch (err) {
      const reader = new FileReader();
      reader.onloadend = () => updateField("logo", reader.result);
      reader.readAsDataURL(file);
    }
  };

  const getStepValidationErrors = (step) => {
    const errs = {};
    if (step === 1) {
      for (const [key, label] of [
        ["organizationName", "Organization Name"],
        ["organizationCode", "Organization Code"],
        ["legalName", "Legal Registered Name"],
        ["displayName", "Brand / Display Title"],
        ["organizationType", "Organization Type"],
        ["industry", "Industry Sector"],
        ["email", "Corporate Email"],
        ["phone", "Contact Phone"],
      ]) {
        if (!String(formData[key] || "").trim()) errs[key] = `${label} is required.`;
      }
      const cleanEmail = String(formData.email || "").trim();
      if (cleanEmail && (cleanEmail.includes("..") || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail))) {
        errs.email = "Please enter a valid corporate email (e.g. contact@company.com).";
      }
      const cleanPhone = String(formData.phone || "").trim();
      const phoneDigits = cleanPhone.replace(/\D/g, "");
      if (
        cleanPhone &&
        (!/^\+?[\d\s()-]+$/.test(cleanPhone) ||
          phoneDigits.length < 10 ||
          phoneDigits.length > 15 ||
          /^(\d)\1{9,}$/.test(phoneDigits))
      ) {
        errs.phone = "Please enter a valid 10-digit contact phone (e.g. +91 9876543210).";
      }
    }

    if (step === 2) {
      // Only PAN and Incorporation Date are mandatory; the other 8 fields are optional
      // but will be validated for format when non-empty.
      const cleanPan = String(formData.pan || "").trim().toUpperCase();
      if (!cleanPan) {
        errs.pan = "PAN is required.";
      } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
        errs.pan = "PAN must be 10 characters: 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F).";
      }

      const cleanIncDate = String(formData.incorporationDate || "").trim();
      if (!cleanIncDate) {
        errs.incorporationDate = "Incorporation Date is required.";
      } else {
        const parsedDate = new Date(cleanIncDate);
        if (Number.isNaN(parsedDate.getTime())) {
          errs.incorporationDate = "Please enter a valid Incorporation Date.";
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(cleanIncDate)) {
          const [year, month, day] = cleanIncDate.split("-").map(Number);
          const utcCheck = new Date(Date.UTC(year, month - 1, day));
          const validCalendarDate =
            utcCheck.getUTCFullYear() === year &&
            utcCheck.getUTCMonth() === month - 1 &&
            utcCheck.getUTCDate() === day;
          const now = new Date();
          const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          if (!validCalendarDate) {
            errs.incorporationDate = "Please enter a valid Incorporation Date.";
          } else if (cleanIncDate > localToday) {
            errs.incorporationDate = "Incorporation Date cannot be in the future.";
          }
        } else if (parsedDate > new Date()) {
          errs.incorporationDate = "Incorporation Date cannot be in the future.";
        }
      }

      // Optional field format validation (only when non-empty)
      const cleanCin = String(formData.registrationNumber || "").trim().toUpperCase();
      if (
        cleanCin &&
        !/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(cleanCin) &&
        !/^[A-Z]{3}-[0-9]{4}$/.test(cleanCin)
      ) {
        errs.registrationNumber =
          "CIN must be a valid 21-character CIN or 8-character LLPIN (e.g. U74140MH2015PTC123456 or AAA-1234).";
      }
      const cleanTan = String(formData.tan || "").trim().toUpperCase();
      if (cleanTan && !/^[A-Z]{4}[0-9]{5}[A-Z]$/.test(cleanTan)) {
        errs.tan = "TAN must match format: 4 uppercase letters + 5 digits + 1 letter (e.g. DELH12345A).";
      }
      const cleanGstin = String(formData.gstin || "").trim().toUpperCase();
      if (cleanGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(cleanGstin)) {
        errs.gstin = "GSTIN must match format: 2 digits + 5 uppercase letters + 4 digits + 1 uppercase/number + Z + 1 alphanumeric (e.g. 07ABCDE1234F1Z5).";
      }
      const cleanPf = String(formData.pfNumber || "").trim().toUpperCase();
      if (cleanPf && !/^[A-Z0-9\s]+$/.test(cleanPf)) {
        errs.pfNumber = "EPFO / PF must be alphanumeric.";
      }
      const cleanEsi = String(formData.esiNumber || "").trim().toUpperCase();
      if (cleanEsi && !/^[A-Z0-9\s]+$/.test(cleanEsi)) {
        errs.esiNumber = "ESIC must be alphanumeric.";
      }
      const cleanMsme = String(formData.msmeNumber || "").trim().toUpperCase();
      if (cleanMsme && !/^(UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}|[A-Z0-9\s]+)$/.test(cleanMsme)) {
        errs.msmeNumber = "MSME / Udyam must match format: UDYAM-AA-99-9999999 or alphanumeric.";
      }
      const cleanLin = String(formData.lin || "").trim().toUpperCase();
      if (cleanLin && !/^[A-Z0-9]{10,}$/.test(cleanLin)) {
        errs.lin = "LIN must be alphanumeric and at least 10 characters.";
      }
      const cleanPt = String(formData.professionalTaxNumber || "").trim().toUpperCase();
      if (cleanPt && !/^[A-Z0-9\s]+$/.test(cleanPt)) {
        errs.professionalTaxNumber = "Professional Tax No. must be alphanumeric.";
      }
    }

    if (step === 3) {
      for (const [key, label] of [
        ["address", "HQ Street Address"],
        ["city", "City"],
        ["state", "State"],
        ["country", "Country"],
        ["pincode", "Postal Code"],
        ["currency", "Currency"],
        ["timeZone", "Time Zone"],
        ["financialYearStart", "Financial Year Start"],
      ]) {
        if (!String(formData[key] || "").trim()) errs[key] = `${label} is required.`;
      }

      if (locationMode === "manual") {
        return errs;
      }

      if (!String(formData.locationName || "").trim()) {
        errs.locationName = "HQ Workplace Location name is required.";
      }

      if (locationMode === "gps") {
        const latValid = isCoordinate(formData.latitude, -90, 90);
        const lngValid = isCoordinate(formData.longitude, -180, 180);
        const radius = formData.radiusMeters === "" ? 200 : Number(formData.radiusMeters);
        const hasRadius = Number.isFinite(radius) && radius >= 10;

        if (!latValid) {
          errs.latitude =
            formData.latitude === "" || formData.latitude === undefined || formData.latitude === null
              ? "Click 'Use Current Location' (or enter Latitude & Longitude in Advanced) to capture office coordinates."
              : "Latitude must be a number between -90 and 90.";
        }
        if (!lngValid) {
          errs.longitude =
            formData.longitude === "" || formData.longitude === undefined || formData.longitude === null
              ? "Longitude is required for GPS geofence attendance."
              : "Longitude must be a number between -180 and 180.";
        }
        if (latValid && lngValid && !hasRadius) {
          errs.radiusMeters = "Radius must be at least 10 metres.";
        }
      } else if (locationMode === "staticIp") {
        const trimmedStaticIp = String(formData.staticIp || "").trim();
        const isPrivateIp = isPrivateOrReservedIpv4(trimmedStaticIp);
        const hasStaticIp = isValidIp(trimmedStaticIp);
        if (!trimmedStaticIp) {
          errs.staticIp = "Enter a valid public Static IPv4 address for Static IP mode.";
        } else if (isPrivateIp) {
          errs.staticIp = PRIVATE_IP_ERROR;
        } else if (!hasStaticIp) {
          errs.staticIp = "Enter a valid public IPv4 or IPv6 address.";
        }
      }
    }

    if (step === 4) {
      for (const section of MASTER_SECTIONS.filter((s) => PART_A_KEYS.includes(s.key))) {
        // Every master is optional. Rows without a name are treated as empty
        // starter rows and ignored by both the UI and the backend.
        const rows = (formData.masters[section.key] || []).filter((row) =>
          String(row.name || "").trim()
        );
        if (rows.some((row) => !String(row.name || "").trim())) {
          errs[section.key] = `Every ${section.label.toLowerCase()} entry needs a name.`;
        }
      }
    }

    if (step === 5) {
      for (const section of MASTER_SECTIONS.filter((s) => PART_B_KEYS.includes(s.key))) {
        const rows = (formData.masters[section.key] || []).filter((row) =>
          String(row.name || "").trim()
        );
        if (rows.some((row) => !String(row.name || "").trim())) {
          errs[section.key] = `Every ${section.label.toLowerCase()} entry needs a name.`;
        } else if (
          section.key === "holidayCalendars" &&
          rows.some((row) => {
            const yr = Number.parseInt(String(row.year || "").trim(), 10);
            return !Number.isFinite(yr) || yr < 2000 || yr > 2100;
          })
        ) {
          errs[section.key] = "Please select a valid 4-digit year for every holiday calendar.";
        }
      }
    }

    if (step === 6) {
      if (!String(ownerForm.firstName || "").trim()) {
        errs.ownerFirstName = "First Name is required.";
      }
    }

    return errs;
  };

  const notifyValidationErrors = (step, errs) => {
    const messages = Object.values(errs).filter(Boolean);
    if (messages.length === 0) return;
    const stepTitles = [
      "",
      "Entity & Brand Identity",
      "Tax & Compliance",
      "HQ & Localization",
      "Organization Structure",
      "Shifts, Calendars & Leave Policies",
      "Owner Confirmation",
    ];
    const summary =
      messages.slice(0, 2).join(" ") +
      (messages.length > 2 ? ` (+${messages.length - 2} more)` : "");
    toast.error(`Please fix required fields in ${stepTitles[step] || "this step"}`, summary, {
      id: "org-setup-step-validation",
    });
  };

  const handleNext = async () => {
    if (loading || checkingAvailability) return;
    const errs = getStepValidationErrors(currentStep);
    setValidationErrors(errs);
    setError("");
    if (Object.keys(errs).length > 0) {
      notifyValidationErrors(currentStep, errs);
      return;
    }

    if (currentStep === 1) {
      setCheckingAvailability(true);
      try {
        const cleanName = formData.organizationName.trim();
        const cleanCode = formData.organizationCode.trim().toUpperCase().replace(/\s+/g, "_");
        const availability = await checkOrganizationAvailability({
          organizationName: cleanName,
          organizationCode: cleanCode,
        });
        if (availability && availability.available === false) {
          const availErrs = {};
          if (availability.nameTaken) {
            availErrs.organizationName =
              availability.errors?.organizationName ||
              `Organization name '${cleanName}' is already taken.`;
          }
          if (availability.codeTaken) {
            availErrs.organizationCode =
              availability.errors?.organizationCode ||
              `Organization code '${cleanCode}' is already taken.`;
          }
          if (Object.keys(availErrs).length === 0) {
            availErrs.organizationName =
              availability.message || "Organization name or code is already taken.";
          }
          setValidationErrors((prev) => ({ ...prev, ...availErrs }));
          toast.error(
            "Organization name or code unavailable",
            availability.message || "Please choose another organization name or code.",
            { id: "org-setup-step-validation" }
          );
          return;
        }
      } finally {
        setCheckingAvailability(false);
      }
    }

    setStepPersisted(currentStep + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePrev = () => {
    if (currentStep === 1) {
      setStagePersisted("welcome");
    } else {
      setError("");
      setStepPersisted(currentStep - 1);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getResolvedAttendanceMode = () => {
    if (locationMode === "manual") return "NONE";
    if (locationMode === "staticIp") return "STATIC_IP";
    return "GEOFENCE";
  };

  const buildOrganizationPayload = () => {
    const resolvedAttendanceMode = getResolvedAttendanceMode();
    return {
      organizationName: formData.organizationName.trim(),
      organizationCode: formData.organizationCode.trim().toUpperCase().replace(/\s+/g, "_"),
      legalName: formData.legalName.trim(),
      displayName: formData.displayName.trim(),
      organizationType: formData.organizationType || "COMPANY",
      industry: formData.industry.trim(),
      website: formData.website?.trim() || "",
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      logo: formData.logo?.trim() || "",
      registrationNumber: formData.registrationNumber.trim(),
      pan: formData.pan.trim().toUpperCase(),
      tan: formData.tan.trim().toUpperCase(),
      gstin: formData.gstin.trim().toUpperCase(),
      incorporationDate: formData.incorporationDate || null,
      pfNumber: formData.pfNumber.trim().toUpperCase(),
      esiNumber: formData.esiNumber.trim().toUpperCase(),
      msmeNumber: formData.msmeNumber.trim().toUpperCase(),
      lin: formData.lin.trim().toUpperCase(),
      professionalTaxNumber: formData.professionalTaxNumber.trim().toUpperCase(),
      address: formData.address.trim(),
      city: formData.city.trim(),
      state: formData.state.trim(),
      country: formData.country.trim() || "India",
      pincode: formData.pincode.trim(),
      currency: formData.currency || "INR",
      timeZone: formData.timeZone || "Asia/Kolkata",
      financialYearStart: formData.financialYearStart || "04-01",
      attendanceMode: resolvedAttendanceMode,
      attendanceVerificationMode: resolvedAttendanceMode,
      ...(resolvedAttendanceMode === "STATIC_IP" && formData.staticIp?.trim()
        ? { staticIp: formData.staticIp.trim() }
        : {}),
      // Creator identity from Step 5 editable fields — no password is sent.
      firstName: String(ownerForm.firstName || "").trim() || ownerNameParts.firstName,
      lastName: String(ownerForm.lastName || "").trim(),
      ownerFirstName: String(ownerForm.firstName || "").trim() || ownerNameParts.firstName,
      ownerLastName: String(ownerForm.lastName || "").trim(),
      ownerEmail: ownerEmail.toLowerCase(),
      ownerMobileNo: ownerMobile,
      skipDefaultMasters: true,
      shifts: formData.masters.shifts,
      workCalendars: formData.masters.workCalendars,
    };
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    for (let step = 1; step <= 6; step += 1) {
      const stepErrs = getStepValidationErrors(step);
      if (Object.keys(stepErrs).length > 0) {
        setValidationErrors(stepErrs);
        setError("");
        notifyValidationErrors(step, stepErrs);
        setStepPersisted(step);
        return;
      }
    }

    try {
      setLoading(true);
      setError("");
      let orgResult = existingOrg;
      let orgId = existingOrg?._id || existingOrg?.id;
      let result = null;

      if (!orgId) {
        const orgPayload = buildOrganizationPayload();
        let requestPayload = orgPayload;
        if (logoFileRef.current instanceof File) {
          const fd = new FormData();
          fd.append("logo", logoFileRef.current);
          Object.entries(orgPayload).forEach(([k, v]) => {
            if (k === "logo" || v === undefined || v === null) return;
            fd.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
          });
          requestPayload = fd;
        }
        result = await createOrganization(requestPayload);
        orgResult = result?.organization || result?.data?.organization || result?.data || result;
        orgId = orgResult?._id || orgResult?.id;
        setExistingOrg(orgResult);
        dispatch(invalidateOrgResource("profile"));
      }
      if (!orgId) {
        orgId = localStorage.getItem("organizationId") || localStorage.getItem("tenantId");
      }
      if (!orgId) throw new Error("Organization could not be created. Please try again.");

      localStorage.setItem("organizationId", orgId);
      localStorage.setItem("tenantId", orgId);

      const newToken = result?.token || result?.data?.token;
      if (newToken) setAuthToken(newToken);

      // Ensure logo persists onto Organization and syncs into Redux auth state immediately.
      let finalSavedLogo =
        orgResult?.logo || orgResult?.logoUrl || result?.data?.organization?.logo || "";
      if (
        (!finalSavedLogo || isLocalLogoValue(finalSavedLogo)) &&
        (logoFileRef.current || isLocalLogoValue(formData.logo))
      ) {
        try {
          const uploadedLogoUrl = await uploadOrganizationLogo(
            logoFileRef.current || formData.logo,
            orgId
          );
          if (uploadedLogoUrl) {
            finalSavedLogo = uploadedLogoUrl;
            setFormData((prev) => ({ ...prev, logo: uploadedLogoUrl }));
          }
        } catch (logoErr) {
          console.warn("Organization setup logo follow-up upload failed:", logoErr?.message || logoErr);
        }
      } else if (finalSavedLogo && !isLocalLogoValue(finalSavedLogo)) {
        setFormData((prev) => ({ ...prev, logo: finalSavedLogo }));
      }

      if (finalSavedLogo) {
        dispatch(
          updateAuthUser({
            organizationLogo: finalSavedLogo,
            organizationName:
              orgResult?.displayName ||
              orgResult?.organizationName ||
              formData.displayName ||
              formData.organizationName,
          })
        );
      }

      // Optional HQ masters — saved under the organization's Head Office branch.
      const resolvedAttendanceMode = getResolvedAttendanceMode();
      const computedEntitlements = { ...(formData.masters.leaveEntitlements || {}) };
      (formData.masters.leaveTypes || []).forEach((row) => {
        const name = String(row?.name || "").trim();
        if (name && row?.daysPerYear !== undefined && row?.daysPerYear !== "") {
          computedEntitlements[name] = Number(row.daysPerYear);
        }
      });
      // A workplace location is meaningful only when attendance verification is
      // active. Manual/standard attendance skips the location master entirely.
      const shouldSendLocation = locationMode !== "manual";
      const locationPayload = shouldSendLocation
        ? {
            locationName: formData.locationName.trim() || DEFAULT_LOCATION_NAME,
            locationCode: formData.locationCode.trim().toUpperCase(),
            locationAddress: formData.workplaceAddress?.trim() || formData.locationAddress?.trim() || formData.address.trim(),
            address: formData.workplaceAddress?.trim() || formData.locationAddress?.trim() || formData.address.trim(),
            city: formData.city.trim(),
            state: formData.state.trim(),
            country: formData.country.trim(),
            pincode: formData.pincode.trim(),
            latitude:
              resolvedAttendanceMode === "GEOFENCE" && formData.latitude !== ""
                ? Number(formData.latitude)
                : undefined,
            longitude:
              resolvedAttendanceMode === "GEOFENCE" && formData.longitude !== ""
                ? Number(formData.longitude)
                : undefined,
            radiusMeters: Number(formData.radiusMeters || 200),
            staticIp: resolvedAttendanceMode === "STATIC_IP" ? formData.staticIp?.trim() || "" : "",
            verificationMode: resolvedAttendanceMode,
            timeZone: formData.timeZone,
          }
        : null;
      await saveHeadOfficeSetup({
        organizationId: orgId,
        headOfficeBranchId:
          result?.data?.defaultBranch?._id ||
          result?.data?.defaultBranch?.id ||
          orgResult?.defaultBranch?._id ||
          undefined,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        country: formData.country.trim(),
        pincode: formData.pincode.trim(),
        currency: formData.currency,
        timeZone: formData.timeZone,
        financialYearStart: formData.financialYearStart,
        attendanceMode: resolvedAttendanceMode,
        attendanceVerificationMode: resolvedAttendanceMode,
        ...(locationPayload ? { location: locationPayload } : {}),
        ...formData.masters,
        leaveEntitlements: computedEntitlements,
      });

      // Re-fetch authoritative auth context: nextAction must now be OPEN_DASHBOARD.
      await dispatch(fetchAuth({ force: true }));
      try {
        sessionStorage.removeItem("org_setup_stage");
        sessionStorage.removeItem("org_setup_step");
        sessionStorage.removeItem("org_setup_form");
      } catch (e) { /* best-effort */ }

      if (refreshOrganization) await refreshOrganization();
      if (refreshBranches) await refreshBranches();

      setSuccessMessage("Setup complete! Opening your HRMS dashboard...");
      setTimeout(() => {
        if (onOrgCreated) onOrgCreated(orgResult);
        window.location.href = "/dashboard";
      }, 900);
    } catch (err) {
      console.error("Error completing organization setup:", err);
      const step2Fields = [
        "registrationNumber",
        "pan",
        "tan",
        "gstin",
        "incorporationDate",
        "pfNumber",
        "esiNumber",
        "msmeNumber",
        "lin",
        "professionalTaxNumber",
      ];
      const backendErrors =
        err?.data?.errors && typeof err.data.errors === "object" ? err.data.errors : null;
      const backendMessage =
        err?.data?.message || err?.message || "Failed to complete organization setup.";
      const detailMessages = backendErrors
        ? Object.values(backendErrors).filter(Boolean).join(" ")
        : "";
      const fullErrorMessage =
        detailMessages && !backendMessage.includes(detailMessages)
          ? `${backendMessage}: ${detailMessages}`
          : backendMessage;

      const step1Fields = ["organizationName", "organizationCode", "email"];
      const hasStep1FieldErrors =
        err?.data?.nameTaken ||
        err?.data?.codeTaken ||
        err?.data?.emailTaken ||
        (backendErrors && Object.keys(backendErrors).some((key) => step1Fields.includes(key)));
      const hasStep2FieldErrors =
        backendErrors && Object.keys(backendErrors).some((key) => step2Fields.includes(key));
      const mentionsStatutory =
        /statutory|compliance|\bpan\b|\btan\b|\bgstin\b|\bcin\b|incorporation\s*date|\bepfo\b|\besic\b|\bmsme\b|\budyam\b|\blin\b|professional\s*tax/i.test(
          fullErrorMessage
        );

      const step1FallbackErrs = {};
      if (err?.data?.nameTaken && !backendErrors?.organizationName) {
        step1FallbackErrs.organizationName = backendMessage;
      }
      if (err?.data?.codeTaken && !backendErrors?.organizationCode) {
        step1FallbackErrs.organizationCode = backendMessage;
      }
      if (err?.data?.emailTaken && !backendErrors?.email) {
        step1FallbackErrs.email = backendMessage;
      }
      if (backendErrors || Object.keys(step1FallbackErrs).length > 0) {
        setValidationErrors((prev) => ({ ...prev, ...(backendErrors || {}), ...step1FallbackErrs }));
      }
      if (hasStep1FieldErrors) {
        setStepPersisted(1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (hasStep2FieldErrors || mentionsStatutory) {
        setStepPersisted(2);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setError(fullErrorMessage);
    } finally {
      setLoading(false);
    }
  };

  /** One master section: single header row, aligned inputs, explicit status. */
  const renderMasterSection = (key) => {
    const section = MASTER_SECTIONS.find((item) => item.key === key);
    if (!section) return null;
    const rows = formData.masters[key] || [];
    const filledRows = rows.filter((row) => String(row.name || "").trim());
    const complete = filledRows.length > 0;
    const statusText = complete ? `${filledRows.length} ready` : "Optional";
    const hasSectionError = Boolean(validationErrors[key]);
    const departments = formData.masters.departments || [];

    return (
      <div className={`org-master-section${hasSectionError ? " has-error" : ""}`} key={key}>
        <div className="org-master-section-header">
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <span className="fw-bold text-dark small">{section.label}</span>
              <span className="text-muted extra-small">(optional — code generated automatically)</span>
            </div>
            {section.subtitle && (
              <div className="text-muted extra-small mt-1">{section.subtitle}</div>
            )}
          </div>
          <span className={`org-master-status ${complete ? "is-complete" : "is-optional"}`}>
            {statusText}
          </span>
        </div>

        {hasSectionError && (
          <div className="text-danger small mb-2 d-flex align-items-center gap-1" role="alert">
            <FaExclamationTriangle size={11} /> {validationErrors[key]}
          </div>
        )}

        {key !== "holidayCalendars" && rows.length > 0 && (
          <div className={`org-master-grid org-master-grid--${section.grid} org-master-head`}>
            {section.fields.map((field) => <span key={field.key}>{field.label}</span>)}
            <span>Action</span>
          </div>
        )}

        {rows.length === 0 && (
          <div className="org-master-empty">No {section.label.toLowerCase()} added yet — click Add below if needed.</div>
        )}

        {key !== "holidayCalendars" && rows.map((row, index) => (
          <div className={`org-master-grid org-master-grid--${section.grid} org-master-row`} key={`${key}-${index}`}>
            {section.fields.map((field) => {
              if (field.type === "category") {
                return (
                  <Form.Select
                    key={field.key}
                    size="sm"
                    value={row[field.key] || "OTHER"}
                    onChange={(e) => updateMasterRow(key, index, field.key, e.target.value)}
                  >
                    {LEAVE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </Form.Select>
                );
              }
              if (field.type === "days") {
                const daysVal =
                  row.daysPerYear !== undefined
                    ? row.daysPerYear
                    : (formData.masters.leaveEntitlements || {})[row.name?.trim()] ?? 12;
                return (
                  <Form.Control
                    key={field.key}
                    size="sm"
                    type="number"
                    min="0"
                    value={daysVal}
                    placeholder="12"
                    onChange={(e) => updateLeaveEntitlement(index, row.name?.trim(), e.target.value)}
                  />
                );
              }
              if (field.key === "departmentCode") {
                return (
                  <Form.Select
                    key={field.key}
                    size="sm"
                    value={row.departmentCode || ""}
                    onChange={(e) => updateMasterRow(key, index, field.key, e.target.value)}
                  >
                    <option value="">All / General</option>
                    {departments
                      .filter((department) => String(department?.name || "").trim())
                      .map((department, departmentIndex) => (
                        <option key={`${department.name}-${departmentIndex}`} value={department.name}>
                          {department.name}
                        </option>
                      ))}
                  </Form.Select>
                );
              }
              const isRequiredInputInvalid =
                hasSectionError && field.key === "name" && !String(row[field.key] || "").trim();
              return (
                <Form.Control
                  key={field.key}
                  size="sm"
                  type={field.type || "text"}
                  isInvalid={isRequiredInputInvalid}
                  value={row[field.key] || ""}
                  placeholder={field.placeholder || field.label}
                  onChange={(e) => updateMasterRow(key, index, field.key, e.target.value)}
                />
              );
            })}
            <Button
              variant="outline-danger"
              size="sm"
              icon={FaTrash}
              ariaLabel={`Remove ${section.label} entry`}
              disabled={section.required && rows.length <= 1}
              onClick={() => removeMasterRow(key, index)}
            />
          </div>
        ))}

        {key === "workCalendars" && rows.map((row, index) => (
          <div className="org-weekday-row" key={`${key}-weekdays-${index}`}>
            <span className="extra-small fw-bold text-muted">Working days</span>
            <div className="org-weekday-pills">
              {WEEKDAYS.map((day) => (
                <button
                  type="button"
                  key={day}
                  className={`org-weekday-pill ${(row.workingDays || []).includes(day) ? "is-active" : ""}`}
                  onClick={() => toggleWorkingDay(index, day)}
                >
                  {WEEKDAY_SHORT[day]}
                </button>
              ))}
            </div>
          </div>
        ))}

        {key === "holidayCalendars" && rows.map((row, index) => {
          const calHolidays = Array.isArray(row.holidays) ? row.holidays : [];
          const targetYear = resolveCalendarYear(row.year);
          const hasMismatchedYear = calHolidays.some((h) => {
            const dStr = String(h?.date || "").trim();
            return /^\d{4}-\d{2}-\d{2}$/.test(dStr) && dStr.slice(0, 4) !== String(targetYear);
          });
          const isDatesExpanded =
            expandedHolidayCalendars[index] !== undefined
              ? expandedHolidayCalendars[index]
              : index === 0 || calHolidays.length > 0;
          const isNameInvalid = hasSectionError && !String(row.name || "").trim();

          return (
            <div className="org-setup-holiday-card" key={`${key}-card-${index}`}>
              <div className="org-setup-holiday-card-head">
                <div className="org-setup-holiday-card-title-row">
                  <span className="org-setup-holiday-card-badge">Calendar #{index + 1}</span>
                  <span className="extra-small text-muted">
                    {row.name?.trim() || "Configure calendar name, year & holiday dates"}
                  </span>
                </div>

                <div className={`org-master-grid org-master-grid--${section.grid} org-master-head`}>
                  <span>Calendar Name</span>
                  <span>Year</span>
                  <span>Action</span>
                </div>

                <div className={`org-master-grid org-master-grid--${section.grid} org-master-row mb-0`}>
                  <Form.Control
                    size="sm"
                    type="text"
                    isInvalid={isNameInvalid}
                    value={row.name || ""}
                    placeholder="e.g. 2026 Office Holidays"
                    onChange={(e) => updateMasterRow(key, index, "name", e.target.value)}
                    aria-label={`Calendar #${index + 1} Name`}
                  />
                  <Form.Select
                    size="sm"
                    value={String(targetYear)}
                    onChange={(e) => updateMasterRow(key, index, "year", e.target.value)}
                    aria-label={`Calendar #${index + 1} Year`}
                  >
                    {(!HOLIDAY_YEAR_OPTIONS.includes(targetYear)
                      ? [targetYear, ...HOLIDAY_YEAR_OPTIONS].sort((a, b) => a - b)
                      : HOLIDAY_YEAR_OPTIONS
                    ).map((yr) => (
                      <option key={yr} value={String(yr)}>{yr}</option>
                    ))}
                  </Form.Select>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    icon={FaTrash}
                    ariaLabel={`Remove Calendar #${index + 1}`}
                    disabled={section.required && rows.length <= 1}
                    onClick={() => removeMasterRow(key, index)}
                  />
                </div>
              </div>

              <div className="org-setup-holiday-dates-box org-setup-holiday-dates-box--inside">
                <button
                  type="button"
                  className="org-setup-holiday-dates-toggle"
                  onClick={() =>
                    setExpandedHolidayCalendars((prev) => ({
                      ...prev,
                      [index]: !isDatesExpanded,
                    }))
                  }
                  aria-expanded={isDatesExpanded}
                >
                  <span className="d-inline-flex align-items-center gap-2">
                    {isDatesExpanded ? <FaChevronDown size={11} /> : <FaChevronRight size={11} />}
                    <span>
                      Holiday Dates for <strong>{row.name?.trim() || `Calendar #${index + 1}`}</strong>
                    </span>
                  </span>
                  <span className="d-inline-flex align-items-center gap-2">
                    <span className="org-setup-holiday-count-pill">
                      {calHolidays.length} {calHolidays.length === 1 ? "date" : "dates"}
                    </span>
                    <span className="org-setup-holiday-toggle-label">
                      {isDatesExpanded ? "Hide Dates" : "Edit Dates"}
                    </span>
                  </span>
                </button>

                {isDatesExpanded && (
                  <div className="org-setup-holiday-dates-body">
                    <div className="org-setup-holiday-actions">
                      <button
                        type="button"
                        className="org-setup-holiday-preset-btn"
                        onClick={() => applyIndiaNationalHolidays(index)}
                      >
                        + Add India {targetYear} National Holidays
                      </button>
                      <button
                        type="button"
                        className="org-master-add-link"
                        onClick={() => addHolidayDateRow(index)}
                      >
                        <FaPlus size={10} /> Add Holiday Date
                      </button>
                    </div>

                    {hasMismatchedYear && (
                      <div className="org-setup-holiday-year-warn" role="status">
                        <span>
                          Some holiday dates belong to a different year than <strong>{targetYear}</strong>.
                        </span>
                        <button
                          type="button"
                          className="org-setup-holiday-sync-btn"
                          onClick={() => syncHolidayDatesToYear(index, targetYear)}
                        >
                          Update dates to {targetYear}
                        </button>
                      </div>
                    )}

                    {calHolidays.length === 0 ? (
                      <div className="text-muted extra-small">
                        Optional — add closed holiday dates now or click &ldquo;+ Add India {targetYear} National Holidays&rdquo; above. You can also manage dates anytime later under Holiday Calendars.
                      </div>
                    ) : (
                      <div className="org-setup-holiday-rows">
                        <div className="org-setup-holiday-row org-setup-holiday-head">
                          <span>DATE</span>
                          <span>HOLIDAY / FESTIVAL NAME</span>
                          <span>HOLIDAY TYPE</span>
                          <span>REMOVE</span>
                        </div>
                        {calHolidays.map((hRow, hIdx) => (
                          <div className="org-setup-holiday-row" key={`${index}-h-${hIdx}`}>
                            <Form.Control
                              size="sm"
                              type="date"
                              value={hRow.date || ""}
                              onChange={(e) => updateHolidayDateRow(index, hIdx, "date", e.target.value)}
                              aria-label="Holiday Date"
                            />
                            <Form.Control
                              size="sm"
                              type="text"
                              placeholder="Holiday Name (e.g. Republic Day)"
                              value={hRow.name || ""}
                              onChange={(e) => updateHolidayDateRow(index, hIdx, "name", e.target.value)}
                              aria-label="Holiday Name"
                            />
                            <Form.Select
                              size="sm"
                              value={hRow.type || "NATIONAL"}
                              onChange={(e) => updateHolidayDateRow(index, hIdx, "type", e.target.value)}
                              aria-label="Holiday Type"
                            >
                              {SETUP_HOLIDAY_TYPES.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </Form.Select>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              icon={FaTrash}
                              ariaLabel="Remove holiday date"
                              onClick={() => removeHolidayDateRow(index, hIdx)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="org-master-section-footer">
          <button type="button" className="org-master-add-link" onClick={() => addMasterRow(key)}>
            <FaPlus size={11} /> Add {section.label.replace(/s$/, "")}
          </button>
        </div>
      </div>
    );
  };

  /* ---------------------------------------------------------------------- */
  /* WELCOME SCREEN                                                         */
  /* ---------------------------------------------------------------------- */
  if (stage === "welcome") {
    return (
      <div className="org-setup-hero-page">
        <header className="org-setup-hero-header">
          <div className="org-setup-hero-brand">
            <div className="org-setup-brand-icon" style={{ background: "transparent", padding: 0 }}>
              <img src={SAAS_LOGO} alt={SAAS_NAME} style={{ width: 36, height: 36, objectFit: "contain", borderRadius: 8 }} />
            </div>
            <div className="org-setup-brand-info">
              <h2 className="org-setup-brand-title">{SAAS_NAME}</h2>
              <span className="org-setup-brand-subtitle">Enterprise Platform</span>
              <div className="org-setup-brand-accent-bar" />
            </div>
          </div>
          <button type="button" className="org-setup-hero-help-btn" onClick={() => setShowHelpModal(true)}>
            <FaQuestionCircle size={14} className="text-muted" />
            <span>Need Help?</span>
          </button>
        </header>

        <main className="org-setup-hero-body">
          <aside className="org-setup-hero-left">
            <div className="org-setup-left-top-block">
              <span className="org-setup-left-tag">ENTERPRISE HRMS</span>
              <h1 className="org-setup-left-hero-title">
                <span>People.</span><span>Process.</span>
                <span className="org-setup-gold-gradient-text">Progress.</span>
              </h1>
              <p className="org-setup-left-hero-desc">
                Set up your organization in six guided steps, including the Head Office masters required before you add Members &amp; Staff.
              </p>
            </div>
            <div className="org-setup-quote-card">
              <div className="org-setup-quote-icon">“</div>
              <div className="org-setup-quote-title">Build a better<br />workplace today</div>
              <div className="org-setup-quote-avatars-row">
                <div className="org-setup-avatar-stack">
                  <span className="org-avatar-circle av-1" /><span className="org-avatar-circle av-2" />
                  <span className="org-avatar-circle av-3" /><span className="org-avatar-circle av-4" />
                </div>
                <div className="org-setup-avatar-caption">Trusted by growing<br />teams and enterprises</div>
              </div>
              <div className="org-setup-quote-dash" />
            </div>
          </aside>

          <div className="org-setup-main-card">
            <div className="org-setup-enterprise-pill-wrap">
              <div className="org-setup-enterprise-pill">
                <FaBuilding size={11} className="org-setup-pill-icon" /><span>Enterprise Setup</span>
              </div>
            </div>
            <div className="org-setup-card-header-centered">
              <h2 className="org-setup-card-title">
                <span className="d-block org-setup-title-dark">Setup Your</span>
                <span className="d-block org-setup-title-gold">Enterprise Organization</span>
              </h2>
              <div className="org-setup-title-accent-dash" />
            </div>
            <p className="org-setup-card-desc">
              Complete the guided steps to configure your entity, statutory registrations, Head Office and permanent Owner. Departments, designations and workplace policies are optional and can be completed later.
            </p>

            <div className="org-setup-cards-grid">
              {STEP_LABELS.map((step) => {
                const Icon = step.icon;
                return (
                  <div className="org-setup-step-box" key={step.num}>
                    <span className="org-setup-step-badge-num">0{step.num}</span>
                    <div className="org-setup-step-copy">
                      <div className="org-setup-step-title">{step.label}</div>
                      <div className="org-setup-step-subtitle">{step.subtitle}</div>
                    </div>
                    <div className="org-setup-step-badge-icon"><Icon /></div>
                  </div>
                );
              })}
            </div>

            <div className="org-setup-cta-wrap">
              <div className="org-setup-cta-row">
                <div className="org-setup-cta-line" />
                <button
                  type="button"
                  className="org-setup-start-btn"
                  onClick={() => { setStepPersisted(1); setStagePersisted("form"); }}
                >
                  <span>Start Setup Wizard</span><FaArrowRight size={14} />
                </button>
                <div className="org-setup-cta-line" />
              </div>
              <div className="org-setup-footer-security">
                <FaLock className="text-warning" size={11} />
                <span>{SAAS_NAME} – Secure single-organization onboarding</span>
              </div>
            </div>
          </div>
        </main>

        {showHelpModal && (
          <div className="org-setup-help-overlay" onClick={() => setShowHelpModal(false)}>
            <div className="org-setup-help-modal" onClick={(e) => e.stopPropagation()}>
              <div className="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
                <div className="d-flex align-items-center gap-2">
                  <div className="org-setup-brand-icon" style={{ width: 34, height: 34, fontSize: 16, background: "transparent", padding: 0 }}>
                    <img src={SAAS_LOGO} alt={SAAS_NAME} style={{ width: 34, height: 34, objectFit: "contain", borderRadius: 6 }} />
                  </div>
                  <div>
                    <h5 className="mb-0 fw-bold text-dark" style={{ fontSize: 16 }}>{SAAS_NAME} Support</h5>
                    <span className="text-muted extra-small">Enterprise Onboarding Desk</span>
                  </div>
                </div>
                <button type="button" className="btn btn-sm btn-light border-0 rounded-circle p-1" onClick={() => setShowHelpModal(false)}>
                  <FaTimes size={14} />
                </button>
              </div>
              <p className="text-muted small mb-3" style={{ lineHeight: 1.5 }}>
                Completing setup takes a few minutes. You will configure:
              </p>
              <ul className="text-muted small ps-3 mb-3" style={{ lineHeight: 1.6 }}>
                <li>Corporate identity, legal name, brand and contact details</li>
                <li>Statutory registrations (CIN, PAN, TAN, GSTIN, EPFO, ESIC, MSME, LIN, Professional Tax)</li>
                <li>Head Office address, currency, time zone and workplace location</li>
                <li>Optional Departments, Designations, Shifts, Work Calendars, Holiday Calendars and Leave Types (codes generated automatically)</li>
                <li>Confirmation of the permanent Owner account — no password is requested during setup</li>
              </ul>
              <div className="p-3 rounded bg-light border mb-3">
                <div className="fw-bold text-dark small mb-1">Direct Implementation Desk</div>
                <div className="text-muted extra-small">
                  Need assistance from our solution architects? Contact us at <strong>flaremindstech@gmail.com</strong>.
                </div>
              </div>
              <Button variant="dark" fullWidth onClick={() => setShowHelpModal(false)}>Got It, Continue Setup</Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* 5-STEP WIZARD                                                          */
  /* ---------------------------------------------------------------------- */
  return (
    <div className={`org-setup-form-page ${isStandalone ? "org-setup-form-standalone" : ""}`}>
      <div className="org-form-centered-container">
        <div className="org-wizard-stepper">
          {STEP_LABELS.map((step, idx) => {
            const isDone = currentStep > step.num;
            const isCurrent = currentStep === step.num;
            const Icon = step.icon;
            return (
              <React.Fragment key={step.num}>
                <div
                  className={`org-wizard-step-item ${isCurrent ? "active" : isDone ? "completed" : ""}`}
                  onClick={() => (isDone || isCurrent) && setStepPersisted(step.num)}
                  style={{ cursor: isDone || isCurrent ? "pointer" : "default" }}
                >
                  <div className="org-wizard-step-circle">{isDone ? <FaCheckCircle size={13} /> : <Icon size={13} />}</div>
                  <span className="org-wizard-step-title d-none d-sm-inline">{step.label}</span>
                </div>
                {idx < STEP_LABELS.length - 1 && <div className={`org-wizard-step-line ${isDone ? "completed" : ""}`} />}
              </React.Fragment>
            );
          })}
        </div>

        <Card className="onboarding-dash-card p-4 p-md-5 bg-white mb-4 shadow-sm border">
          <div className="d-flex align-items-start justify-content-between gap-3 mb-4 pb-3 border-bottom flex-wrap">
            <div className="d-flex align-items-center gap-3">
              <div className="onboarding-section-icon-badge">
                {currentStep === 1 ? <FaBuilding size={16} /> :
                  currentStep === 2 ? <FaShieldAlt size={16} /> :
                    currentStep === 3 ? <FaMapMarkerAlt size={16} /> :
                      currentStep === 4 ? <FaSitemap size={16} /> :
                        currentStep === 5 ? <FaCalendarAlt size={16} /> : <FaCrown size={16} />}
              </div>
              <div>
                <h5 className="fw-bold mb-1 text-dark" style={{ fontSize: "16px" }}>
                  {[
                    "",
                    "Step 1: Entity & Brand Identity",
                    "Step 2: Tax & Regulatory Compliance",
                    "Step 3: Head Office (HQ) & Localization",
                    "Step 4: Organization Structure",
                    "Step 5: Shifts, Calendars & Leave Policies",
                    "Step 6: Root Owner Confirmation & Launch",
                  ][currentStep]}
                </h5>
                <span className="extra-small text-muted d-block">
                  Fields marked with <span className="text-danger fw-bold">*</span> are mandatory. All 6 steps are required before entering HRMS.
                </span>
              </div>
            </div>
            <span className="onboarding-enterprise-pill">Step {currentStep} of 6</span>
          </div>

          {/* STEP 1 — ENTITY & BRAND IDENTITY */}
          {currentStep === 1 && (
            <div>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ORGANIZATION NAME <span className="text-danger">*</span></Form.Label>
                  <InputGroup hasValidation>
                    <InputGroup.Text className="bg-light text-muted px-3 border-end-0"><FaBuilding size={14} /></InputGroup.Text>
                    <Form.Control required placeholder="Enter organization name" value={formData.organizationName}
                      isInvalid={!!validationErrors.organizationName} onChange={(e) => updateField("organizationName", e.target.value)} />
                  </InputGroup>
                  {validationErrors.organizationName && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.organizationName}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ORGANIZATION CODE <span className="text-danger">*</span></Form.Label>
                  <InputGroup hasValidation>
                    <InputGroup.Text className="bg-light text-muted px-3 border-end-0"><FaBarcode size={14} /></InputGroup.Text>
                    <Form.Control required className="font-monospace text-uppercase" placeholder="e.g. ACME"
                      value={formData.organizationCode} isInvalid={!!validationErrors.organizationCode}
                      onChange={(e) => updateField("organizationCode", e.target.value.toUpperCase().replace(/\s+/g, "_"))} />
                  </InputGroup>
                  {validationErrors.organizationCode && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.organizationCode}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">LEGAL REGISTERED NAME <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Full legal registered name" value={formData.legalName}
                    isInvalid={!!validationErrors.legalName} onChange={(e) => updateField("legalName", e.target.value)} />
                  {validationErrors.legalName && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.legalName}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">BRAND / DISPLAY TITLE <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Brand or display name" value={formData.displayName}
                    isInvalid={!!validationErrors.displayName} onChange={(e) => updateField("displayName", e.target.value)} />
                  {validationErrors.displayName && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.displayName}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ORGANIZATION TYPE <span className="text-danger">*</span></Form.Label>
                  <Form.Select required value={formData.organizationType} isInvalid={!!validationErrors.organizationType}
                    className="onboarding-dash-select" onChange={(e) => updateField("organizationType", e.target.value)}>
                    <option value="">Select Organization Type</option>
                    {ORG_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </Form.Select>
                  {validationErrors.organizationType && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.organizationType}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">INDUSTRY SECTOR <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Enter industry sector" value={formData.industry}
                    isInvalid={!!validationErrors.industry} onChange={(e) => updateField("industry", e.target.value)} />
                  {validationErrors.industry && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.industry}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">WEBSITE</Form.Label>
                  <Form.Control type="url" placeholder="https://www.company.com" value={formData.website}
                    onChange={(e) => updateField("website", e.target.value)} />
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CORPORATE EMAIL <span className="text-danger">*</span></Form.Label>
                  <Form.Control type="email" required placeholder="contact@company.com" value={formData.email}
                    isInvalid={!!validationErrors.email} onChange={(e) => updateField("email", e.target.value)} />
                  {validationErrors.email && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.email}</Form.Text>}
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CONTACT PHONE <span className="text-danger">*</span></Form.Label>
                  <Form.Control type="tel" inputMode="tel" maxLength={18} required placeholder="e.g. +91 9876543210" value={formData.phone}
                    isInvalid={!!validationErrors.phone} onChange={(e) => updateField("phone", e.target.value)} />
                  {validationErrors.phone && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.phone}</Form.Text>}
                </Col>
              </Row>
              <Form.Label className="small fw-bold text-dark">COMPANY EMBLEM & LOGO</Form.Label>
              <input type="file" ref={fileInputRef} accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                onChange={handleLogoFileChange} style={{ display: "none" }} />
              {formData.logo ? (
                <div className="p-3 border rounded-3 bg-light d-flex align-items-center justify-content-between org-setup-logo-preview">
                  <div className="d-flex align-items-center gap-3">
                    <img src={resolveMediaUrl(formData.logo)} alt="Logo" style={{ height: 48, width: 48, objectFit: "contain", borderRadius: 8 }} />
                    <div><div className="fw-bold text-dark small">Logo uploaded</div><div className="text-muted extra-small">Ready for headers and payslips.</div></div>
                  </div>
                  <div className="d-flex gap-2">
                    <Button variant="outline-secondary" size="sm" onClick={() => fileInputRef.current?.click()}><FaUpload className="me-1" /> Change</Button>
                    <Button variant="outline-danger" size="sm" onClick={() => { logoFileRef.current = null; updateField("logo", ""); }}><FaTrash /></Button>
                  </div>
                </div>
              ) : (
                <div className="p-4 border rounded-3 bg-light text-center org-setup-logo-dropzone"
                  style={{ cursor: "pointer", borderStyle: "dashed" }} onClick={() => fileInputRef.current?.click()}>
                  <FaCloudUploadAlt className="text-muted fs-3 mb-2" />
                  <div className="fw-bold text-dark small">Click to upload company logo</div>
                  <div className="text-muted extra-small">PNG, JPG, JPEG, WebP (Max 5MB)</div>
                </div>
              )}
              {logoError && <div className="text-danger small mt-1">{logoError}</div>}
            </div>
          )}

          {/* STEP 2 — TAX & REGULATORY COMPLIANCE */}
          {currentStep === 2 && (
            <div>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">CIN <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="e.g. U74140MH2015PTC123456 or AAA-1234"
                    maxLength={21}
                    value={formData.registrationNumber} isInvalid={!!validationErrors.registrationNumber}
                    onChange={(e) => updateField("registrationNumber", e.target.value.toUpperCase().replace(/\s+/g, ""))} />
                  {validationErrors.registrationNumber ? (
                    <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.registrationNumber}</Form.Text>
                  ) : (
                    <Form.Text className="text-muted extra-small mt-1 d-block">21-character CIN or 8-character LLPIN (e.g. AAA-1234).</Form.Text>
                  )}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">PAN <span className="text-danger">*</span></Form.Label>
                  <Form.Control required className="font-monospace text-uppercase" placeholder="10-digit PAN (e.g. ABCDE1234F)"
                    value={formData.pan} isInvalid={!!validationErrors.pan}
                    onChange={(e) => updateField("pan", e.target.value.toUpperCase())} />
                  {validationErrors.pan && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.pan}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">TAN <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="10-digit TAN"
                    value={formData.tan} isInvalid={!!validationErrors.tan}
                    onChange={(e) => updateField("tan", e.target.value.toUpperCase())} />
                  {validationErrors.tan && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.tan}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">GSTIN <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="15-digit GSTIN"
                    value={formData.gstin} isInvalid={!!validationErrors.gstin}
                    onChange={(e) => updateField("gstin", e.target.value.toUpperCase())} />
                  {validationErrors.gstin && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.gstin}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">INCORPORATION DATE <span className="text-danger">*</span></Form.Label>
                  <Form.Control required type="date" value={formData.incorporationDate}
                    isInvalid={!!validationErrors.incorporationDate}
                    onChange={(e) => updateField("incorporationDate", e.target.value)} />
                  {validationErrors.incorporationDate && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.incorporationDate}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">EPFO / PF REGISTRATION <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="PF establishment code"
                    value={formData.pfNumber} isInvalid={!!validationErrors.pfNumber}
                    onChange={(e) => updateField("pfNumber", e.target.value.toUpperCase())} />
                  {validationErrors.pfNumber && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.pfNumber}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ESIC REGISTRATION <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="ESIC registration code"
                    value={formData.esiNumber} isInvalid={!!validationErrors.esiNumber}
                    onChange={(e) => updateField("esiNumber", e.target.value.toUpperCase())} />
                  {validationErrors.esiNumber && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.esiNumber}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">MSME / UDYAM NUMBER <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Udyam registration number"
                    value={formData.msmeNumber} isInvalid={!!validationErrors.msmeNumber}
                    onChange={(e) => updateField("msmeNumber", e.target.value.toUpperCase())} />
                  {validationErrors.msmeNumber && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.msmeNumber}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-2">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">LABOUR IDENTIFICATION (LIN) <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Labour Identification Number"
                    value={formData.lin} isInvalid={!!validationErrors.lin}
                    onChange={(e) => updateField("lin", e.target.value.toUpperCase())} />
                  {validationErrors.lin && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.lin}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">PROFESSIONAL TAX NO <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Professional tax registration number"
                    value={formData.professionalTaxNumber} isInvalid={!!validationErrors.professionalTaxNumber}
                    onChange={(e) => updateField("professionalTaxNumber", e.target.value.toUpperCase())} />
                  {validationErrors.professionalTaxNumber && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.professionalTaxNumber}</Form.Text>}
                </Col>
              </Row>
            </div>
          )}

          {currentStep === 3 && (
            <div>
              <Row className="g-4 mb-4">
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">COUNTRY <span className="text-danger">*</span></Form.Label>
                  <SearchableSelect
                    inputId="org-hq-country"
                    value={formData.country}
                    options={countryOptions}
                    onChange={handleCountryChange}
                    placeholder="Search or select country"
                    isInvalid={!!validationErrors.country}
                    loading={!geoData}
                  />
                  {validationErrors.country && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.country}</Form.Text>}
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">STATE <span className="text-danger">*</span></Form.Label>
                  {countryStates.length > 0 || !geoData ? (
                    <SearchableSelect
                      inputId="org-hq-state"
                      value={formData.state}
                      options={stateOptions}
                      onChange={handleStateChange}
                      placeholder="Search or select state / province"
                      isInvalid={!!validationErrors.state}
                      loading={!geoData}
                      emptyMessage="No matching states found."
                    />
                  ) : (
                    <Form.Control required placeholder="State / Province" value={formData.state}
                      isInvalid={!!validationErrors.state}
                      onChange={(e) => updateFields({ state: e.target.value })} />
                  )}
                  {validationErrors.state && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.state}</Form.Text>}
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CITY <span className="text-danger">*</span></Form.Label>
                  {geoData && countryStates.length === 0 ? (
                    <Form.Control required placeholder="City" value={formData.city}
                      isInvalid={!!validationErrors.city}
                      onChange={(e) => handleCityChange(e.target.value)} />
                  ) : stateCities.length > 0 || !String(formData.state || "").trim() || !geoData ? (
                    <SearchableSelect
                      inputId="org-hq-city"
                      value={formData.city}
                      options={cityOptions}
                      onChange={handleCityChange}
                      placeholder={String(formData.state || "").trim() ? "Search or select city" : "Select state first"}
                      disabled={!String(formData.state || "").trim()}
                      isInvalid={!!validationErrors.city}
                      loading={!geoData}
                      emptyMessage="No matching cities found."
                    />
                  ) : (
                    <Form.Control required placeholder="City" value={formData.city}
                      isInvalid={!!validationErrors.city}
                      onChange={(e) => handleCityChange(e.target.value)} />
                  )}
                  {validationErrors.city && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.city}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">POSTAL CODE <span className="text-danger">*</span></Form.Label>
                  <SearchableSelect
                    allowCustom
                    inputId="org-hq-pincode"
                    inputClassName="font-monospace"
                    value={formData.pincode}
                    options={postalCodeOptions}
                    onChange={(val) => updateField("pincode", val)}
                    placeholder={
                      postalCodesLoading
                        ? "Loading postal codes..."
                        : postalCodeOptions.length > 0
                          ? "Select or search postal code"
                          : "Postal / ZIP code"
                    }
                    isInvalid={!!validationErrors.pincode}
                    loading={postalCodesLoading}
                    emptyMessage={
                      String(formData.city || "").trim()
                        ? `No preset postal codes for ${formData.city} — type code manually`
                        : "Select state & city to load postal codes, or type manually"
                    }
                  />
                  {validationErrors.pincode && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.pincode}</Form.Text>}
                </Col>
                <Col md={8}>
                  <Form.Label className="small fw-bold text-dark">HQ STREET ADDRESS <span className="text-danger">*</span></Form.Label>
                  <div className="position-relative">
                    <Form.Control required placeholder="Street address, building, suite" value={formData.address}
                      isInvalid={!!validationErrors.address}
                      autoComplete="off"
                      onFocus={() => { if (hqStreetSuggestions.length) setHqStreetSuggestionsOpen(true); }}
                      onBlur={() => window.setTimeout(() => setHqStreetSuggestionsOpen(false), 120)}
                      onChange={(e) => {
                        updateField("address", e.target.value);
                        setHqStreetSuggestionsOpen(true);
                      }} />
                    {hqStreetSuggestionsOpen && (hqStreetSearching || hqStreetSuggestions.length > 0) && (
                      <div className="org-place-results" role="listbox" aria-label="HQ street address suggestions">
                        {hqStreetSearching && hqStreetSuggestions.length === 0 ? (
                          <div className="org-place-result-empty">Searching addresses...</div>
                        ) : (
                          hqStreetSuggestions.map((place) => (
                            <button
                              type="button"
                              key={place.id}
                              className="org-place-result"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => {
                                updateField("address", place.street || place.name || place.displayName || "");
                                setHqStreetSuggestionsOpen(false);
                              }}
                            >
                              <span className="org-place-result-icon"><FaMapMarkerAlt size={14} /></span>
                              <span className="org-place-result-body">
                                <span className="org-place-result-title">{place.street || place.name}</span>
                                <span className="org-place-result-meta">{formatPlaceAddress(place)}</span>
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  {validationErrors.address && <Form.Text className="text-danger extra-small mt-1 d-block">{validationErrors.address}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CURRENCY <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.currency}
                    onChange={(e) => updateField("currency", e.target.value)}>
                    {currencyOptions.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">TIME ZONE <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.timeZone}
                    onChange={(e) => updateField("timeZone", e.target.value)}>
                    {timezoneOptions.map((timezone) => <option key={timezone} value={timezone}>{timezone}</option>)}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">FINANCIAL YEAR START <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.financialYearStart}
                    onChange={(e) => updateField("financialYearStart", e.target.value)}>
                    {FINANCIAL_YEAR_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </Form.Select>
                </Col>
              </Row>

              <div className="p-3 mb-3 rounded-3 bg-light border org-workplace-location-card">
                <div className="fw-bold text-dark small mb-1">Office Attendance Verification (HQ Location) *</div>
                <div className="text-muted extra-small mb-3">
                  Configure how employees verify daily attendance check-in/out at Head Office (separate from your official HQ postal address above).
                </div>
                <div className="org-setup-seg-group mb-4" role="tablist" aria-label="HQ Location mode selector">
                  <button
                    type="button"
                    className={`org-setup-seg-btn${locationMode === "gps" ? " is-active" : ""}`}
                    onClick={() => handleSelectLocationMode("gps")}
                    role="tab"
                    aria-controls="gps-mode"
                    aria-selected={locationMode === "gps"}
                  >
                    <span className="org-setup-seg-title">GPS Radius</span>
                    <small className="org-setup-seg-sub">Geofence check-in</small>
                  </button>
                  <button
                    type="button"
                    className={`org-setup-seg-btn${locationMode === "staticIp" ? " is-active" : ""}`}
                    onClick={() => handleSelectLocationMode("staticIp")}
                    role="tab"
                    aria-controls="static-ip-mode"
                    aria-selected={locationMode === "staticIp"}
                  >
                    <span className="org-setup-seg-title">Static IP</span>
                    <small className="org-setup-seg-sub">Fixed office Wi-Fi / ISP IP</small>
                  </button>
                  <button
                    type="button"
                    className={`org-setup-seg-btn${locationMode === "manual" ? " is-active" : ""}`}
                    onClick={() => handleSelectLocationMode("manual")}
                    role="tab"
                    aria-controls="manual-mode"
                    aria-selected={locationMode === "manual"}
                  >
                    <span className="org-setup-seg-title">Manual Attendance</span>
                    <small className="org-setup-seg-sub">No GPS or IP restriction</small>
                  </button>
                </div>

                {locationMode === "gps" && (
                  <div id="gps-mode" className="gps-mode-card p-4 rounded-3 bg-white border">
                    <p className="text-muted extra-small mb-3">Set a geofence around your Head Office. Employees punching in must be within this radius.</p>
                    <div className="mb-3">
                      <Form.Label className="small fw-bold text-dark">Detected Office Attendance Location</Form.Label>
                      <div className="org-place-search">
                        <div className="org-place-search-input">
                          <InputGroup>
                            <InputGroup.Text className="bg-white text-muted px-3 border-end-0"><FaMapMarkerAlt size={14} /></InputGroup.Text>
                            <Form.Control
                              readOnly
                              className="org-place-readonly-input"
                              value={formData.workplaceAddress || formData.locationAddress || ""}
                              placeholder="Click 'Use Current Location' to capture office attendance coordinates"
                              isInvalid={Boolean(validationErrors.latitude || validationErrors.longitude)}
                            />
                          </InputGroup>
                        </div>
                        <Button variant="outline-secondary" size="sm" icon={FaCrosshairs} loading={locating}
                          className="org-place-locate-btn"
                          loadingText="Locating..." onClick={handleUseCurrentLocation}>Use Current Location</Button>
                      </div>
                      {(validationErrors.latitude || validationErrors.longitude) && (
                        <div className="text-danger extra-small mt-2 d-flex align-items-center gap-1" role="alert">
                          <FaExclamationTriangle size={11} />
                          <span>{validationErrors.latitude || validationErrors.longitude}</span>
                        </div>
                      )}
                    </div>
                    <div className="org-setup-radius-row mb-3">
                      {[
                        { value: "100", label: "100 m", title: "100 m" },
                        { value: "200", label: "200 m", title: "200 m (Recommended)" },
                        { value: "500", label: "500 m", title: "500 m" },
                      ].map((preset) => {
                        const isSelected = String(formData.radiusMeters) === preset.value;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            className={`org-setup-radius-pill ${isSelected ? "is-active" : ""}`}
                            onClick={() => updateField("radiusMeters", preset.value)}
                            aria-pressed={isSelected}
                            title={preset.title}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                      <Form.Control type="number" step="any" placeholder="e.g. 200" value={formData.radiusMeters}
                        onChange={(e) => updateField("radiusMeters", e.target.value)} min="10" max="5000"
                        className="org-setup-radius-input" aria-label="Custom radius in metres" />
                    </div>
                    {formData.latitude && formData.longitude && (
                      <div className="org-location-notice is-success mt-3 p-3 rounded-3 bg-white border">
                        <FaCheckCircle size={16} className="me-2" /><strong>Office GPS boundary set</strong>
                        <div>Address: {formData.workplaceAddress || formData.locationName || "Head Office"} - Radius: {formData.radiusMeters || "200"} m</div>
                      </div>
                    )}
                    <details className="mt-3">
                      <summary className="fw-bold text-dark small cursor-pointer">Advanced: Location Name, Code &amp; Coordinates</summary>
                      <Row className="g-3 mt-2 small">
                        <Col md={4}><Form.Label className="form-label small">Location name</Form.Label>
                          <Form.Control placeholder="e.g. Head Office Workplace" value={formData.locationName}
                            onChange={(e) => updateField("locationName", e.target.value)} /></Col>
                        <Col md={4}><Form.Label className="form-label small">Location code <span className="text-muted extra-small">(auto)</span></Form.Label>
                          <Form.Control className="font-monospace text-uppercase" placeholder="Auto-generated" value={formData.locationCode}
                            onChange={(e) => updateField("locationCode", e.target.value.toUpperCase())} /></Col>
                        <Col md={4}><Form.Label className="form-label small">Workplace address</Form.Label>
                          <Form.Control placeholder="Auto-filled via Use Current Location" value={formData.workplaceAddress || formData.locationAddress || ""}
                            onChange={(e) => updateField("workplaceAddress", e.target.value)} /></Col>
                        <Col md={4}><Form.Label className="form-label small">Latitude</Form.Label>
                          <Form.Control type="number" step="0.000001" placeholder="e.g. 12.9716" value={formData.latitude}
                            onChange={(e) => updateField("latitude", e.target.value)} /></Col>
                        <Col md={4}><Form.Label className="form-label small">Longitude</Form.Label>
                          <Form.Control type="number" step="0.000001" placeholder="e.g. 77.5946" value={formData.longitude}
                            onChange={(e) => updateField("longitude", e.target.value)} /></Col>
                      </Row>
                    </details>
                  </div>
                )}

                {locationMode === "staticIp" && (() => {
                  const staticIpError = isPrivateOrReservedIpv4(formData.staticIp)
                    ? PRIVATE_IP_ERROR
                    : validationErrors.staticIp;
                  const staticIpValid = Boolean(String(formData.staticIp || "").trim()) && isValidIp(formData.staticIp);
                  return (
                    <div id="static-ip-mode" className="static-ip-mode-card p-4 rounded-3 bg-white border">
                      <p className="text-muted extra-small mb-3">Only choose this if your office internet router has a permanent Static IP from your ISP (standard home/mobile broadband changes IP on restart).</p>
                      <div className="mb-3">
                        <Form.Label className="small fw-bold text-dark">Office Public IPv4</Form.Label>
                        <Form.Control
                          placeholder="Enter ISP Static IPv4, e.g. 203.0.113.10"
                          value={formData.staticIp}
                          isInvalid={Boolean(staticIpError)}
                          onChange={(e) => updateField("staticIp", e.target.value)}
                        />
                        {staticIpError && (
                          <div className="text-danger extra-small mt-1 d-flex align-items-center gap-1" role="alert">
                            <FaExclamationTriangle size={11} />
                            <span>{staticIpError}</span>
                          </div>
                        )}
                        <div className="text-muted extra-small mt-1">
                          Enter the permanent Public Static IPv4 assigned by your office ISP (found on your broadband bill or router WAN status).
                        </div>
                        <div className="mt-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="org-static-ip-autodetect-btn"
                            loading={detectingIp}
                            loadingText="Checking..."
                            onClick={handleUseCurrentIp}
                          >
                            Fill my current connection&apos;s IP
                          </Button>
                        </div>
                      </div>
                      <Row className="g-3 mb-3">
                        <Col md={6}><Form.Label className="small fw-bold text-dark">Location name</Form.Label>
                          <Form.Control placeholder="e.g. Head Office Workplace" value={formData.locationName}
                            onChange={(e) => updateField("locationName", e.target.value)} /></Col>
                        <Col md={6}><Form.Label className="small fw-bold text-dark">Location code <span className="text-muted extra-small">(auto)</span></Form.Label>
                          <Form.Control className="font-monospace text-uppercase" placeholder="Auto-generated" value={formData.locationCode}
                            onChange={(e) => updateField("locationCode", e.target.value.toUpperCase())} /></Col>
                      </Row>
                      {staticIpValid && (
                        <div className="org-location-notice is-success mt-3 p-3 rounded-3 bg-white border">
                          <FaNetworkWired size={16} className="me-2" /><strong>Static IP recorded</strong>
                          <div>IP: {formData.staticIp}. Static IP attendance is ready.</div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {locationMode === "manual" && (
                  <div id="manual-mode" className="manual-mode-card p-4 rounded-3 bg-white border">
                    <div className="org-location-notice is-success mt-0 p-3 rounded-3 bg-white border d-flex align-items-start gap-2">
                      <FaUserCheck size={18} className="mt-1 flex-shrink-0" />
                      <div>
                        <div className="fw-bold text-dark small mb-1">
                          Standard / Manual Attendance Active (No GPS or IP Lock)
                        </div>
                        <div className="text-muted extra-small">
                          Employees can punch in and punch out normally from web or mobile without GPS geofencing or a Static Office IP. You can enable location or Wi-Fi restrictions anytime later in Organization Settings.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4 — ORGANIZATION STRUCTURE */}
          {currentStep === 4 && (() => {
            const configuredCount = PART_A_KEYS.filter((k) =>
              (formData.masters[k] || []).some((row) => String(row.name || "").trim())
            ).length;
            return (
              <div className="org-master-setup">
                <div className="org-master-toolbar">
                  <div>
                    <div className="fw-bold text-dark small">Configure your Organization Structure</div>
                    <div className="text-muted extra-small">
                      Add Head Office departments, job designations and teams now, or anytime later from the dashboard setup checklist.
                    </div>
                  </div>
                  <span className="org-master-status is-optional">
                    {configuredCount} configured · optional
                  </span>
                </div>

                <div className="org-master-card">
                  <div className="org-master-card-header">
                    <div>
                      <span className="fw-bold text-dark small d-block">Departments, Designations &amp; Teams</span>
                      <span className="text-muted extra-small">Every section is optional. Codes are generated automatically and blank rows are ignored.</span>
                    </div>
                  </div>
                  <div className="org-master-card-body">
                    {PART_A_KEYS.map((key) => renderMasterSection(key))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* STEP 5 — SHIFTS, CALENDARS & LEAVE POLICIES */}
          {currentStep === 5 && (() => {
            const configuredCount = PART_B_KEYS.filter((k) =>
              (formData.masters[k] || []).some((row) => String(row.name || "").trim())
            ).length;
            return (
              <div className="org-master-setup">
                <div className="org-master-toolbar">
                  <div>
                    <div className="fw-bold text-dark small">Configure Shifts, Calendars &amp; Leave Policies</div>
                    <div className="text-muted extra-small">
                      Set working shifts, work calendars, holiday dates and leave allowances now, or later from the dashboard setup checklist.
                    </div>
                  </div>
                  <span className="org-master-status is-optional">
                    {configuredCount} configured · optional
                  </span>
                </div>

                <div className="org-master-card">
                  <div className="org-master-card-header">
                    <div>
                      <span className="fw-bold text-dark small d-block">Schedules, Workdays, Holidays &amp; Leave Rules</span>
                      <span className="text-muted extra-small">Every section is optional. Only filled rows are saved; codes are generated automatically.</span>
                    </div>
                  </div>
                  <div className="org-master-card-body">
                    {PART_B_KEYS.map((key) => renderMasterSection(key))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* STEP 6 — ROOT OWNER CONFIRMATION & LAUNCH */}
          {currentStep === 6 && (
            <div>
              <div className="p-4 mb-4 rounded-3 bg-light border">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <div className="onboarding-section-icon-badge"><FaCrown size={16} /></div>
                  <div>
                    <div className="fw-bold text-dark">Root Owner Confirmation</div>
                    <div className="text-muted extra-small">This account was created at signup and is bound automatically — no password is requested here.</div>
                  </div>
                </div>
                <Row className="g-3">
                  <Col md={3}>
                    <Form.Label className="small fw-bold text-dark">First Name <span className="text-danger">*</span></Form.Label>
                    <Form.Control
                      value={ownerForm.firstName}
                      isInvalid={!!validationErrors.ownerFirstName}
                      onChange={(e) => updateOwnerField("firstName", e.target.value)}
                    />
                    {validationErrors.ownerFirstName && (
                      <div className="text-danger extra-small mt-1">{validationErrors.ownerFirstName}</div>
                    )}
                  </Col>
                  <Col md={3}>
                    <Form.Label className="small fw-bold text-dark">Last Name <span className="text-muted extra-small">(optional)</span></Form.Label>
                    <Form.Control
                      value={ownerForm.lastName}
                      placeholder="Add a surname if you like"
                      onChange={(e) => updateOwnerField("lastName", e.target.value)}
                    />
                  </Col>
                  <Col md={3}>
                    <div className="text-muted extra-small">Email</div>
                    <div className="fw-bold text-dark">{ownerEmail || "\u2014"}</div>
                  </Col>
                  <Col md={3}>
                    <div className="text-muted extra-small">Mobile</div>
                    <div className="fw-bold text-dark">{ownerMobile || "\u2014"}</div>
                  </Col>
                </Row>
              </div>

              <div className="p-3 mb-4 rounded-3 border">
                <div className="fw-bold text-dark small mb-2 d-flex align-items-center gap-2"><FaLock size={13} /> Permanent ownership</div>
                <div className="text-muted small" style={{ lineHeight: 1.6 }}>
                  The account that created this organization is permanently locked as <strong>OWNER</strong>. Its role cannot be changed to ADMIN, HR, EMPLOYEE or any other role, and the account cannot be removed by another user.
                </div>
              </div>

              <div className="p-3 mb-4 rounded-3 border">
                <div className="fw-bold text-dark small mb-2">Seven default roles are ready</div>
                <div className="d-flex flex-wrap gap-2">
                  {["OWNER", "ADMIN", "HR", "EMPLOYEE", "PROJECT_MANAGER", "CHAIRMAN"].map((role) => (
                    <span className="badge bg-light text-dark border" key={role}>{role}</span>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-3 bg-light border">
                <div className="fw-bold text-dark small mb-2">Ready to launch</div>
                <div className="text-muted small">
                  Entity identity, statutory registrations, Head Office location and all mandatory workplace policies will be saved. You will land on <strong>/dashboard</strong> when setup completes.
                </div>
              </div>
            </div>
          )}

          {/* NAVIGATION */}
          <div className="d-flex align-items-center justify-content-between pt-4 mt-4 border-top flex-wrap gap-3">
            <Button type="button" variant="secondary" className="onboarding-nav-btn onboarding-prev-btn" onClick={handlePrev} disabled={loading || checkingAvailability}>
              <FaChevronLeft size={10} className="me-1" /> Back
            </Button>
            <div>
              {currentStep < 6 ? (
                <Button
                  type="button"
                  className="onboarding-nav-btn onboarding-next-btn"
                  onClick={handleNext}
                  loading={checkingAvailability}
                  loadingText="Checking availability..."
                  disabled={loading || checkingAvailability}
                >
                  Continue <FaChevronRight size={10} className="ms-1" />
                </Button>
              ) : (
                <Button type="submit" className="onboarding-nav-btn onboarding-submit-btn" loading={loading}
                  loadingText="Completing setup..." onClick={handleSubmit}>
                  <FaRocket className="me-2" /> Complete Setup &amp; Launch
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

