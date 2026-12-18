const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\W_]+/g, "");

const getRoleFields = (emp = {}) => {
  const employee = emp || {};
  const role = employee.role && typeof employee.role === "object" ? employee.role : {};
  const rawRole = typeof employee.role === "string" ? employee.role : "";
  const rawRoleCode = /^[a-f\d]{24}$/i.test(rawRole) ? "" : rawRole;
  const rawPriority = role.priority ?? employee.priority;
  return {
    role,
    roleName: role.roleName || employee.roleName || "",
    roleCode: role.roleCode || employee.roleCode || rawRoleCode,
    priority: rawPriority === null || rawPriority === undefined || rawPriority === ""
      ? Number.NaN
      : Number(rawPriority),
  };
};

export const getEmployeeRoleMeta = (emp = {}) => {
  const { role, roleName, roleCode, priority } = getRoleFields(emp);
  const normalizedCode = String(roleCode).toUpperCase();
  const normalizedName = String(roleName).trim().toUpperCase();

  if (emp.isOwner || normalizedCode === "OWNER" || normalizedName === "OWNER" || priority === 1) {
    return { label: "Owner", tier: "owner" };
  }

  if (
    normalizedCode === "ADMIN" ||
    normalizedName === "ADMIN" ||
    normalizedName === "BRANCH ADMIN" ||
    priority === 2
  ) {
    return { label: roleName || "Branch Admin", tier: "admin" };
  }

  if (!roleName && !roleCode && !Number.isFinite(priority) && !role._id && !emp.roleId && !emp.role) {
    return { label: "Unassigned", tier: "unassigned" };
  }

  return {
    label: roleName || (roleCode && normalizedCode !== "EMPLOYEE" ? roleCode : "Employee"),
    tier: "staff",
  };
};

export const formatEmployeeOptionLabel = (emp = {}) => {
  const employee = emp || {};
  const fullName =
    employee.fullName?.trim() ||
    [employee.firstName, employee.middleName, employee.lastName].filter(Boolean).join(" ").trim() ||
    employee.name ||
    employee.email ||
    "Employee";
  const roleMeta = getEmployeeRoleMeta(employee);
  return `${fullName}${employee.employeeCode ? ` (${employee.employeeCode})` : ""} — ${roleMeta.label}`;
};

export const matchesEmployeeSearchAndRole = (emp, searchQuery, roleFilter) => {
  const { role, roleCode } = getRoleFields(emp);
  const roleMeta = getEmployeeRoleMeta(emp);
  const fullName =
    emp?.fullName ||
    [emp?.firstName, emp?.middleName, emp?.lastName].filter(Boolean).join(" ");
  const search = normalize(searchQuery);
  const matchesSearch =
    !search ||
    [
      emp?.firstName,
      emp?.middleName,
      emp?.lastName,
      fullName,
      emp?.employeeCode,
      emp?.email,
      emp?.designation?.designationName || emp?.designation?.name || emp?.designation,
      emp?.department?.departmentName || emp?.department?.name || emp?.department,
      roleMeta.label,
      roleCode,
      role.roleName,
    ].some((value) => normalize(value).includes(search));

  if (!matchesSearch) return false;
  if (!roleFilter || roleFilter === "all") return true;

  const filter = normalize(roleFilter);
  const roleId =
    role._id || role.id || emp?.roleId || (typeof emp?.role === "string" ? emp.role : "");
  return [roleId, roleCode, roleMeta.label].some((value) => normalize(value) === filter);
};

export const extractUniqueEmployeeRoles = (employees = []) => {
  const optionsByKey = new Map();

  (Array.isArray(employees) ? employees : []).forEach((emp) => {
    const meta = getEmployeeRoleMeta(emp);
    const { role, roleCode, priority } = getRoleFields(emp);
    const roleId =
      role._id || role.id || emp?.roleId || (typeof emp?.role === "string" ? emp.role : "");
    const key = normalize(
      meta.tier === "owner" ? "owner" : roleId || roleCode || meta.label
    );

    if (!optionsByKey.has(key)) {
      optionsByKey.set(key, {
        value: meta.tier === "owner" ? meta.label : roleId || roleCode || meta.label,
        label: meta.label,
        tier: meta.tier,
        priority: Number.isFinite(priority) ? priority : Number.MAX_SAFE_INTEGER,
      });
    }
  });

  return Array.from(optionsByKey.values()).sort((a, b) => {
    if (a.tier === "owner" && b.tier !== "owner") return -1;
    if (b.tier === "owner" && a.tier !== "owner") return 1;
    return a.priority - b.priority || a.label.localeCompare(b.label);
  });
};

const FY_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Formats stored financial year start (`"04-01"`, `"01-01"`, etc.) as a
 * human-readable month range such as `"April – March"` or `"January – December"`.
 */
export const formatFinancialYearPeriod = (rawStart = "04-01") => {
  const str = String(rawStart || "04-01").trim();
  const match = str.match(/^(\d{1,2})(?:[-/]\d{1,2})?$/);
  const startMonthNum = match ? parseInt(match[1], 10) : 4;
  const startIdx =
    Number.isFinite(startMonthNum) && startMonthNum >= 1 && startMonthNum <= 12
      ? startMonthNum - 1
      : 3;
  const endIdx = (startIdx + 11) % 12;
  return `${FY_MONTHS[startIdx]} – ${FY_MONTHS[endIdx]}`;
};
