/**
 * Shared mapping helpers for the Custom Role modal.
 *
 * Menu codes (from /menu/getAll-menu) and permission modules (from
 * /permission/catalog) use different vocabularies. The modal uses these
 * helpers so a selected module always resolves to its real API actions.
 */

export const MENU_TO_MODULES = {
  DASHBOARD: ["DASHBOARD"],
  ATTENDANCE: ["ATTENDANCE"],
  PROJECTS: ["PROJECTS"],
  ORGANISATION: ["ORGANIZATION", "ORGANISATION"],
  LEAVE_MGMT: ["LEAVE_MGMT", "LEAVE"],
  REIMBURSEMENT: ["REIMBURSEMENT"],
  USER_MANAGEMENT: ["USER_MANAGEMENT", "USER", "ONBOARDING"],
  ROLE_MANAGEMENT: ["ROLE_MANAGEMENT", "ROLE", "APPROVAL"],
  ASSETS: ["ASSET", "ASSETS"],
  PAYSLIP: ["PAYSLIP"],
  EPFO: ["EPFO"],
  MIS: ["MIS"],
};

const normToken = (value) =>
  String(value || "").toUpperCase().replace(/[^A-Z0-9]+/g, "");

export const isPlatformMenu = (menu) =>
  String(menu?.menuCode || "").toUpperCase().startsWith("PLATFORM_");

export const isPlatformPermission = (permission) => {
  const code = String(permission?.permissionCode || "");
  const module = String(permission?.module || "").toUpperCase();
  return module === "PLATFORM" || code.startsWith("platform.");
};

export const isPlatformModuleKey = (key, catalog = {}) => {
  const normalized = String(key || "").toUpperCase();
  if (normalized === "PLATFORM" || normalized.startsWith("PLATFORM_")) return true;
  const permissions = catalog?.[key] || [];
  return (
    permissions.length > 0 &&
    permissions.every((p) => String(p?.permissionCode || "").startsWith("platform."))
  );
};

/** Resolve the permission-catalog module keys linked to a menu code. */
export const modulesForMenu = (menuCode, catalogKeys = []) => {
  const direct = MENU_TO_MODULES[String(menuCode || "").toUpperCase()];
  const matched = direct ? direct.filter((key) => catalogKeys.includes(key)) : [];
  if (matched.length > 0) return matched;

  // Dynamic fallback for modules not present in the static map.
  const tokens = String(menuCode || "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  return catalogKeys.filter((key) => {
    const nk = normToken(key);
    return tokens.some(
      (token) =>
        nk === token ||
        nk === `${token}S` ||
        token === `${nk}S` ||
        nk.startsWith(token) ||
        token.startsWith(nk)
    );
  });
};

export const scopeRoleMenus = (menus = [], isPlatformCreator = false) =>
  isPlatformCreator ? menus : menus.filter((menu) => !isPlatformMenu(menu));

export const scopeCatalogKeys = (catalog = {}, isPlatformCreator = false) =>
  Object.keys(catalog || {}).filter(
    (key) => isPlatformCreator || !isPlatformModuleKey(key, catalog)
  );

/** The creator of the organization is permanently locked to the OWNER role. */
export const isFoundingOwner = (user = {}) =>
  user?.isFoundingOwner === true ||
  user?.isOwner === true ||
  String(user?.roleCode || "").toUpperCase() === "OWNER" ||
  Number(user?.priority) === 1;

/** Role reassignment is never offered for the founding OWNER account. */
export const canReassignRole = (user = {}) => !isFoundingOwner(user);
