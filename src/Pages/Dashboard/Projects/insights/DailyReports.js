import React, { useCallback, useEffect, useMemo, useState } from "react";
import AppModal from "../../../../Components/Common/AppModal";
import { MdAssignment, MdAdd, MdLink, MdChatBubbleOutline, MdSend } from "react-icons/md";
import PageShell from "../../../../Components/Common/PageShell";
import PageHeader from "../../../../Components/Common/PageHeader";
import Button from "../../../../Components/Common/Button";
import FeedbackAlert from "../../../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../../../Components/Common/LoadingSpinner";
import {
  getDailyReportFeedApi,
  submitDailyReportApi,
  commentDailyReportApi,
} from "../../../../Api/Project/projectInsightsApi";
import useProjectLive from "./useProjectLive";
import { LiveDot, RangePicker, EmptyState, weekRange, todayKey, longDate } from "./shared";
import "./ProjectInsights.css";

const WORK_MODE = { 1: "Work from home", 2: "On site", 3: "Client visit" };
const personName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(" ") || u?.email || "Unknown";
const reportDay = (r) => String(r.reportDate || "").slice(0, 10);

/** "What I did today": employees post, managers read the team's and reply. */
export default function DailyReports() {
  const [range, setRange] = useState(weekRange(0));
  const [projectId, setProjectId] = useState("");
  const [person, setPerson] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(
    ({ silent } = {}) => {
      if (!silent) setLoading(true);
      return getDailyReportFeedApi({ ...range, projectId })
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

  const people = useMemo(() => {
    const map = new Map();
    (data?.reports || []).forEach((r) => r.submittedBy && map.set(r.submittedBy._id, personName(r.submittedBy)));
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data]);

  const groups = useMemo(() => {
    const list = (data?.reports || []).filter((r) => !person || r.submittedBy?._id === person);
    const byDay = new Map();
    list.forEach((r) => {
      const d = reportDay(r);
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(r);
    });
    return [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [data, person]);

  const total = groups.reduce((s, [, list]) => s + list.length, 0);

  return (
    <PageShell className="pi-shell">
      <PageHeader
        title="Daily reports"
        subtitle={data?.canSeeTeam ? "Your work updates and your team's, day by day." : "Your work updates, day by day."}
        badge={<LiveDot live={live} />}
        actions={
          <Button icon={MdAdd} onClick={() => setShowForm(true)}>Submit report</Button>
        }
      />
      <div className="pi-toolbar">
        <RangePicker from={range.from} to={range.to} onChange={setRange} presets={["today", "week", "month"]} />
        <label className="pi-select">
          <span className="pi-select-label">Project</span>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">All projects</option>
            {(data?.projects || []).map((p) => (
              <option key={p._id} value={p._id}>{p.projectName}</option>
            ))}
          </select>
        </label>
        {data?.canSeeTeam && (
          <label className="pi-select">
            <span className="pi-select-label">Person</span>
            <select value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">Everyone</option>
              {people.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
        )}
        <span className="pi-count-info ms-auto"><b>{total}</b> report{total === 1 ? "" : "s"}</span>
      </div>

      {error && <FeedbackAlert variant="danger" message={error} className="mb-3" />}
      {notice && <FeedbackAlert variant="success" message={notice} className="mb-3" />}

      {loading && !data ? (
        <div className="d-flex justify-content-center py-5"><LoadingSpinner /></div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<MdAssignment />}
          title="No reports in this period"
          text="Share what you worked on today. Your manager sees it here."
          action={<Button variant="secondary" icon={MdAdd} onClick={() => setShowForm(true)}>Submit report</Button>}
        />
      ) : (
        groups.map(([day, list]) => (
          <section key={day} className="pi-day" aria-label={longDate(day)}>
            <h2 className="pi-day-title">{longDate(day)}</h2>
            {list.map((r) => (
              <ReportCard key={r._id} report={r} onCommented={() => load({ silent: true })} />
            ))}
          </section>
        ))
      )}

      <SubmitModal
        show={showForm}
        projects={data?.projects || []}
        onHide={() => setShowForm(false)}
        onDone={() => {
          setShowForm(false);
          setNotice("Report submitted.");
          load({ silent: true });
        }}
      />
    </PageShell>
  );
}

function ReportCard({ report, onCommented }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const comments = report.comments || [];
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await commentDailyReportApi(report._id, text.trim());
      setText("");
      onCommented();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="pi-card pi-report">
      <header className="pi-report-head">
        <div>
          <span className="fw-semibold">{personName(report.submittedBy)}</span>
          <span className="pi-muted"> · {report.projectId?.projectName || "Project"}</span>
        </div>
        {report.preference && <span className="pi-pill">{WORK_MODE[report.preference]}</span>}
      </header>
      {report.title && report.title !== "Work Update" && <div className="pi-report-title">{report.title}</div>}
      <p className="pi-report-body">{report.description}</p>
      {report.referenceLink && /^https?:\/\//i.test(report.referenceLink) && (
        <a className="pi-link" href={report.referenceLink} target="_blank" rel="noopener noreferrer">
          <MdLink aria-hidden="true" /> Reference link
        </a>
      )}
      <button type="button" className="pi-text-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <MdChatBubbleOutline aria-hidden="true" /> {comments.length ? `${comments.length} comment${comments.length === 1 ? "" : "s"}` : "Comment"}
      </button>
      {open && (
        <div className="pi-comments">
          {comments.map((c, i) => (
            <div key={c._id || i} className="pi-comment">
              <span className="fw-semibold">{personName(c.commentedBy)}</span> {c.commentText}
            </div>
          ))}
          <div className="pi-comment-form">
            <input
              type="text"
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              aria-label="Write a comment"
            />
            <Button onClick={send} disabled={busy || !text.trim()} aria-label="Send comment">
              <MdSend aria-hidden="true" />
            </Button>
          </div>
          {err && <div className="pi-danger-text small">{err}</div>}
        </div>
      )}
    </article>
  );
}

function SubmitModal({ show, projects, onHide, onDone }) {
  const blank = { projectId: "", reportDate: todayKey(), title: "", description: "", preference: "", referenceLink: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (show) {
      setForm({ ...blank, projectId: projects.length === 1 ? projects[0]._id : "" });
      setErr("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async () => {
    setBusy(true);
    setErr("");
    try {
      await submitDailyReportApi({
        ...form,
        preference: form.preference ? Number(form.preference) : undefined,
        title: form.title.trim() || undefined,
        referenceLink: form.referenceLink.trim() || undefined,
      });
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const valid = form.projectId && form.description.trim().length >= 5;
  return (
    <AppModal
      show={show}
      onClose={onHide}
      size="md"
      icon={<MdAssignment />}
      title="Submit daily report"
      subtitle="Tell your team what you worked on."
      formId="pi-daily-report-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy) submit();
      }}
      submitLabel={"Submit report"}
      submitDisabled={busy || !valid}
      loading={busy}
    >
        {err && <FeedbackAlert variant="danger" message={err} className="mb-3" />}
        <div className="row g-3">
          <div className="col-md-7">
            <label className="form-label small fw-semibold" htmlFor="dr-project">Project</label>
            <select id="dr-project" className="form-select" value={form.projectId} onChange={set("projectId")}>
              <option value="">Choose a project</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>{p.projectName}</option>
              ))}
            </select>
          </div>
          <div className="col-md-5">
            <label className="form-label small fw-semibold" htmlFor="dr-date">Date</label>
            <input id="dr-date" type="date" className="form-control" value={form.reportDate} max={todayKey()} onChange={set("reportDate")} />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="dr-title">Title (optional)</label>
            <input id="dr-title" type="text" className="form-control" maxLength={120} value={form.title} onChange={set("title")} />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="dr-desc">What did you work on?</label>
            <textarea id="dr-desc" className="form-control" rows={4} maxLength={4000} value={form.description} onChange={set("description")} />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="dr-mode">Worked from (optional)</label>
            <select id="dr-mode" className="form-select" value={form.preference} onChange={set("preference")}>
              <option value="">Not set</option>
              <option value="2">On site</option>
              <option value="1">Work from home</option>
              <option value="3">Client visit</option>
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="dr-link">Link (optional)</label>
            <input id="dr-link" type="url" className="form-control" value={form.referenceLink} onChange={set("referenceLink")} />
          </div>
        </div>
    </AppModal>
  );
}
