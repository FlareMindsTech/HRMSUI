import React, { useMemo } from "react";
import { LuSearch, LuCalendar, LuUsers, LuCircleAlert, LuFolderOpen, LuPlus } from "react-icons/lu";
import Button from "../../../Components/Common/Button";
import "./ProjectsRedesign.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const FILTERS = [
  { key: "all", label: "All" },
  { key: "running", label: "In progress" },
  { key: "pending", label: "Pending / on hold" },
  { key: "ended", label: "Completed" },
  { key: "overdue", label: "Overdue" },
  { key: "mine", label: "My projects" },
];

const idOf = (value) => String(value?._id || value?.id || value || "");

const displayName = (user) => {
  if (!user || typeof user !== "object") return "";
  return [user.firstName, user.lastName].filter(Boolean).join(" ") || user.name || user.email || "";
};

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Due-date state used for the badge and the Overdue filter. */
export const projectDueState = (project) => {
  if (!project?.endDate || project.status === "Completed") return null;
  const end = new Date(project.endDate);
  if (Number.isNaN(end.getTime())) return null;
  end.setHours(0, 0, 0, 0);
  const days = Math.round((end - startOfToday()) / DAY_MS);
  if (days < 0) return { tone: "overdue", text: `Overdue by ${-days} day${days === -1 ? "" : "s"}` };
  if (days === 0) return { tone: "soon", text: "Due today" };
  if (days <= 7) return { tone: "soon", text: `${days} day${days === 1 ? "" : "s"} left` };
  return { tone: "ok", text: `${days} days left` };
};

const memberIds = (project) => {
  const ids = new Set();
  const pm = idOf(project?.projectManager);
  if (pm) ids.add(pm);
  ["teamLeads", "softwareDevelopers", "interns"].forEach((key) => {
    (project?.[key] || []).forEach((m) => {
      const id = idOf(m?.userId);
      if (id) ids.add(id);
    });
  });
  return ids;
};

const isMine = (project, userId) => Boolean(userId) && memberIds(project).has(String(userId));

const STATUS_TONE = {
  "In Progress": "running",
  Completed: "done",
  "On Hold": "hold",
  Pending: "pending",
};

const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Full-width, card-based project list for the Projects overview:
 * search + filter chips, progress bar, due-date state and team size per project.
 */
export default function ProjectCardsGrid({
  projects = [],
  search = "",
  onSearchChange,
  filter = "all",
  onFilterChange,
  currentUserId = "",
  onOpen,
  canCreate = false,
  onCreate,
}) {
  const counts = useMemo(() => {
    const c = { all: projects.length, running: 0, pending: 0, ended: 0, overdue: 0, mine: 0 };
    projects.forEach((p) => {
      if (p.status === "In Progress") c.running += 1;
      if (p.status === "Pending" || p.status === "On Hold") c.pending += 1;
      if (p.status === "Completed") c.ended += 1;
      if (projectDueState(p)?.tone === "overdue") c.overdue += 1;
      if (isMine(p, currentUserId)) c.mine += 1;
    });
    return c;
  }, [projects, currentUserId]);

  const visible = useMemo(() => {
    let list = projects;
    if (filter === "running") list = list.filter((p) => p.status === "In Progress");
    else if (filter === "pending") list = list.filter((p) => p.status === "Pending" || p.status === "On Hold");
    else if (filter === "ended") list = list.filter((p) => p.status === "Completed");
    else if (filter === "overdue") list = list.filter((p) => projectDueState(p)?.tone === "overdue");
    else if (filter === "mine") list = list.filter((p) => isMine(p, currentUserId));
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.projectName?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        displayName(p.projectManager).toLowerCase().includes(q)
    );
  }, [projects, filter, search, currentUserId]);

  return (
    <section className="pr-grid-section" aria-label="All projects">
      <div className="pr-grid-toolbar">
        <div>
          <h4 className="pr-grid-title">All projects</h4>
          <p className="pr-grid-sub">Open a project to see its tasks, sprints and team.</p>
        </div>
        <label className="pr-search">
          <LuSearch size={15} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search projects or managers"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            aria-label="Search projects"
          />
        </label>
      </div>

      <div className="pr-chips" role="tablist" aria-label="Filter projects">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            className={`pr-chip ${filter === f.key ? "is-active" : ""} ${f.key === "overdue" && counts.overdue > 0 ? "is-alert" : ""}`}
            onClick={() => onFilterChange?.(f.key)}
          >
            {f.label}
            <span className="pr-chip-count">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="pr-empty">
          <LuFolderOpen size={28} aria-hidden="true" />
          <p className="mb-1 fw-semibold">
            {projects.length === 0 ? "No projects yet" : "No projects match this view"}
          </p>
          <p className="small text-muted mb-3">
            {projects.length === 0
              ? "Create a project, add your team and start planning tasks."
              : "Try another filter or clear the search."}
          </p>
          {projects.length === 0 && canCreate && (
            <Button variant="primary" onClick={onCreate}>
              <LuPlus size={14} className="me-1" aria-hidden="true" /> Add your first project
            </Button>
          )}
        </div>
      ) : (
        <div className="pr-grid">
          {visible.map((project) => {
            const due = projectDueState(project);
            const total = project.taskStats?.total ?? 0;
            const done = project.taskStats?.completed ?? 0;
            const progress = project.status === "Completed" ? 100 : Number(project.progress) || 0;
            const tone = STATUS_TONE[project.status] || "pending";
            const team = memberIds(project).size;
            const manager = displayName(project.projectManager);
            return (
              <button
                key={project._id}
                type="button"
                className={`pr-card ${due?.tone === "overdue" ? "is-overdue" : ""}`}
                onClick={() => onOpen?.(project)}
              >
                <div className="pr-card-head">
                  <span className="pr-card-name" title={project.projectName}>{project.projectName}</span>
                  <span className={`pr-status pr-status--${tone}`}>{project.status || "Pending"}</span>
                </div>
                <p className="pr-card-desc">{project.description || "No description added."}</p>

                <div className="pr-progress-row">
                  <span>Progress</span>
                  <span className="fw-semibold">{progress}%</span>
                </div>
                <div
                  className="pr-progress"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${project.projectName} progress`}
                >
                  <div className={`pr-progress-fill pr-progress-fill--${tone}`} style={{ width: `${progress}%` }} />
                </div>
                <div className="pr-card-tasks">
                  {total > 0 ? `${done} of ${total} tasks done` : "No tasks yet"}
                </div>

                <div className="pr-card-foot">
                  <span className="pr-meta" title="Team size">
                    <LuUsers size={13} aria-hidden="true" /> {team}
                  </span>
                  {project.endDate && (
                    <span className="pr-meta" title="Due date">
                      <LuCalendar size={13} aria-hidden="true" /> {formatDate(project.endDate)}
                    </span>
                  )}
                  {due && (
                    <span className={`pr-due pr-due--${due.tone}`}>
                      {due.tone === "overdue" && <LuCircleAlert size={12} aria-hidden="true" />} {due.text}
                    </span>
                  )}
                </div>
                {manager && <div className="pr-card-pm">Manager: {manager}</div>}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
