import React, { useCallback, useEffect, useState } from "react";
import Button from "../Common/Button";
import FeedbackAlert from "../Common/FeedbackAlert";
import { Row, Col, Card, Badge, ProgressBar, Spinner } from "react-bootstrap";
import {
  FaCrown,
  FaCheckCircle,
  FaBuilding,
  FaUsers,
  FaCalendarAlt,
  FaShieldAlt,
  FaSyncAlt,
  FaLock,
} from "react-icons/fa";
import { fetchMyPlanUsage } from "../../services/organizationService";
import "./SubscriptionSection.css";

const formatCurrency = (value, currency = "INR") => {
  const amount = Number(value) || 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${amount.toLocaleString("en-IN")}`;
  }
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const statusVariant = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "ACTIVE":
    case "COMPLIMENTARY":
      return "success";
    case "TRIAL":
      return "info";
    case "PAST_DUE":
      return "warning";
    case "EXPIRED":
    case "SUSPENDED":
    case "CANCELLED":
      return "danger";
    default:
      return "secondary";
  }
};

const resolvePercent = (used, limit) => {
  if (!limit || Number(limit) <= 0) return 0;
  return Math.min(Math.round((Number(used || 0) / Number(limit)) * 100), 100);
};

export default function SubscriptionSection() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMyPlanUsage();
      setSummary(data || null);
    } catch (err) {
      setError(err?.message || "Failed to load plan usage.");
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
  const isBeta = summary?.billingMode === "FREE_BETA";
  const features = Array.isArray(plan?.features) ? plan.features : [];
  const renewalDate =
    summary?.billing?.trialEndsAt ||
    summary?.billing?.endDate ||
    summary?.subscription?.endDate ||
    null;

  return (
    <div className="subscription-section">
      <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
        <div>
          <h3 className="fw-bold mb-1 d-flex align-items-center gap-2 text-dark">
            <FaCrown className="text-warning" /> Plan &amp; Usage
          </h3>
          <p className="text-muted small mb-0">
            Read-only view of your active plan, seat/branch quotas and billing
            status. Contact your platform administrator to change plans.
          </p>
        </div>

        <Button
          variant="outline-secondary"
          size="sm"
          onClick={loadData}
          className="d-flex align-items-center gap-1"
          disabled={loading}
        >
          <FaSyncAlt /> Refresh
        </Button>
      </div>

      <FeedbackAlert
        variant="danger"
        message={error}
        dismissible
        onClose={() => setError("")}
      />

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="mt-3 text-muted">Loading plan usage...</p>
        </div>
      ) : !summary ? (
        <Card className="border shadow-sm bg-white">
          <Card.Body className="p-4 text-center text-muted">
            Plan information is not available for this organization yet.
          </Card.Body>
        </Card>
      ) : (
        <>
          <Card className="border shadow-sm mb-4 bg-white">
            <Card.Body className="p-4">
              <Row className="align-items-center g-4">
                <Col md={8}>
                  <div className="d-flex align-items-center gap-3">
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 14,
                        background: "var(--color-brand)",
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1.75rem",
                        flexShrink: 0,
                      }}
                    >
                      <FaCrown />
                    </div>
                    <div>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <h4 className="fw-bold text-dark mb-0">
                          {plan?.name || summary.planName || "No plan assigned"}
                        </h4>
                        <Badge bg={statusVariant(summary.status)}>
                          {summary.status || "UNKNOWN"}
                        </Badge>
                        <Badge bg={isBeta ? "secondary" : "dark"}>
                          {isBeta ? "FREE BETA" : "ENFORCED"}
                        </Badge>
                      </div>
                      <div className="text-muted small mt-1">
                        Active tenant license for{" "}
                        <strong>{summary.organizationName || "Your Organization"}</strong>
                        {plan?.monthlyPrice > 0
                          ? ` • ${formatCurrency(
                              plan.monthlyPrice,
                              plan.currency
                            )} / month`
                          : " • No charge"}
                      </div>
                      <div className="text-muted small mt-1 d-flex align-items-center gap-1">
                        <FaLock size={11} />
                        {isBeta
                          ? "Beta mode: plan limits are shown for visibility and are not enforced."
                          : summary.mode === "COMPLIMENTARY"
                          ? "Complimentary tenant: limits are shown for visibility and are not enforced."
                          : "Enforced mode: new seats and branches are checked against these limits."}
                      </div>
                    </div>
                  </div>
                </Col>

                <Col md={4} className="text-md-end">
                  <div className="small text-muted">
                    {summary.status === "TRIAL" ? "Trial Ends" : "Renewal / Expiry Date"}
                  </div>
                  <div className="fs-5 fw-bold text-dark mt-1 d-flex align-items-center justify-content-md-end gap-1">
                    <FaCalendarAlt className="text-primary small" />{" "}
                    {formatDate(renewalDate)}
                  </div>
                </Col>
              </Row>
            </Card.Body>
          </Card>

          <h5 className="fw-bold text-dark mb-3">Tenant Quota &amp; Capacity Usage</h5>
          <Row className="g-3 mb-4">
            <Col md={6}>
              <Card className="border shadow-sm h-100 bg-white p-3">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <FaUsers className="text-success" />
                    <span className="fw-semibold text-dark">Employee Seats</span>
                  </div>
                  <span className="fw-bold text-dark">
                    {usage.employees || 0} /{" "}
                    {limits.maxEmployees > 0 ? limits.maxEmployees : "Unlimited"}
                  </span>
                </div>
                <ProgressBar
                  now={resolvePercent(usage.employees, limits.maxEmployees)}
                  variant={
                    resolvePercent(usage.employees, limits.maxEmployees) > 80
                      ? "warning"
                      : "success"
                  }
                  style={{ height: 8 }}
                />
                <div className="small text-muted mt-2 d-flex justify-content-between">
                  <span>
                    {limits.maxEmployees > 0
                      ? `${Math.max(
                          limits.maxEmployees - (usage.employees || 0),
                          0
                        )} slots available`
                      : "No seat cap on this plan"}
                  </span>
                  <span>
                    {limits.maxEmployees > 0
                      ? `${resolvePercent(usage.employees, limits.maxEmployees)}% used`
                      : "—"}
                  </span>
                </div>
              </Card>
            </Col>

            <Col md={6}>
              <Card className="border shadow-sm h-100 bg-white p-3">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="d-flex align-items-center gap-2">
                    <FaBuilding className="text-primary" />
                    <span className="fw-semibold text-dark">Branch Quota</span>
                  </div>
                  <span className="fw-bold text-dark">
                    {usage.branches || 0} /{" "}
                    {limits.maxBranches > 0 ? limits.maxBranches : "Unlimited"}
                  </span>
                </div>
                <ProgressBar
                  now={resolvePercent(usage.branches, limits.maxBranches)}
                  variant={
                    resolvePercent(usage.branches, limits.maxBranches) > 80
                      ? "warning"
                      : "success"
                  }
                  style={{ height: 8 }}
                />
                <div className="small text-muted mt-2 d-flex justify-content-between">
                  <span>
                    {limits.maxBranches > 0
                      ? `${Math.max(
                          limits.maxBranches - (usage.branches || 0),
                          0
                        )} branches available`
                      : "No branch cap on this plan"}
                  </span>
                  <span>
                    {limits.maxBranches > 0
                      ? `${resolvePercent(usage.branches, limits.maxBranches)}% used`
                      : "—"}
                  </span>
                </div>
              </Card>
            </Col>
          </Row>

          <Card className="border shadow-sm bg-white">
            <Card.Header className="bg-white border-bottom py-3">
              <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                <FaShieldAlt className="text-success" /> Included Plan Capabilities
              </h6>
            </Card.Header>
            <Card.Body className="p-4">
              {features.length === 0 ? (
                <div className="small text-muted">
                  Capability details are managed by your platform administrator.
                </div>
              ) : (
                <Row className="g-3">
                  {features.map((feature, index) => (
                    <Col md={6} key={`${feature}-${index}`}>
                      <div className="d-flex align-items-center gap-2 p-2 bg-light rounded border">
                        <FaCheckCircle className="text-success flex-shrink-0" />
                        <span className="small fw-semibold text-dark">{feature}</span>
                      </div>
                    </Col>
                  ))}
                </Row>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </div>
  );
}
