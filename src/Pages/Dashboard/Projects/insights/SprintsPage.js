import React, { useCallback, useEffect, useMemo, useState } from "react";
import { MdDirectionsRun } from "react-icons/md";
import PageShell from "../../../../Components/Common/PageShell";
import PageHeader from "../../../../Components/Common/PageHeader";
import FeedbackAlert from "../../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../../Components/Common/LoadingSpinner";
import { getSprintListApi } from "../../../../Api/Project/projectInsightsApi";
import useProjectLive from "./useProjectLive";
import { LiveDot, ProgressBar, Segmented, EmptyState, longDate } from "./shared";
import "./ProjectInsights.css";

const STATES = ["All", "Active", "Planned", "Past end date", "Completed"];
const TONE = { Active: "is-ok", Planned: "", "Past end date": "is-danger", Completed: "is-done" };

/** Every sprint across the user's projects in one list. */
export default function SprintsPage() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(({ silent } = {}) => {
    if (!silent) setLoading(true);
    return getSprintListApi()
      .then((d) => setRows(d || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const live = useProjectLive(load);
  const shown = useMemo(() => (filter === "All" ? rows : rows.filter((r) => r.state === filter)), [rows, filter]);
  const count = (s) => (s === "All" ? rows.length : rows.filter((r) => r.state === s).length);

  return (
    <PageShell className="pi-shell">
      <PageHeader title="Sprints" subtitle="All sprints across your projects." badge={<LiveDot live={live} />} />
      <div className="pi-toolbar">
        <Segmented
          ariaLabel="Sprint status"
          options={STATES.map((s) => ({ id: s, label: s, count: count(s) }))}
          value={filter}
          onChange={setFilter}
        />
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {loading ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<MdDirectionsRun />}
          title={filter === "All" ? "No sprints yet" : `No ${filter.toLowerCase()} sprints`}
          text="Sprints are created inside a project, from Projects Overview."
        />
      ) : (
        <div className="pi-sprint-grid">
          {shown.map((s) => (
            <article key={s._id} className="pi-card pi-sprint">
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <h2 className="pi-sprint-name">{s.sprintName}</h2>
                  <div className="pi-muted">{s.projectName}</div>
                </div>
                <span className={`pi-pill ${TONE[s.state] || ""}`}>{s.state}</span>
              </div>
              <div className="pi-muted mt-2">{longDate(s.startDate)} to {longDate(s.endDate)}</div>
              <div className="d-flex align-items-center gap-2 mt-3">
                <ProgressBar value={s.progress} />
                <span className="pi-muted text-nowrap">{s.tasks.done} / {s.tasks.total} tasks</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
