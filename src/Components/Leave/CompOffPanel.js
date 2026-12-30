import React, { useCallback, useEffect, useState } from "react";
import { Card, Form } from "react-bootstrap";
import { FaCalendarCheck, FaCheck, FaTimes } from "react-icons/fa";
import Button from "../Common/Button";
import { toast } from "../Common/StateToast";
import {
  cancelCompOffApi,
  decideCompOffApi,
  fetchMyCompOffApi,
  fetchPendingCompOffApi,
  requestCompOffApi,
} from "../../Api/leave/compOff";
import "./CompOffPanel.css";

const fmt = (d) =>
  d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const dayText = (n) => (Number(n) === 1 ? "1 day" : Number(n) === 0.5 ? "Half day" : `${n} days`);
const STATUS = {
  PENDING: { label: "Pending", cls: "co-pill--warn" },
  APPROVED: { label: "Approved", cls: "co-pill--ok" },
  REJECTED: { label: "Rejected", cls: "co-pill--bad" },
  CANCELLED: { label: "Cancelled", cls: "co-pill--muted" },
};
const kindText = (r) => (r.dayKind === "HOLIDAY" ? r.holidayName || "Holiday" : "Weekly off");

/** Employee view: days worked on a holiday / weekly off, request comp-off, history. */
export function MyCompOffCard({ canRequest = true, onChanged }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ date: "", reason: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchMyCompOffApi());
    } catch (err) {
      setData({ error: err.message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return null;
  if (data.error) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await requestCompOffApi(form);
      toast.success("Comp-off request sent", "Your manager will be notified.");
      setForm({ date: "", reason: "" });
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id) => {
    try {
      await cancelCompOffApi(id);
      toast.success("Comp-off request cancelled");
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const eligible = (data.eligibleDays || []).filter((d) => d.days > 0);
  const short = (data.eligibleDays || []).filter((d) => !d.days);
  const { rules = {}, balance = {}, requests = [] } = data;

  return (
    <Card className="co-card mt-3">
      <Card.Body>
        <div className="co-head">
          <div>
            <h6 className="co-title">
              <FaCalendarCheck aria-hidden="true" /> Comp-off
            </h6>
            <div className="co-sub">
              Worked on a holiday or weekly off? Ask for a day off in return. {rules.fullDayHours} h or more = 1 day,{" "}
              {rules.halfDayHours} h or more = half day. Use it within {rules.validDays} days.
            </div>
          </div>
          <div className="co-balance">
            <div className="co-balance-num">{balance.usable || 0}</div>
            <div className="co-balance-label">days to use</div>
          </div>
        </div>

        {(balance.credits || []).length > 0 && (
          <div className="co-credits">
            {balance.credits.map((c) => (
              <span key={c.id} className="co-credit">
                {c.remaining} day from {fmt(c.workedDate)}, use by {fmt(c.expiresOn)}
              </span>
            ))}
            <span className="co-hint">Apply it like any leave, choosing "{data.leaveTypeName}".</span>
          </div>
        )}

        {canRequest && (
          <form className="co-form" onSubmit={submit}>
            <label className="co-field">
              <span>Day you worked</span>
              <Form.Select
                size="sm"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
                disabled={!eligible.length}
              >
                <option value="">{eligible.length ? "Choose a day" : `None in the last ${rules.requestWindowDays} days`}</option>
                {eligible.map((d) => (
                  <option key={d.date} value={d.date}>
                    {fmt(d.date)} · {kindText(d)} · {d.hours} h · {dayText(d.days)}
                  </option>
                ))}
              </Form.Select>
            </label>
            <label className="co-field co-field--grow">
              <span>Reason</span>
              <Form.Control
                size="sm"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                required
                minLength={3}
                maxLength={300}
              />
            </label>
            <Button type="submit" size="sm" disabled={saving || !eligible.length}>
              Request comp-off
            </Button>
          </form>
        )}
        {short.length > 0 && (
          <div className="co-hint mt-1">
            {short.map((d) => `${fmt(d.date)} (${d.hours} h)`).join(", ")}: less than {rules.halfDayHours} h worked, so no comp-off.
          </div>
        )}

        {requests.length > 0 && (
          <div className="table-responsive mt-3">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Day worked</th>
                  <th>Type</th>
                  <th className="num">Hours</th>
                  <th>Comp-off</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{fmt(r.workedDate)}</td>
                    <td>{kindText(r)}</td>
                    <td className="num">{r.workedHours}</td>
                    <td>
                      {dayText(r.days)}
                      {r.status === "APPROVED" && r.expiresOn && <div className="co-hint">use by {fmt(r.expiresOn)}</div>}
                    </td>
                    <td>
                      <span className={`co-pill ${STATUS[r.status]?.cls || ""}`}>{STATUS[r.status]?.label || r.status}</span>
                      {r.decisionNote && <div className="co-hint">{r.decisionNote}</div>}
                    </td>
                    <td className="text-end">
                      {r.status === "PENDING" && (
                        <Button type="button" size="sm" variant="secondary" onClick={() => cancel(r.id)}>
                          Cancel
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

/** Approver view: pending comp-off requests in my scope. Hidden when empty. */
export function PendingCompOffCard() {
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      setRows((await fetchPendingCompOffApi()) || []);
    } catch {
      setRows([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (id, decision) => {
    setBusy(id);
    try {
      await decideCompOffApi(id, { decision, note: decision === "REJECT" ? note : "" });
      toast.success(decision === "APPROVE" ? "Comp-off approved" : "Comp-off rejected");
      setRejecting(null);
      setNote("");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  if (!rows.length) return null;

  return (
    <Card className="co-card mb-3">
      <Card.Body>
        <h6 className="co-title">
          <FaCalendarCheck aria-hidden="true" /> Comp-off requests
          <span className="co-count">{rows.length}</span>
        </h6>
        <div className="table-responsive">
          <table className="co-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Day worked</th>
                <th className="num">Hours</th>
                <th>Comp-off</th>
                <th>Reason</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="fw-semibold">{r.employee?.name}</div>
                    <div className="co-hint">{r.employee?.employeeCode}</div>
                  </td>
                  <td>
                    {fmt(r.workedDate)}
                    <div className="co-hint">{kindText(r)}</div>
                  </td>
                  <td className="num">{r.workedHours}</td>
                  <td>{dayText(r.days)}</td>
                  <td>{r.reason}</td>
                  <td className="text-end">
                    {rejecting === r.id ? (
                      <div className="co-reject">
                        <Form.Control
                          size="sm"
                          aria-label="Reason for rejecting"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                        <Button type="button" size="sm" variant="danger" disabled={busy === r.id || note.trim().length < 3} onClick={() => decide(r.id, "REJECT")}>
                          Reject
                        </Button>
                        <Button type="button" size="sm" variant="secondary" onClick={() => setRejecting(null)}>
                          Back
                        </Button>
                      </div>
                    ) : (
                      <div className="co-actions">
                        <Button type="button" size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "APPROVE")}>
                          <FaCheck className="me-1" aria-hidden="true" /> Approve
                        </Button>
                        <Button type="button" size="sm" variant="secondary" disabled={busy === r.id} onClick={() => { setRejecting(r.id); setNote(""); }}>
                          <FaTimes className="me-1" aria-hidden="true" /> Reject
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card.Body>
    </Card>
  );
}
