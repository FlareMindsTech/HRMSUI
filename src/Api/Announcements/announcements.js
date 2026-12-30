import { apiFetch } from "../../config/api";

const unwrap = async (promise, fallback) => {
  const res = await promise;
  if (!res.ok || res.data?.success === false) {
    throw new Error(res.data?.message || fallback);
  }
  return res.data;
};

export const fetchAnnouncementFeedApi = async () =>
  (await unwrap(apiFetch("/api/announcements"), "Failed to load announcements.")).data || [];

export const fetchManagedAnnouncementsApi = () => unwrap(apiFetch("/api/announcements/manage"), "Failed to load announcements.");

export const createAnnouncementApi = (body) =>
  unwrap(apiFetch("/api/announcements", { method: "POST", body: JSON.stringify(body) }), "Failed to post the announcement.");

export const updateAnnouncementApi = (id, body) =>
  unwrap(
    apiFetch(`/api/announcements/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(body) }),
    "Failed to save the announcement."
  );

export const setAnnouncementStatusApi = (id, status) =>
  unwrap(
    apiFetch(`/api/announcements/${encodeURIComponent(id)}/status`, { method: "PUT", body: JSON.stringify({ status }) }),
    "Failed to update the announcement."
  );
