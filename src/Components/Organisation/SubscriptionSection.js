import React, { useCallback, useEffect, useState } from "react";
import Button from "../Common/Button";
import FeedbackAlert from "../Common/FeedbackAlert";
import { Spinner } from "react-bootstrap";
import { LuUsers, LuBuilding2, LuCalendarClock, LuCheck, LuArrowUpRight, LuRefreshCw, LuClock } from "react-icons/lu";
import { fetchMyPlanUsage, fetchMyPlanRequest } from "../../services/organizationService";
import UpgradePlanModal from "../Plan/UpgradePlanModal";
import "./SubscriptionSection.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const formatMoney = (value, currency = "INR") => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `₹${amount.toLocaleString("en-IN")}`;
  }
};

const formatDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const STATUS = {
  TRIAL: { label: "Free trial", tone: "info" },
  ACTIVE: { label: "Active", tone: "success" },
  COMPLIMENTARY: { label: "Complimentary", tone: "success" },
  PAST_DUE: { label: "Payment due", tone: "warning" },
  EXPIRED: { label: "Expired", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

const isUnlimited = (n) => !(Number(n) > 0) || Number(n) >= 1e6;
const percent = (used, max) => (isUnlimited(max) ? 0 : Math.min(Math.round((Number(used || 0) / Number(max)) * 100), 100));

function UsageTile({ icon: Icon, title, used, max, noun }) {
  const unlimited = isUnlimited(max);
  const pct = percent(used, max);
  const left = unlimited ? null : Math.max(Number(max) - Number(used || 0), 0);
  const tone = pct >= 100 ? "danger" : pct >= 80 ? "warning" : "ok";
  return (
    <div className="plan-usage-tile">
      <div className="plan-usage-head">
        <span className="plan-usage-icon"><Icon size={16} /></span>
        <span className="plan-usage-title">{title}</span>
      </div>
      <div className="plan-usage-count">
        <strong>{Number(used || 0)}</strong>
        <span>{unlimited ? " used, no limit" : ` of ${max}`}</span>
      </div>
      {!unlimited && (
        <div className="plan-usage-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${title} used`}>
          <span className={`plan-usage-fill is-${tone}`} style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
      )}
      <div className={`plan-usage-foot ${tone !== "ok" ? `is-${tone}` : ""}`}>
        {unlimited
          ? `Add as many ${noun} as you need.`
          : left === 0
          ? `Limit reached. Upgrade to add more ${noun}.`
          : `${left} more ${noun} can be added.`}
      </div>
    </div>
  );
}

export default function SubscriptionSection() {
  const [summary, setSummary] = useState(null);
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [data, mine] = await Promise.all([fetchMyPlanUsage(), fetchMyPlanRequest().catch(() => null)]);
      setSummary(data || null);
      setRequest(mine || null);
    } catch (err) {
      setError(err?.message || "Could not load your plan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const plan = summary?.plan || null;
  const limits = summary?.limits || {};
  const usage = summary?.usage || {};
  const statusCode = String(summary?.status || "").toUpperCase();
  const status = STATUS[statusCode] || { label: statusCode || "Unknown", tone: "neutral" };
  const isTrial = statusCode === "TRIAL";
  const isBeta = summary?.billingMode === "FREE_BETA";
  const endRaw = summary?.billing?.trialEndsAt || summary?.billing?.endDate || summary?.subscription?.endDate || null;
  const endDate = formatDate(endRaw);
  const startRaw = summary?.subscription?.startDate || summary?.billing?.startDate || null;
  const daysLeft = endRaw ? Math.ceil((new Date(endRaw).getTime() - Date.now()) / DAY_MS) : null;
  const totalDays = endRaw && startRaw ? Math.max(Math.round((new Date(endRaw) - new Date(startRaw)) / DAY_MS), 1) : null;
  const elapsedPct = totalDays && daysLeft !== null ? Math.min(Math.max(Math.round(((totalDays - daysLeft) / totalDays) * 100), 0), 100) : null;
  const price = Number(plan?.monthlyPrice) > 0 ? `${formatMoney(plan.monthlyPrice, plan.currency)} / month` : isTrial ? "Free during the trial" : "No charge";

  const included = [
    isUnlimited(limits.maxEmployees) ? "Unlimited employees" : `Up to ${limits.maxEmployees} employees`,
    isUnlimited(limits.maxBranches) ? "Unlimited branches" : `Up to ${limits.maxBranches} branches`,
    ...(Array.isArray(plan?.features) ? plan.features : []).filter((f) => !/employee|branch/i.test(f)),
  ];

  return (
    <div className="plan-page">
      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError("")} />

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" size="sm" />
          <p className="mt-3 text-muted small">Loading your plan...</p>
        </div>
      ) : !summary ? (
        <div className="plan-card text-center text-muted">Plan details are not available for this company yet.</div>
      ) : (
        <>
          <section className="plan-card plan-hero" aria-label="Current plan">
            <div className="plan-hero-main">
              <div className="plan-eyebrow">Current plan</div>
              <div className="plan-hero-title">
                <h2>{plan?.name || summary.planName || "No plan"}</h2>
                <span className={`plan-pill is-${status.tone}`}>{status.label}</span>
              </div>
              <div className="plan-hero-price">{price}</div>
              {isBeta && <div className="plan-hero-note">During beta, limits are shown but not enforced.</div>}
            </div>

            <div className="plan-hero-side">
              {endDate ? (
                <div className="plan-hero-date">
                  <LuCalendarClock size={18} aria-hidden="true" />
                  <div>
                    <div className="plan-eyebrow">{isTrial ? "Trial ends" : "Renews or ends"}</div>
                    <div className="plan-hero-date-value">{endDate}</div>
                    {daysLeft !== null && (
                      <div className={`plan-hero-days ${daysLeft <= 3 ? "is-warning" : ""}`}>
                        {daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : "Ended"}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="plan-hero-date">
                  <LuCalendarClock size={18} aria-hidden="true" />
                  <div>
                    <div className="plan-eyebrow">End date</div>
                    <div className="plan-hero-date-value">No end date</div>
                  </div>
                </div>
              )}
              <div className="plan-hero-actions">
                <Button variant="primary" size="sm" onClick={() => setShowUpgrade(true)} className="d-inline-flex align-items-center gap-1">
                  Upgrade plan <LuArrowUpRight size={14} />
                </Button>
                <button type="button" className="plan-icon-btn" onClick={loadData} title="Refresh" aria-label="Refresh">
                  <LuRefreshCw size={14} />
                </button>
              </div>
            </div>

            {isTrial && elapsedPct !== null && (
              <div className="plan-hero-track" aria-hidden="true">
                <span style={{ width: `${Math.max(elapsedPct, 2)}%` }} />
              </div>
            )}
          </section>

          {request && (
            <div className="plan-request">
              <LuClock size={16} aria-hidden="true" />
              <span>
                You asked for <strong>{request.requestedPlanName || request.requestedPlanCode}</strong> on {formatDate(request.createdAt)}. We will contact you soon to finish the change.
              </span>
              <button type="button" className="plan-link" onClick={() => setShowUpgrade(true)}>Change</button>
            </div>
          )}

          <h3 className="plan-section-title">Usage</h3>
          <div className="plan-usage-grid">
            <UsageTile icon={LuUsers} title="Employees" used={usage.employees} max={limits.maxEmployees} noun="employees" />
            <UsageTile icon={LuBuilding2} title="Branches" used={usage.branches} max={limits.maxBranches} noun="branches" />
          </div>

          <h3 className="plan-section-title">What your plan includes</h3>
          <div className="plan-card">
            <ul className="plan-included">
              {included.map((item, i) => (
                <li key={`${item}-${i}`}>
                  <LuCheck size={15} aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="plan-included-foot">
              <span>Need more employees, branches or features?</span>
              <button type="button" className="plan-link" onClick={() => setShowUpgrade(true)}>See all plans</button>
            </div>
          </div>
        </>
      )}

      <UpgradePlanModal
        show={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        currentPlanCode={summary?.planCode}
        onRequested={(r) => setRequest(r)}
      />
    </div>
  );
}
