import { apiFetch } from "../../config/api";

const unwrap = async (promise, fallback) => {
  const res = await promise;
  if (!res.ok || res.data?.success === false) {
    throw new Error(res.data?.message || fallback);
  }
  return res.data?.data;
};

const id = (value) => encodeURIComponent(String(value || ""));

export const fetchLetterDraftsApi = (userId) =>
  unwrap(apiFetch(`/api/hr-letters/draft/${id(userId)}`), "Failed to load letter details.");

export const issueLetterApi = (userId, body) =>
  unwrap(apiFetch(`/api/hr-letters/${id(userId)}`, { method: "POST", body: JSON.stringify(body) }), "Failed to issue the letter.");

export const fetchEmployeeLettersApi = (userId) =>
  unwrap(apiFetch(`/api/hr-letters/employee/${id(userId)}`), "Failed to load letters.");

export const fetchMyLettersApi = () => unwrap(apiFetch("/api/hr-letters/my"), "Failed to load your letters.");

export const fetchLetterApi = (letterId) => unwrap(apiFetch(`/api/hr-letters/${id(letterId)}`), "Failed to open the letter.");
