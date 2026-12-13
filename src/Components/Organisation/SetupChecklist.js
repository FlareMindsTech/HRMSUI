import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaBriefcase,
  FaBuilding,
  FaCalendarCheck,
  FaCalendarWeek,
  FaCheck,
  FaClipboardCheck,
  FaClock,
  FaExclamationTriangle,
  FaLayerGroup,
  FaSitemap,
  FaSyncAlt,
  FaUmbrellaBeach,
  FaUsers,
} from "react-icons/fa";
import { useHasPermission } from "../../redux/slices/authSlice";
import { fetchSetupChecklist } from "../../services/organizationService";
import "./SetupChecklist.css";

/**
 * Progressive organization setup checklist.
 *
 * Every optional organization master (branches, departments, designations,
 * job grades, teams, shifts, work calendars, holiday calendars, leave types)
 * plus attendance is tracked with a live count. The card:
 *  - never blocks the dashboard: failures render a small retry notice;
 *  - is RBAC-aware: rows without a matching permission are not rendered;
 *  - refreshes on demand and re-checks status after navigation.
 */

const ICONS = {
  branches: FaBuilding,
  departments: FaSitemap,
  designations: FaBriefcase,
  jobGrades: FaLayerGroup,
  teams: FaUsers,
  shifts: FaClock,
  workCalendars: FaCalendarWeek,
  holidayCalendars: FaUmbrellaBeach,
  leaveTypes: FaCalendarCheck,
  attendance: FaClipboardCheck,
};

const ALL_PERMISSIONS = [
  "branch.view",
  "department.view",
  "designation.view",
  "jobGrade.view",
  "team.view",
  "shift.view",
  "workCalendar.view",
  "holidayCalendar.view",
  "leave.policy.manage",
  "organizationSettings.update",
  "attendance.modify",
];

export default function SetupChecklist({ className = "", compact = false }) {
  const navigate = useNavigate();
  const hasPermission = useHasPermission();
  const [modules, setModules] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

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

  const doneCount = visibleModules.filter((module) => module.done).length;
  const total = visibleModules.length;
  const allDone = total > 0 && doneCount === total;

  if (total === 0) return null;

  return (
    <section
      className={`setup-checklist${allDone ? " is-complete" : ""}${compact ? " is-compact" : ""} ${className}`.trim()}
      aria-label="Organization setup checklist"
    >
      <header className="setup-checklist-head">
        <div className="setup-checklist-heading">
          <span className="setup-checklist-icon" aria-hidden="true">
            {allDone ? <FaCheck /> : <FaClipboardCheck />}
          </span>
          <div>
            <h3 className="setup-checklist-title">
              {allDone ? "Organization setup complete" : "Finish setting up your organization"}
            </h3>
            <p className="setup-checklist-sub">
              {allDone
                ? "Every organization master you can manage has data. Review or extend it anytime."
                : "Optional masters — complete them now or later. Your dashboard is already live."}
            </p>
          </div>
        </div>

        <div className="setup-checklist-actions">
          <span className={`setup-checklist-count${allDone ? " is-complete" : ""}`}>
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
          {allDone && (
            <button
              type="button"
              className="setup-checklist-link"
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Hide" : "Review setup"}
            </button>
          )}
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

      {(!allDone || expanded) && (
        <ul className="setup-checklist-list">
          {visibleModules.map((module) => {
            const Icon = ICONS[module.key] || FaClipboardCheck;
            const count = Number(module.count) || 0;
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
                        <FaCheck aria-hidden="true" /> {count} configured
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
                  onClick={() => navigate(module.href)}
                >
                  {module.done ? "Manage" : "Set up"}
                  <FaArrowRight aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
