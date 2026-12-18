import { useState, useCallback } from "react";
import {
  assignUserRole,
  provisionUserAccount,
  updateAccountStatus,
  resetAccountCredentials,
  updateUserAttendanceMode,
  updateUserWorkMode,
  canAssignRole,
} from "../services/rbacService";
import { fetchUserAccess, updateUserAccess } from "../services/accessService";
import {
  fetchOnboardings,
  completeOnboarding,
  activateEmployee,
  provisionOnboardingAccount,
} from "../Api/Hr/hr";
import { toast } from "../Components/Common/StateToast";
import { isFoundingOwner } from "../utils/roleModalAccess";
import { generateTemporaryPassword, isValidPassword } from "../utils/passwordPolicy";

/**
 * Shared hook powering Provision Account and Manage Account modals across
 * UserManagement and MemberProfilePage so RBAC checks, API calls, and toasts stay unified.
 */
export function useMemberAccountActions({
  currentUser,
  roles = [],
  assignableRoles = [],
  organization = null,
  onSuccess,
  onError,
} = {}) {
  const [modalLoading, setModalLoading] = useState(false);

  // Provision Modal State
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisioningUser, setProvisioningUser] = useState(null);
  const [provisionForm, setProvisionForm] = useState({
    roleId: "",
    password: "",
    isActive: true,
    showPass: false,
  });

  // Manage Account Modal State
  const [showManageModal, setShowManageModal] = useState(false);
  const [managingUser, setManagingUser] = useState(null);
  const [manageModalTab, setManageModalTab] = useState("account");
  const [manageFocusSection, setManageFocusSection] = useState("");
  const [manageForm, setManageForm] = useState({
    roleId: "",
    attendanceMode: "INHERIT",
    workMode: "OFFICE",
    isActive: true,
    isBlocked: false,
    newPassword: "",
    showPass: false,
  });
  const [manageAccessData, setManageAccessData] = useState({
    organizationId: "",
    accessLevel: "ORGANIZATION",
    primaryBranchId: "",
    branchIds: [],
  });
  const [manageAccessValidation, setManageAccessValidation] = useState({
    isValid: true,
    errors: [],
  });
  const [loadingAccess, setLoadingAccess] = useState(false);

  const reportError = useCallback(
    (msg) => {
      if (onError) {
        onError(msg);
      } else {
        toast.error("Action required", msg);
      }
    },
    [onError]
  );

  const reportSuccess = useCallback(
    async (msg, meta = {}) => {
      toast.success("Success", msg);
      if (onSuccess) {
        await onSuccess(msg, meta);
      }
    },
    [onSuccess]
  );

  const handleOpenProvisionModal = useCallback(
    (employee) => {
      setProvisioningUser(employee);
      const defaultRole =
        assignableRoles.find((r) => r.roleCode === "EMPLOYEE") || assignableRoles[0];
      setProvisionForm({
        roleId: defaultRole?._id || "",
        password: "",
        isActive: true,
        showPass: false,
      });
      setShowProvisionModal(true);
    },
    [assignableRoles]
  );

  const handleGenerateProvisionPassword = useCallback(() => {
    const password = generateTemporaryPassword();
    setProvisionForm((prev) => ({ ...prev, password, showPass: true }));
  }, []);

  const handleCopyProvisionPassword = useCallback(async () => {
    const password = String(provisionForm.password || "");
    if (!password) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(password);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = password;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (!copied) throw new Error("Copy command failed");
      }
      toast.success("Password copied", "Temporary password copied to clipboard.");
    } catch {
      toast.error("Copy failed", "Unable to copy the password. Please copy it manually.");
    }
  }, [provisionForm.password]);

  const handleProvisionSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!provisioningUser || !provisionForm.roleId) return;
      if (!isValidPassword(provisionForm.password)) {
        reportError(
          "Enter a password of at least 8 characters with at least one letter and one number before provisioning login access."
        );
        return;
      }

      const targetRole =
        assignableRoles.find((r) => String(r._id) === String(provisionForm.roleId)) ||
        roles.find((r) => String(r._id) === String(provisionForm.roleId));
      if (targetRole && !canAssignRole(currentUser, targetRole)) {
        reportError(`You cannot assign role '${targetRole.roleName}' with your authority.`);
        return;
      }

      setModalLoading(true);
      try {
        const empId = provisioningUser._id || provisioningUser.id;
        if (provisioningUser.lifecycleStatus && provisioningUser.lifecycleStatus !== "ACTIVE") {
          try {
            const onboardingsRes = await fetchOnboardings();
            const list = Array.isArray(onboardingsRes)
              ? onboardingsRes
              : onboardingsRes?.data || [];
            const match = list.find((o) => {
              const oEmpId = o.employeeId?._id || o.employeeId || o.employee || o.userId;
              return oEmpId === empId || o._id === empId;
            });
            if (match?._id) {
              try {
                await activateEmployee(match._id);
              } catch (actErr) {
                console.warn("Auto-activation attempt 1:", actErr);
                try {
                  await completeOnboarding(match._id);
                  await activateEmployee(match._id);
                } catch (compErr) {
                  console.warn("Auto-completion prior to activation:", compErr);
                }
              }
              await provisionOnboardingAccount(match._id, {
                roleId: provisionForm.roleId,
                password: provisionForm.password,
                isActive: provisionForm.isActive,
              });
              setShowProvisionModal(false);
              await reportSuccess(
                `Login account successfully provisioned for ${provisioningUser.firstName} ${provisioningUser.lastName}.`,
                { type: "provision", userId: empId }
              );
              return;
            }
          } catch (onbErr) {
            console.warn("Onboarding provision fallback:", onbErr);
          }
        }

        await provisionUserAccount({
          employeeId: empId,
          roleId: provisionForm.roleId,
          password: provisionForm.password,
          isActive: provisionForm.isActive,
        });

        setShowProvisionModal(false);
        await reportSuccess(
          `Login account successfully provisioned for ${provisioningUser.firstName} ${provisioningUser.lastName}.`,
          { type: "provision", userId: empId }
        );
      } catch (err) {
        reportError(err.message || "Failed to provision login account");
      } finally {
        setModalLoading(false);
      }
    },
    [assignableRoles, currentUser, provisionForm, provisioningUser, reportError, reportSuccess, roles]
  );

  const handleOpenManageModal = useCallback(
    async (employee, options = {}) => {
      setManagingUser(employee);
      setManageModalTab(options.tab === "access" ? "access" : "account");
      setManageFocusSection(options.focusSection || "");
      setManageForm({
        roleId: employee.role?._id || employee.role || "",
        attendanceMode: employee.attendanceMode || "INHERIT",
        workMode: (() => {
          const raw = String(employee.workMode || "OFFICE").toUpperCase();
          return raw === "FIELD" || raw === "FIELD_GPS" ? raw : "OFFICE";
        })(),
        isActive: employee.isActive !== false,
        isBlocked: employee.isBlocked === true,
        newPassword: "",
        showPass: false,
      });
      setShowManageModal(true);

      const userId = employee._id || employee.id;
      setLoadingAccess(true);
      try {
        const accessRes = await fetchUserAccess(userId);
        const access = accessRes?.data || accessRes || {};
        setManageAccessData({
          organizationId:
            access.organizationId || employee.organizationId || organization?._id || "",
          accessLevel:
            access.accessLevel ||
            (employee.role?.roleCode === "OWNER" ? "ORGANIZATION" : "BRANCH"),
          primaryBranchId: access.primaryBranchId || employee.primaryBranchId || "",
          branchIds: Array.isArray(access.branchIds)
            ? access.branchIds
            : Array.isArray(employee.branchIds)
            ? employee.branchIds
            : Array.isArray(employee.branches)
            ? employee.branches.map((b) => b._id || b)
            : [],
        });
      } catch (err) {
        console.warn("Failed to load user access config:", err);
        setManageAccessData({
          organizationId: employee.organizationId || organization?._id || "",
          accessLevel:
            employee.accessLevel ||
            (employee.role?.roleCode === "OWNER" ? "ORGANIZATION" : "BRANCH"),
          primaryBranchId: employee.primaryBranchId || "",
          branchIds: employee.branchIds || [],
        });
      } finally {
        setLoadingAccess(false);
      }
    },
    [organization]
  );

  const handleManageSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (!managingUser) return;

      if (manageAccessData.accessLevel === "BRANCH") {
        if (!manageAccessData.primaryBranchId) {
          reportError("Please select a Primary Branch for branch-specific access.");
          return;
        }
        if (!manageAccessData.branchIds || manageAccessData.branchIds.length === 0) {
          reportError("Please select at least one branch for branch-specific access.");
          return;
        }
        if (!manageAccessData.branchIds.includes(manageAccessData.primaryBranchId)) {
          reportError("Primary Branch must be included in the Accessible Branches list.");
          return;
        }
      }

      const nextResetPassword =
        typeof manageForm.newPassword === "string" ? manageForm.newPassword.trim() : "";
      if (nextResetPassword && !isValidPassword(nextResetPassword)) {
        reportError(
          "Reset password must be at least 8 characters and include at least one letter and one number."
        );
        return;
      }

      setModalLoading(true);
      try {
        const userId = managingUser._id || managingUser.id;
        const currentRoleId = managingUser.role?._id || managingUser.role;
        if (
          !isFoundingOwner(managingUser) &&
          manageForm.roleId &&
          manageForm.roleId !== currentRoleId
        ) {
          await assignUserRole(userId, manageForm.roleId);
        }

        const currentAttendanceMode = managingUser.attendanceMode || "INHERIT";
        if (manageForm.attendanceMode && manageForm.attendanceMode !== currentAttendanceMode) {
          await updateUserAttendanceMode(userId, manageForm.attendanceMode);
        }

        const currentWorkMode = (() => {
          const raw = String(managingUser.workMode || "OFFICE").toUpperCase();
          return raw === "FIELD" || raw === "FIELD_GPS" ? raw : "OFFICE";
        })();
        if (manageForm.workMode && manageForm.workMode !== currentWorkMode) {
          await updateUserWorkMode(userId, manageForm.workMode);
        }

        await updateAccountStatus(userId, {
          isActive: isFoundingOwner(managingUser) ? true : manageForm.isActive,
          isBlocked: isFoundingOwner(managingUser) ? false : manageForm.isBlocked,
        });

        if (nextResetPassword) {
          await resetAccountCredentials(userId, nextResetPassword);
        }

        await updateUserAccess(userId, {
          organizationId: manageAccessData.organizationId || organization?._id,
          accessLevel: manageAccessData.accessLevel,
          primaryBranchId:
            manageAccessData.accessLevel === "ORGANIZATION"
              ? null
              : manageAccessData.primaryBranchId,
          branchIds:
            manageAccessData.accessLevel === "ORGANIZATION"
              ? []
              : manageAccessData.branchIds,
        });

        setShowManageModal(false);
        await reportSuccess(
          `Account and access settings updated for ${managingUser.firstName} ${managingUser.lastName}.`,
          { type: "manage", userId }
        );
      } catch (err) {
        reportError(err.message || "Failed to update account");
      } finally {
        setModalLoading(false);
      }
    },
    [manageAccessData, manageForm, managingUser, organization, reportError, reportSuccess]
  );

  return {
    modalLoading,
    showProvisionModal,
    setShowProvisionModal,
    provisioningUser,
    provisionForm,
    setProvisionForm,
    handleOpenProvisionModal,
    handleGenerateProvisionPassword,
    handleCopyProvisionPassword,
    handleProvisionSubmit,
    showManageModal,
    setShowManageModal,
    managingUser,
    manageModalTab,
    setManageModalTab,
    manageFocusSection,
    manageForm,
    setManageForm,
    manageAccessData,
    setManageAccessData,
    manageAccessValidation,
    setManageAccessValidation,
    loadingAccess,
    handleOpenManageModal,
    handleManageSubmit,
  };
}
