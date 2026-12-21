import { apiFetch, apiError, buildQuery } from "../config/api";

/**
 * Fetch Current Authenticated User & Access Context (Role, Menus, Permissions)
 * Backend contract (locked): GET /auth/me -> { data: { user, tenant } }.
 * user carries permissions[] + menus[] as string codes, priority, roleCode,
 * organizationId, branchId, assignedBranchIds.
 */
export const fetchAuthContext = async () => {
  const res = await apiFetch("/auth/me", { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load authentication context");
  }
  return res.data?.data;
};

/**
 * Persist welcome tour completion / dismissal on the server user record.
 */
export const markWelcomeTourSeen = async () => {
  const res = await apiFetch("/user/welcome-tour/seen", { method: "POST" });
  if (!res.ok) {
    throw apiError(res, "Failed to save welcome tour state");
  }
  return res.data?.data;
};

/**
 * Fetch Permission Catalog Grouped by Module
 */
export const fetchPermissionCatalog = async () => {
  const res = await apiFetch("/permission/catalog", { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load permission catalog");
  }
  return res.data?.data;
};

/**
 * Fetch All Available Menus (+ NEW filtered variant).
 * Recommended filter contract: isActive, isBlock, search (menuName/menuCode).
 */
export const fetchAllMenus = async (params = {}) => {
  const res = await apiFetch(`/menu/getAll-menu${buildQuery(params)}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load menus");
  }
  return res.data?.data;
};

/**
 * Fetch All Roles with access summary (+ NEW filtered variant).
 * Recommended filter contract: search (roleName/roleCode), isActive,
 * isSystemRole, priority, accessLevel, page, limit.
 */
export const fetchAllRoles = async (params = {}) => {
  const res = await apiFetch(`/role${buildQuery(params)}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load roles");
  }
  return res.data?.data;
};

/**
 * Fetch Roles Available for Assignment Based on Logged-in User's Authority
 * (+ NEW filtered variant: search, priority).
 */
export const fetchAssignableRoles = async (params = {}) => {
  const res = await apiFetch(`/role/assignable-roles${buildQuery(params)}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load assignable roles");
  }
  return res.data?.data || [];
};

/**
 * Fetch all permissions (flat list, + NEW filtered variant: module, isActive, search).
 */
export const fetchAllPermissions = async (params = {}) => {
  const res = await apiFetch(`/permission${buildQuery(params)}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load permissions");
  }
  return res.data?.data;
};

/**
 * Fetch all role-menu mappings (+ NEW filtered variant: roleId, menuId).
 */
export const fetchRoleMenus = async (params = {}) => {
  const res = await apiFetch(`/rolemenu${buildQuery(params)}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load role-menu mappings");
  }
  return res.data?.data;
};

/**
 * Fetch a single role by id (pre-check before opening the editor:
 * 404 = deleted, 403 = cross-org).
 */
export const fetchRoleById = async (roleId) => {
  const res = await apiFetch(`/role/${roleId}`, { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load role");
  }
  return res.data?.data;
};

/**
 * Fetch Complete Role Access Configuration.
 * Canonical: GET /role/:id/access (fallback: GET /role/:id).
 */
export const fetchRoleAccessConfig = async (roleId) => {
  const res = await apiFetch(`/role/${roleId}/access`, { method: "GET" });
  if (!res.ok) {
    const fallback = await apiFetch(`/role/${roleId}`, { method: "GET" });
    if (!fallback.ok) throw apiError(res, "Failed to load role configuration");
    return fallback.data?.data;
  }
  return res.data?.data;
};

// POST helper that tries canonical + aliases in order:
// /role -> /role/create -> /role/custom-role
const postRoleCreate = async (payload) => {
  const paths = ["/role", "/role/create", "/role/custom-role"];
  let lastRes = null;
  for (const p of paths) {
    const res = await apiFetch(p, { method: "POST", body: JSON.stringify(payload) });
    if (res.ok) return res;
    lastRes = res;
    // Only fall through on 404 (alias missing); surface other errors immediately
    // so validation/403s (reserved codes, hierarchy) are never masked.
    if (res.status !== 404) throw apiError(res, "Failed to create custom role");
  }
  throw apiError(lastRes, "Failed to create custom role");
};

// PUT helper: /role/:id -> /role/update/:id -> /role/custom-role/:id
const putRoleUpdate = async (roleId, payload) => {
  const paths = [`/role/${roleId}`, `/role/update/${roleId}`, `/role/custom-role/${roleId}`];
  let lastRes = null;
  for (const p of paths) {
    const res = await apiFetch(p, { method: "PUT", body: JSON.stringify(payload) });
    if (res.ok) return res;
    lastRes = res;
    if (res.status !== 404) throw apiError(res, "Failed to update custom role");
  }
  throw apiError(lastRes, "Failed to update custom role");
};

// DELETE helper: /role/:id -> /role/delete/:id
const deleteRoleReq = async (roleId) => {
  const paths = [`/role/${roleId}`, `/role/delete/${roleId}`];
  let lastRes = null;
  for (const p of paths) {
    const res = await apiFetch(p, { method: "DELETE" });
    if (res.ok) return res;
    lastRes = res;
    if (res.status !== 404) throw apiError(res, "Failed to delete role");
  }
  throw apiError(lastRes, "Failed to delete role");
};

/**
 * Create Custom Role with Menus and Permissions.
 * Backend: non-platform creators blocked from reserved substrings
 * ADMIN|OWNER|SAAS|PLATFORM|SUPER and from `*` / `platform.*`.
 */
export const createCustomRole = async ({ roleName, description, priority, accessLevel, menuIds, permissionCodes }) => {
  const res = await postRoleCreate({ roleName, description, priority, accessLevel, menuIds, permissionCodes });
  return res.data;
};

/**
 * Update Custom Role with Menus and Permissions (roleCode immutable server-side).
 */
export const updateCustomRole = async (roleId, { roleName, description, priority, isActive, accessLevel, menuIds, permissionCodes }) => {
  const res = await putRoleUpdate(roleId, { roleName, description, priority, isActive, accessLevel, menuIds, permissionCodes });
  return res.data;
};

/**
 * Delete Custom Role
 */
export const deleteCustomRole = async (roleId) => {
  const res = await deleteRoleReq(roleId);
  return res.data;
};

// ---- Client-side mirrors of backend Utils/RoleAuthority.js (pre-flight only;
// backend is the enforcer — these just disable invalid choices early) ----

export const RESERVED_CODE_SUBSTRINGS = ["ADMIN", "OWNER", "SAAS", "PLATFORM", "SUPER"];

export const isReservedRoleCode = (code = "") =>
  RESERVED_CODE_SUBSTRINGS.some((s) => String(code).toUpperCase().includes(s));

const getPriority = (user) => user?.priority ?? 99;
const getRoleCode = (user) => String(user?.roleCode || user?.role?.roleCode || "").toUpperCase();

/** Assign role based on authority derived from actor's permissions and priority.
 *  No hardcoded role-name checks: Owner/Super-Admin bypass, priority-based limits.
 */
export const canAssignRole = (actor, targetRole) => {
  if (!actor || !targetRole) return false;
  const aCode = getRoleCode(actor);
  const aPri = getPriority(actor);
  const tCode = String(targetRole.roleCode || targetRole.code || "").toUpperCase();
  const tPri = targetRole.priority ?? 99;
  // SAAS_SUPER_ADMIN can assign any role except OWNER
  if (aCode === "SAAS_SUPER_ADMIN") return tCode !== "OWNER";
  // Actor with priority 1 (Owner) can assign any role except SAAS_SUPER_ADMIN and OWNER
  if (aPri === 1) return !["SAAS_SUPER_ADMIN", "OWNER"].includes(tCode);
  // Non-owner, non-priority-1 actors: check permissions rather than role names.
  // If the actor has 'admin' or 'manage' in their permissions, they can assign roles
  // with priority > their own (up to system max). Otherwise, only assign EMPLOYEE.
  const hasAdminPerm = actor?.permissions?.some(
    (p) => String(p).toLowerCase().includes("admin") || String(p).toLowerCase().includes("manage")
  );
  if (hasAdminPerm) return tPri > aPri;
  // Default: only EMPLOYEE role is assignable to standard employees
  return tCode === "EMPLOYEE";
};

/** Minimum priority the actor may create, derived from permissions/priority —
 *  no hardcoded role-name checks.
 *  SAAS_SUPER_ADMIN can create anything (priority 0).
 *  Priority-1 (Owner) can create priority >= 2.
 *  Actors with admin/manage permissions can create priority > their own priority.
 *  All others (HR and below) cannot create roles server-side.
 */
export const minCreatablePriority = (actor) => {
  const aPri = getPriority(actor);
  const aCode = getRoleCode(actor);
  if (aCode === "SAAS_SUPER_ADMIN") return 0;
  if (aPri === 1) return 2;
  // Check if actor has admin/manage permissions to raise the limit
  const hasAdminPerm = actor?.permissions?.some(
    (p) => String(p).toLowerCase().includes("admin") || String(p).toLowerCase().includes("manage")
  );
  if (hasAdminPerm) return aPri + 1;
  return 99; // HR and below cannot create roles
};

/** Pre-flight for role create: hierarchy + reserved codes + platform perms. */
export const validateRolePayload = (actor, { roleName, priority, permissionCodes = [] }) => {
  if (!roleName?.trim()) return "Role name is required.";
  const min = minCreatablePriority(actor);
  if ((priority ?? 99) < min) return `Your seniority allows assigning roles ranked ${min} or higher only.`;
  if (isReservedRoleCode(roleName)) return "Role name contains a reserved word (ADMIN, OWNER, SAAS, PLATFORM, SUPER).";
  if (permissionCodes.includes("*") || permissionCodes.some((c) => String(c).startsWith("platform.")))
    return "Platform (*) permissions require platform admin.";
  return null;
};

/**
 * Provision Login Account for an Onboarded Employee
 */
export const provisionUserAccount = async ({ employeeId, roleId, password, isActive }) => {
  const res = await apiFetch("/user/provision-account", {
    method: "POST",
    body: JSON.stringify({ employeeId, roleId, password, isActive }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to provision login account");
  }
  return res.data;
};

/**
 * Update User Account Status (Activate / Deactivate / Block)
 */
export const updateAccountStatus = async (userId, { isActive, isBlocked }) => {
  const res = await apiFetch(`/user/account-status/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ isActive, isBlocked }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to update account status");
  }
  return res.data;
};

/**
 * Reset User Password / Credentials
 */
export const resetAccountCredentials = async (userId, password) => {
  const res = await apiFetch(`/user/reset-credentials/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to reset credentials");
  }
  return res.data;
};

/**
 * Update Member-Level Attendance Mode Override (admin-managed).
 */
export const updateUserAttendanceMode = async (userId, attendanceMode) => {
  const res = await apiFetch(`/user/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ attendanceMode }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to update attendance mode");
  }
  return res.data;
};

/**
 * Update a member's work mode ("OFFICE" | "FIELD").
 * FIELD employees cannot punch; their attendance is marked by manager/HR.
 */
export const updateUserWorkMode = async (userId, workMode) => {
  const res = await apiFetch(`/user/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ workMode }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to update work mode");
  }
  return res.data;
};

/**
 * Assign Role to User (hierarchy enforced server-side via canAssignRole).
 */
export const assignUserRole = async (userId, roleId) => {
  const res = await apiFetch(`/user/v2/updateRole/${userId}`, {
    method: "PUT",
    body: JSON.stringify({ role: roleId }),
  });
  if (!res.ok) {
    throw apiError(res, "Failed to update user role");
  }
  return res.data;
};

/**
 * Fetch Users List for Role Assignment & Account Provisioning
 */
export const fetchAllUsers = async () => {
  const res = await apiFetch("/user/get?limit=100", { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load users list");
  }
  return res.data?.data;
};

/**
 * Fetch the canonical role/catalog from the backend.
 * Normalizes permission codes to canonical module.menu.action keys
 * and resolves legacy alias codes so the Edit Role modal can
 * display the correct CRUD checkboxes for both seeded and custom roles.
 */
export const getRoleCatalog = async () => {
  const res = await apiFetch("/role/catalog", { method: "GET" });
  if (!res.ok) {
    throw apiError(res, "Failed to load role catalog");
  }
  const catalog = res.data?.data;
  if (!catalog) return {};

  // Normalize the catalog into a flat map of permissionCode -> { module, section, name, crud }
  const normalized = {};
  // Walk the 7 modules
  const modules = ["dashboard", "organization", "people", "attendance", "projects", "finance", "control"];
  for (const modKey of modules) {
    const mod = catalog[modKey];
    if (!mod) continue;
    // Walk sections and items
    const processItems = (items) => {
      if (!items) return;
      for (const item of items) {
        if (!item) continue;
        const permKey = item.permissionKey || item.name?.toLowerCase().replace(/\s+/g, ".") || "";
        // Build a canonical code from permissionKey if available
        const canonical = item.crud ? `${modKey}.${permKey}.${item.crud.join(",")}` : null;
        // Store by various keys for lookup
        if (item.name) {
          normalized[item.name.toLowerCase()] = { module: modKey, name: item.name, canonical };
        }
        if (canonical) {
          normalized[canonical] = { module: modKey, name: item.name, canonical };
        }
        // Recurse into children if any
        if (item.children) processItems(item.children);
        if (item.items) processItems(item.items);
      }
    };
    // Process top-level sections
    if (mod.sections) {
      for (const section of mod.sections) {
        if (section.items) processItems(section.items);
        if (section.groups) processItems(section.groups);
      }
    }
    // Process direct items if any
    if (mod.items) processItems(mod.items);
  }
  return normalized;
};
