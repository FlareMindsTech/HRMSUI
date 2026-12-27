/**
 * Date & Time Formatting Utilities
 */

/**
 * Format an ISO Date string or Date object into a readable 12-hour time (e.g., "09:05 AM")
 * @param {string | Date} dateInput
 * @returns {string} Formatted time string or "--:--"
 */
export const formatTime = (dateInput) => {
  if (!dateInput) return "--:--";
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "--:--";
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "--:--";
  }
};

/**
 * Format an ISO Date string or Date object into a readable date string (e.g., "Tuesday, Aug 18, 2026")
 * @param {string | Date} [dateInput]
 * @returns {string} Formatted full date string
 */
export const formatFullDate = (dateInput = new Date()) => {
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
};

/**
 * Format a "YYYY-MM-DD" business date (or Date / ISO string) as "26 Dec 2026".
 * Plain YYYY-MM-DD strings are read as local calendar dates, so the day never
 * shifts with the timezone. Returns the input unchanged when it can't be read.
 * @param {string | Date} value
 * @param {{ weekday?: boolean }} [options]
 * @returns {string}
 */
export const formatShortDate = (value, { weekday = false } = {}) => {
  if (!value) return "-";
  const raw = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value;
  const date = new Date(raw);
  if (isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", {
    ...(weekday ? { weekday: "short" } : {}),
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};
