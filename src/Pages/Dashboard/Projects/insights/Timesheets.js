import React, { useCallback, useEffect, useState } from "react";
import AppModal from "../../../../Components/Common/AppModal";
import { MdTimer, MdAdd } from "react-icons/md";
import PageShell from "../../../../Components/Common/PageShell";
import PageHeader from "../../../../Components/Common/PageHeader";
import Button from "../../../../Components/Common/Button";
import FeedbackAlert from "../../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../../Components/Common/LoadingSpinner";
import {
  getTimesheetApi,
  getDailyReportFeedApi,
  getProjectTasksApi,
  logTimeApi,
} from "../../../../Api/Project/projectInsightsApi";
import useProjectLive from "./useProjectLive";
import { LiveDot, RangePicker, EmptyState, hoursText, shortDate, todayKey, weekRange } from "./shared";
import "./ProjectInsights.css";

/** Hours logged per person per day, for one week or any range. */
export default function Timesheets() {
  const [range, setRange] = useState(weekRange(0));
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    // the projects this user can see (same scope as the reports)
    getDailyReportFeedApi({ from: todayKey(), to: todayKey() })
      .then((d) => setProjects(d?.projects || []))
      .catch(() => setProjects([]));
  }, []);

  const load = useCallback(
    ({ silent } = {}) => {
      if (!silent) setLoading(true);
      return getTimesheetApi({ ...range, projectId })
        .then(setData)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    },
    [range, projectId]
  );
  useEffect(() => {
    load();
  }, [load]);
  const live = useProjectLive(load);

  const dayTotals = (data?.days || []).map((d) => (data?.rows || []).reduce((s, r) => s + (r.byDay[d] || 0), 0));

  return (
    <PageShell className="pi-shell">
      <PageHeader
        title="Timesheets"
        subtitle={data?.canSeeTeam ? "Hours logged by you and your team." : "Hours you logged on your tasks."}
        badge={<LiveDot live={live} />}
        actions={
          <Button icon={MdAdd} onClick={() => setShowLog(true)} disabled={!projects.length}>Log time</Button>
        }
      />
      <div className="pi-toolbar">
        <RangePicker from={range.from} to={range.to} onChange={setRange} />
        <label className="pi-select">
          <span className="pi-select-label">Project</span>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.projectName}</option>
            ))}
          </select>
        </label>
        {data && <span className="pi-count-info ms-auto">Total <b>{hoursText(data.totalMinutes)}</b></span>}
      </div>

      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {notice && <FeedbackAlert variant="success" message={notice} className="mb-3" />}

      {loading && !data ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : !data?.rows?.length ? (
        <EmptyState
          icon={<MdTimer />}
          title="No hours logged in this period"
          text="Log the time you spent on a task. It shows here by day."
          action={projects.length ? <Button variant="secondary" icon={MdAdd} onClick={() => setShowLog(true)}>Log time</Button> : null}
        />
      ) : (
        <div className="pi-card p-0">
          <div className="table-responsive">
            <table className="pi-table pi-timesheet">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  {data.days.map((d) => (
                    <th key={d} scope="col" className="text-end">
                      {new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" })}
                      <div className="pi-muted fw-normal">{shortDate(`${d}T00:00:00`)}</div>
                    </th>
                  ))}
                  <th scope="col" className="text-end">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.userId}>
                    <th scope="row">
                      <div className="fw-semibold">{r.name}</div>
                      <div className="pi-muted fw-normal">
                        {Object.entries(r.byProject).map(([p, m]) => `${p} ${hoursText(m)}`).join(" · ")}
                      </div>
                    </th>
                    {data.days.map((d) => (
                      <td key={d} className={`text-end ${r.byDay[d] ? "" : "pi-muted"}`}>{r.byDay[d] ? hoursText(r.byDay[d]) : "-"}</td>
                    ))}
                    <td className="text-end fw-semibold">{hoursText(r.totalMinutes)}</td>
                  </tr>
                ))}
              </tbody>
              {data.rows.length > 1 && (
                <tfoot>
                  <tr>
                    <th scope="row">All</th>
                    {dayTotals.map((m, i) => (
                      <td key={data.days[i]} className="text-end">{m ? hoursText(m) : "-"}</td>
                    ))}
                    <td className="text-end fw-semibold">{hoursText(data.totalMinutes)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      <LogTimeModal
        show={showLog}
        projects={projects}
        onHide={() => setShowLog(false)}
        onDone={() => {
          setShowLog(false);
          setNotice("Time logged.");
          load({ silent: true });
        }}
      />
    </PageShell>
  );
}

function LogTimeModal({ show, projects, onHide, onDone }) {
  const [projectId, setProjectId] = useState("");
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState({ taskId: "", date: todayKey(), startTime: "10:00", endTime: "11:00", description: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (show) {
      setErr("");
      setProjectId(projects.length === 1 ? projects[0]._id : "");
      setForm({ taskId: "", date: todayKey(), startTime: "10:00", endTime: "11:00", description: "" });
    }
  }, [show, projects]);
  useEffect(() => {
    setTasks([]);
    if (!projectId) return;
    getProjectTasksApi(projectId)
      .then((d) => setTasks(Array.isArray(d) ? d : d?.tasks || []))
      .catch((e) => setErr(e.message));
  }, [projectId]);
  const toMin = (t) => {
    const [h, m] = String(t || "").split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN;
  };
  const minutes = toMin(form.endTime) - toMin(form.startTime);
  const valid = form.taskId && minutes > 0 && minutes <= 24 * 60;
  const submit = async () => {
    setBusy(true);
    setErr("");
    try {
      await logTimeApi({ taskId: form.taskId, date: form.date, startTime: form.startTime, endTime: form.endTime, description: form.description.trim() });
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <AppModal
      show={show}
      onClose={onHide}
      size="md"
      icon={<MdTimer />}
      title="Log time"
      subtitle="Add the hours you spent on a task."
      formId="pi-log-time-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy) submit();
      }}
      submitLabel={minutes > 0 ? `Log ${hoursText(minutes)}` : "Log time"}
      submitDisabled={busy || !valid}
      loading={busy}
    >
        {err && <FeedbackAlert variant="danger" message={err} className="mb-3" />}
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="lt-project">Project</label>
            <select id="lt-project" className="form-select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Choose a project</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.projectName}</option>
              ))}
            </select>
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="lt-task">Task</label>
            <select id="lt-task" className="form-select" value={form.taskId} onChange={set("taskId")} disabled={!projectId}>
              <option value="">{projectId && !tasks.length ? "No tasks in this project" : "Choose a task"}</option>
              {tasks.map((t) => (
                <option key={t._id} value={t._id}>{t.taskName}</option>
              ))}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="lt-date">Date</label>
            <input id="lt-date" type="date" className="form-control" value={form.date} max={todayKey()} onChange={set("date")} />
          </div>
          <div className="col-md-3 col-6">
            <label className="form-label small fw-semibold" htmlFor="lt-from">From</label>
            <input id="lt-from" type="time" className="form-control" value={form.startTime} onChange={set("startTime")} />
          </div>
          <div className="col-md-3 col-6">
            <label className="form-label small fw-semibold" htmlFor="lt-to">To</label>
            <input id="lt-to" type="time" className="form-control" value={form.endTime} onChange={set("endTime")} />
          </div>
          {form.startTime && form.endTime && !(minutes > 0) && (
            <div className="col-12 pi-danger-text small">"To" must be after "From".</div>
          )}
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="lt-note">Note (optional)</label>
            <input id="lt-note" type="text" className="form-control" maxLength={300} value={form.description} onChange={set("description")} />
          </div>
        </div>
    </AppModal>
  );
}
