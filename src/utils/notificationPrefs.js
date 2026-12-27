/**
 * Per-user, per-device notification preferences (kept in the browser).
 * Only controls the live pop-up; the bell list always receives everything.
 */
const keyFor = (userId) => `hrms.notifyPopups.${userId || "anon"}`;

export const getPopupAlertsEnabled = (userId) => {
  try {
    return window.localStorage.getItem(keyFor(userId)) !== "off";
  } catch {
    return true;
  }
};

export const setPopupAlertsEnabled = (userId, enabled) => {
  try {
    window.localStorage.setItem(keyFor(userId), enabled ? "on" : "off");
  } catch {
    // storage unavailable: keep default (on)
  }
};
