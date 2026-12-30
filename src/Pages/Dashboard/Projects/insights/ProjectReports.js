import React, { useCallback, useEffect, useState } from "react";
import { MdInsights, MdWarningAmber } from "react-icons/md";
import PageShell from "../../../../Components/Common/PageShell";
import PageHeader from "../../../../Components/Common/PageHeader";
import FeedbackAlert from "../../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../../Components/Common/LoadingSpinner";
import { getProjectSummaryApi } from "../../../../Api/Project/projectInsightsApi";
import useProjectLive from "./useProjectLive";
import { LiveDot, RangePicker, ProgressBar, EmptyState, hoursText, longDate, weekRange } from "./shared";
import "./ProjectInsights.css";

/** Progress, overdue work and hours across every project the user can see. */
export default function ProjectReports() {
  const [range, setRange] = useState(weekRange(0));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    ({ silent } = {}) => {
      if (!silent) setLoading(true);
      setError("");
      return getProjectSummaryApi(range)
        .then(setData)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    },
    [range]
  );
  useEffect(() => {
    load();
  }, [load]);
  const live = useProjectLive(load);

  const t = data?.totals;
  const maxMinutes = Math.max(1, ...(data?.people || []).map((p) => p.minutes));

  return (
    <PageShell className="pi-shell">
      <PageHeader
        title="Project reports"
        subtitle="Progress, overdue tasks and hours worked across your projects."
        badge={<LiveDot live={live} />}
      />
      <div className="pi-toolbar">
        <RangePicker from={range.from} to={range.to} onChange={setRange} />
      </div>
      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {loading && !data ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : (
        data && (
          <>
            <div className="pi-kpis">
              <Kpi label="Projects" value={t.projects} sub="In your access" />
              <Kpi label="Tasks done" value={`${t.done} / ${t.tasks}`} sub={t.tasks ? `${Math.round((t.done / t.tasks) * 100)}% complete` : "No tasks yet"} />
              <Kpi label="Overdue tasks" value={t.overdue} tone={t.overdue ? "danger" : ""} sub={t.overdue ? "Past due date" : "All on time"} />
              <Kpi label="Hours logged" value={hoursText(t.minutes)} sub="In this period" />
              <Kpi label="Daily reports" value={t.reports} sub="In this period" />
            </div>

            <div className="pi-grid">
              <section className="pi-card pi-span-2" aria-labelledby="pi-proj-h">
                <h2 id="pi-proj-h" className="pi-card-title">Projects</h2>
                {data.projects.length === 0 ? (
                  <EmptyState icon={<MdInsights />} title="No projects yet" text="Create a project from Projects Overview." />
                ) : (
                  <div className="table-responsive">
                    <table className="pi-table">
                      <thead>
                        <tr>
                          <th>Project</th>
                          <th>Progress</th>
                          <th>Done</th>
                          <th>Overdue</th>
                          <th>Hours</th>
                          <th>Deadline</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.projects.map((p) => (
                          <tr key={p._id}>
                            <td>
                              <div className="fw-semibold">{p.projectName}</div>
                              <div className="pi-muted">{p.manager || "No manager"}</div>
                            </td>
                            <td className="pi-col-progress">
                              <div className="d-flex align-items-center gap-2">
                                <ProgressBar value={p.progress} />
                                <span className="pi-muted">{p.progress}%</span>
                              </div>
                            </td>
                            <td className="text-nowrap">{p.tasks.done} / {p.tasks.total}</td>
                            <td>
                              {p.tasks.overdue > 0 ? (
                                <span className="pi-pill is-danger"><MdWarningAmber aria-hidden="true" /> {p.tasks.overdue}</span>
                              ) : (
                                <span className="pi-muted">0</span>
                              )}
                            </td>
                            <td className="text-nowrap">{hoursText(p.minutes)}</td>
                            <td className="text-nowrap">
                              {p.endDate ? longDate(p.endDate) : "-"}
                              {p.daysLeft !== null && (
                                <div className={p.daysLeft < 0 ? "pi-danger-text" : "pi-muted"}>
                                  {p.daysLeft < 0 ? `${Math.abs(p.daysLeft)} days late` : `${p.daysLeft} days left`}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="pi-card" aria-labelledby="pi-people-h">
                <h2 id="pi-people-h" className="pi-card-title">Hours by person</h2>
                {data.people.length === 0 ? (
                  <p className="pi-empty-text text-center py-4 mb-0">No time logged in this period.</p>
                ) : (
                  <ul className="pi-bars">
                    {data.people.map((p) => (
                      <li key={p.userId}>
                        <span className="pi-bar-label">{p.name}</span>
                        <span className="pi-bar"><span style={{ width: `${(p.minutes / maxMinutes) * 100}%` }} /></span>
                        <span className="pi-bar-value">{hoursText(p.minutes)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )
      )}
    </PageShell>
  );
}

function Kpi({ label, value, sub, tone }) {
  return (
    <div className="pi-kpi">
      <div className="pi-kpi-label">{label}</div>
      <div className={`pi-kpi-value ${tone === "danger" ? "pi-danger-text" : ""}`}>{value}</div>
      {sub && <div className="pi-kpi-sub">{sub}</div>}
    </div>
  );
}
