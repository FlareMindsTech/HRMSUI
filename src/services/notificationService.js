import { apiFetch, apiError } from "../config/api";

export const getNotifications = async ({ page = 1, limit = 20, unread = false } = {}) => {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (unread) query.set("unread", "true");
  const response = await apiFetch(`/notifications?${query.toString()}`);
  if (!response.ok) throw apiError(response, "Failed to fetch notifications.");
  return response.data;
};

export const getUnreadNotificationCount = async () => {
  const response = await apiFetch("/notifications/unread-count");
  if (!response.ok) throw apiError(response, "Failed to fetch unread notifications.");
  return response.data.count;
};

export const markNotificationRead = async (id) => {
  const response = await apiFetch(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
  if (!response.ok) throw apiError(response, "Failed to mark notification as read.");
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await apiFetch("/notifications/read-all", { method: "PATCH" });
  if (!response.ok) throw apiError(response, "Failed to mark notifications as read.");
  return response.data;
};
