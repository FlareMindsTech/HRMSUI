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
  FaUmbrellaBeach,
} from "react-icons/fa";
import { useHasPermission } from "../../redux/slices/authSlice";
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

export default function SetupChecklist({ className = "", compact = false }) {
  const navigate = useNavigate();
  const hasPermission = useHasPermission();
  const [modules, setModules] = useState(null);
  const [serverSummary, setServerSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
  }, [load]);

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

  const total = serverSummary?.totalCount ?? visibleModules.length;
  const doneCount = serverSummary?.completedCount ?? visibleModules.filter((module) => module.done).length;
  const allDone =
    visibleModules.length > 0 &&
    (serverSummary?.isComplete === true || doneCount >= visibleModules.length);

  if (visibleModules.length === 0 || allDone) return null;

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
            <h3 className="setup-checklist-title">Finish your attendance &amp; leave setup</h3>
            <p className="setup-checklist-sub">
              Core settings required for daily attendance and leave tracking. Optional masters like Departments, Designations, Job Grades, and Teams can be configured anytime under Organization.
            </p>
          </div>
        </div>

        <div className="setup-checklist-actions">
          <span className="setup-checklist-count">
            {doneCount}/{total} done
          </span>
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
          style={{ width: `${total > 0 ? Math.round((doneCount / total) * 100) : 0}%` }}
        />
      </div>

      <ul className="setup-checklist-list">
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
                onClick={() => navigate(targetHref)}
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
