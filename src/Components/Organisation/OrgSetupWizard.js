import React, { useState, useRef, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import { SAAS_NAME, SAAS_LOGO } from "../../config/brand";
import { Row, Col, Form, InputGroup, Card } from "react-bootstrap";
import {
  FaBuilding,
  FaShieldAlt,
  FaMapMarkerAlt,
  FaSitemap,
  FaCrown,
  FaCheckCircle,
  FaArrowRight,
  FaChevronLeft,
  FaChevronRight,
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
  FaSearch,
  FaCrosshairs,
  FaNetworkWired,
} from "react-icons/fa";
import {
  createOrganization,
  fetchSystemSetupStatus,
  resolveMediaUrl,
  compressImageFile,
  uploadOrganizationLogo,
  setupHeadOffice as saveHeadOfficeSetup,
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

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "CAD", "AUD"];
const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "UTC",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];

const STEP_LABELS = [
  { num: 1, label: "Entity & Brand", subtitle: "Legal identity, logo and brand essentials", icon: FaBuilding },
  { num: 2, label: "Tax & Compliance", subtitle: "GST, PAN, TAN and statutory registrations", icon: FaShieldAlt },
  { num: 3, label: "HQ & Localization", subtitle: "Head Office address, timezone and locale", icon: FaMapMarkerAlt },
  { num: 4, label: "HQ Structure & Policies", subtitle: "Departments, roles, shifts and leave rules", icon: FaSitemap },
  { num: 5, label: "Owner & Launch", subtitle: "Permanent Owner and final go-live", icon: FaCrown },
];

/** One-click standard templates for the mandatory Head Office masters. */
export const HQ_STANDARD_PRESETS = {
  departments: [
    { name: "Human Resources", code: "HR" },
    { name: "Operations", code: "OPS" },
    { name: "Finance", code: "FIN" },
  ],
  designations: [
    { name: "Manager", code: "MGR" },
    { name: "Executive", code: "EXEC" },
  ],
  teams: [{ name: "Core Team", code: "CORE" }],
  shifts: [{ name: "General Shift", code: "GEN", startTime: "09:00", endTime: "18:00" }],
  workCalendars: [{
    name: "Standard 5-Day Week",
    code: "STD5",
    workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  }],
  holidayCalendars: [{ name: "National Holidays", code: "NHOL", year: String(new Date().getFullYear()) }],
  leaveTypes: [
    { name: "Casual Leave", code: "CL", category: "CASUAL" },
    { name: "Sick Leave", code: "SL", category: "SICK" },
    { name: "Earned Leave", code: "EL", category: "EARNED" },
  ],
};

export const DEFAULT_LEAVE_ENTITLEMENTS = { CL: 12, SL: 10, EL: 15 };

const cloneMasterRows = (rows = []) =>
  rows.map((row) => ({
    ...row,
    ...(Array.isArray(row.workingDays) ? { workingDays: [...row.workingDays] } : {}),
  }));

const MASTER_SECTIONS = [
  { key: "departments", label: "Departments", required: true, grid: "two", fields: [{ key: "name", label: "Department Name" }, { key: "code", label: "Code" }] },
  { key: "designations", label: "Designations", required: true, grid: "three", fields: [{ key: "name", label: "Designation Name" }, { key: "code", label: "Code" }, { key: "departmentCode", label: "Department" }] },
  { key: "teams", label: "Teams", required: false, grid: "three", fields: [{ key: "name", label: "Team Name" }, { key: "code", label: "Code" }, { key: "departmentCode", label: "Department" }] },
  { key: "shifts", label: "Shifts", required: true, grid: "four", fields: [{ key: "name", label: "Shift Name" }, { key: "code", label: "Code" }, { key: "startTime", label: "Start Time", type: "time" }, { key: "endTime", label: "End Time", type: "time" }] },
  { key: "workCalendars", label: "Work Calendar", required: true, grid: "two", fields: [{ key: "name", label: "Calendar Name" }, { key: "code", label: "Code" }] },
  { key: "holidayCalendars", label: "Holiday Calendar", required: true, grid: "three", fields: [{ key: "name", label: "Calendar Name" }, { key: "code", label: "Code" }, { key: "year", label: "Year", type: "number" }] },
  { key: "leaveTypes", label: "Leave Types", required: true, grid: "four", fields: [{ key: "name", label: "Leave Name" }, { key: "code", label: "Code" }, { key: "category", label: "Category", type: "category" }, { key: "daysPerYear", label: "Days / Year", type: "days" }] },
];

const PART_A_KEYS = ["departments", "designations", "teams"];
const PART_B_KEYS = ["shifts", "workCalendars", "holidayCalendars", "leaveTypes"];
const MANDATORY_MASTER_KEYS = [
  "departments",
  "designations",
  "shifts",
  "workCalendars",
  "holidayCalendars",
  "leaveTypes",
];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const WEEKDAY_SHORT = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };

const LEAVE_CATEGORIES = ["CASUAL", "SICK", "EARNED", "UNPAID", "MATERNITY", "PATERNITY", "COMPENSATORY", "OTHER"];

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

const defaultMasters = () => ({
  ...emptyMasters(),
  ...Object.fromEntries(
    Object.entries(HQ_STANDARD_PRESETS).map(([key, rows]) => [key, cloneMasterRows(rows)])
  ),
  leaveEntitlements: { ...DEFAULT_LEAVE_ENTITLEMENTS },
});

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
  locationCode: "HQ-LOC",
  locationAddress: "",
  latitude: "",
  longitude: "",
  radiusMeters: "200",
  staticIp: "",

  // Step 4 — Head Office Structure & Policies
  masters: defaultMasters(),
};

const readStoredForm = () => {
  try {
    const saved = sessionStorage.getItem("org_setup_form");
    if (!saved) return INITIAL_FORM;
    const parsed = JSON.parse(saved);
    const masters = {
      ...emptyMasters(),
      leaveEntitlements: { ...DEFAULT_LEAVE_ENTITLEMENTS },
      ...(parsed.masters || {}),
    };
    // Stale drafts with empty mandatory lists must never render blank tables.
    MANDATORY_MASTER_KEYS.forEach((key) => {
      if (!Array.isArray(masters[key]) || masters[key].length === 0) {
        masters[key] = cloneMasterRows(HQ_STANDARD_PRESETS[key] || []);
      }
    });
    if (!masters.leaveEntitlements || Object.keys(masters.leaveEntitlements).length === 0) {
      masters.leaveEntitlements = { ...DEFAULT_LEAVE_ENTITLEMENTS };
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
    return saved >= 1 && saved <= 5 ? saved : 1;
  });
  const [formData, setFormData] = useState(readStoredForm);
  const [ownerForm, setOwnerForm] = useState(() => ({
    firstName: formData.ownerFirstName || ownerNameParts.firstName,
    lastName:
      formData.ownerLastName !== undefined ? formData.ownerLastName : ownerNameParts.lastName,
  }));
  const [existingOrg, setExistingOrg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [validationErrors, setValidationErrors] = useState({});
  const [logoError, setLogoError] = useState("");
  const [showHelpModal, setShowHelpModal] = useState(false);
  const fileInputRef = useRef(null);
  const logoFileRef = useRef(null);

  // Step 3 — shared, Light-Mode location search / GPS / IP helpers
  const [locationQuery, setLocationQuery] = useState("");
  const [placeResults, setPlaceResults] = useState([]);
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeSearchError, setPlaceSearchError] = useState("");
  const [showPlaceResults, setShowPlaceResults] = useState(false);
  const [locationNotice, setLocationNotice] = useState(null);
  const [locationMode, setLocationMode] = useState("gps");
  const [locating, setLocating] = useState(false);
  const [detectingIp, setDetectingIp] = useState(false);
  const placeRequestRef = useRef(null);
  const skipNextSearchRef = useRef(false);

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

  const addressPatchForPlace = (previous, place) => {
    const addressLine = formatPlaceAddress(place);
    const patch = {};
    if (!String(previous.locationAddress || "").trim()) patch.locationAddress = addressLine;
    if (!String(previous.address || "").trim()) patch.address = addressLine;
    if (!String(previous.city || "").trim() && place.city) patch.city = place.city;
    if (!String(previous.state || "").trim() && place.state) patch.state = place.state;
    if ((!String(previous.country || "").trim() || previous.country === "India") && place.country) {
      patch.country = place.country;
    }
    if (!String(previous.pincode || "").trim() && place.postcode) patch.pincode = place.postcode;
    return patch;
  };

  // Debounced Nominatim lookup (the explicit Search button calls it directly).
  const runPlaceSearch = useCallback(async (term) => {
    const query = String(term || "").trim();
    if (query.length < 3) {
      setPlaceResults([]);
      setShowPlaceResults(false);
      setPlaceSearchError(query ? "Type at least 3 characters to search." : "");
      return;
    }
    if (placeRequestRef.current) placeRequestRef.current.abort();
    const controller = new AbortController();
    placeRequestRef.current = controller;
    setPlaceSearching(true);
    setPlaceSearchError("");
    setShowPlaceResults(true);
    try {
      const places = await searchPlaces(query, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setPlaceResults(places);
      if (places.length === 0) {
        setPlaceSearchError("No matching places found. Try a shorter address or enter coordinates manually.");
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      setPlaceResults([]);
      setPlaceSearchError(err.message || "Place search failed. Please enter the address manually.");
    } finally {
      if (!controller.signal.aborted) setPlaceSearching(false);
    }
  }, []);

  useEffect(() => {
    if (currentStep !== 3) return undefined;
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return undefined;
    }
    const term = locationQuery.trim();
    if (term.length < 3) {
      setPlaceResults([]);
      setPlaceSearchError("");
      return undefined;
    }
    const timer = setTimeout(() => runPlaceSearch(term), 350);
    return () => {
      clearTimeout(timer);
      if (placeRequestRef.current) placeRequestRef.current.abort();
    };
  }, [locationQuery, currentStep, runPlaceSearch]);

  const applyPlaceToForm = (place) => {
    skipNextSearchRef.current = true;
    setFormData((prev) => {
      const patch = addressPatchForPlace(prev, place);
      const addressLine = formatPlaceAddress(place);
      const next = {
        ...prev,
        ...patch,
        // An explicit search selection always becomes the workplace address;
        // HQ identity fields are only filled when still empty.
        locationAddress: addressLine || prev.locationAddress,
        locationName:
          !String(prev.locationName || "").trim() || prev.locationName === DEFAULT_LOCATION_NAME
            ? place.name || DEFAULT_LOCATION_NAME
            : prev.locationName,
        latitude: place.latitude,
        longitude: place.longitude,
        staticIp: "",
      };
      return persistForm(next);
    });
    setLocationQuery(place.name || place.displayName || "");
    setPlaceResults([]);
    setShowPlaceResults(false);
    setPlaceSearchError("");
    clearFieldErrors([
      "locationName", "latitude", "longitude", "radiusMeters", "staticIp",
      "address", "city", "state", "country", "pincode",
    ]);
    setLocationNotice({
      variant: "success",
      message: `Location selected: ${place.name} (${place.latitude}, ${place.longitude}).`,
    });
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setLocationNotice(null);
    try {
      const { latitude, longitude } = await getCurrentCoordinates({ purpose: "fill your Head Office location" });
      const lat = Number(Number(latitude).toFixed(6));
      const lng = Number(Number(longitude).toFixed(6));
      setFormData((prev) => persistForm({ ...prev, latitude: lat, longitude: lng, staticIp: "" }));
      clearFieldErrors(["latitude", "longitude", "radiusMeters", "staticIp"]);
      setLocationNotice({ variant: "success", message: `Current location captured (${lat}, ${lng}).` });

      // Best-effort reverse geocoding fills only empty address fields.
      try {
        const place = await reverseGeocode(lat, lng);
        if (place) {
          setFormData((prev) => persistForm({ ...prev, ...addressPatchForPlace(prev, place) }));
          const addressLine = formatPlaceAddress(place);
          if (addressLine) {
            setLocationNotice({ variant: "success", message: `Current location captured: ${addressLine}` });
          }
        }
      } catch (e) {
        /* coordinates are already saved */
      }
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
    const step = Math.max(1, Math.min(5, next));
    setCurrentStep(step);
    sessionStorage.setItem("org_setup_step", String(step));
  };

  const updateMasterRow = (key, index, field, value) => {
    setFormData((prev) => {
      const rows = (prev.masters[key] || []).map((row, i) =>
        i === index ? { ...row, [field]: value } : row
      );
      return persistForm({ ...prev, masters: { ...prev.masters, [key]: rows } });
    });
  };

  const addMasterRow = (key) => {
    const defaults = HQ_STANDARD_PRESETS[key]?.[0] || { name: "", code: "" };
    setFormData((prev) => {
      const rows = [...(prev.masters[key] || []), { ...defaults }];
      return persistForm({ ...prev, masters: { ...prev.masters, [key]: rows } });
    });
  };

  const removeMasterRow = (key, index) => {
    setFormData((prev) => {
      const rows = (prev.masters[key] || []).filter((_, i) => i !== index);
      return persistForm({ ...prev, masters: { ...prev.masters, [key]: rows } });
    });
  };

  const applyPresetsForKeys = (keys) => {
    setFormData((prev) => {
      const masters = { ...prev.masters };
      keys.forEach((key) => {
        if (HQ_STANDARD_PRESETS[key]) masters[key] = cloneMasterRows(HQ_STANDARD_PRESETS[key]);
      });
      if (keys.includes("leaveTypes")) {
        masters.leaveEntitlements = { ...DEFAULT_LEAVE_ENTITLEMENTS };
      }
      return persistForm({ ...prev, masters });
    });
    clearFieldErrors(keys);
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

  const updateLeaveEntitlement = (code, value) => {
    const key = String(code || "").trim().toUpperCase();
    if (!key) return;
    setFormData((prev) => {
      const masters = { ...prev.masters };
      masters.leaveEntitlements = {
        ...(masters.leaveEntitlements || {}),
        [key]: value === "" ? "" : Number(value),
      };
      return persistForm({ ...prev, masters });
    });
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

  const validateStep = (step) => {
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
      if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        errs.email = "Please enter a valid corporate email.";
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
      if (formData.registrationNumber && !/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(String(formData.registrationNumber).trim()) && !/^[A-Z]{3}-[0-9]{4}$/.test(String(formData.registrationNumber).trim())) {
        errs.registrationNumber = "CIN must be a valid 21-character CIN or 8-character LLPIN (e.g. LU12345ABC12345678 or ABC-1234).";
      }
      if (formData.tan && !/^[A-Z]{4}[0-9]{5}[A-Z]$/.test(String(formData.tan).trim())) {
        errs.tan = "TAN must match format: 4 uppercase letters + 5 digits + 1 letter (e.g. DELH12345A).";
      }
      if (formData.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(formData.gstin).trim())) {
        errs.gstin = "GSTIN must match format: 2 digits + 5 uppercase letters + 4 digits + 1 uppercase/number + Z + 1 alphanumeric (e.g. 07ABCDE1234F1Z5).";
      }
      if (formData.pfNumber && !/^[A-Z0-9\s]+$/.test(String(formData.pfNumber).trim())) {
        errs.pfNumber = "EPFO / PF must be alphanumeric.";
      }
      if (formData.esiNumber && !/^[A-Z0-9\s]+$/.test(String(formData.esiNumber).trim())) {
        errs.esiNumber = "ESIC must be alphanumeric.";
      }
      if (formData.msmeNumber && !/^(UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}|[A-Z0-9\s]+)$/.test(String(formData.msmeNumber).trim())) {
        errs.msmeNumber = "MSME / Udyam must match format: UDYAM-AA-99-9999999 or alphanumeric.";
      }
      if (formData.lin && !/^[0-9]{10}$/.test(String(formData.lin).trim())) {
        errs.lin = "LIN must be a 10-digit number.";
      }
      if (formData.professionalTaxNumber && !/^[A-Z0-9\s]+$/.test(String(formData.professionalTaxNumber).trim())) {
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
        ["locationName", "HQ Workplace Location name"],
        ["locationCode", "HQ Workplace Location code"],
      ]) {
        if (!String(formData[key] || "").trim()) errs[key] = `${label} is required.`;
      }
      // Either a valid geofence (coordinates + radius) OR a valid static IP.
      const latValid = isCoordinate(formData.latitude, -90, 90);
      const lngValid = isCoordinate(formData.longitude, -180, 180);
      const hasCoordinates = latValid && lngValid;
      const trimmedStaticIp = String(formData.staticIp || "").trim();
      const isPrivateIp = isPrivateOrReservedIpv4(trimmedStaticIp);
      const hasStaticIp = isValidIp(trimmedStaticIp);
      const radius = formData.radiusMeters === "" ? 200 : Number(formData.radiusMeters);
      const hasRadius = Number.isFinite(radius) && radius >= 10;

      if (formData.latitude !== "" && !latValid) {
        errs.latitude = "Latitude must be a number between -90 and 90.";
      }
      if (formData.longitude !== "" && !lngValid) {
        errs.longitude = "Longitude must be a number between -180 and 180.";
      }
      if (formData.latitude !== "" && formData.longitude === "") {
        errs.longitude = "Longitude is required when Latitude is provided.";
      }
      if (formData.longitude !== "" && formData.latitude === "") {
        errs.latitude = "Latitude is required when Longitude is provided.";
      }
      if (hasCoordinates && !hasRadius) {
        errs.radiusMeters = "Radius must be at least 10 metres.";
      }
      if (trimmedStaticIp && isPrivateIp) {
        errs.staticIp = PRIVATE_IP_ERROR;
      } else if (trimmedStaticIp && !hasStaticIp) {
        errs.staticIp = "Enter a valid public IPv4 or IPv6 address.";
      }
      if (!hasCoordinates && !hasStaticIp) {
        errs.latitude = "Enter valid Latitude + Longitude (with Radius), or provide a valid public Static IP.";
        if (!errs.staticIp) {
          errs.staticIp = "A valid public Static IP is required when coordinates are not provided.";
        }
      }
    }

    if (step === 4) {
      for (const section of MASTER_SECTIONS) {
        const rows = formData.masters[section.key] || [];
        if (section.required && rows.length === 0) {
          errs[section.key] = `Add at least one ${section.label.toLowerCase()} entry (or apply the standard defaults).`;
        } else if (rows.some((row) => !String(row.name || "").trim() || !String(row.code || "").trim())) {
          errs[section.key] = `Every ${section.label.toLowerCase()} entry needs a name and a code.`;
        }
      }
    }

    if (step === 5) {
      if (!String(ownerForm.firstName || "").trim()) {
        errs.ownerFirstName = "First Name is required.";
      }
    }

    // No password is ever requested at this stage — credentials came from signup.
    setValidationErrors(errs);
    setError("");
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) {
      if (currentStep === 2) {
        toast.error("Please fix the validation errors in Tax & Compliance step before continuing.");
      }
      return;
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

  const buildOrganizationPayload = () => ({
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
    // Creator identity from Step 5 editable fields — no password is sent.
    firstName: String(ownerForm.firstName || "").trim() || ownerNameParts.firstName,
    lastName: String(ownerForm.lastName || "").trim(),
    ownerFirstName: String(ownerForm.firstName || "").trim() || ownerNameParts.firstName,
    ownerLastName: String(ownerForm.lastName || "").trim(),
    ownerEmail: ownerEmail.toLowerCase(),
    ownerMobileNo: ownerMobile,
  });

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    for (let step = 1; step <= 5; step += 1) {
      if (!validateStep(step)) {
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

      // Mandatory HQ masters — saved under the organization's Head Office branch.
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
        location: {
          locationName: formData.locationName.trim(),
          locationCode: formData.locationCode.trim().toUpperCase(),
          locationAddress: formData.locationAddress?.trim() || formData.address.trim(),
          address: formData.locationAddress?.trim() || formData.address.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          country: formData.country.trim(),
          pincode: formData.pincode.trim(),
          latitude: formData.latitude === "" ? undefined : Number(formData.latitude),
          longitude: formData.longitude === "" ? undefined : Number(formData.longitude),
          radiusMeters: Number(formData.radiusMeters || 200),
          staticIp: formData.staticIp?.trim() || "",
          timeZone: formData.timeZone,
        },
        ...formData.masters,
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

      const hasStep2FieldErrors =
        backendErrors && Object.keys(backendErrors).some((key) => step2Fields.includes(key));
      const mentionsStatutory =
        /statutory|compliance|\bpan\b|\btan\b|\bgstin\b|\bcin\b|incorporation\s*date|\bepfo\b|\besic\b|\bmsme\b|\budyam\b|\blin\b|professional\s*tax/i.test(
          fullErrorMessage
        );

      if (backendErrors) {
        setValidationErrors((prev) => ({ ...prev, ...backendErrors }));
      }
      if (hasStep2FieldErrors || mentionsStatutory) {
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
    const rows = formData.masters[key] || [];
    const complete =
      rows.length > 0 &&
      !rows.some((row) => !String(row.name || "").trim() || !String(row.code || "").trim());
    const statusText = complete
      ? `${rows.length} ready`
      : section.required
        ? "Required"
        : "Optional";
    const showActionHeader = key === "departments" || key === "shifts";
    const departments = formData.masters.departments || [];

    return (
      <div className="org-master-section" key={key}>
        <div className="org-master-section-header">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="fw-bold text-dark small">{section.label}</span>
            {section.required && <span className="text-danger extra-small">* at least 1</span>}
          </div>
          <span className={`org-master-status ${complete ? "is-complete" : section.required ? "is-required" : "is-optional"}`}>
            {statusText}
          </span>
        </div>

        {validationErrors[key] && (
          <div className="text-danger small mb-2 d-flex align-items-center gap-1">
            <FaExclamationTriangle size={11} /> {validationErrors[key]}
          </div>
        )}

        <div className={`org-master-grid org-master-grid--${section.grid} org-master-head`}>
          {section.fields.map((field) => <span key={field.key}>{field.label}</span>)}
          {showActionHeader ? <span>Action</span> : <span aria-hidden="true" />}
        </div>

        {rows.length === 0 && (
          <div className="text-muted extra-small py-2">No entries yet — add one or load the preset.</div>
        )}

        {rows.map((row, index) => (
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
                return (
                  <Form.Control
                    key={field.key}
                    size="sm"
                    type="number"
                    min="0"
                    value={(formData.masters.leaveEntitlements || {})[row.code] ?? 12}
                    placeholder="12"
                    onChange={(e) => updateLeaveEntitlement(row.code, e.target.value)}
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
                    {departments.map((department, departmentIndex) => (
                      <option key={`${department.code}-${departmentIndex}`} value={department.code}>
                        {department.name} ({department.code})
                      </option>
                    ))}
                  </Form.Select>
                );
              }
              return (
                <Form.Control
                  key={field.key}
                  size="sm"
                  type={field.type || "text"}
                  value={row[field.key] || ""}
                  placeholder={field.label}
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
                Set up your organization in five guided steps, including the Head Office masters required before you add Members &amp; Staff.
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
              Complete the 5 mandatory steps to configure your entity, statutory registrations, Head Office, workplace policies and permanent Owner.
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
                <li>Mandatory Departments, Designations, Shifts, Work Calendar, Holiday Calendar and Leave Types</li>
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
                      currentStep === 4 ? <FaSitemap size={16} /> : <FaCrown size={16} />}
              </div>
              <div>
                <h5 className="fw-bold mb-1 text-dark" style={{ fontSize: "16px" }}>
                  {[
                    "",
                    "Step 1: Entity & Brand Identity",
                    "Step 2: Tax & Regulatory Compliance",
                    "Step 3: Head Office (HQ) & Localization",
                    "Step 4: Head Office Structure & Workplace Policies",
                    "Step 5: Root Owner Confirmation & Launch",
                  ][currentStep]}
                </h5>
                <span className="extra-small text-muted d-block">
                  Fields marked with <span className="text-danger fw-bold">*</span> are mandatory. All 5 steps are required before entering HRMS.
                </span>
              </div>
            </div>
            <span className="onboarding-enterprise-pill">Step {currentStep} of 5</span>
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
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ORGANIZATION CODE <span className="text-danger">*</span></Form.Label>
                  <InputGroup hasValidation>
                    <InputGroup.Text className="bg-light text-muted px-3 border-end-0"><FaBarcode size={14} /></InputGroup.Text>
                    <Form.Control required className="font-monospace text-uppercase" placeholder="e.g. ACME"
                      value={formData.organizationCode} isInvalid={!!validationErrors.organizationCode}
                      onChange={(e) => updateField("organizationCode", e.target.value.toUpperCase().replace(/\s+/g, "_"))} />
                  </InputGroup>
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">LEGAL REGISTERED NAME <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Full legal registered name" value={formData.legalName}
                    isInvalid={!!validationErrors.legalName} onChange={(e) => updateField("legalName", e.target.value)} />
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">BRAND / DISPLAY TITLE <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Brand or display name" value={formData.displayName}
                    isInvalid={!!validationErrors.displayName} onChange={(e) => updateField("displayName", e.target.value)} />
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
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">INDUSTRY SECTOR <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Enter industry sector" value={formData.industry}
                    isInvalid={!!validationErrors.industry} onChange={(e) => updateField("industry", e.target.value)} />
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
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CONTACT PHONE <span className="text-danger">*</span></Form.Label>
                  <Form.Control type="tel" required placeholder="Enter phone number" value={formData.phone}
                    isInvalid={!!validationErrors.phone} onChange={(e) => updateField("phone", e.target.value)} />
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
                  <Form.Control className="font-monospace" placeholder="Corporate Identification Number"
                    value={formData.registrationNumber} isInvalid={!!validationErrors.registrationNumber}
                    onChange={(e) => updateField("registrationNumber", e.target.value)} />
                  {validationErrors.registrationNumber && <Form.Text className="text-danger extra-small mt-1">{validationErrors.registrationNumber}</Form.Text>}
                  <Form.Text className="text-muted extra-small">Saved as Organization.registrationNumber.</Form.Text>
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
                  {validationErrors.tan && <Form.Text className="text-danger extra-small mt-1">{validationErrors.tan}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">GSTIN <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="15-digit GSTIN"
                    value={formData.gstin} isInvalid={!!validationErrors.gstin}
                    onChange={(e) => updateField("gstin", e.target.value.toUpperCase())} />
                  {validationErrors.gstin && <Form.Text className="text-danger extra-small mt-1">{validationErrors.gstin}</Form.Text>}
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
                  {validationErrors.pfNumber && <Form.Text className="text-danger extra-small mt-1">{validationErrors.pfNumber}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">ESIC REGISTRATION <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="ESIC registration code"
                    value={formData.esiNumber} isInvalid={!!validationErrors.esiNumber}
                    onChange={(e) => updateField("esiNumber", e.target.value.toUpperCase())} />
                  {validationErrors.esiNumber && <Form.Text className="text-danger extra-small mt-1">{validationErrors.esiNumber}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">MSME / UDYAM NUMBER <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Udyam registration number"
                    value={formData.msmeNumber} isInvalid={!!validationErrors.msmeNumber}
                    onChange={(e) => updateField("msmeNumber", e.target.value.toUpperCase())} />
                  {validationErrors.msmeNumber && <Form.Text className="text-danger extra-small mt-1">{validationErrors.msmeNumber}</Form.Text>}
                </Col>
              </Row>
              <Row className="g-4 mb-2">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">LABOUR IDENTIFICATION (LIN) <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Labour Identification Number"
                    value={formData.lin} isInvalid={!!validationErrors.lin}
                    onChange={(e) => updateField("lin", e.target.value.toUpperCase())} />
                  {validationErrors.lin && <Form.Text className="text-danger extra-small mt-1">{validationErrors.lin}</Form.Text>}
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">PROFESSIONAL TAX NO <span className="text-muted small">(Optional)</span></Form.Label>
                  <Form.Control className="font-monospace text-uppercase" placeholder="Professional tax registration number"
                    value={formData.professionalTaxNumber} isInvalid={!!validationErrors.professionalTaxNumber}
                    onChange={(e) => updateField("professionalTaxNumber", e.target.value.toUpperCase())} />
                  {validationErrors.professionalTaxNumber && <Form.Text className="text-danger extra-small mt-1">{validationErrors.professionalTaxNumber}</Form.Text>}
                </Col>
              </Row>
            </div>
          )}

          {currentStep === 3 && (
            <div>
              <Row className="g-4 mb-4">
                <Col md={12}>
                  <Form.Label className="small fw-bold text-dark">HQ STREET ADDRESS <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Street address, building, suite" value={formData.address}
                    isInvalid={!!validationErrors.address} onChange={(e) => updateField("address", e.target.value)} />
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">CITY <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="City" value={formData.city} isInvalid={!!validationErrors.city}
                    onChange={(e) => updateField("city", e.target.value)} />
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">STATE <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="State / Province" value={formData.state} isInvalid={!!validationErrors.state}
                    onChange={(e) => updateField("state", e.target.value)} />
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">COUNTRY <span className="text-danger">*</span></Form.Label>
                  <Form.Control required placeholder="Country" value={formData.country} isInvalid={!!validationErrors.country}
                    onChange={(e) => updateField("country", e.target.value)} />
                </Col>
                <Col md={6}>
                  <Form.Label className="small fw-bold text-dark">POSTAL CODE <span className="text-danger">*</span></Form.Label>
                  <Form.Control required className="font-monospace" placeholder="Postal / ZIP code" value={formData.pincode}
                    isInvalid={!!validationErrors.pincode} onChange={(e) => updateField("pincode", e.target.value)} />
                </Col>
              </Row>
              <Row className="g-4 mb-4">
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">CURRENCY <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.currency}
                    onChange={(e) => updateField("currency", e.target.value)}>
                    {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">TIME ZONE <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.timeZone}
                    onChange={(e) => updateField("timeZone", e.target.value)}>
                    {TIMEZONES.map((timezone) => <option key={timezone} value={timezone}>{timezone}</option>)}
                  </Form.Select>
                </Col>
                <Col md={4}>
                  <Form.Label className="small fw-bold text-dark">FINANCIAL YEAR START <span className="text-danger">*</span></Form.Label>
                  <Form.Select required className="onboarding-dash-select" value={formData.financialYearStart}
                    onChange={(e) => updateField("financialYearStart", e.target.value)}>
                    <option value="04-01">April 1st (IN / UK)</option>
                    <option value="01-01">January 1st (Calendar)</option>
                    <option value="07-01">July 1st (AU / NZ)</option>
                    <option value="10-01">October 1st</option>
                  </Form.Select>
                </Col>
              </Row>

              <div className="p-3 mb-3 rounded-3 bg-light border org-workplace-location-card">
                <div className="fw-bold text-dark small mb-1">Office Attendance Verification (HQ Location) *</div>
                <div className="text-muted extra-small mb-3">Saved under the Head Office branch for attendance verification.</div>
                <div className="org-setup-seg-group mb-4" role="tablist" aria-label="HQ Location mode selector">
                  <button
                    type="button"
                    className={`org-setup-seg-btn${locationMode === "gps" ? " is-active" : ""}`}
                    onClick={() => setLocationMode("gps")}
                    role="tab"
                    aria-controls="gps-mode"
                    aria-selected={locationMode === "gps"}
                  >
                    <span className="org-setup-seg-title">GPS Radius</span>
                    <small className="org-setup-seg-sub">Recommended</small>
                  </button>
                  <button
                    type="button"
                    className={`org-setup-seg-btn${locationMode === "staticIp" ? " is-active" : ""}`}
                    onClick={() => setLocationMode("staticIp")}
                    role="tab"
                    aria-controls="static-ip-mode"
                    aria-selected={locationMode === "staticIp"}
                  >
                    <span className="org-setup-seg-title">Static IP</span>
                    <small className="org-setup-seg-sub">Fixed ISP IP</small>
                  </button>
                </div>

                {locationMode === "gps" && (
                  <div id="gps-mode" className="gps-mode-card p-4 rounded-3 bg-white border">
                    <p className="text-muted extra-small mb-3">Set a geofence around your Head Office. Employees punching in must be within this radius.</p>
                    {formData.address && formData.city && formData.state && (
                      <div className="mb-3">
                        <Button variant="outline-primary" size="sm" className="w-100" onClick={() => {
                          const address = [formData.address, formData.city, formData.state, formData.pincode].filter(Boolean).join(", ");
                          searchPlaces(address).then((places) => {
                            if (places && places.length > 0) {
                              const place = places[0];
                              setFormData((previous) => ({
                                ...previous,
                                workplaceAddress: place.displayName || place.name || "",
                                locationAddress: place.displayName || place.name || "",
                                latitude: place.latitude || "",
                                longitude: place.longitude || "",
                                radiusMeters: "200",
                                locationName: place.name || formData.locationName || "Head Office Workplace",
                                locationCode: place.id || formData.locationCode || "HQ-LOC",
                              }));
                              toast.success("Location auto-filled", "Head Office address auto-geocoded and saved.");
                            } else {
                              toast.info("No match found", "The address could not be geocoded. Please search manually or use current location.");
                            }
                          });
                        }}><FaMapMarkerAlt size={14} /> Use HQ Address Above</Button>
                      </div>
                    )}
                    <div className="mb-3">
                      <Form.Label className="small fw-bold text-dark">Search Office Place / Landmark</Form.Label>
                      <div className="org-place-search">
                        <div className="org-place-search-input">
                          <InputGroup>
                            <InputGroup.Text className="bg-white text-muted px-3 border-end-0"><FaSearch size={14} /></InputGroup.Text>
                            <Form.Control value={locationQuery} placeholder="e.g. 1 MG Road, Mumbai"
                              onChange={(e) => setLocationQuery(e.target.value)}
                              onFocus={() => { if (placeResults.length) setShowPlaceResults(true); }}
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); runPlaceSearch(locationQuery); } }} />
                          </InputGroup>
                          {showPlaceResults && locationQuery.trim().length >= 3 && (
                            <div className="org-place-results" role="listbox">
                              {placeSearching && <div className="org-place-result-empty">Searching places...</div>}
                              {!placeSearching && placeResults.length === 0 && <div className="org-place-result-empty">No matching places found.</div>}
                              {placeResults.map((place) => (
                                <button type="button" key={place.id} className="org-place-result" onClick={() => applyPlaceToForm(place)}>
                                  <span className="org-place-result-icon"><FaMapMarkerAlt size={14} /></span>
                                  <span className="org-place-result-body">
                                    <span className="org-place-result-title">{place.name}</span>
                                    <span className="org-place-result-meta">{[place.street, place.city, place.state, place.postcode, place.country].filter(Boolean).join(", ") || place.displayName}</span>
                                    <span className="org-place-result-coords">{place.latitude}, {place.longitude}</span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <Button variant="outline-primary" size="sm" icon={FaSearch} disabled={placeSearching}
                          className="org-place-search-btn"
                          onClick={() => runPlaceSearch(locationQuery)}>Search</Button>
                        <Button variant="outline-secondary" size="sm" icon={FaCrosshairs} loading={locating}
                          className="org-place-locate-btn"
                          loadingText="Locating..." onClick={handleUseCurrentLocation}>Use Current Location</Button>
                      </div>
                      {placeSearchError && <div className="text-danger small mt-2 d-flex align-items-center gap-1"><FaExclamationTriangle size={11} /> {placeSearchError}</div>}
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
                        <Col md={4}><Form.Label className="form-label small">Location code</Form.Label>
                          <Form.Control className="font-monospace text-uppercase" placeholder="e.g. HQ-LOC" value={formData.locationCode}
                            onChange={(e) => updateField("locationCode", e.target.value.toUpperCase())} /></Col>
                        <Col md={4}><Form.Label className="form-label small">Workplace address</Form.Label>
                          <Form.Control placeholder="e.g. 1 MG Road, Bangalore 560001" value={formData.workplaceAddress || formData.locationAddress || ""}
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
                        <Col md={6}><Form.Label className="small fw-bold text-dark">Location code</Form.Label>
                          <Form.Control className="font-monospace text-uppercase" placeholder="e.g. HQ-LOC" value={formData.locationCode}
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
              </div>
            </div>
          )}

          {/* STEP 4 — HQ STRUCTURE & WORKPLACE POLICIES */}
          {currentStep === 4 && (
            <div className="org-master-setup">
              <div className="org-master-toolbar">
                <div>
                  <div className="fw-bold text-dark small">Mandatory before Members &amp; Staff can be added</div>
                  <div className="text-muted extra-small">
                    Standard values are already filled in — customize them inline or reset with one click.
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={FaCheckCircle}
                  onClick={() => applyPresetsForKeys([...PART_A_KEYS, ...PART_B_KEYS])}
                >
                  Reset to Standard Defaults
                </Button>
              </div>

              {[
                { title: "Part A — Organization Structure", keys: PART_A_KEYS },
                { title: "Part B — Shifts, Calendars & Leave Policies", keys: PART_B_KEYS },
              ].map((part) => (
                <div className="org-master-card" key={part.title}>
                  <div className="org-master-card-header">
                    <span className="fw-bold text-dark small">{part.title}</span>
                    <button
                      type="button"
                      className="org-master-preset-link"
                      onClick={() => applyPresetsForKeys(part.keys)}
                    >
                      Load Preset
                    </button>
                  </div>
                  <div className="org-master-card-body">
                    {part.keys.map((key) => renderMasterSection(key))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 5 — ROOT OWNER CONFIRMATION & LAUNCH */}
          {currentStep === 5 && (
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
            <Button type="button" variant="secondary" className="onboarding-nav-btn onboarding-prev-btn" onClick={handlePrev} disabled={loading}>
              <FaChevronLeft size={10} className="me-1" /> Back
            </Button>
            <div>
              {currentStep < 5 ? (
                <Button type="button" className="onboarding-nav-btn onboarding-next-btn" onClick={handleNext} disabled={loading}>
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

