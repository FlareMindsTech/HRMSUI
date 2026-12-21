import { canAssignRole } from "../services/rbacService";

export const getInitials = (firstName, lastName) => {
  const f = (firstName || "").trim().charAt(0);
  const l = (lastName || "").trim().charAt(0);
  return (f + l).toUpperCase() || "?";
};

export const loginStatusOf = (u = {}) => {
  if (!u.hasLoginAccess) return "NO_ACCOUNT";
  if (u.isBlocked) return "BLOCKED";
  if (u.isActive) return "ACTIVE";
  return "INACTIVE";
};

export const LOGIN_STATUS_LABEL = {
  NO_ACCOUNT: "Not Provisioned",
  BLOCKED: "Suspended",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export const isEmployeeInOnboarding = (u = {}) => {
  if (!u || typeof u !== "object") return false;
  if (u.isFastTrack === true) return false;
  return String(u.lifecycleStatus || "").toUpperCase() === "ONBOARDING";
};

export const isDirectoryEmployee = (u = {}) => {
  if (!u || typeof u !== "object") return false;
  if (u.isFastTrack === true) return true;
  const lifecycle = String(u.lifecycleStatus || "").toUpperCase();
  if (!lifecycle) return true;
  return lifecycle === "ACTIVE" || lifecycle === "NOTICE_PERIOD";
};

export const canEditMemberProfileAuthority = (
  currentUser,
  targetUser,
  { isOwnerOrSuperAdmin = false, isSystemAdmin = false, hasPermission = () => false } = {}
) => {
  if (!targetUser) return false;
  const canEditOnboarding =
    currentUser?.priority === 1 ||
    isOwnerOrSuperAdmin ||
    isSystemAdmin ||
    hasPermission("onboarding.update") ||
    hasPermission("user.manage_roles") ||
    hasPermission("user.provision_account");
  if (!canEditOnboarding) return false;

  const isTargetOwner =
    targetUser.role?.priority === 1 ||
    String(targetUser.role?.roleCode || "").toUpperCase() === "OWNER" ||
    targetUser.isOwner === true;
  const isOwnRecord =
    Boolean(targetUser._id || targetUser.id) &&
    String(targetUser._id || targetUser.id || "") ===
      String(currentUser?._id || currentUser?.id || "");
  if (isTargetOwner) return isOwnRecord || currentUser?.priority === 1;
  const hasRole = Boolean(targetUser.role?.roleCode || targetUser.role?.roleName);
  return !hasRole || isOwnRecord || canAssignRole(currentUser, targetUser.role);
};

export const getMemberRowAction = (
  currentUser,
  targetUser,
  { isSystemAdmin = false, hasPermission = () => false } = {}
) => {
  if (!targetUser) return null;
  if (isEmployeeInOnboarding(targetUser)) return "open_onboarding";
  const hasAccount = targetUser.hasLoginAccess === true;
  const isOwnerUser =
    targetUser.role?.priority === 1 ||
    String(targetUser.role?.roleCode || "").toUpperCase() === "OWNER" ||
    targetUser.isOwner === true;
  const canProvision = isSystemAdmin || hasPermission("user.provision_account");
  const canModify =
    currentUser?.priority === 1 ||
    (!isOwnerUser &&
      (isSystemAdmin ||
        hasPermission("user.manage_roles") ||
        hasPermission("user.manage_status") ||
        hasPermission("user.reset_credentials")));
  const isOwnRecord =
    Boolean(targetUser._id || targetUser.id) &&
    String(targetUser._id || targetUser.id || "") ===
      String(currentUser?._id || currentUser?.id || "");
  const hasRole = Boolean(targetUser.role?.roleCode || targetUser.role?.roleName);
  const inAuthority = !hasRole || isOwnRecord || canAssignRole(currentUser, targetUser.role);
  if (!hasAccount) return canProvision && inAuthority ? "create" : null;
  return canModify && inAuthority ? "manage" : null;
};

/** Format date as dd-mm-yyyy (Indian standard), returning null when invalid/empty. */
export const formatDateIN = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

/** Format Indian currency (₹1,20,000), returning null when empty/non-numeric. */
export const formatCurrencyIN = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

export const byPriorityThenName = (a, b) =>
  (Number(a.priority ?? 99) - Number(b.priority ?? 99)) ||
  String(a.roleName || "").localeCompare(String(b.roleName || ""));
