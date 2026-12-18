import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaCalendarCheck,
  FaCalendarWeek,
  FaCheck,
  FaClipboardCheck,
  FaClock,
  FaExclamationTriangle,
  FaShieldAlt,
  FaSyncAlt,
  FaTimes,
  FaUmbrellaBeach,
  FaUserShield,
} from "react-icons/fa";
import { useSelector } from "react-redux";
import { selectAuthUser, useHasPermission } from "../../redux/slices/authSlice";
import { fetchSetupChecklist } from "../../services/organizationService";
import "./SetupChecklist.css";

/**
 * Progressive organization setup checklist (5 essential operational modules).
 *
 * Tracks Shifts, Work Calendars, Holiday Calendars, Leave Types, and Attendance Policy
 * needed for daily Attendance/Leave tracking and prior to onboarding staff.
 * Automatically hides once completed or when the current user lacks permissions.
 */

const ICONS = {
  shifts: FaClock,
  workCalendars: FaCalendarWeek,
  holidayCalendars: FaUmbrellaBeach,
  leaveTypes: FaCalendarCheck,
  attendancePolicy: FaShieldAlt,
};

const ALL_PERMISSIONS = [
  "shift.view",
  "workCalendar.view",
  "holidayCalendar.view",
  "leave.policy.manage",
  "orgSettings.view",
  "organizationSettings.view",
  "attendance.modify",
  "branch.update",
];

export default function SetupChecklist({ className = "", compact = false, onOpenFastTrack = null, onOpenAttendanceSetup = null }) {
  const navigate = useNavigate();
  const authUser = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const isOwnerUser =
    authUser?.isOwner === true ||
    String(authUser?.roleCode || "").toUpperCase() === "OWNER" ||
    authUser?.priority === 1;
  const orgId = authUser?.organizationId || authUser?.organization?._id || "default";
  const dismissStorageKey = `teamhub_setup_checklist_dismissed_${orgId}`;

  const [modules, setModules] = useState(null);
  const [serverSummary, setServerSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissStorageKey) === "1";
    } catch {
      return false;
    }
  });

  const canSeeAny = useMemo(
    () => ALL_PERMISSIONS.some((permission) => hasPermission(permission)),
    [hasPermission]
  );

  const visibleModules = useMemo(() => {
    if (!Array.isArray(modules)) return [];
    return modules.filter((module) => {
      const permissions = Array.isArray(module?.permissions)
        ? module.permissions
        : module?.permission
          ? [module.permission]
          : [];
      if (permissions.length === 0) return true;
      return permissions.some((permission) => hasPermission(permission));
    });
  }, [modules, hasPermission]);

  const load = useCallback(async () => {
    if (!canSeeAny) return;
    setLoading(true);
    setError("");
    try {
      const data = await fetchSetupChecklist();
      setModules(Array.isArray(data?.modules) ? data.modules : []);
      setServerSummary({
        completedCount: typeof data?.completedCount === "number" ? data.completedCount : null,
        totalCount: typeof data?.totalCount === "number" ? data.totalCount : null,
        requiredCompletedCount:
          typeof data?.requiredCompletedCount === "number" ? data.requiredCompletedCount : null,
        requiredTotalCount:
          typeof data?.requiredTotalCount === "number" ? data.requiredTotalCount : null,
        requiredComplete:
          typeof data?.requiredComplete === "boolean" ? data.requiredComplete : null,
        coreReady: typeof data?.coreReady === "boolean" ? data.coreReady : null,
        isComplete: typeof data?.isComplete === "boolean" ? data.isComplete : null,
      });
    } catch (err) {
      setError(err?.message || "Could not load your setup checklist.");
    } finally {
      setLoading(false);
    }
  }, [canSeeAny]);

  useEffect(() => {
    load();
    const handleUpdated = () => load();
    window.addEventListener("teamhub:setup-checklist-updated", handleUpdated);
    return () => window.removeEventListener("teamhub:setup-checklist-updated", handleUpdated);
  }, [load]);

  const safeVisibleModules = useMemo(
    () => (Array.isArray(visibleModules) ? visibleModules : []),
    [visibleModules]
  );
  const requiredVisible = safeVisibleModules.filter((m) => m?.required !== false);
  const reqTotal =
    serverSummary?.requiredTotalCount ?? requiredVisible.length;
  const reqDoneCount =
    serverSummary?.requiredCompletedCount ?? requiredVisible.filter((m) => m.done).length;
  const requiredComplete =
    modules !== null &&
    reqTotal > 0 &&
    (serverSummary?.requiredComplete === true ||
      serverSummary?.coreReady === true ||
      reqDoneCount >= reqTotal);
  const optionalRemainingModules = safeVisibleModules.filter(
    (m) => m?.required === false && !m.done
  );
  const optionalRemainingCount = optionalRemainingModules.length + (isOwnerUser ? 1 : 0);

  // If a required setting becomes undone later (e.g., Shift deleted), clear any prior dismissal
  useEffect(() => {
    if (modules !== null && !requiredComplete) {
      try {
        localStorage.removeItem(dismissStorageKey);
      } catch {
        // ignore storage errors
      }
      if (dismissed) setDismissed(false);
    }
  }, [modules, requiredComplete, dismissStorageKey, dismissed]);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(dismissStorageKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [dismissStorageKey]);

  if (!canSeeAny) return null;

  if (modules === null) {
    if (error) {
      return (
        <div className={`setup-checklist setup-checklist--error ${className}`.trim()} role="status">
          <FaExclamationTriangle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="setup-checklist-link" onClick={load}>
            Retry
          </button>
        </div>
      );
    }
    return (
      <div className={`setup-checklist setup-checklist--loading ${className}`.trim()} aria-busy="true">
        <span className="setup-checklist-spinner" aria-hidden="true" />
        <span>Loading setup checklist…</span>
      </div>
    );
  }

  const allDone =
    safeVisibleModules.length > 0 && requiredComplete && optionalRemainingCount === 0;

  if (safeVisibleModules.length === 0 || allDone) return null;

  if (requiredComplete && dismissed) return null;

  const handleDismissSlimBar = () => {
    try {
      localStorage.setItem(dismissStorageKey, "1");
    } catch {
      // ignore storage errors
    }
    setDismissed(true);
    setExpanded(false);
  };

  if (requiredComplete && !expanded) {
    return (
      <div
        className={`setup-checklist setup-checklist--slim ${className}`.trim()}
        role="region"
        aria-label="Core setup complete"
      >
        <div className="setup-checklist-slim-left">
          <span className="setup-checklist-slim-check" aria-hidden="true">
            <FaCheck />
          </span>
          <span className="setup-checklist-slim-text">
            Core setup complete · {optionalRemainingCount} optional{" "}
            {optionalRemainingCount === 1 ? "item" : "items"} left
          </span>
        </div>
        <div className="setup-checklist-slim-actions">
          <button
            type="button"
            className="setup-checklist-link"
            onClick={() => setExpanded(true)}
          >
            Show
          </button>
          <button
            type="button"
            className="setup-checklist-dismiss-btn"
            onClick={handleDismissSlimBar}
            aria-label="Dismiss setup bar"
            title="Dismiss"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      className={`setup-checklist${compact ? " is-compact" : ""} ${className}`.trim()}
      aria-label="Organization setup checklist"
    >
      <header className="setup-checklist-head">
        <div className="setup-checklist-heading">
          <span className="setup-checklist-icon" aria-hidden="true">
            <FaClipboardCheck />
          </span>
          <div>
            <h3 className="setup-checklist-title">Finish your core attendance &amp; schedule setup</h3>
            <p className="setup-checklist-sub">
              4 required settings unlock full onboarding completion. Leave Types are optional until your first leave request.
            </p>
          </div>
        </div>

        <div className="setup-checklist-actions">
          <span className="setup-checklist-count">
            {reqDoneCount} of {reqTotal} required done
          </span>
          {requiredComplete && (
            <button
              type="button"
              className="setup-checklist-link"
              onClick={() => setExpanded(false)}
            >
              Hide
            </button>
          )}
          <button
            type="button"
            className="setup-checklist-refresh"
            onClick={load}
            disabled={loading}
            aria-label="Refresh setup checklist"
            title="Refresh setup checklist"
          >
            <FaSyncAlt className={loading ? "setup-checklist-spin" : ""} />
          </button>
        </div>
      </header>

      {error && (
        <div className="setup-checklist-error" role="status">
          <FaExclamationTriangle aria-hidden="true" />
          <span>{error}</span>
          <button type="button" className="setup-checklist-link" onClick={load}>
            Retry
          </button>
        </div>
      )}

      <div className="setup-checklist-progress" aria-hidden="true">
        <span
          className="setup-checklist-progress-fill"
          style={{ width: `${reqTotal > 0 ? Math.round((reqDoneCount / reqTotal) * 100) : 0}%` }}
        />
      </div>

      <ul className="setup-checklist-list">
        {isOwnerUser && (
          <li className="setup-checklist-item">
            <span className="setup-checklist-item-icon" aria-hidden="true">
              <FaUserShield />
            </span>
            <span className="setup-checklist-item-body">
              <span className="setup-checklist-item-label">
                Add your Admin / HR
                <span className="setup-checklist-badge">Optional</span>
              </span>
              <span className="setup-checklist-item-desc">
                Create an Admin or HR login right away without sharing Owner credentials or waiting for full onboarding.
              </span>
            </span>
            <button
              type="button"
              className="setup-checklist-cta"
              onClick={() => {
                if (typeof onOpenFastTrack === "function") {
                  onOpenFastTrack();
                } else {
                  window.dispatchEvent(new CustomEvent("teamhub:open-fast-track"));
                }
              }}
            >
              Add Admin / HR
              <FaArrowRight aria-hidden="true" />
            </button>
          </li>
        )}
        {visibleModules.map((module) => {
          const Icon = ICONS[module.key] || FaClipboardCheck;
          const count = Number(module.count) || 0;
          const canOpenOrgSettings =
            hasPermission("orgSettings.view") || hasPermission("organizationSettings.view");
          const targetHref =
            module.key === "attendancePolicy" && !canOpenOrgSettings
              ? "/settings/branches?tab=attendance"
              : module.href;
          return (
            <li
              key={module.key}
              className={`setup-checklist-item${module.done ? " is-done" : ""}`}
            >
              <span className="setup-checklist-item-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="setup-checklist-item-body">
                <span className="setup-checklist-item-label">
                  {module.label}
                  {module.required === false && (
                    <span className="setup-checklist-badge">Optional</span>
                  )}
                  {module.done ? (
                    <span className="setup-checklist-badge is-done">
                      <FaCheck aria-hidden="true" />{" "}
                      {module.key === "attendancePolicy" ? "Configured" : `${count} configured`}
                    </span>
                  ) : (
                    <span className="setup-checklist-badge">Not set up</span>
                  )}
                </span>
                <span className="setup-checklist-item-desc">{module.description}</span>
              </span>
              <button
                type="button"
                className={`setup-checklist-cta${module.done ? " is-muted" : ""}`}
                onClick={() => {
                  if (module.key === "attendancePolicy") {
                    if (typeof onOpenAttendanceSetup === "function") {
                      onOpenAttendanceSetup();
                    } else {
                      window.dispatchEvent(new CustomEvent("teamhub:open-attendance-setup"));
                    }
                    return;
                  }
                  navigate(targetHref);
                }}
              >
                {module.done ? "Manage" : "Set up"}
                <FaArrowRight aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
