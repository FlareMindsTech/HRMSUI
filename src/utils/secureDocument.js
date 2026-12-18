import { API_BASE_URL, authHeaders } from "../config/api";
import { toast } from "../Components/Common/StateToast";

const sanitizeRawUrl = (rawUrl) => {
  if (!rawUrl) return "";
  if (typeof rawUrl === "object" && rawUrl !== null) {
    rawUrl =
      rawUrl.fileUrl ||
      rawUrl.url ||
      rawUrl.secure_url ||
      rawUrl.path ||
      rawUrl.src ||
      rawUrl.location ||
      "";
  }
  if (typeof rawUrl !== "string") return "";
  return rawUrl.trim().replace(/\\/g, "/");
};

export const buildSecureDocumentProxyUrl = (rawUrl) => {
  const clean = sanitizeRawUrl(rawUrl);
  if (!clean) return "";
  if (clean.startsWith("blob:") || clean.startsWith("data:")) return clean;
  if (clean.includes("/document/view-file?url=")) return clean;

  const normalized =
    /^https?:\/\//i.test(clean) || clean.startsWith("/")
      ? clean
      : `/${clean}`;
  return `${API_BASE_URL || ""}/document/view-file?url=${encodeURIComponent(normalized)}`;
};

const inferMimeType = (blob, cleanUrl = "", title = "") => {
  if (blob?.type && blob.type !== "application/octet-stream") {
    return blob.type;
  }
  const hint = `${cleanUrl} ${title}`.toLowerCase();
  if (hint.includes(".pdf")) return "application/pdf";
  if (hint.includes(".png")) return "image/png";
  if (hint.includes(".jpg") || hint.includes(".jpeg")) return "image/jpeg";
  if (hint.includes(".webp")) return "image/webp";
  if (hint.includes(".gif")) return "image/gif";
  return blob?.type || "application/octet-stream";
};

export const fetchSecureDocumentBlob = async (rawUrl, { title = "" } = {}) => {
  const clean = sanitizeRawUrl(rawUrl);
  if (!clean) {
    throw new Error("Document URL is unavailable.");
  }

  if (clean.startsWith("blob:") || clean.startsWith("data:")) {
    const res = await fetch(clean);
    const blob = await res.blob();
    return { blob, mimeType: inferMimeType(blob, clean, title) };
  }

  const proxyUrl = buildSecureDocumentProxyUrl(clean);
  const res = await fetch(proxyUrl, {
    method: "GET",
    headers: authHeaders("/document/view-file"),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Unable to open document (${res.status})`);
  }

  const rawBlob = await res.blob();
  if (!rawBlob || rawBlob.size === 0) {
    throw new Error("Document file is empty.");
  }

  const mimeType = inferMimeType(rawBlob, clean, title);
  const typedBlob =
    rawBlob.type === mimeType ? rawBlob : new Blob([rawBlob], { type: mimeType });
  return { blob: typedBlob, mimeType };
};

export const fetchSecureDocumentBlobUrl = async (rawUrl, options = {}) => {
  const clean = sanitizeRawUrl(rawUrl);
  if (!clean) return "";
  if (clean.startsWith("blob:") || clean.startsWith("data:")) return clean;

  const { blob } = await fetchSecureDocumentBlob(clean, options);
  return URL.createObjectURL(blob);
};

export const openSecureDocument = async (rawUrl, { title = "Document" } = {}) => {
  const clean = sanitizeRawUrl(rawUrl);
  if (!clean) {
    toast.error("Unavailable", "No document file URL is attached.");
    return false;
  }

  if (clean.startsWith("blob:") || clean.startsWith("data:")) {
    window.open(clean, "_blank", "noopener,noreferrer");
    return true;
  }

  let pendingWindow = null;
  try {
    pendingWindow = window.open("", "_blank");
    if (pendingWindow) {
      pendingWindow.opener = null;
    }
  } catch {
    pendingWindow = null;
  }

  try {
    const blobUrl = await fetchSecureDocumentBlobUrl(clean, { title });
    if (pendingWindow && !pendingWindow.closed) {
      pendingWindow.location.href = blobUrl;
    } else {
      const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
      if (!opened) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }
    setTimeout(() => {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // ignore cleanup errors
      }
    }, 60 * 1000);
    return true;
  } catch (err) {
    if (pendingWindow && !pendingWindow.closed) {
      try {
        pendingWindow.close();
      } catch {
        // ignore
      }
    }
    toast.error("Preview Failed", err?.message || "Unable to open document securely.");
    return false;
  }
};

export const downloadSecureDocument = async (rawUrl, fileName = "document") => {
  const clean = sanitizeRawUrl(rawUrl);
  if (!clean) {
    toast.error("Unavailable", "No document file URL is attached.");
    return false;
  }

  try {
    const blobUrl = await fetchSecureDocumentBlobUrl(clean, { title: fileName });
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fileName || "document";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (!clean.startsWith("blob:") && !clean.startsWith("data:")) {
      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // ignore cleanup errors
        }
      }, 30 * 1000);
    }
    return true;
  } catch (err) {
    toast.error("Download Failed", err?.message || "Unable to download document securely.");
    return false;
  }
};
