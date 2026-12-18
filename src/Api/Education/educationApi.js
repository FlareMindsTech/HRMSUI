/**
 * Education API Service
 * 
 * Provides complete API integration with the HRMS backend Education endpoints.
 * Compatible with EducationController & EducationModule schema and controller routes.
 */

import { apiFetch, apiError, buildQuery } from "../../config/api";

/**
 * Fetch Education details by User ID / Employee ID
 * @param {string} userId - User or Employee ID
 */
export const getEducationByUserId = async (userId) => {
  if (!userId) return null;
  try {
    const res = await apiFetch(`/education/${userId}`, { method: "GET" });
    if (res.ok && res.data) {
      const payload = res.data.data || res.data.education || res.data.educationRecord || res.data;
      if (payload && typeof payload === "object" && Object.keys(payload).length > 0) {
        return payload;
      }
    }
  } catch (error) {
    console.warn("getEducationByUserId notice:", error.message);
  }
  return null;
};

/**
 * Fetch Education details by Record ID
 * @param {string} id - Education record ID
 */
export const getEducationById = async (id) => {
  if (!id) return null;
  const res = await apiFetch(`/education/${id}`, { method: "GET" });
  if (res && res.ok) {
    return res.data?.data || res.data?.education || res.data || null;
  }
  return null;
};

/**
 * Fetch all Education records (with optional pagination / search filters)
 * @param {Object} [params]
 */
export const getAllEducations = async (params = {}) => {
  const qs = buildQuery(params);
  const res = await apiFetch(`/education${qs}`, { method: "GET" });
  if (res && res.ok) {
    return res.data?.data || res.data?.educations || res.data || [];
  }
  return [];
};

/**
 * Create Education Record
 * Supports multipart/form-data for document attachments as well as JSON
 * @param {FormData|Object} payload
 */
export const createEducation = async (payload) => {
  const body = payload instanceof FormData ? payload : JSON.stringify(payload);
  const res = await apiFetch("/education", {
    method: "POST",
    body,
  });

  if (!res.ok) {
    throw apiError(res, "Failed to create education record.");
  }
  return res.data?.data || res.data?.education || res.data?.educationRecord || res.data;
};

/**
 * Update Education Record
 * Supports multipart/form-data for document replacements as well as JSON
 * @param {string} id - User ID
 * @param {FormData|Object} payload
 */
export const updateEducation = async (id, payload) => {
  if (!id) throw new Error("Education ID / User ID is required for update.");
  const body = payload instanceof FormData ? payload : JSON.stringify(payload);
  const res = await apiFetch(`/education/${id}`, {
    method: "PUT",
    body,
  });

  if (!res.ok) {
    throw apiError(res, "Failed to update education record.");
  }
  return res.data?.data || res.data?.education || res.data?.educationRecord || res.data;
};

/**
 * Delete Education Record
 * @param {string} id - User ID
 */
export const deleteEducation = async (id) => {
  if (!id) throw new Error("Education ID is required for deletion.");
  const res = await apiFetch(`/education/${id}`, { method: "DELETE" });

  if (!res.ok) {
    throw apiError(res, "Failed to delete education record.");
  }
  return res.data;
};

/**
 * HR / Admin Verify Education Record
 * @param {string} id - User ID
 * @param {Object} verificationData - { isVerified, remarks }
 */
export const verifyEducation = async (id, verificationData) => {
  if (!id) throw new Error("Education ID is required for verification.");
  return updateEducation(id, verificationData);
};
