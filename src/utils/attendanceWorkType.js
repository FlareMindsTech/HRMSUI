/**
 * Shared 2-level attendance helpers (Level 1 Office Rules + Level 2 Employee Work Types).
 */

export const LEVEL1_PRIMARY_RULES = [
  {
    key: "STATIC_IP",
    title: "Office Wi-Fi (Static IP)",
    badge: "Office Network",
    desc: "Punch only from a registered office public IP.",
  },
  {
    key: "GEOFENCE",
    title: "Office location (Geofence)",
    badge: "Office Perimeter",
    desc: "Punch only inside the radius (mobile).",
  },
  {
    key: "ANY",
    title: "Either Wi-Fi or location",
    badge: "Flexible",
    desc: "One of the two is enough.",
  },
];

export const LEVEL1_ADVANCED_RULE = {
  key: "BOTH",
  title: "Both (strict)",
  badge: "Advanced",
  desc: "Both Office Wi-Fi and Office location must match.",
};

export const LEVEL1_ACTIVE_RULE_KEYS = new Set(["STATIC_IP", "GEOFENCE", "ANY", "BOTH"]);

export const LEGACY_RULE_LABELS = {
  MANUAL: "Legacy: Manual Override Only",
  BIOMETRIC: "Legacy: Biometric Integration",
  NONE: "Legacy: Manual / Standard Attendance",
  GPS: "Legacy: GPS",
};

export const getLegacyOfficeRuleNotice = (mode) => {
  const upper = String(mode || "").trim().toUpperCase();
  if (!upper || LEVEL1_ACTIVE_RULE_KEYS.has(upper)) return null;
  return LEGACY_RULE_LABELS[upper] || `Legacy: ${upper}`;
};

export const WORK_TYPE_OPTIONS = [
  {
    value: "OFFICE",
    label: "Office",
    description: "Punch only at the office (office Wi-Fi or office location)",
    workMode: "OFFICE",
    attendanceMode: "INHERIT",
  },
  {
    value: "REMOTE",
    label: "Remote / Hybrid",
    description: "Punch from anywhere; location saved when the device shares it",
    workMode: "OFFICE",
    attendanceMode: "NONE",
  },
  {
    value: "FIELD_GPS",
    label: "Field (phone)",
    description: "Punch from a phone at any site; GPS location is required and saved",
    workMode: "FIELD_GPS",
    attendanceMode: "INHERIT",
  },
  {
    value: "MANUAL",
    label: "Manual (no punch)",
    description: "No self punch; manager or HR enters the start and end times",
    workMode: "FIELD",
    attendanceMode: "INHERIT",
  },
];

export const WORK_TYPE_HELP_TEXT = "Field staff need a phone with GPS. Office staff can punch from a computer on the office network.";

/**
 * Resolves the UI Work Type key from a member's stored `(workMode, attendanceMode)`.
 * Keeps legacy `GPS` / `IP` member overrides intact until explicitly changed.
 */
export const deriveWorkTypeFromMember = ({ workMode, attendanceMode } = {}) => {
  const wm = String(workMode || "OFFICE").trim().toUpperCase();
  const am = String(attendanceMode || "INHERIT").trim().toUpperCase();
  if (wm === "FIELD") return "MANUAL";
  if (wm === "FIELD_GPS") return "FIELD_GPS";
  if (am === "NONE") return "REMOTE";
  if (am === "GPS") return "LEGACY_GPS";
  if (am === "IP") return "LEGACY_IP";
  return "OFFICE";
};

export const workTypeToStoredFields = (workType, fallback = {}) => {
  const match = WORK_TYPE_OPTIONS.find((opt) => opt.value === workType);
  if (match) {
    return {
      workMode: match.workMode,
      attendanceMode: match.attendanceMode,
    };
  }
  if (workType === "LEGACY_GPS") {
    return { workMode: "OFFICE", attendanceMode: "GPS" };
  }
  if (workType === "LEGACY_IP") {
    return { workMode: "OFFICE", attendanceMode: "IP" };
  }
  return {
    workMode: fallback.workMode || "OFFICE",
    attendanceMode: fallback.attendanceMode || "INHERIT",
  };
};

export const getWorkTypeDescription = (workType) => {
  if (workType === "LEGACY_GPS") return "Legacy per-member override: Office geofence GPS check";
  if (workType === "LEGACY_IP") return "Legacy per-member override: Static office IP check";
  return WORK_TYPE_OPTIONS.find((o) => o.value === workType)?.description || "";
};
