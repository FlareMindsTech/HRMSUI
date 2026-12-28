/**
 * A random id for this browser/phone, created once and kept in local storage.
 * The server uses it for "Registered devices only" punch safety. It carries no
 * personal data.
 */
const STORAGE_KEY = "hrms.deviceId";

const makeId = () => {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  const part = () => Math.random().toString(36).slice(2, 10);
  return `${part()}-${part()}-${part()}-${Date.now().toString(36)}`;
};

export const getDeviceId = () => {
  try {
    let id = window.localStorage.getItem(STORAGE_KEY);
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = makeId();
      window.localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
};

export const deviceHeaders = () => {
  const id = getDeviceId();
  return id ? { "X-Device-Id": id } : {};
};
