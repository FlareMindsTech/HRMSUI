import { API_BASE_URL } from "./api";
import titleLogo from "../assets/TitleLogo.webp";

export const SAAS_NAME = "FM-HRMS";
export const SAAS_TAGLINE = "Enterprise Multi-Branch HRMS";
export const SAAS_LOGO = titleLogo;

/**
 * Resolves any media/document URL (base64 data URI, blob URI, absolute HTTP/HTTPS URL,
 * or backend relative /uploads/... path) into a fully-qualified browser-loadable URL.
 */
export const resolveBackendFileUrl = (rawUrl) => {
  if (!rawUrl) return "";
  if (typeof rawUrl === "object" && rawUrl !== null) {
    rawUrl = rawUrl.fileUrl || rawUrl.url || rawUrl.secure_url || rawUrl.path || rawUrl.src || rawUrl.location || "";
  }
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return trimmed;
  }
  const rawBase =
    (typeof process !== "undefined" &&
      (process.env?.REACT_APP_API_URL || process.env?.REACT_APP_API_BASE_URL)) ||
    API_BASE_URL ||
    "http://localhost:5000";
  const backendOrigin =
    String(rawBase).trim().replace(/\/+$/, "").replace(/\/api$/i, "") || "http://localhost:5000";
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${backendOrigin}${cleanPath}`;
};

export const resolveMediaUrl = resolveBackendFileUrl;
