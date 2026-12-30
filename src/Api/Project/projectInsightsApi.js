import { apiFetch } from "../../config/api";

const unwrap = async (promise, fallback) => {
  const res = await promise;
  if (!res.ok || res.data?.success === false) throw new Error(res.data?.message || fallback);
  return res.data?.data;
};
const qs = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && q.set(k, v));
  const s = q.toString();
  return s ? `?${s}` : "";
};

export const getProjectSummaryApi = (p) => unwrap(apiFetch(`/api/project-insights/summary${qs(p)}`), "Failed to load project report.");
export const getTimesheetApi = (p) => unwrap(apiFetch(`/api/project-insights/timesheet${qs(p)}`), "Failed to load timesheet.");
export const getDailyReportFeedApi = (p) => unwrap(apiFetch(`/api/project-insights/daily-reports${qs(p)}`), "Failed to load daily reports.");
export const getSprintListApi = () => unwrap(apiFetch("/api/project-insights/sprints"), "Failed to load sprints.");

export const submitDailyReportApi = (body) =>
  unwrap(apiFetch("/api/daily-report/submit", { method: "POST", body: JSON.stringify(body) }), "Failed to submit report.");
export const commentDailyReportApi = (id, commentText) =>
  unwrap(apiFetch(`/api/daily-report/${id}/comment`, { method: "POST", body: JSON.stringify({ commentText }) }), "Failed to add comment.");
export const getProjectTasksApi = (projectId) =>
  unwrap(apiFetch(`/api/task/project/${projectId}`), "Failed to load tasks.");
export const logTimeApi = (body) =>
  unwrap(apiFetch("/api/time-tracking/log", { method: "POST", body: JSON.stringify(body) }), "Failed to log time.");
