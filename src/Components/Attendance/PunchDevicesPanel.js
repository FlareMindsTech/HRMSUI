import React, { useCallback, useEffect, useState } from "react";
import { MdPhonelinkLock, MdSettings } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import Button from "../Common/Button";
import EmptyState from "../Common/EmptyState";
import { toast } from "../Common/StateToast";
import {
  fetchAttendanceDevices,
  decideAttendanceDevice,
  fetchAttendanceSettings,
} from "../../Api/Attendance/attendance";
import "./PunchDevicesPanel.css";

const FILTERS = [
  { key: "PENDING", label: "Waiting" },
  { key: "APPROVED", label: "Approved" },
  { key: "", label: "All" },
];

const STATUS_TEXT = {
  PENDING: "Waiting",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  REVOKED: "Removed",
};

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
};

/**
 * HR screen for "Registered devices only": approve a new phone/computer an
 * employee wants to punch from, or remove one that should not be used.
 */
function PunchDevicesPanel() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("PENDING");
  const [rows, setRows] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [enabled, setEnabled] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAttendanceDevices(filter);
      setRows(Array.isArray(res?.data) ? res.data : []);
      setPendingCount(Number(res?.pendingCount) || 0);
    } catch (error) {
      toast.error("Devices", error?.message || "Could not load devices.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    fetchAttendanceSettings()
      .then((res) => {
        const policy = res?.data || res;
        if (!cancelled) setEnabled(Boolean(policy?.requireRegisteredDevice));
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, []);

  const decide = async (row, action) => {
    setBusyId(row._id);
    try {
      await decideAttendanceDevice(row._id, action);
      const name = row.employee?.name || "Employee";
      const done = {
        approve: `${name} can now punch from ${row.label}.`,
        reject: `${row.label} was not approved for ${name}.`,
        revoke: `${row.label} can no longer be used by ${name}.`,
      };
      toast.success("Devices", done[action]);
      await load();
    } catch (error) {
      toast.error("Devices", error?.message || "Could not update the device.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="punch-devices">
      <div className="punch-devices-head">
        <div>
          <h2 className="punch-devices-title">Punch devices</h2>
          <p className="punch-devices-sub">
            Each employee can punch only from devices approved here. Their first device is approved
            automatically; a new phone or computer waits for you.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={MdSettings}
          onClick={() => navigate("/settings/organization?tab=attendance")}
        >
          Punch safety settings
        </Button>
      </div>

      {enabled === false && (
        <div className="punch-devices-off">
          Registered devices are turned off, so employees can punch from any device. Turn it on in
          Punch safety settings.
        </div>
      )}

      <div className="punch-devices-filters" role="tablist">
        {FILTERS.map((item) => (
          <button
            key={item.key || "all"}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            className={`punch-devices-chip ${filter === item.key ? "is-active" : ""}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
            {item.key === "PENDING" && pendingCount > 0 ? (
              <span className="punch-devices-count">{pendingCount}</span>
            ) : null}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="punch-devices-loading">Loading devices...</div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={MdPhonelinkLock}
          title={filter === "PENDING" ? "No devices waiting for approval" : "No devices yet"}
          description="Devices appear here after employees punch with registered devices turned on."
        />
      ) : (
        <div className="punch-devices-table-wrap">
          <table className="punch-devices-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Device</th>
                <th>First seen</th>
                <th>Last punch</th>
                <th>Status</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td>
                    <div className="fw-semibold">{row.employee?.name || "—"}</div>
                    <div className="punch-devices-muted">
                      {[row.employee?.employeeId, row.employee?.branchName].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td>
                    {row.label}
                    {row.autoApproved ? <div className="punch-devices-muted">First device</div> : null}
                  </td>
                  <td>{formatDateTime(row.firstSeenAt)}</td>
                  <td>{formatDateTime(row.lastUsedAt)}</td>
                  <td>
                    <span className={`punch-devices-status is-${String(row.status).toLowerCase()}`}>
                      {STATUS_TEXT[row.status] || row.status}
                    </span>
                  </td>
                  <td className="text-end">
                    <div className="punch-devices-actions">
                      {row.status === "PENDING" && (
                        <>
                          <Button size="sm" variant="primary" loading={busyId === row._id} onClick={() => decide(row, "approve")}>
                            Approve
                          </Button>
                          <Button size="sm" variant="danger" disabled={busyId === row._id} onClick={() => decide(row, "reject")}>
                            Reject
                          </Button>
                        </>
                      )}
                      {row.status === "APPROVED" && (
                        <Button size="sm" variant="danger" loading={busyId === row._id} onClick={() => decide(row, "revoke")}>
                          Remove
                        </Button>
                      )}
                      {(row.status === "REJECTED" || row.status === "REVOKED") && (
                        <Button size="sm" variant="secondary" loading={busyId === row._id} onClick={() => decide(row, "approve")}>
                          Approve
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default PunchDevicesPanel;
