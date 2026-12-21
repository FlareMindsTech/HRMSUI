import { apiFetch, apiError } from "../config/api";

/** Separation automation APIs (own notice card + manual daily check). */

export const getMyNotice = async () => {
  const res = await apiFetch("/separation/my-notice", { method: "GET" });
  if (!res.ok) throw apiError(res, "Failed to load your notice details.");
  return res.data;
};

export const runSeparationDailyCheck = async ({ dryRun = false } = {}) => {
  const query = dryRun ? "?dryRun=true" : "";
  const res = await apiFetch(`/separation/run-daily-check${query}`, { method: "POST" });
  if (!res.ok) throw apiError(res, "Failed to run the separation daily check.");
  return res.data;
};

const separationService = { getMyNotice, runSeparationDailyCheck };
export default separationService;
