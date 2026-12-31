import React from "react";
import { Form } from "react-bootstrap";
import { FaCheckCircle } from "react-icons/fa";
import Button from "../Common/Button";
import "./SettingsUI.css";

/**
 * Building blocks for settings pages: a page header, groups of rows, one row
 * per setting (label and help on the left, control on the right), a number
 * box with a unit, and a save bar that shows when something changed.
 */

export function SettingsHeader({ title, description, aside }) {
  return (
    <div className="st-header">
      <div>
        <h2 className="st-header-title">{title}</h2>
        {description && <p className="st-header-desc">{description}</p>}
      </div>
      {aside && <div className="st-header-aside">{aside}</div>}
    </div>
  );
}

export function SettingsGroup({ title, description, icon: Icon, step, children, className = "" }) {
  return (
    <section className={`st-group ${className}`}>
      {(title || description) && (
        <header className="st-group-head">
          {step != null ? (
            <span className="st-group-step" aria-hidden="true">{step}</span>
          ) : (
            Icon && (
              <span className="st-group-icon" aria-hidden="true">
                <Icon />
              </span>
            )
          )}
          <div>
            {title && <h3 className="st-group-title">{title}</h3>}
            {description && <p className="st-group-desc">{description}</p>}
          </div>
        </header>
      )}
      <div className="st-group-body">{children}</div>
    </section>
  );
}

export function SettingRow({ label, help, htmlFor, children, stacked = false, className = "" }) {
  return (
    <div className={`st-row ${stacked ? "st-row--stacked" : ""} ${className}`}>
      <div className="st-row-text">
        {htmlFor ? (
          <label className="st-row-label" htmlFor={htmlFor}>{label}</label>
        ) : (
          <div className="st-row-label">{label}</div>
        )}
        {help && <div className="st-row-help">{help}</div>}
      </div>
      <div className="st-row-control">{children}</div>
    </div>
  );
}

/** A row whose control is an on/off switch. Extra content shows when on. */
export function SwitchRow({ id, label, help, checked, onChange, disabled, children }) {
  return (
    <div className="st-row st-row--switch">
      <div className="st-row-text">
        <label className="st-row-label" htmlFor={id}>{label}</label>
        {help && <div className="st-row-help">{help}</div>}
        {checked && children && <div className="st-row-extra">{children}</div>}
      </div>
      <div className="st-row-control st-row-control--switch">
        <Form.Check
          type="switch"
          id={id}
          checked={Boolean(checked)}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          aria-label={typeof label === "string" ? label : undefined}
        />
      </div>
    </div>
  );
}

export function UnitInput({ id, unit, className = "", ...props }) {
  return (
    <div className={`st-unit ${className}`}>
      <Form.Control id={id} type="number" className="st-unit-input" {...props} />
      {unit && <span className="st-unit-suffix">{unit}</span>}
    </div>
  );
}

/** Choice cards (radio group). options: [{ key, title, desc, icon, badge }] */
export function ChoiceCards({ name, value, options, onChange, disabled }) {
  return (
    <div className="st-choices" role="radiogroup" aria-label={name}>
      {options.map((opt) => {
        const Icon = opt.icon;
        const selected = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`st-choice ${selected ? "is-selected" : ""}`}
            onClick={() => !disabled && onChange(opt.key)}
            disabled={disabled}
          >
            <span className="st-choice-top">
              {Icon && (
                <span className={`st-choice-icon ${opt.iconClass || ""}`} aria-hidden="true">
                  <Icon />
                </span>
              )}
              <span className={`st-choice-radio ${selected ? "is-on" : ""}`} aria-hidden="true">
                {selected && <FaCheckCircle />}
              </span>
            </span>
            <span className="st-choice-title">
              {opt.title}
              {opt.badge && <span className="st-choice-badge">{opt.badge}</span>}
            </span>
            {opt.desc && <span className="st-choice-desc">{opt.desc}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Sticky bar at the bottom of the settings card. With changes it offers
 * Discard and Save; without changes it says everything is saved.
 */
export function SaveBar({ dirty, saving, onDiscard, saveDisabled, saveTitle, readOnlyNote, submitLabel = "Save changes" }) {
  return (
    <div className={`st-savebar ${dirty ? "is-dirty" : ""}`}>
      <div className="st-savebar-status">
        {readOnlyNote ? (
          <span className="text-muted">{readOnlyNote}</span>
        ) : dirty ? (
          <>
            <span className="st-savebar-dot" aria-hidden="true" /> You have unsaved changes
          </>
        ) : (
          <>
            <FaCheckCircle className="st-savebar-ok" aria-hidden="true" /> All changes saved
          </>
        )}
      </div>
      <div className="st-savebar-actions">
        {dirty && (
          <Button variant="secondary" size="sm" onClick={onDiscard} disabled={saving}>
            Discard
          </Button>
        )}
        <Button type="submit" size="sm" disabled={saveDisabled || saving || !dirty} title={saveTitle}>
          {saving ? "Saving..." : submitLabel}
        </Button>
      </div>
    </div>
  );
}
