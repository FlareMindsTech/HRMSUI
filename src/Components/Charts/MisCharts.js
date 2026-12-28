import React, { useState } from "react";
import "./MisCharts.css";

/**
 * Small dependency-free SVG charts for MIS Reporting.
 * Every chart shows a value on hover and has a text fallback for screen readers.
 */

export const CHART_COLORS = ["#0F766E", "#0EA5E9", "#F59E0B", "#8B5CF6", "#EC4899", "#64748B", "#22C55E", "#EF4444"];
export const PRIMARY = "var(--th-nav-bg, #1E293B)";

const compactInr = (n) => {
  const v = Number(n) || 0;
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(1)}Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(0)}K`;
  return `₹${Math.round(v)}`;
};
export const formatCompactInr = compactInr;

export function ChartCard({ title, subtitle, right, children, className = "" }) {
  return (
    <section className={`mis-chart-card ${className}`}>
      <header className="mis-chart-head">
        <div>
          <h3 className="mis-chart-title">{title}</h3>
          {subtitle && <p className="mis-chart-sub">{subtitle}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

export function EmptyChart({ text = "No data for this period yet." }) {
  return <div className="mis-chart-empty">{text}</div>;
}

/** Vertical bars. items: [{ label, value, note? }]. */
export function ColumnChart({ items, format = (v) => v, height = 180, color = PRIMARY, emptyText }) {
  const [hover, setHover] = useState(null);
  const values = items.map((i) => (i.value === null || i.value === undefined ? 0 : Number(i.value)));
  if (!items.length || values.every((v) => !v)) return <EmptyChart text={emptyText} />;
  const max = Math.max(...values, 1);
  return (
    <div className="mis-columns" style={{ height }} role="img" aria-label={items.map((i) => `${i.label}: ${format(i.value)}`).join(", ")}>
      {items.map((item, idx) => {
        const missing = item.value === null || item.value === undefined;
        const pct = missing ? 0 : (Number(item.value) / max) * 100;
        return (
          <div
            key={item.label + idx}
            className="mis-col"
            onMouseEnter={() => setHover(idx)}
            onMouseLeave={() => setHover(null)}
          >
            <div className="mis-col-value">{missing ? "—" : format(item.value)}</div>
            <div className="mis-col-track">
              <div
                className={`mis-col-bar ${missing ? "is-missing" : ""} ${hover === idx ? "is-hover" : ""}`}
                style={{ height: `${Math.max(missing ? 0 : 2, pct)}%`, background: missing ? undefined : color }}
              />
            </div>
            <div className="mis-col-label">{item.label}</div>
            <div className="mis-col-note">{item.note || "\u00a0"}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Stacked daily bars. days: [{ label, parts: [{ key, value }] }], series: [{ key, label, color }]. */
export function StackedBars({ days, series, height = 170 }) {
  const [hover, setHover] = useState(null);
  const totals = days.map((d) => d.parts.reduce((s, p) => s + (p.value || 0), 0));
  if (!days.length || totals.every((t) => !t)) return <EmptyChart text="No attendance marked in this month yet." />;
  const max = Math.max(...totals, 1);
  const hovered = hover !== null ? days[hover] : null;
  return (
    <div>
      <div className="mis-legend">
        {series.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} /> {s.label}
          </span>
        ))}
        <span className="mis-legend-hover">
          {hovered
            ? `${hovered.label}: ${series.map((s) => `${hovered.parts.find((p) => p.key === s.key)?.value || 0} ${s.label.toLowerCase()}`).join(", ")}`
            : "Point at a day to see the numbers"}
        </span>
      </div>
      <div className="mis-stack" style={{ height }}>
        {days.map((d, idx) => (
          <div
            key={d.label + idx}
            className={`mis-stack-col ${hover === idx ? "is-hover" : ""}`}
            onMouseEnter={() => setHover(idx)}
            onMouseLeave={() => setHover(null)}
            title={d.label}
          >
            <div className="mis-stack-track">
              {series.map((s) => {
                const v = d.parts.find((p) => p.key === s.key)?.value || 0;
                return v ? <div key={s.key} style={{ height: `${(v / max) * 100}%`, background: s.color }} /> : null;
              })}
            </div>
            <div className="mis-stack-label">{d.short}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Horizontal ranked bars. items: [{ label, value }]. */
export function BarList({ items, format = (v) => v, limit = 6, color = PRIMARY, emptyText, showShare = false }) {
  if (!items.length) return <EmptyChart text={emptyText} />;
  const max = Math.max(...items.map((i) => i.value), 1);
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <div className="mis-barlist">
      {items.slice(0, limit).map((item) => (
        <div key={item.label} className="mis-barlist-row">
          <div className="mis-barlist-top">
            <span className="text-truncate" title={item.label}>{item.label}</span>
            <span className="mis-barlist-val">
              {format(item.value)}
              {showShare && <em>{Math.round((item.value / total) * 100)}%</em>}
            </span>
          </div>
          <div className="mis-barlist-track">
            <div style={{ width: `${(item.value / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Donut with legend. items: [{ label, value }]. */
export function Donut({ items, centerLabel, emptyText }) {
  const total = items.reduce((s, i) => s + (Number(i.value) || 0), 0);
  if (!total) return <EmptyChart text={emptyText} />;
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="mis-donut">
      <svg viewBox="0 0 110 110" width="120" height="120" role="img" aria-label={items.map((i) => `${i.label} ${i.value}`).join(", ")}>
        <circle cx="55" cy="55" r={r} fill="none" stroke="#EEF2F6" strokeWidth="14" />
        {items.map((item, idx) => {
          const len = (item.value / total) * c;
          const el = (
            <circle
              key={item.label}
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke={CHART_COLORS[idx % CHART_COLORS.length]}
              strokeWidth="14"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 55 55)"
            >
              <title>{`${item.label}: ${item.value}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
        <text x="55" y="53" textAnchor="middle" className="mis-donut-total">{total}</text>
        <text x="55" y="68" textAnchor="middle" className="mis-donut-cap">{centerLabel}</text>
      </svg>
      <ul className="mis-donut-legend">
        {items.map((item, idx) => (
          <li key={item.label}>
            <i style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }} />
            <span className="text-truncate">{item.label}</span>
            <b>{item.value}</b>
            <em>{Math.round((item.value / total) * 100)}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** KPI tile with optional change vs previous period. */
export function StatTile({ label, value, sub, delta, deltaGoodWhen = "up", icon: Icon }) {
  let deltaEl = null;
  if (delta !== null && delta !== undefined && Number.isFinite(delta)) {
    const up = delta > 0;
    const flat = delta === 0;
    const good = flat ? null : deltaGoodWhen === "up" ? up : !up;
    deltaEl = (
      <span className={`mis-delta ${flat ? "is-flat" : good ? "is-good" : "is-bad"}`}>
        {flat ? "No change" : `${up ? "▲" : "▼"} ${Math.abs(delta)}%`}
      </span>
    );
  }
  return (
    <div className="mis-stat">
      <div className="mis-stat-top">
        <span className="mis-stat-label">{label}</span>
        {Icon && <Icon className="mis-stat-icon" aria-hidden="true" />}
      </div>
      <div className="mis-stat-value">{value}</div>
      <div className="mis-stat-foot">
        {deltaEl}
        {sub && <span className="mis-stat-sub">{sub}</span>}
      </div>
    </div>
  );
}
