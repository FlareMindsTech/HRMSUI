import { API_BASE_URL } from "./api";
import titleLogo from "../assets/TitleLogo.webp";

export const SAAS_NAME = "FM-HRMS";
export const SAAS_TAGLINE = "Enterprise Multi-Branch HRMS";
export const SAAS_LOGO = titleLogo;

/**
 * Resolves any media/image URL (base64 data URI, blob URI, absolute HTTP/HTTPS URL,
 * or backend relative path) into a fully-qualified browser-loadable URL.
 */
export const resolveMediaUrl = (url) => {
  if (!url) return "";
  if (typeof url === "object" && url !== null) {
    url = url.url || url.secure_url || url.path || url.src || url.location || "";
  }
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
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
    (typeof process !== "undefined" && process.env?.REACT_APP_API_URL) ||
    API_BASE_URL ||
    "";
  const backendBase = String(rawBase).trim().replace(/\/+$/, "").replace(/\/api$/i, "");
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${backendBase}${cleanPath}`;
};
