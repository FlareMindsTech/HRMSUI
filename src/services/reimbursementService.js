import { apiFetch, apiError, buildQuery } from "../config/api";

/**
 * Reimbursement API Service
 */

export const submitReimbursement = async (payload) => {
  const res = await apiFetch("/reimbursement/submit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to submit reimbursement claim.");
  return res.data;
};

export const getReimbursements = async (params = {}) => {
  const res = await apiFetch(`/reimbursement/all${buildQuery(params)}`, {
    method: "GET",
  });
  if (!res.ok) throw apiError(res, "Failed to load reimbursement claims.");
  return res.data;
};

export const markReimbursementPaid = async (id, payload) => {
  const res = await apiFetch(`/reimbursement/${id}/pay`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to mark reimbursement as paid.");
  return res.data;
};

export const getAdvances = async (params = {}) => {
  const res = await apiFetch(`/advances${buildQuery(params)}`, {
    method: "GET",
  });
  if (!res.ok) throw apiError(res, "Failed to load advance requests.");
  return res.data;
};

export const submitAdvanceRequest = async (payload) => {
  const res = await apiFetch("/advances", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to submit advance request.");
  return res.data;
};

export const updateAdvanceStatus = async (id, payload) => {
  const res = await apiFetch(`/advances/${id}/status`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw apiError(res, "Failed to update advance request.");
  return res.data;
};

const reimbursementService = {
  submitReimbursement,
  getReimbursements,
  markReimbursementPaid,
  getAdvances,
  submitAdvanceRequest,
  updateAdvanceStatus,
};

export default reimbursementService;
