import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Form, OverlayTrigger, Tooltip } from "react-bootstrap";
import {
  FaArrowLeft,
  FaBuilding,
  FaCalendarCheck,
  FaChartBar,
  FaCheck,
  FaCheckCircle,
  FaChevronDown,
  FaCodeBranch,
  FaCog,
  FaCopy,
  FaFileInvoiceDollar,
  FaKey,
  FaLandmark,
  FaLayerGroup,
  FaMapMarkerAlt,
  FaQuestionCircle,
  FaReceipt,
  FaSave,
  FaSearch,
  FaShieldAlt,
  FaThLarge,
  FaUserCheck,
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
  splitFinanceCatalog,
} from "../../utils/roleModalAccess";
import "./RoleBuilder.css";

// ── Plain-English labels for access levels ─────────────────────────

const ACCESS_LEVEL_OPTIONS = [
  {
    value: "BRANCH",
    label: "Own branch only",
    helper: "Sees employees and records of the branch the person works in.",
    Icon: FaMapMarkerAlt,
  },
  {
    value: "ORGANIZATION",
    label: "All branches",
    helper: "Sees employees and records of every branch in the organization.",
    Icon: FaBuilding,
  },
];

// One plain line under each area so a client knows what it covers.
const MENU_HINTS = {
  DASHBOARD: "Home page numbers and today's summary",
  ORGANISATION: "Branches, departments, locations, shifts and holidays",
  ORGANIZATION: "Branches, departments, locations, shifts and holidays",
  ROLE_MANAGEMENT: "Roles and approval workflows",
  USER_MANAGEMENT: "Employees, onboarding, documents and login access",
  ASSETS: "Company assets and who holds them",
  ATTENDANCE: "Punch in/out, team attendance and corrections",
  LEAVE_MGMT: "Leave requests, approvals and balances",
  PROJECTS: "Projects and project members",
  PAYSLIP: "Payroll runs, payslips, tax and salary advances",
  EPFO: "PF register and statutory reports",
  REIMBURSEMENT: "Expense claims, approvals and payouts",
  MIS: "Management reports and analytics",
};

const ACTION_ORDER = ["View", "Create", "Edit", "Delete", "Approve", "Manage"];

// The main "view" action granted when an area is switched on.
const PREFERRED_VIEW = {
  DASHBOARD: "dashboard.overview.view",
  ORGANISATION: "organization.view",
  ORGANIZATION: "organization.view",
  ROLE_MANAGEMENT: "role.read",
  USER_MANAGEMENT: "user.read",
  ASSETS: "asset.read",
  ATTENDANCE: "attendance.read.own",
  LEAVE_MGMT: "leave.read.own",
  PROJECTS: "project.read",
  PAYSLIP: "finance.payslips.view",
  EPFO: "finance.epfo.view",
  REIMBURSEMENT: "reimbursement.read",
  MIS: "finance.mis.view",
};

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
  if (key === "DASHBOARD") return <FaThLarge />;
  if (key === "PAYSLIP" || key === "PAYROLL") return <FaFileInvoiceDollar />;
  if (key === "EPFO") return <FaLandmark />;
  if (key === "MIS") return <FaChartBar />;
  if (key.includes("REIMBURS")) return <FaReceipt />;
  if (key.includes("LEAVE")) return <FaCalendarCheck />;
  if (key.includes("USER") || key.includes("PEOPLE") || key.includes("ONBOARD")) {
    return <FaUsers />;
  }
  if (key.includes("ROLE")) return <FaShieldAlt />;
  if (key.includes("ATTEND")) return <FaUserCheck />;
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
  const rawCatalog = useSelector(selectPermissionCatalog);
  const catalog = useMemo(() => splitFinanceCatalog(rawCatalog), [rawCatalog]);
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
  const [expandedMenuIds, setExpandedMenuIds] = useState([]);
  const [moduleSearch, setModuleSearch] = useState("");
  const [copyFromRoleId, setCopyFromRoleId] = useState("");
  const [copying, setCopying] = useState(false);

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

  // ── Derived module state ─────────────────────────────────────────
  const normalizedModuleSearch = moduleSearch.trim().toLowerCase();

  const moduleRows = scopedMenus.map((menu) => {
    const menuId = menuIdOf(menu);
    const permissions = [];
    grantablePermissions(menuModules[menuId] || []).forEach((permission) => {
      if (!permissions.some((item) => item.permissionCode === permission.permissionCode)) {
        permissions.push(permission);
      }
    });
    const codes = permissions.map((permission) => permission.permissionCode);
    const enabledCount = codes.filter((code) => selectedPermissionCodes.includes(code)).length;
    const groups = ACTION_ORDER.map((label) => ({
      label,
      items: permissions.filter(
        (permission) => permissionDetails(permission).action.label === label
      ),
    })).filter((group) => group.items.length > 0);
    return {
      menu,
      menuId,
      title: menuTitleFor(menu),
      hint: MENU_HINTS[String(menu?.menuCode || "").toUpperCase()] || "",
      permissions,
      codes,
      groups,
      enabledCount,
      isOn: selectedMenuIds.includes(menuId) || enabledCount > 0,
    };
  });

  const visibleRows = moduleRows.filter((row) => {
    if (!normalizedModuleSearch) return true;
    const haystack = [
      row.title,
      row.hint,
      row.menu?.menuName,
      ...row.permissions.map((permission) => permissionDetails(permission).title),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedModuleSearch);
  });

  const activeRows = moduleRows.filter((row) => row.isOn);

  const copyableRoles = (roles || []).filter((role) => {
    const roleId = String(role?._id || role?.id || "");
    if (!roleId || roleId === String(id || "")) return false;
    const code = String(role?.roleCode || "").toUpperCase();
    return code !== "OWNER" && code !== "SAAS_SUPER_ADMIN" && !code.startsWith("PLATFORM");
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

  const setExpanded = (menuId, open) =>
    setExpandedMenuIds((previous) =>
      open
        ? Array.from(new Set([...previous, menuId]))
        : previous.filter((item) => item !== menuId)
    );

  // Switch an area on (shows its page and grants its view action) or off
  // (removes the page and every action in it).
  const setModuleOn = (row, turnOn) => {
    setRoleForm((previous) => {
      if (!turnOn) {
        return {
          ...previous,
          selectedMenuIds: previous.selectedMenuIds.filter((item) => item !== row.menuId),
          selectedPermissionCodes: previous.selectedPermissionCodes.filter(
            (code) => !row.codes.includes(code)
          ),
        };
      }
      const hasAny = row.codes.some((code) => previous.selectedPermissionCodes.includes(code));
      const preferred = PREFERRED_VIEW[String(row.menu?.menuCode || "").toUpperCase()];
      const viewCodes = row.codes.includes(preferred)
        ? [preferred]
        : row.permissions
            .filter((permission) => looksLikeViewPermission(permission.permissionCode))
            .slice(0, 1)
            .map((permission) => permission.permissionCode);
      return {
        ...previous,
        selectedMenuIds: Array.from(new Set([...previous.selectedMenuIds, row.menuId])),
        selectedPermissionCodes: hasAny
          ? previous.selectedPermissionCodes
          : Array.from(new Set([...previous.selectedPermissionCodes, ...viewCodes])),
      };
    });
    setExpanded(row.menuId, turnOn);
  };

  // Ticking an action also shows the area's page for the role.
  const togglePermission = (row, permissionCode) => {
    if (!permissionCode) return;
    setRoleForm((previous) => {
      const isSelected = previous.selectedPermissionCodes.includes(permissionCode);
      return {
        ...previous,
        selectedMenuIds: isSelected
          ? previous.selectedMenuIds
          : Array.from(new Set([...previous.selectedMenuIds, row.menuId])),
        selectedPermissionCodes: isSelected
          ? previous.selectedPermissionCodes.filter((code) => code !== permissionCode)
          : [...previous.selectedPermissionCodes, permissionCode],
      };
    });
  };

  const toggleModuleAll = (row) => {
    if (row.codes.length === 0) return;
    setRoleForm((previous) => {
      const allSelected = row.codes.every((code) =>
        previous.selectedPermissionCodes.includes(code)
      );
      return {
        ...previous,
        selectedMenuIds: Array.from(new Set([...previous.selectedMenuIds, row.menuId])),
        selectedPermissionCodes: allSelected
          ? previous.selectedPermissionCodes.filter((code) => !row.codes.includes(code))
          : Array.from(new Set([...previous.selectedPermissionCodes, ...row.codes])),
      };
    });
  };

  const copyAccessFrom = async (roleId) => {
    setCopyFromRoleId(roleId);
    if (!roleId) return;
    const source = copyableRoles.find((role) => String(role?._id || role?.id) === roleId);
    setCopying(true);
    try {
      const config = await fetchRoleAccessConfig(roleId);
      const copied = buildFormFromRole(source || {}, config);
      setRoleForm((previous) => ({
        ...previous,
        accessLevel: copied.accessLevel || previous.accessLevel,
        selectedMenuIds: copied.selectedMenuIds,
        selectedPermissionCodes: copied.selectedPermissionCodes,
      }));
      setExpandedMenuIds([]);
      toast.success(
        "Access copied",
        `Started from ${source?.roleName || "the selected role"}. Change anything below before saving.`
      );
    } catch (err) {
      toast.error("Could not copy access", err?.message || "Please try again.");
    } finally {
      setCopying(false);
    }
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
            Back to Roles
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
  const permissionCount = selectedPermissionCodes.length;

  return (
    <form className="rb2" onSubmit={handleSubmit} aria-busy={saving}>
      {/* Sticky header */}
      <header className="rb2-header">
        <button type="button" className="rb2-back" onClick={goBack}>
          <FaArrowLeft aria-hidden="true" />
          <span>Roles</span>
        </button>
        <div className="rb2-header-title">
          <h1>
            {mode === "create"
              ? "New role"
              : `Edit role: ${roleForm.roleName || "Untitled"}`}
          </h1>
          <p>Choose what this role can see and do.</p>
        </div>
        <div className="rb2-header-actions">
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
            <FaSave className="me-2" aria-hidden="true" />
            {submitLabel}
          </Button>
        </div>
      </header>

      <div className="rb2-layout">
        <div className="rb2-main">
          {/* Step 1 — basics */}
          <section className="rb2-card">
            <div className="rb2-step-head">
              <span className="rb2-step-num">1</span>
              <div>
                <h2>Role details</h2>
                <p>Name the role and choose which branches it can see.</p>
              </div>
            </div>

            <div className="rb2-grid">
              <Form.Group className="rb2-field rb2-span-2">
                <Form.Label className="rb2-label">
                  Role name <span className="rb2-required">*</span>
                </Form.Label>
                <Form.Control
                  type="text"
                  className="rb2-input"
                  placeholder="For example: HR Executive, Payroll Manager"
                  value={roleForm.roleName}
                  onChange={(event) => updateField("roleName", event.target.value)}
                  disabled={saving}
                  required
                />
              </Form.Group>

              <Form.Group className="rb2-field rb2-span-2">
                <Form.Label className="rb2-label">
                  Description <span className="rb2-optional">(optional)</span>
                </Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  className="rb2-input"
                  placeholder="What does a person with this role do?"
                  value={roleForm.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  disabled={saving}
                />
              </Form.Group>

              <div className="rb2-field rb2-span-2">
                <span className="rb2-label">Which branches can this role see?</span>
                <div className="rb2-choice-row" role="radiogroup" aria-label="Data access">
                  {accessOptions.map((option) => {
                    const Icon = option.Icon || FaBuilding;
                    const active = roleForm.accessLevel === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        role="radio"
                        aria-checked={active}
                        className={`rb2-choice${active ? " is-active" : ""}`}
                        onClick={() => updateField("accessLevel", option.value)}
                        disabled={saving}
                      >
                        <span className="rb2-choice-icon" aria-hidden="true">
                          <Icon />
                        </span>
                        <span className="rb2-choice-text">
                          <strong>{option.label}</strong>
                          <small>{option.helper}</small>
                        </span>
                        <span className="rb2-choice-dot" aria-hidden="true">
                          {active ? <FaCheck /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Form.Group className="rb2-field">
                <Form.Label className="rb2-label">
                  Seniority{" "}
                  <ConceptHelp id="rb2-seniority-help" label="About seniority">
                    Only decides who can give this role to others. A person can
                    assign roles below their own level.
                  </ConceptHelp>
                </Form.Label>
                <Form.Select
                  className="rb2-input"
                  value={roleForm.priority}
                  onChange={(event) => updateField("priority", Number(event.target.value))}
                  disabled={saving}
                >
                  {priorityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Form.Select>
                {priorityBlocked && (
                  <div className="rb2-help is-warning">
                    You can assign roles at level {minPriority} or lower only.
                  </div>
                )}
              </Form.Group>

              <Form.Group className="rb2-field">
                <span className="rb2-label">Status</span>
                <div className="rb2-switch-row">
                  <Form.Check
                    type="switch"
                    id="rb2-active"
                    checked={roleForm.isActive}
                    onChange={(event) => updateField("isActive", event.target.checked)}
                    label={roleForm.isActive ? "Active" : "Inactive"}
                    disabled={saving}
                  />
                </div>
                <div className="rb2-help">Inactive roles can't be given to people.</div>
              </Form.Group>
            </div>
          </section>

          {/* Step 2 — access */}
          <section className="rb2-card">
            <div className="rb2-step-head">
              <span className="rb2-step-num">2</span>
              <div>
                <h2>What can this role use?</h2>
                <p>Turn on an area to show its page, then tick what the role may do there.</p>
              </div>
            </div>

            <div className="rb2-toolbar">
              <div className="rb2-search">
                <FaSearch aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search areas or actions"
                  value={moduleSearch}
                  onChange={(event) => setModuleSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                  aria-label="Search areas or actions"
                  disabled={saving}
                />
              </div>
              {copyableRoles.length > 0 && (
                <label className="rb2-copy">
                  <FaCopy aria-hidden="true" />
                  <select
                    value={copyFromRoleId}
                    onChange={(event) => copyAccessFrom(event.target.value)}
                    disabled={saving || copying}
                    aria-label="Copy access from an existing role"
                  >
                    <option value="">Copy access from a role...</option>
                    {copyableRoles.map((role) => (
                      <option key={role._id || role.id} value={String(role._id || role.id)}>
                        {role.roleName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="rb2-modules">
              {visibleRows.map((row) => {
                const isOpen =
                  expandedMenuIds.includes(row.menuId) || Boolean(normalizedModuleSearch);
                const allSelected =
                  row.codes.length > 0 &&
                  row.codes.every((code) => selectedPermissionCodes.includes(code));
                return (
                  <div
                    key={row.menuId || row.title}
                    className={`rb2-module${row.isOn ? " is-on" : ""}${isOpen ? " is-open" : ""}`}
                  >
                    <div className="rb2-module-head">
                      <button
                        type="button"
                        className="rb2-module-toggle-area"
                        onClick={() => setExpanded(row.menuId, !isOpen)}
                        aria-expanded={isOpen}
                      >
                        <span className="rb2-module-icon" aria-hidden="true">
                          {iconForModule(row.menu?.menuCode)}
                        </span>
                        <span className="rb2-module-text">
                          <strong>{row.title}</strong>
                          {row.hint && <small>{row.hint}</small>}
                        </span>
                        <span className={`rb2-count${row.enabledCount > 0 ? " is-active" : ""}`}>
                          {row.enabledCount} of {row.codes.length}
                        </span>
                        <FaChevronDown className="rb2-chevron" aria-hidden="true" />
                      </button>
                      <Form.Check
                        type="switch"
                        id={`rb2-module-${row.menuId}`}
                        className="rb2-module-switch"
                        checked={row.isOn}
                        onChange={(event) => setModuleOn(row, event.target.checked)}
                        aria-label={`${row.isOn ? "Turn off" : "Turn on"} ${row.title}`}
                        disabled={saving}
                      />
                    </div>

                    {isOpen && (
                      <div className="rb2-module-body">
                        {row.codes.length === 0 ? (
                          <p className="rb2-empty">
                            This area has no separate actions. Turning it on shows its page.
                          </p>
                        ) : (
                          <>
                            <div className="rb2-module-body-bar">
                              <span>Choose what this role can do in {row.title}.</span>
                              <button
                                type="button"
                                className="rb2-link-btn"
                                onClick={() => toggleModuleAll(row)}
                                disabled={saving}
                              >
                                {allSelected ? "Clear all" : "Select all"}
                              </button>
                            </div>
                            {row.groups.map((group) => (
                              <div key={group.label} className="rb2-group">
                                <div className="rb2-group-label">{group.label}</div>
                                <div className="rb2-perm-grid">
                                  {group.items.map((permission) => {
                                    const details = permissionDetails(permission);
                                    const checked = selectedPermissionCodes.includes(
                                      permission.permissionCode
                                    );
                                    return (
                                      <label
                                        key={permission.permissionCode}
                                        className={`rb2-perm${checked ? " is-checked" : ""}`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() =>
                                            togglePermission(row, permission.permissionCode)
                                          }
                                          disabled={saving}
                                        />
                                        <span className="rb2-perm-box" aria-hidden="true">
                                          {checked ? <FaCheck /> : null}
                                        </span>
                                        <span className="rb2-perm-text">
                                          <strong>{details.title}</strong>
                                          <small>{details.description}</small>
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {visibleRows.length === 0 && (
                <p className="rb2-empty">No areas or actions match your search.</p>
              )}
            </div>
          </section>
        </div>

        {/* Live summary */}
        <aside className="rb2-summary" aria-label="Role summary">
          <div className="rb2-card rb2-summary-card">
            <div className="rb2-summary-title">
              <FaShieldAlt aria-hidden="true" />
              <span>{roleForm.roleName.trim() || "New role"}</span>
            </div>
            <div className="rb2-summary-stats">
              <div>
                <strong>{activeRows.length}</strong>
                <span>areas</span>
              </div>
              <div>
                <strong>{permissionCount}</strong>
                <span>actions</span>
              </div>
            </div>
            <dl className="rb2-summary-list">
              <dt>Branches</dt>
              <dd>{accessLevelConfig.label}</dd>
              <dt>Seniority</dt>
              <dd>{PRIORITY_LABELS[roleForm.priority] || `Level ${roleForm.priority}`}</dd>
              <dt>Status</dt>
              <dd>{roleForm.isActive ? "Active" : "Inactive"}</dd>
            </dl>
            <div className="rb2-summary-areas">
              <span className="rb2-summary-sub">
                <FaLayerGroup aria-hidden="true" /> Areas turned on
              </span>
              {activeRows.length === 0 ? (
                <p className="rb2-empty">None yet. Turn on an area on the left.</p>
              ) : (
                <ul>
                  {activeRows.map((row) => (
                    <li key={row.menuId}>
                      <button
                        type="button"
                        onClick={() => setExpanded(row.menuId, true)}
                      >
                        <span>{row.title}</span>
                        <em>
                          {row.enabledCount}/{row.codes.length}
                        </em>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile save bar */}
      <div className="rb2-mobile-bar">
        <span>
          {activeRows.length} areas · {permissionCount} actions
        </span>
        <Button type="submit" variant="primary" size="sm" disabled={saving || priorityBlocked}>
          <FaSave className="me-2" aria-hidden="true" />
          {submitLabel}
        </Button>
      </div>
    </form>
  );
};


export default RoleBuilder;
