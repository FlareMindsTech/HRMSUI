import React, { useEffect, useState } from "react";
import { Form } from "react-bootstrap";
import { FaCheckCircle } from "react-icons/fa";
import AppModal from "../Common/AppModal";
import { toast } from "../Common/StateToast";
import { fetchPlanCatalog, fetchMyPlanRequest, createPlanRequest } from "../../services/organizationService";
import "./PlanNotice.css";

const money = (amount, currency = "INR") =>
  currency === "INR" ? `₹${Number(amount || 0).toLocaleString("en-IN")}` : `${currency} ${Number(amount || 0).toLocaleString("en-IN")}`;
const limit = (n, word) => (Number(n) > 0 && Number(n) < 1e6 ? `Up to ${n} ${word}` : `Unlimited ${word}`);

// Lets the owner pick a paid plan and ask for it. The platform admin gets an
// email and a popup, collects payment, and changes the plan.
export default function UpgradePlanModal({ show, onClose, currentPlanCode, onRequested }) {
  const [plans, setPlans] = useState([]);
  const [pending, setPending] = useState(null);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!show) return;
    setError("");
    setNote("");
    setLoading(true);
    Promise.all([fetchPlanCatalog(), fetchMyPlanRequest().catch(() => null)])
      .then(([list, mine]) => {
        setPlans(list);
        setPending(mine);
        const first = mine?.requestedPlanCode || list.find((p) => p.planCode !== currentPlanCode)?.planCode || "";
        setSelected(first);
      })
      .catch((err) => setError(err?.message || "Could not load plans."))
      .finally(() => setLoading(false));
  }, [show, currentPlanCode]);

  const submit = async (e) => {
    e?.preventDefault?.();
    if (!selected) {
      setError("Choose a plan.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await createPlanRequest({ planCode: selected, note });
      setPending(res?.data || null);
      toast.success("Request sent", "We will contact you soon to complete the plan change.");
      onRequested?.(res?.data || null);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Could not send your request.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AppModal
      show={show}
      onClose={onClose}
      title="Upgrade plan"
      subtitle="Pick a plan. We will contact you to complete the payment and switch your plan."
      size="lg"
      onSubmit={submit}
      submitLabel={pending ? "Update request" : "Request this plan"}
      submitDisabled={loading || !selected}
      loading={sending}
    >
      {pending && (
        <div className="plan-notice plan-notice--info mb-3">
          <FaCheckCircle aria-hidden="true" />
          <span>
            You asked for <strong>{pending.requestedPlanName || pending.requestedPlanCode}</strong> on{" "}
            {new Date(pending.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. We will contact you soon.
            You can change your choice below.
          </span>
        </div>
      )}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {loading ? (
        <div className="text-muted small py-4 text-center">Loading plans...</div>
      ) : plans.length === 0 ? (
        <div className="text-muted small py-4 text-center">No paid plans are available right now. Please contact us.</div>
      ) : (
        <div className="upgrade-plan-grid" role="radiogroup" aria-label="Plans">
          {plans.map((p) => {
            const isCurrent = p.planCode === currentPlanCode;
            const isSelected = selected === p.planCode;
            return (
              <button
                type="button"
                key={p.planCode}
                role="radio"
                aria-checked={isSelected}
                disabled={isCurrent}
                className={`upgrade-plan-card ${isSelected ? "is-selected" : ""}`}
                onClick={() => setSelected(p.planCode)}
              >
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <strong>{p.name}</strong>
                  {isCurrent && <span className="badge bg-secondary">Current</span>}
                </div>
                <div className="upgrade-plan-price">
                  {money(p.monthlyPrice, p.currency)}
                  <span>/month</span>
                </div>
                <ul>
                  <li>{limit(p.maxEmployees, "employees")}</li>
                  <li>{limit(p.maxBranches, "branches")}</li>
                  {p.features.filter((f) => !/employee|branch/i.test(f)).slice(0, 3).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      )}
      <Form.Group className="mt-3">
        <Form.Label htmlFor="upgrade-note">Note (optional)</Form.Label>
        <Form.Control
          id="upgrade-note"
          as="textarea"
          rows={2}
          maxLength={500}
          placeholder="For example: best time to call, or how many employees you expect"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Form.Group>
    </AppModal>
  );
}
