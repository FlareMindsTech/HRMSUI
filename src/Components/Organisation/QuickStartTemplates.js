import React from "react";
import { Dropdown, Spinner } from "react-bootstrap";
import { FaBolt, FaCheckCircle, FaPlus } from "react-icons/fa";
import Button from "../Common/Button";
import "./QuickStartTemplates.css";

/**
 * Reusable Quick-Start Templates UI (empty-state cards or header Quick Actions menu).
 * Templates stay strictly inactive until the user explicitly clicks "Use Template".
 */
const QuickStartTemplates = ({
  templates = [],
  variant = "cards",
  heading = "Quick-Start Templates",
  description = "Start with one click using a ready-made template — or create your own manually.",
  onUseTemplate,
  applyingId = null,
  disabled = false,
  existingKeys = [],
}) => {
  if (!Array.isArray(templates) || templates.length === 0) return null;

  const isBusy = Boolean(applyingId);
  const existingSet = new Set(
    (existingKeys || []).map((k) => String(k || "").trim().toLowerCase()).filter(Boolean)
  );

  if (variant === "dropdown") {
    return (
      <Dropdown align="end" className="qst-dropdown">
        <Dropdown.Toggle
          variant="outline-secondary"
          size="sm"
          className="qst-quick-actions-btn"
          disabled={disabled || isBusy}
        >
          {isBusy ? (
            <>
              <Spinner animation="border" size="sm" className="me-2" />
              Adding...
            </>
          ) : (
            <>
              <FaBolt className="me-1 qst-bolt-icon" />
              <span>Quick Templates</span>
            </>
          )}
        </Dropdown.Toggle>
        <Dropdown.Menu className="qst-dropdown-menu shadow-sm">
          <Dropdown.Header className="qst-dropdown-header">
            1-Click Quick-Start Templates
          </Dropdown.Header>
          {templates.map((tpl) => {
            const isAdded =
              Array.isArray(tpl.matchNames) &&
              tpl.matchNames.some((n) => existingSet.has(String(n).trim().toLowerCase()));
            return (
              <Dropdown.Item
                key={tpl.id}
                disabled={disabled || isBusy || isAdded}
                onClick={() => onUseTemplate && onUseTemplate(tpl)}
                className="qst-dropdown-item"
              >
                <div className="qst-dropdown-item-row">
                  <div className="qst-dropdown-item-text">
                    <span className="qst-dropdown-item-title">{tpl.title}</span>
                    {tpl.subtitle && (
                      <span className="qst-dropdown-item-sub">{tpl.subtitle}</span>
                    )}
                  </div>
                  <span className={`qst-dropdown-action-pill ${isAdded ? "is-added" : ""}`}>
                    {applyingId === tpl.id ? (
                      "Adding..."
                    ) : isAdded ? (
                      <>
                        <FaCheckCircle className="me-1" /> Added
                      </>
                    ) : (
                      <>
                        <FaPlus className="me-1" /> Add
                      </>
                    )}
                  </span>
                </div>
              </Dropdown.Item>
            );
          })}
        </Dropdown.Menu>
      </Dropdown>
    );
  }

  return (
    <div className="qst-empty-section">
      <div className="qst-empty-header">
        <div className="qst-empty-badge">
          <FaBolt className="me-1" />
          {heading}
        </div>
        {description && <p className="qst-empty-desc mb-0">{description}</p>}
      </div>

      <div className="qst-cards-grid">
        {templates.map((tpl) => {
          const isCurrent = applyingId === tpl.id;
          const isAdded =
            Array.isArray(tpl.matchNames) &&
            tpl.matchNames.some((n) => existingSet.has(String(n).trim().toLowerCase()));
          return (
            <div key={tpl.id} className="qst-card">
              <div className="qst-card-top">
                <div className="qst-card-title-row">
                  {tpl.icon && <span className="qst-card-icon">{tpl.icon}</span>}
                  <h6 className="qst-card-title mb-0">{tpl.title}</h6>
                </div>
                {tpl.badge && (
                  <span className={`qst-card-pill tone-${tpl.badgeTone || "neutral"}`}>
                    {tpl.badge}
                  </span>
                )}
              </div>

              {tpl.subtitle && <p className="qst-card-subtitle">{tpl.subtitle}</p>}

              {Array.isArray(tpl.highlights) && tpl.highlights.length > 0 && (
                <div className="qst-card-tags">
                  {tpl.highlights.map((item, idx) => (
                    <span key={idx} className="qst-card-tag">
                      {item}
                    </span>
                  ))}
                </div>
              )}

              <div className="qst-card-footer">
                <Button
                  variant={isAdded ? "outline-success" : "primary"}
                  size="sm"
                  className="qst-use-btn"
                  disabled={disabled || isBusy || isAdded}
                  onClick={() => onUseTemplate && onUseTemplate(tpl)}
                >
                  {isCurrent ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-1" />
                      Creating...
                    </>
                  ) : isAdded ? (
                    <>
                      <FaCheckCircle className="me-1" />
                      Already Added
                    </>
                  ) : (
                    <>
                      <FaPlus className="me-1" />
                      Use Template
                    </>
                  )}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default QuickStartTemplates;
