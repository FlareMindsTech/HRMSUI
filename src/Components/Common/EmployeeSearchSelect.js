import React, { useEffect, useMemo, useRef, useState } from "react";
import { LuChevronDown, LuSearch, LuX, LuCheck } from "react-icons/lu";
import { getEmployeeRoleMeta, matchesEmployeeSearchAndRole } from "../../utils/employeeDisplay";
import "./EmployeeSearchSelect.css";

const nameOf = (emp = {}) =>
  emp.fullName?.trim() ||
  [emp.firstName, emp.middleName, emp.lastName].filter(Boolean).join(" ").trim() ||
  emp.name ||
  emp.email ||
  "Employee";

const initialsOf = (emp) =>
  nameOf(emp)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

const idOf = (emp) => String(emp?._id || emp?.id || "");

/**
 * Searchable employee picker: one clean row per person (avatar, name, code and role)
 * with a search box, instead of a long native <select>.
 */
const EmployeeSearchSelect = ({
  id,
  employees = [],
  value = "",
  onChange,
  emptyLabel = "Assign later",
  invalid = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef(null);
  const searchRef = useRef(null);

  const selected = useMemo(
    () => employees.find((e) => idOf(e) === String(value || "")) || null,
    [employees, value]
  );

  const filtered = useMemo(
    () => employees.filter((e) => matchesEmployeeSearchAndRole(e, query, "")),
    [employees, query]
  );

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    const t = setTimeout(() => searchRef.current?.focus(), 0);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      clearTimeout(t);
    };
  }, [open]);

  const pick = (nextId) => {
    onChange?.(nextId);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className={`ess-wrap ${open ? "is-open" : ""}`} ref={wrapRef}>
      <button
        id={id}
        type="button"
        className={`ess-trigger ${invalid ? "is-invalid" : ""}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {selected ? (
          <span className="ess-value">
            <span className="ess-avatar">{initialsOf(selected)}</span>
            <span className="ess-value-name">{nameOf(selected)}</span>
            <span className="ess-value-meta">
              {[selected.employeeCode, getEmployeeRoleMeta(selected).label].filter(Boolean).join(" · ")}
            </span>
          </span>
        ) : (
          <span className="ess-empty">{emptyLabel}</span>
        )}
        {selected && (
          <span
            role="button"
            tabIndex={-1}
            className="ess-clear"
            title="Clear"
            onClick={(e) => {
              e.stopPropagation();
              pick("");
            }}
          >
            <LuX size={14} />
          </span>
        )}
        <LuChevronDown size={16} className="ess-caret" />
      </button>

      {open && (
        <div className="ess-panel" role="listbox">
          <div className="ess-search">
            <LuSearch size={14} />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
              aria-label="Search by name, code or role"
            />
          </div>
          <div className="ess-list">
            <button type="button" className="ess-option ess-option-empty" onClick={() => pick("")}>
              <span>{emptyLabel}</span>
              {!selected && <LuCheck size={14} />}
            </button>
            {filtered.map((emp) => {
              const empId = idOf(emp);
              const isSel = empId === String(value || "");
              return (
                <button
                  key={empId}
                  type="button"
                  className={`ess-option ${isSel ? "is-selected" : ""}`}
                  onClick={() => pick(empId)}
                >
                  <span className="ess-avatar">{initialsOf(emp)}</span>
                  <span className="ess-option-text">
                    <span className="ess-option-name">{nameOf(emp)}</span>
                    <span className="ess-option-meta">
                      {[emp.employeeCode, getEmployeeRoleMeta(emp).label].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {isSel && <LuCheck size={14} className="ess-check" />}
                </button>
              );
            })}
            {filtered.length === 0 && <div className="ess-none">No one matches "{query}"</div>}
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeSearchSelect;
