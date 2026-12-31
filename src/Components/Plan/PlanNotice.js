import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { FaCrown, FaClock } from "react-icons/fa";
import AppModal from "../Common/AppModal";
import UpgradePlanModal from "./UpgradePlanModal";
import Button from "../Common/Button";
import { fetchMyPlanUsage } from "../../services/organizationService";
import { selectAuthUser, useHasPermission } from "../../redux/slices/authSlice";
import { SAAS_NAME } from "../../config/brand";
import "./PlanNotice.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const limitText = (n, word) => (Number(n) > 0 && Number(n) < 1e6 ? `up to ${n} ${word}` : `unlimited ${word}`);

// Tells the owner which plan the company is on: a one-time welcome window on
// the free trial, and a thin bar while the trial runs or a plan is about to end.
export function getPlanNotice(summary, now = Date.now()) {
  if (!summary) return null;
  const status = String(summary.status || "").toUpperCase();
  const endRaw = summary.subscription?.endDate || summary.billing?.endDate || summary.billing?.trialEndsAt || null;
  const end = endRaw ? new Date(endRaw).getTime() : null;
  const daysLeft = end ? Math.ceil((end - now) / DAY_MS) : null;
  const planName = summary.planName || summary.plan?.name || "your plan";

  if (status === "TRIAL") {
    if (daysLeft !== null && daysLeft <= 0) {
      return { tone: "danger", text: `Your free trial ended on ${formatDate(end)}. Contact us to choose a plan.`, status, daysLeft, end, planName };
    }
    return {
      tone: daysLeft !== null && daysLeft <= 3 ? "warning" : "info",
      text: daysLeft !== null
        ? `Free trial: ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left (ends ${formatDate(end)}).`
        : "You are on the free trial.",
      status,
      daysLeft,
      end,
      planName,
    };
  }
  if (["ACTIVE", "PAST_DUE"].includes(status) && daysLeft !== null && daysLeft <= 7) {
    return daysLeft <= 0
      ? { tone: "danger", text: `Your ${planName} ended on ${formatDate(end)}. Contact us to renew.`, status, daysLeft, end, planName }
      : { tone: "warning", text: `Your ${planName} ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"} (${formatDate(end)}).`, status, daysLeft, end, planName };
  }
  return null;
}

export default function PlanNotice() {
  const navigate = useNavigate();
  const user = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const orgId = String(user?.organizationId?._id || user?.organizationId || "");
  // Note: selectIsSystemAdmin is also true for owners, so platform staff are
  // detected directly here; they manage plans and need no trial notice.
  const isPlatformStaff = user?.isPlatformAdmin === true || user?.scope === "PLATFORM";
  const canSee =
    !isPlatformStaff && Boolean(orgId) && (user?.isOwner === true || hasPermission("organizationSettings.update"));

  const [summary, setSummary] = useState(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  useEffect(() => {
    if (!canSee) return undefined;
    let alive = true;
    fetchMyPlanUsage()
      .then((data) => {
        if (!alive || !data) return;
        setSummary(data);
        const seenKey = `fmhrms:plan-welcome:${orgId}`;
        if (String(data.status || "").toUpperCase() === "TRIAL" && !localStorage.getItem(seenKey)) {
          setShowWelcome(true);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [canSee, orgId]);

  if (!canSee || !summary) return null;
  const notice = getPlanNotice(summary);
  const limits = summary.limits || {};

  const closeWelcome = () => {
    localStorage.setItem(`fmhrms:plan-welcome:${orgId}`, "1");
    setShowWelcome(false);
  };
  const openPlan = () => {
    closeWelcome();
    navigate("/organisation/subscription");
  };

  return (
    <>
      {notice && (
        <div className={`plan-notice plan-notice--${notice.tone}`} role="status">
          <FaClock aria-hidden="true" className="flex-shrink-0" />
          <span className="flex-grow-1">
            {notice.text}{" "}
            {notice.status === "TRIAL" && notice.daysLeft > 0 && (
              <span className="plan-notice-limits">
                {limitText(limits.maxEmployees, "employees")}, {limitText(limits.maxBranches, "branches")}.
              </span>
            )}
          </span>
          <button type="button" className="btn btn-sm btn-outline-secondary plan-notice-btn" onClick={() => navigate("/organisation/subscription")}>
            See my plan
          </button>
          <button type="button" className="btn btn-sm btn-dark plan-notice-btn plan-notice-btn--primary" onClick={() => setShowUpgrade(true)}>
            Upgrade
          </button>
        </div>
      )}

      <UpgradePlanModal
        show={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        currentPlanCode={summary.planCode}
      />

      <AppModal
        show={showWelcome}
        onClose={closeWelcome}
        title={`Welcome to ${SAAS_NAME}`}
        icon={<FaCrown className="text-warning" />}
        footer={
          <div className="d-flex justify-content-end gap-2 w-100">
            <Button variant="secondary" size="sm" onClick={openPlan}>See my plan</Button>
            <Button variant="primary" size="sm" onClick={closeWelcome}>Start using</Button>
          </div>
        }
      >
        <p className="mb-3">Your company is on the <strong>free trial</strong>. Everything is included, so you can set up and try it fully.</p>
        <ul className="plan-welcome-list">
          <li><span>Plan</span><strong>{summary.planName || "Free trial"}</strong></li>
          {notice?.end && <li><span>Trial ends</span><strong>{formatDate(notice.end)}</strong></li>}
          <li><span>Employees</span><strong>{limitText(limits.maxEmployees, "employees")}</strong></li>
          <li><span>Branches</span><strong>{limitText(limits.maxBranches, "branches")}</strong></li>
        </ul>
        <p className="small text-muted mb-0">When you are ready to continue after the trial, contact us and we will move you to a paid plan. Your data stays as it is.</p>
      </AppModal>
    </>
  );
}
