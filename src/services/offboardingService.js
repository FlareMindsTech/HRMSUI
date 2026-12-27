import { apiFetch, apiError, buildQuery } from "../config/api";

/**
 * Offboarding API Service
 */

export const initiateOffboarding = async (payload) => {
  const res = await apiFetch("/offboarding/initiate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to initiate offboarding.");
  return res.data;
};

export const updateDepartmentClearance = async (offboardingId, payload) => {
  const res = await apiFetch(`/offboarding/${offboardingId}/clearance`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to update clearance status.");
  return res.data;
};

export const completeOffboarding = async (id, remarks = "") => {
  const res = await apiFetch(`/offboarding/${id}/complete`, {
    method: "PUT",
    body: JSON.stringify({ remarks }),
  });
  if (!res.ok) throw apiError(res, "Failed to complete offboarding.");
  return res.data;
};

export const getAllOffboardings = async (params = {}) => {
  const res = await apiFetch(`/offboarding/all${buildQuery(params)}`, {
    method: "GET",
  });
  if (!res.ok) throw apiError(res, "Failed to fetch offboardings.");
  return res.data;
};

const offboardingService = {
  initiateOffboarding,
  updateDepartmentClearance,
  completeOffboarding,
  getAllOffboardings,
};

export default offboardingService;

export const getSettlement = async (id, options = null) => {
  const query = options
    ? buildQuery({
        encashLeaveCodes: (options.encashLeaveCodes || []).join(","),
        encashDivisor: options.encashDivisor,
        noticeRecovery: options.noticeRecovery,
        noticeBasis: options.noticeBasis,
        includeGratuity: options.includeGratuity,
        fixedTerm: options.fixedTerm,
      })
    : "";
  const res = await apiFetch(`/offboarding/${id}/settlement${query}`, { method: "GET" });
  if (!res.ok) throw apiError(res, "Failed to load the settlement.");
  return res.data?.data || res.data;
};

export const saveSettlement = async (id, payload) => {
  const res = await apiFetch(`/offboarding/${id}/settlement`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to save the settlement.");
  return res.data?.data || res.data;
};

/* Probation: list, confirm, extend, set */
export const listProbation = async (view = "open") => {
  const res = await apiFetch(`/probation${buildQuery({ view })}`, { method: "GET" });
  if (!res.ok) throw apiError(res, "Failed to load probation list.");
  return res.data?.data ?? res.data;
};

const probationAction = async (userId, action, payload, fallback) => {
  const res = await apiFetch(`/probation/${userId}/${action}`, { method: "POST", body: JSON.stringify(payload || {}) });
  if (!res.ok) throw apiError(res, fallback);
  return res.data?.data ?? res.data;
};
export const confirmProbation = (userId, payload) => probationAction(userId, "confirm", payload, "Failed to confirm probation.");
export const extendProbation = (userId, payload) => probationAction(userId, "extend", payload, "Failed to extend probation.");
export const startProbation = (userId, payload) => probationAction(userId, "start", payload, "Failed to set probation.");
