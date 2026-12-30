import React from "react";

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dayKey(new Date());
export const daysAgoKey = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
};
/** Monday of this week (offset 0) or of an earlier week. */
export const weekRange = (offset = 0) => {
  const d = new Date();
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day - offset * 7);
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  return { from: dayKey(d), to: dayKey(end) };
};
export const hoursText = (minutes) => {
  const m = Math.round(Number(minutes) || 0);
  if (!m) return "0h";
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
};
export const shortDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "";
export const longDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";

export function LiveDot({ live }) {
  return (
    <span className={`pi-live ${live ? "is-on" : ""}`} title={live ? "Updates automatically" : "Live updates are off"}>
      <span className="pi-live-dot" aria-hidden="true" />
      {live ? "Live" : "Offline"}
    </span>
  );
}

/** Pill group like the Tasks page filters. options: [{id, label, count?}] */
export function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div className="pi-seg" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          className={`pi-seg-chip ${value === o.id ? "is-active" : ""}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
          {o.count !== undefined && <span className="pi-seg-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

const PRESETS = {
  today: () => ({ from: todayKey(), to: todayKey() }),
  week: () => weekRange(0),
  lastweek: () => weekRange(1),
  month: () => ({ from: daysAgoKey(29), to: todayKey() }),
};
const PRESET_LABELS = { today: "Today", week: "This week", lastweek: "Last week", month: "Last 30 days" };

/** Quick ranges as pills; "Custom" shows the two date boxes. */
export function RangePicker({ from, to, onChange, presets = ["week", "lastweek", "month"] }) {
  const match = presets.find((k) => {
    const r = PRESETS[k]();
    return r.from === from && r.to === to;
  });
  const [custom, setCustom] = React.useState(!match);
  const active = custom ? "custom" : match || "custom";
  const options = [...presets.map((k) => ({ id: k, label: PRESET_LABELS[k] })), { id: "custom", label: "Custom" }];
  return (
    <div className="pi-range">
      <Segmented
        ariaLabel="Date range"
        options={options}
        value={active}
        onChange={(id) => {
          if (id === "custom") return setCustom(true);
          setCustom(false);
          onChange(PRESETS[id]());
        }}
      />
      {active === "custom" && (
        <div className="pi-dates">
          <input type="date" aria-label="From date" value={from} max={to} onChange={(e) => e.target.value && onChange({ from: e.target.value, to })} />
          <span className="pi-muted">to</span>
          <input type="date" aria-label="To date" value={to} min={from} onChange={(e) => e.target.value && onChange({ from, to: e.target.value })} />
        </div>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="pi-empty-state">
      {icon && <div className="pi-empty-icon" aria-hidden="true">{icon}</div>}
      <div className="pi-empty-title">{title}</div>
      {text && <p className="pi-empty-text">{text}</p>}
      {action}
    </div>
  );
}

export function ProgressBar({ value }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="pi-progress" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${v}%` }} />
    </div>
  );
}
