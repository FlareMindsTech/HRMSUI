import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Form,
  InputGroup,
  OverlayTrigger,
  Tooltip,
} from "react-bootstrap";
import {
  FaArrowLeft,
  FaBuilding,
  FaCheckCircle,
  FaCheckSquare,
  FaCodeBranch,
  FaCog,
  FaKey,
  FaQuestionCircle,
  FaSave,
  FaSearch,
  FaShieldAlt,
  FaSquare,
  FaUserCheck,
  FaUserPlus,
  FaUsers,
} from "react-icons/fa";
import { toast } from "../../Components/Common/StateToast";
import {
  fetchAccessMasters,
  selectAllMenus,
  selectPermissionCatalog,
  selectRoles,
} from "../../redux/slices/accessSlice";
import { fetchAuth, selectAuthUser } from "../../redux/slices/authSlice";
import {
  createCustomRole,
  fetchRoleAccessConfig,
  fetchRoleById,
  minCreatablePriority,
  updateCustomRole,
  validateRolePayload,
} from "../../services/rbacService";
import {
  modulesForMenu,
  scopeCatalogKeys,
  scopeRoleMenus,
} from "../../utils/roleModalAccess";
import "./RoleBuilder.css";

// ── Plain-English labels for access levels ─────────────────────────

const ACCESS_LEVEL_OPTIONS = [
  {
    value: "BRANCH",
    label: "Own branch only",
    helper: "Which branches' employees and records this role can see.",
  },
  {
    value: "ORGANIZATION",
    label: "All branches",
    helper: "Which branches' employees and records this role can see.",
  },
];

// ── Plain-English labels for seniority ranks ───────────────────────

const PRIORITY_LABELS = {
  0: "0 — Platform",
  1: "1 — Owner",
  2: "2 — Admin",
  3: "3 — Manager / HR",
  4: "4 — Staff",
};

const ConceptHelp = ({ id, label, children }) => (
  <OverlayTrigger
    placement="top"
    overlay={<Tooltip id={id}>{children}</Tooltip>}
  >
    <span className="role-builder-help-icon" tabIndex={0} aria-label={label}>
      <FaQuestionCircle aria-hidden="true" />
    </span>
  </OverlayTrigger>
);

// ── Plain-English titles for menu codes ────────────────────────────

const MENU_TITLES = {
  DASHBOARD: "Dashboard & Overview",
  ATTENDANCE: "Attendance & Time Tracking",
  PROJECTS: "Projects & Task Management",
  TASKS: "Projects & Task Management",
  ORGANISATION: "Organization & Branch Setup",
  ORGANIZATION: "Organization & Branch Setup",
  LEAVE_MGMT: "Leave Management",
  LEAVE: "Leave Management",
  REIMBURSEMENT: "Expense & Reimbursements",
  REIMBURSEMENTS: "Expense & Reimbursements",
  USER_MANAGEMENT: "People & User Management",
  USER: "People & User Management",
  PEOPLE: "People & User Management",
  ROLE_MANAGEMENT: "Role & Access Management",
  ROLE: "Role & Access Management",
  APPROVAL: "Approvals & Workflows",
  APPROVALS: "Approvals & Workflows",
  ASSETS: "Asset Management",
  ASSET: "Asset Management",
  PAYSLIP: "Payroll & Payslips",
  PAYROLL: "Payroll & Payslips",
  EPFO: "EPFO & Statutory Compliance",
  MIS: "MIS & Analytics Reports",
  EREQ: "Employee Requests",
  HOLIDAY: "Holiday Calendar",
  SHIFT: "Shift & Roster Management",
  ONBOARDING: "Onboarding & Lifecycle",
  LIFECYCLE: "Onboarding & Lifecycle",
  DIRECTORY: "Employee Directory",
  PLATFORM: "Platform Administration",
};

// ── Permission action metadata (plain English + badge colours) ─────

const ACTION_META = {
  view: {
    label: "View",
    title: "View records",
    className: "is-view",
    description:
      "Can open and read records in this area without making any changes.",
  },
  read: {
    label: "View",
    title: "View records",
    className: "is-view",
    description:
      "Can open and read records in this area without making any changes.",
  },
  create: {
    label: "Create",
    title: "Create new records",
    className: "is-create",
    description:
      "Can add new records in this area, such as new entries or requests.",
  },
  add: {
    label: "Create",
    title: "Create new records",
    className: "is-create",
    description:
      "Can add new records in this area, such as new entries or requests.",
  },
  edit: {
    label: "Edit",
    title: "Edit existing records",
    className: "is-edit",
    description:
      "Can update details on existing records in this area.",
  },
  update: {
    label: "Edit",
    title: "Edit existing records",
    className: "is-edit",
    description:
      "Can update details on existing records in this area.",
  },
  delete: {
    label: "Delete",
    title: "Delete records",
    className: "is-delete",
    description:
      "Can permanently remove records from this area.",
  },
  remove: {
    label: "Delete",
    title: "Delete records",
    className: "is-delete",
    description:
      "Can permanently remove records from this area.",
  },
  approve: {
    label: "Approve",
    title: "Approve requests",
    className: "is-approve",
    description: "Can approve requests that are routed to them by an approval workflow.",
  },
  manage: {
    label: "Manage",
    title: "Manage settings & records",
    className: "is-manage",
    description:
      "Full control over this area, including settings and records.",
  },
};

const FALLBACK_ACTION = ACTION_META.manage;

const EMPTY_FORM = {
  roleName: "",
  description: "",
  priority: 3,
  accessLevel: "BRANCH",
  isActive: true,
  selectedMenuIds: [],
  selectedPermissionCodes: [],
};

// ── Small pure helpers ─────────────────────────────────────────────

const toTitleCase = (value) =>
  String(value || "")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();

const menuIdOf = (menu) =>
  String(menu?._id || menu?.id || menu?.menuId || menu?.menuCode || "");

const menuTitleFor = (menu) => {
  const code = String(menu?.menuCode || "").toUpperCase();
  if (MENU_TITLES[code]) return MENU_TITLES[code];
  if (menu?.menuName) return menu.menuName;
  return toTitleCase(code) || "Application Module";
};

const looksTechnical = (text, code = "") => {
  if (!text) return true;
  const value = String(text).trim();
  if (!value) return true;
  const lower = value.toLowerCase();
  if (code && lower === String(code).toLowerCase()) return true;
  if (/^[a-z0-9_.:*/-]+$/i.test(value) && /[._]/.test(value)) return true;
  if (/\b[a-z][a-z0-9_]*\.[a-z][a-z0-9_.]*\b/i.test(value)) return true;
  return false;
};

const actionMetaFor = (permissionCode) => {
  const tokens = String(permissionCode || "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  for (let index = tokens.length - 1; index >= 0; index -= 1) {
    const meta = ACTION_META[tokens[index]];
    if (meta) return meta;
  }
  return FALLBACK_ACTION;
};

const looksLikeViewPermission = (permissionCode) =>
  /(^|[._:-])(view|read)([._:-]|$)/i.test(String(permissionCode || ""));

const permissionDetails = (permission) => {
  const code = String(permission?.permissionCode || "");
  const action = actionMetaFor(code);
  const rawName = String(permission?.permissionName || "").trim();
  const rawDescription = String(
    permission?.description || permission?.permissionDescription || ""
  ).trim();

  return {
    action,
    title:
      rawName && !looksTechnical(rawName, code) ? rawName : action.title,
    description:
      rawDescription && !looksTechnical(rawDescription, code)
        ? rawDescription
        : action.description,
  };
};

const normalizeMenuIds = (value) => {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  return Array.from(
    new Set(
      list
        .map((item) => {
          if (typeof item === "string" || typeof item === "number") {
            return String(item);
          }
          return String(item?._id || item?.menuId || item?.id || "");
        })
        .filter(Boolean)
    )
  );
};

const normalizePermissionCodes = (value) => {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  return Array.from(
    new Set(
      list
        .map((item) =>
          String(
            typeof item === "string"
              ? item
              : item?.permissionCode || item?.code || ""
          )
        )
        .filter(Boolean)
    )
  );
};

const buildFormFromRole = (role = {}, config = null) => {
  const menuSource =
    config && Array.isArray(config.menuIds)
      ? config.menuIds
      : role.menuIds ?? role.menus;
  const permissionSource =
    config && Array.isArray(config.permissionCodes)
      ? config.permissionCodes
      : role.permissionCodes ?? role.permissions;
  const numericPriority = Number(role.priority ?? 3);

  return {
    roleName: role.roleName || role.name || "",
    description: role.description || "",
    priority: Number.isFinite(numericPriority) ? numericPriority : 3,
    accessLevel: role.accessLevel || "BRANCH",
    isActive: role.isActive !== false,
    selectedMenuIds: normalizeMenuIds(menuSource),
    selectedPermissionCodes: normalizePermissionCodes(permissionSource),
  };
};

const formatSaveError = (err) => {
  const base = err?.message || "Failed to save role";
  const key = err?.requiredPermission
    ? `needs \`${err.requiredPermission}\``
    : err?.requiredMenu
      ? `needs menu ${err.requiredMenu}`
      : err?.requiredPriority !== undefined
        ? `requires priority ${err.requiredPriority}`
        : Array.isArray(err?.requiredAnyPermission) &&
            err.requiredAnyPermission.length > 0
          ? `needs one of ${err.requiredAnyPermission
              .map((permission) => `\`${permission}\``)
              .join(", ")}`
          : "";
  return key ? `${base} · ${key}` : base;
};

const iconForModule = (menuCode) => {
  const key = String(menuCode || "").toUpperCase();
  if (key.includes("USER") || key.includes("PEOPLE") || key.includes("ONBOARD")) {
    return <FaUsers />;
  }
  if (key.includes("ROLE")) return <FaShieldAlt />;
  if (key.includes("ATTEND")) return <FaUserCheck />;
  if (key.includes("LEAVE")) return <FaUserPlus />;
  if (key.includes("PROJECT") || key.includes("TASK")) {
    return <FaCodeBranch />;
  }
  if (
    key.includes("ORGAN") ||
    key.includes("BRANCH") ||
    key.includes("LOCATION")
  ) {
    return <FaBuilding />;
  }
  if (key.includes("ASSET") || key.includes("SHIFT")) return <FaCog />;
  if (
    key.includes("REIMBURS") ||
    key.includes("PAY") ||
    key.includes("EPFO")
  ) {
    return <FaCheckCircle />;
  }
  return <FaKey />;
};

// ── RoleBuilder Component ──────────────────────────────────────────

const RoleBuilder = ({ mode = "create" }) => {
  const navigate = useNavigate();
  const { id } = useParams();
  const dispatch = useDispatch();

  const currentUser = useSelector(selectAuthUser);
  const menus = useSelector(selectAllMenus);
  const catalog = useSelector(selectPermissionCatalog);
  const roles = useSelector(selectRoles);

  // Keep a ref so the edit loader can fall back to the Redux role list
  // without re-running (and re-fetching) whenever the list changes.
  const rolesRef = useRef(roles);
  useEffect(() => {
    rolesRef.current = roles;
  }, [roles]);

  const [roleForm, setRoleForm] = useState(EMPTY_FORM);
  const [originalPriority, setOriginalPriority] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [focusedMenuId, setFocusedMenuId] = useState(null);
  const [moduleSearch, setModuleSearch] = useState("");
  const [actionSearch, setActionSearch] = useState("");

  const isPlatformCreator =
    currentUser?.isPlatformAdmin === true || currentUser?.scope === "PLATFORM";

  const scopedMenus = useMemo(
    () => scopeRoleMenus(menus || [], isPlatformCreator),
    [menus, isPlatformCreator]
  );

  const catalogKeys = useMemo(
    () => scopeCatalogKeys(catalog || {}, isPlatformCreator),
    [catalog, isPlatformCreator]
  );

  // menuId → permission-catalog module keys (kept in sync with the
  // shared role-modal mapping helpers).
  const menuModules = useMemo(() => {
    const map = {};
    scopedMenus.forEach((menu) => {
      map[menuIdOf(menu)] = modulesForMenu(menu.menuCode, catalogKeys);
    });
    return map;
  }, [scopedMenus, catalogKeys]);

  const grantablePermissions = (moduleKeys = []) =>
    (moduleKeys || []).flatMap((moduleKey) => {
      const modulePermissions = Array.isArray(catalog?.[moduleKey])
        ? catalog[moduleKey]
        : [];
      return modulePermissions.filter((permission) => {
        const code = String(permission?.permissionCode || "");
        if (!code) return false;
        if (isPlatformCreator) return true;
        return code !== "*" && !code.startsWith("platform.");
      });
    });

  // ── Load masters + role details on mount ─────────────────────────
  // Always force a fresh masters fetch so a hard refresh (Ctrl+Shift+R)
  // still populates modules, permissions and the role form.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setLoadError("");

      let loadedRoles = [];
      try {
        const masters = await dispatch(
          fetchAccessMasters({ force: true })
        ).unwrap();
        loadedRoles = Array.isArray(masters?.roles) ? masters.roles : [];
      } catch (err) {
        loadedRoles = rolesRef.current || [];
      }

      if (mode !== "edit" || !id) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        let role = null;

        try {
          const fresh = await fetchRoleById(id);
          role = fresh?.role || fresh;
        } catch (primaryError) {
          const pool =
            loadedRoles.length > 0 ? loadedRoles : rolesRef.current || [];
          role =
            pool.find(
              (item) => String(item?._id || item?.id) === String(id)
            ) || null;
          if (!role) throw primaryError;
        }

        // Canonical access configuration gives the complete menuIds /
        // permissionCodes even when the list summary omits them.
        let config = null;
        try {
          config = await fetchRoleAccessConfig(id);
        } catch (configError) {
          config = null;
        }

        if (cancelled) return;

        const nextForm = buildFormFromRole(role, config);
        setRoleForm(nextForm);
        setOriginalPriority(nextForm.priority);
        setFocusedMenuId(nextForm.selectedMenuIds[0] || null);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err?.status === 404
              ? "This role no longer exists. It may have been deleted."
              : err?.status === 403
                ? "You do not have permission to edit this role."
                : err?.message || "We could not load this role."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [dispatch, mode, id]);

  const selectedMenuIds = roleForm.selectedMenuIds;
  const selectedPermissionCodes = roleForm.selectedPermissionCodes;
  const enabledModuleCount = scopedMenus.filter((menu) => {
    const linkedPermissions = grantablePermissions(
      menuModules[menuIdOf(menu)] || []
    );
    return linkedPermissions.some((permission) =>
      selectedPermissionCodes.includes(permission.permissionCode)
    );
  }).length;

  // ── Derived module/action state ──────────────────────────────────
  const normalizedModuleSearch = moduleSearch.trim().toLowerCase();
  const visibleMenus = scopedMenus.filter((menu) => {
    if (!normalizedModuleSearch) return true;
    return `${menuTitleFor(menu)} ${menu?.menuName || ""} ${
      menu?.menuCode || ""
    }`
      .toLowerCase()
      .includes(normalizedModuleSearch);
  });

  const firstSelectedMenuId = scopedMenus
    .map(menuIdOf)
    .find((menuId) => selectedMenuIds.includes(menuId));

  const activeFocusMenuId =
    (focusedMenuId &&
    scopedMenus.some((menu) => menuIdOf(menu) === focusedMenuId)
      ? focusedMenuId
      : "") ||
    firstSelectedMenuId ||
    (scopedMenus[0] ? menuIdOf(scopedMenus[0]) : "");

  const focusMenu =
    scopedMenus.find((menu) => menuIdOf(menu) === activeFocusMenuId) || null;
  const focusModuleKeys = focusMenu
    ? menuModules[menuIdOf(focusMenu)] || []
    : [];

  const focusPermissions = [];
  grantablePermissions(focusModuleKeys).forEach((permission) => {
    if (
      !focusPermissions.some(
        (item) => item.permissionCode === permission.permissionCode
      )
    ) {
      focusPermissions.push(permission);
    }
  });

  const focusCodes = focusPermissions.map(
    (permission) => permission.permissionCode
  );
  const focusAllSelected =
    focusCodes.length > 0 &&
    focusCodes.every((code) => selectedPermissionCodes.includes(code));

  const normalizedActionSearch = actionSearch.trim().toLowerCase();
  const focusVisiblePermissions = focusPermissions.filter((permission) => {
    if (!normalizedActionSearch) return true;
    const details = permissionDetails(permission);
    return `${permission.permissionName || ""} ${
      permission.permissionCode || ""
    } ${details.title} ${details.action.label}`
      .toLowerCase()
      .includes(normalizedActionSearch);
  });

  const minPriority = minCreatablePriority(currentUser);

  const accessLevelConfig =
    ACCESS_LEVEL_OPTIONS.find(
      (option) => option.value === roleForm.accessLevel
    ) || {
      value: roleForm.accessLevel,
      label: toTitleCase(roleForm.accessLevel),
      helper: "Choose which branches and records this role can reach.",
    };

  const accessOptions = ACCESS_LEVEL_OPTIONS.some(
    (option) => option.value === roleForm.accessLevel
  )
    ? ACCESS_LEVEL_OPTIONS
    : [...ACCESS_LEVEL_OPTIONS, accessLevelConfig];

  const priorityOptions = useMemo(() => {
    const values = new Set(
      [2, 3, 4].filter((level) => level >= minPriority)
    );
    if (mode === "edit" && Number.isFinite(originalPriority)) {
      values.add(originalPriority);
    }
    if (Number.isFinite(roleForm.priority)) {
      values.add(roleForm.priority);
    }
    return Array.from(values)
      .sort((a, b) => a - b)
      .map((level) => ({
        value: level,
        label: PRIORITY_LABELS[level] || `Custom rank ${level}`,
      }));
  }, [minPriority, mode, originalPriority, roleForm.priority]);

  const priorityBlocked =
    (mode === "create" && roleForm.priority < minPriority) ||
    (mode === "edit" &&
      originalPriority !== null &&
      roleForm.priority !== originalPriority &&
      roleForm.priority < minPriority);

  // ── Form handlers ────────────────────────────────────────────────
  const updateField = (field, value) =>
    setRoleForm((previous) => ({ ...previous, [field]: value }));

  const toggleMenuSelection = (menu) => {
    const menuId = menuIdOf(menu);
    if (!menuId) return;

    setRoleForm((previous) => {
      const isSelected = previous.selectedMenuIds.includes(menuId);

      if (isSelected) {
        // Keep any explicitly granted actions; unchecking a module only
        // removes it from the role's menu list.
        return {
          ...previous,
          selectedMenuIds: previous.selectedMenuIds.filter(
            (selectedId) => selectedId !== menuId
          ),
        };
      }

      const linkedModules = menuModules[menuId] || [];
      const linkedPermissions = grantablePermissions(linkedModules);
      const hasAnyLinkedPermission = linkedPermissions.some((permission) =>
        previous.selectedPermissionCodes.includes(permission.permissionCode)
      );

      // When a module is switched on and none of its permissions are
      // selected yet, grant its view/read permission automatically.
      const autoViewCodes = Array.from(
        new Set(
          linkedModules
            .map((moduleKey) => {
              const modulePermissions = Array.isArray(catalog?.[moduleKey])
                ? catalog[moduleKey]
                : [];
              return modulePermissions.find((permission) =>
                looksLikeViewPermission(permission?.permissionCode)
              );
            })
            .map((permission) => permission?.permissionCode)
            .filter(Boolean)
        )
      );

      const nextPermissionCodes =
        !hasAnyLinkedPermission && autoViewCodes.length > 0
          ? Array.from(
              new Set([
                ...previous.selectedPermissionCodes,
                ...autoViewCodes,
              ])
            )
          : previous.selectedPermissionCodes;

      return {
        ...previous,
        selectedMenuIds: [...previous.selectedMenuIds, menuId],
        selectedPermissionCodes: nextPermissionCodes,
      };
    });
  };

  const togglePermissionSelection = (permissionCode) => {
    if (!permissionCode) return;
    setRoleForm((previous) => {
      const isSelected =
        previous.selectedPermissionCodes.includes(permissionCode);
      return {
        ...previous,
        selectedPermissionCodes: isSelected
          ? previous.selectedPermissionCodes.filter(
              (code) => code !== permissionCode
            )
          : [...previous.selectedPermissionCodes, permissionCode],
      };
    });
  };

  const toggleFocusPermissions = () => {
    if (focusCodes.length === 0) return;
    setRoleForm((previous) => {
      const allSelected = focusCodes.every((code) =>
        previous.selectedPermissionCodes.includes(code)
      );
      return {
        ...previous,
        selectedPermissionCodes: allSelected
          ? previous.selectedPermissionCodes.filter(
              (code) => !focusCodes.includes(code)
            )
          : Array.from(
              new Set([...previous.selectedPermissionCodes, ...focusCodes])
            ),
      };
    });
  };

  const goBack = () => navigate("/roles");

  // ── Save ─────────────────────────────────────────────────────────
  const handleSubmit = async (event) => {
    event.preventDefault();

    const trimmedName = roleForm.roleName.trim();
    if (!trimmedName) {
      toast.warning(
        "Role name required",
        "Enter a name such as HR Executive or Branch Operations Lead."
      );
      return;
    }

    const preflight = validateRolePayload(currentUser, {
      roleName: trimmedName,
      priority: roleForm.priority,
      permissionCodes: selectedPermissionCodes,
    });

    // In edit mode an existing role may keep its current priority even when
    // that priority sits above the editor's creatable range.
    const seniorityOnlyIssue = String(preflight || "").startsWith(
      "Your seniority allows assigning roles ranked"
    );
    const keepingOriginalPriority =
      mode === "edit" &&
      originalPriority !== null &&
      roleForm.priority === originalPriority;

    if (preflight && !(seniorityOnlyIssue && keepingOriginalPriority)) {
      toast.warning("Role validation", preflight);
      return;
    }

    if (priorityBlocked) {
      toast.warning(
        "Seniority limit",
        `Your seniority allows assigning roles ranked ${minPriority} or higher only.`
      );
      return;
    }

    setSaving(true);
    try {
      if (mode === "edit" && id) {
        await updateCustomRole(id, {
          roleName: trimmedName,
          description: roleForm.description,
          priority: roleForm.priority,
          isActive: roleForm.isActive,
          accessLevel: roleForm.accessLevel,
          menuIds: roleForm.selectedMenuIds,
          permissionCodes: roleForm.selectedPermissionCodes,
        });
        toast.success(
          "Role updated",
          `Role “${trimmedName}” was updated successfully.`
        );
      } else {
        await createCustomRole({
          roleName: trimmedName,
          description: roleForm.description,
          priority: roleForm.priority,
          accessLevel: roleForm.accessLevel,
          menuIds: roleForm.selectedMenuIds,
          permissionCodes: roleForm.selectedPermissionCodes,
        });
        toast.success(
          "Role created",
          `Custom role “${trimmedName}” was created successfully.`
        );
      }

      await Promise.allSettled([
        dispatch(fetchAccessMasters({ force: true })),
        dispatch(fetchAuth({ force: true })),
      ]);

      navigate("/roles");
    } catch (err) {
      toast.error("Could not save role", formatSaveError(err));
    } finally {
      setSaving(false);
    }
  };

  // ── Loading / error states ───────────────────────────────────────
  if (loading) {
    return (
      <div className="role-builder-page-shell">
        <div className="role-builder-card role-builder-status-card">
          <div className="role-builder-spinner" aria-hidden="true" />
          <h1>Loading role builder...</h1>
          <p>Fetching modules, permissions and role details.</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="role-builder-page-shell">
        <div className="role-builder-card role-builder-status-card">
          <h1>Unable to load this role</h1>
          <p>{loadError}</p>
          <Button variant="primary" size="sm" onClick={goBack}>
            <FaArrowLeft className="me-2" />
            Back to Role Management
          </Button>
        </div>
      </div>
    );
  }

  const submitLabel = saving
    ? "Saving..."
    : mode === "create"
      ? "Create Role"
      : "Save Role Changes";

  // ── Render ──────────────────────────────────────────────────────
  return (
    <form
      className="role-builder-page-shell"
      onSubmit={handleSubmit}
      aria-busy={saving}
    >
      {/* Top navigation + summary */}
      <div className="role-builder-topbar">
        <button
          type="button"
          className="role-builder-back-btn"
          onClick={goBack}
        >
          <FaArrowLeft aria-hidden="true" />
          <span>Back to Role Management</span>
        </button>

        <div className="role-builder-title-block">
          <h1>
            {mode === "create"
              ? "Create New Custom Role"
              : `Edit Role: ${roleForm.roleName || "Untitled Role"}`}
          </h1>
          <p>Set what this role can see and do across the HRMS.</p>
        </div>

        <span className="role-builder-summary-pill">
          {enabledModuleCount} Modules · {selectedPermissionCodes.length}{" "}
          Permissions
        </span>

        <div className="role-builder-top-actions">
          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            onClick={goBack}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={saving || priorityBlocked}
          >
            <FaSave className="me-2" />
            {submitLabel}
          </Button>
        </div>
      </div>

      <Alert variant="info" className="role-builder-info-panel">
        A role = what someone can do (permissions) + which branches they can
        see (data access). Seniority only controls who can assign this role.
      </Alert>

      {/* Section 1 — role identity and data scope */}
      <section className="role-builder-card">
        <div className="role-builder-card-head">
          <h2>Role Details &amp; Data Scope</h2>
          <p>
            Give the role a clear name and decide which branches and records
            it can reach.
          </p>
        </div>

        <div className="role-builder-details-grid">
          <Form.Group className="role-builder-field role-builder-field--name">
            <Form.Label className="role-builder-label">
              Role Name <span className="role-builder-required">*</span>
            </Form.Label>
            <Form.Control
              type="text"
              className="role-builder-input"
              placeholder="e.g. HR Executive, Branch Operations Lead, Payroll Manager"
              value={roleForm.roleName}
              onChange={(event) => updateField("roleName", event.target.value)}
              disabled={saving}
              required
            />
          </Form.Group>

          <Form.Group className="role-builder-field role-builder-field--scope">
            <Form.Label className="role-builder-label">
              Data access{" "}
              <ConceptHelp
                id="role-builder-data-access-help"
                label="About data access"
              >
                Which branches' employees and records this role can see.
              </ConceptHelp>
            </Form.Label>
            <Form.Select
              className="role-builder-input"
              value={roleForm.accessLevel}
              onChange={(event) =>
                updateField("accessLevel", event.target.value)
              }
              disabled={saving}
            >
              {accessOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Form.Select>
            <div className="role-builder-help">{accessLevelConfig.helper}</div>
          </Form.Group>

          <Form.Group className="role-builder-field role-builder-field--priority">
            <Form.Label className="role-builder-label">
              Seniority{" "}
              <ConceptHelp
                id="role-builder-seniority-help"
                label="About seniority"
              >
                Used only to decide who can give this role to others. Someone
                can only assign roles with lower seniority than their own.
              </ConceptHelp>
            </Form.Label>
            <Form.Select
              className="role-builder-input"
              value={roleForm.priority}
              onChange={(event) =>
                updateField("priority", Number(event.target.value))
              }
              disabled={saving}
            >
              {priorityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Form.Select>
            <div
              className={`role-builder-help${
                priorityBlocked ? " is-warning" : ""
              }`}
            >
              Used only to decide who can assign this role.
              {priorityBlocked
                ? ` Your seniority allows assigning roles ranked ${minPriority} or higher only.`
                : ""}
            </div>
          </Form.Group>

          <Form.Group className="role-builder-field role-builder-field--status">
            <Form.Label className="role-builder-label">Status</Form.Label>
            <div className="role-builder-status-row">
              <Form.Check
                type="switch"
                id="role-builder-active"
                checked={roleForm.isActive}
                onChange={(event) =>
                  updateField("isActive", event.target.checked)
                }
                label={roleForm.isActive ? "Active" : "Inactive"}
                disabled={saving}
              />
            </div>
            <div className="role-builder-help">
              Inactive roles stay saved but cannot be assigned to people.
            </div>
          </Form.Group>

          <Form.Group className="role-builder-field role-builder-field--description">
            <Form.Label className="role-builder-label">
              Role Description
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              className="role-builder-input role-builder-textarea"
              placeholder="Describe what this team member is responsible for..."
              value={roleForm.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              disabled={saving}
            />
          </Form.Group>
        </div>
      </section>

      {/* Section 2 — two-panel module + permission builder */}
      <section className="role-builder-card">
        <div className="role-builder-card-head">
          <h2>Module &amp; Permission Builder</h2>
          <p>
            Choose the application areas this role can open, then tick the
            actions it may perform.
          </p>
        </div>

        <div className="role-builder-workspace">
          {/* Left panel — application modules */}
          <div className="role-builder-panel role-builder-panel--modules">
            <div className="role-builder-panel-head">
              <h3>1. Application Modules</h3>
              <p>Select the modules this role can access.</p>
            </div>

            <InputGroup className="role-builder-search">
              <InputGroup.Text>
                <FaSearch aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Search modules..."
                value={moduleSearch}
                onChange={(event) => setModuleSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                aria-label="Search modules"
                disabled={saving}
              />
            </InputGroup>

            <div
              className="role-builder-module-list"
              role="listbox"
              aria-label="Application modules"
            >
              {visibleMenus.map((menu) => {
                const menuId = menuIdOf(menu);
                const isFocused = activeFocusMenuId === menuId;
                const linkedPermissions = grantablePermissions(
                  menuModules[menuId] || []
                );
                const enabledCount = linkedPermissions.filter((permission) =>
                  selectedPermissionCodes.includes(permission.permissionCode)
                ).length;
                const totalCount = linkedPermissions.length;
                const isChecked = enabledCount > 0;

                return (
                  <div
                    key={menuId || menu?.menuCode}
                    className={`role-builder-module-row${
                      isFocused ? " focused" : ""
                    }${isChecked ? " enabled" : ""}`}
                    role="option"
                    aria-selected={isFocused}
                    tabIndex={0}
                    onClick={() => setFocusedMenuId(menuId)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setFocusedMenuId(menuId);
                      }
                    }}
                  >
                    <span
                      className={`role-builder-module-check${
                        isChecked ? " checked" : ""
                      }`}
                      role="checkbox"
                      aria-checked={isChecked}
                      aria-label={`Enable ${menuTitleFor(menu)}`}
                      tabIndex={0}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleMenuSelection(menu);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          toggleMenuSelection(menu);
                        }
                      }}
                    />

                    <span
                      className="role-builder-module-icon"
                      aria-hidden="true"
                    >
                      {iconForModule(menu?.menuCode)}
                    </span>

                    <span className="role-builder-module-name">
                      {menuTitleFor(menu)}
                    </span>

                    <span
                      className={`role-builder-module-count${
                        enabledCount > 0 ? " is-enabled" : ""
                      }`}
                    >
                      {enabledCount}/{totalCount} enabled
                    </span>
                  </div>
                );
              })}

              {visibleMenus.length === 0 && (
                <div className="role-builder-empty-note">
                  No modules match your search.
                </div>
              )}
            </div>
          </div>

          {/* Right panel — allowed actions & permissions */}
          <div className="role-builder-panel role-builder-panel--actions">
            {focusMenu ? (
              <>
                <div className="role-builder-actions-head">
                  <span
                    className="role-builder-actions-icon"
                    aria-hidden="true"
                  >
                    {iconForModule(focusMenu?.menuCode)}
                  </span>
                  <div className="role-builder-actions-heading">
                    <div className="role-builder-actions-kicker">
                      2. Allowed Actions &amp; Permissions
                    </div>
                    <h3>{menuTitleFor(focusMenu)}</h3>
                    <p>
                      Choose what users with this role can view, create, edit,
                      or approve.
                    </p>
                  </div>
                </div>

                <div className="role-builder-actions-bar">
                  <span className="role-builder-actions-count">
                    {focusPermissions.length} permission
                    {focusPermissions.length === 1 ? "" : "s"}
                  </span>

                  <div className="role-builder-actions-tools">
                    <InputGroup className="role-builder-search role-builder-search--sm">
                      <InputGroup.Text>
                        <FaSearch aria-hidden="true" />
                      </InputGroup.Text>
                      <Form.Control
                        type="text"
                        placeholder="Search actions..."
                        value={actionSearch}
                        onChange={(event) =>
                          setActionSearch(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.preventDefault();
                        }}
                        aria-label="Search actions"
                        disabled={saving}
                      />
                    </InputGroup>

                    <button
                      type="button"
                      className="role-builder-select-all"
                      onClick={toggleFocusPermissions}
                      disabled={focusPermissions.length === 0 || saving}
                    >
                      {focusAllSelected ? "Clear All" : "Select All"}
                    </button>
                  </div>
                </div>

                <div className="role-builder-perm-grid">
                  {focusVisiblePermissions.map((permission) => {
                    const details = permissionDetails(permission);
                    const isSelected = selectedPermissionCodes.includes(
                      permission.permissionCode
                    );

                    return (
                      <div
                        key={permission.permissionCode}
                        className={`role-builder-perm-card${
                          isSelected ? " selected" : ""
                        }`}
                        role="checkbox"
                        aria-checked={isSelected}
                        tabIndex={0}
                        onClick={() =>
                          togglePermissionSelection(permission.permissionCode)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            togglePermissionSelection(
                              permission.permissionCode
                            );
                          }
                        }}
                      >
                        <span
                          className={`role-builder-perm-check${
                            isSelected ? " is-checked" : ""
                          }`}
                          aria-hidden="true"
                        >
                          {isSelected ? <FaCheckSquare /> : <FaSquare />}
                        </span>

                        <span className="role-builder-perm-body">
                          <span className="role-builder-perm-top">
                            <span className="role-builder-perm-title">
                              {details.title}
                            </span>
                            <span
                              className={`role-builder-perm-badge ${details.action.className}`}
                            >
                              {details.action.label}
                            </span>
                          </span>
                          <span className="role-builder-perm-desc">
                            {details.description}
                          </span>
                        </span>
                      </div>
                    );
                  })}

                  {focusPermissions.length === 0 && (
                    <div className="role-builder-empty-note">
                      No permissions are linked to this module.
                    </div>
                  )}

                  {focusPermissions.length > 0 &&
                    focusVisiblePermissions.length === 0 && (
                      <div className="role-builder-empty-note">
                        No actions match your search.
                      </div>
                    )}
                </div>
              </>
            ) : (
              <div className="role-builder-empty-note role-builder-empty-note--panel">
                Select a module on the left to see its permissions.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom action footer */}
      <div className="role-builder-footer">
        <div className="role-builder-counts">
          <span className="role-builder-count">
            <FaCodeBranch aria-hidden="true" />
            {enabledModuleCount} Module
            {enabledModuleCount === 1 ? "" : "s"}
          </span>
          <span className="role-builder-count">
            <FaKey aria-hidden="true" />
            {selectedPermissionCodes.length} Permission
            {selectedPermissionCodes.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="role-builder-footer-actions">
          <Button
            type="button"
            variant="outline-secondary"
            size="sm"
            onClick={goBack}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={saving || priorityBlocked}
          >
            <FaSave className="me-2" />
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
};

export default RoleBuilder;
