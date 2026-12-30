import { apiFetch } from "../../config/api";

const unwrap = async (promise, fallback) => {
  const res = await promise;
  if (!res.ok || res.data?.success === false) {
    throw new Error(res.data?.message || fallback);
  }
  return res.data?.data;
};

export const fetchMyCompOffApi = () => unwrap(apiFetch("/api/leave/comp-off/my"), "Failed to load comp-off.");

export const requestCompOffApi = (body) =>
  unwrap(apiFetch("/api/leave/comp-off/request", { method: "POST", body: JSON.stringify(body) }), "Failed to send the comp-off request.");

export const cancelCompOffApi = (id) =>
  unwrap(apiFetch(`/api/leave/comp-off/${encodeURIComponent(id)}/cancel`, { method: "PUT" }), "Failed to cancel the request.");

export const fetchPendingCompOffApi = () =>
  unwrap(apiFetch("/api/leave/comp-off/pending"), "Failed to load comp-off requests.");

export const decideCompOffApi = (id, body) =>
  unwrap(
    apiFetch(`/api/leave/comp-off/${encodeURIComponent(id)}/decide`, { method: "PUT", body: JSON.stringify(body) }),
    "Failed to save the decision."
  );
