import React, { useEffect, useRef, useState } from "react";
import { FiAlertCircle, FiCheckCircle, FiInfo } from "react-icons/fi";
import "./StateToast.css";

/**
 * StateToast — the single app-wide notification system.
 *
 * Visual style: white card, 4px left accent stripe, circular status icon,
 * bold 14px title, optional 13px description and a top-right × close button.
 *
 * The imperative `toast` API is module-level, so it works from React
 * components AND from plain service/API modules (src/config/api.js, src/Api/…).
 */
const ICONS = {
  success: FiCheckCircle,
  warning: FiAlertCircle,
  error: FiAlertCircle,
  info: FiInfo,
  default: FiInfo,
};

const DEFAULT_DURATION = {
  success: 4000,
  info: 4000,
  default: 4000,
  warning: 6000,
  error: 6000,
};

let items = [];
let sequence = 0;
const listeners = new Set();

const emit = () => {
  const snapshot = [...items];
  listeners.forEach((listener) => listener(snapshot));
};

const subscribe = (listener) => {
  listeners.add(listener);
  listener([...items]);
  return () => listeners.delete(listener);
};

const asText = (value) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (value instanceof Error) return value.message;
  if (typeof value === "object") {
    return value.message || value.error || value.detail || String(value);
  }
  return String(value);
};

const push = (kind, title, description, options = {}) => {
  const id = options.id || `state-toast-${++sequence}`;
  const duration =
    options.duration === undefined ? DEFAULT_DURATION[kind] : options.duration;
  const entry = {
    id,
    kind,
    title: asText(title),
    description: asText(description),
    duration,
    action: options.action || null,
  };
  // Reusing an id replaces the previous toast instead of stacking duplicates.
  items = [...items.filter((item) => item.id !== id), entry];
  emit();
  return id;
};

const dismiss = (id) => {
  const next = items.filter((item) => item.id !== id);
  if (next.length !== items.length) {
    items = next;
    emit();
  }
};

const clear = () => {
  if (items.length) {
    items = [];
    emit();
  }
};

export const toast = {
  success: (title, description, options) => push("success", title, description, options),
  error: (title, description, options) => push("error", title, description, options),
  warning: (title, description, options) => push("warning", title, description, options),
  info: (title, description, options) => push("info", title, description, options),
  default: (title, description, options) => push("default", title, description, options),
  dismiss,
  clear,
};

export const useStateToast = () => toast;

// Show an inline-alert style object ({ type|variant, message }) as a toast.
export const toastAlert = (alert) => {
  if (!alert || !alert.message) return;
  const kind = String(alert.type || alert.variant || "info").toLowerCase();
  if (kind === "success") toast.success(alert.message);
  else if (kind === "danger" || kind === "error") toast.error(alert.message);
  else if (kind === "warning") toast.warning(alert.message);
  else toast.info(alert.message);
};

function StateToastCard({ item }) {
  const { id, kind, title, description, duration } = item;
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedRef = useRef(0);

  useEffect(() => {
    remainingRef.current = duration;
    startedRef.current = Date.now();
  }, [duration, id]);

  useEffect(() => {
    if (paused || !duration || duration < 0) return undefined;
    startedRef.current = Date.now();
    const timer = setTimeout(() => dismiss(id), remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedRef.current)
      );
    };
  }, [paused, id, duration]);

  const Icon = ICONS[kind] || ICONS.default;

  return (
    <div
      className={`state-toast state-toast-${kind} ${
        description ? "state-toast-detailed" : "state-toast-compact"
      }`}
      role={kind === "error" ? "alert" : "status"}
      aria-live={kind === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className="state-toast-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="state-toast-content">
        <div className="state-toast-title">{title}</div>
        {description ? (
          <div className="state-toast-description">{description}</div>
        ) : null}
        {item.action && typeof item.action.onClick === "function" ? (
          <button
            type="button"
            className="state-toast-action"
            onClick={() => {
              item.action.onClick();
              dismiss(id);
            }}
          >
            {item.action.label || "Details"}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className="state-toast-close"
        aria-label="Dismiss notification"
        onClick={() => dismiss(id)}
      >
        ×
      </button>
    </div>
  );
}

export default function StateToastProvider({ children }) {
  const [items, setItems] = useState([]);

  useEffect(() => subscribe(setItems), []);

  return (
    <>
      {children}
      <div className="state-toast-stack" aria-label="Notifications">
        {items.map((item) => (
          <StateToastCard key={item.id} item={item} />
        ))}
      </div>
    </>
  );
}
