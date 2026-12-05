import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  Alert,
  Badge,
  Card,
  Form,
  InputGroup,
  Modal,
} from "react-bootstrap";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaExclamationTriangle,
  FaEdit,
  FaPlay,
  FaUserCheck,
  FaKey,
  FaPlus,
  FaTrash,
  FaFileAlt,
  FaExternalLinkAlt,
  FaShieldAlt,
  FaBuilding,
  FaUser,
  FaHome,
  FaUsers,
  FaGraduationCap,
  FaBriefcase,
  FaMoneyBillWave,
  FaUniversity,
  FaEye,
  FaEyeSlash,
  FaSyncAlt,
  FaLock,
} from "react-icons/fa";
import PageShell from "../../Components/Common/PageShell";
import Button from "../../Components/Common/Button";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { toast } from "../../Components/Common/StateToast";
import { resolveMediaUrl } from "../../config/brand";
import {
  selectAuthUser,
  useHasPermission,
  selectIsSystemAdmin,
} from "../../redux/slices/authSlice";
import {
  fetchAccessMasters,
  selectAssignableRoles,
} from "../../redux/slices/accessSlice";
import { fetchPipeline } from "../../redux/slices/onboardingSlice";
import { fetchDirectory } from "../../redux/slices/directorySlice";
import {
  fetchOnboardingById,
  validateOnboarding,
  updateOnboardingChecklist,
  completeOnboarding,
  activateEmployee,
  provisionOnboardingAccount,
} from "../../Api/Hr/hr";
import { provisionUserAccount } from "../../services/rbacService";
import "./CandidateWorkspacePage.css";

const formatDate = (val) => {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const formatCurrency = (num, currency = "INR") => {
  if (num === undefined || num === null || num === "" || Number(num) <= 0) return null;
  const val = Number(num);
  if (Number.isNaN(val)) return null;
  return `${currency} ${val.toLocaleString("en-IN")}`;
};

const maskAccount = (num) => {
  if (!num) return null;
  const s = String(num).trim();
  if (s.length <= 4) return s;
  return `${"•".repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
};

function KVItem({ label, value, full = false }) {
  const isEmpty = value === undefined || value === null || String(value).trim() === "";
  return (
    <div className={`cws-kv-item ${full ? "full" : ""}`}>
      <div className="cws-kv-label">{label}</div>
      <div className={`cws-kv-val ${isEmpty ? "empty" : ""}`}>
        {isEmpty ? "Not provided" : value}
      </div>
    </div>
  );
}

function CandidateWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const hasPermission = useHasPermission();
  const assignableRoles = useSelector(selectAssignableRoles) || [];

  const isOwner =
    String(currentUser?.roleCode || "").toUpperCase() === "OWNER" ||
    currentUser?.priority === 1 ||
    currentUser?.isOwner === true;
  const isReadOnlyViewer =
    String(currentUser?.roleCode || currentUser?.roleName || "").toUpperCase() === "CHAIRMAN";

  const canUpdateOnboarding =
    !isReadOnlyViewer && (isOwner || isSystemAdmin || hasPermission("onboarding.update"));
  const canCompleteOnboarding =
    !isReadOnlyViewer && (isOwner || isSystemAdmin || hasPermission("onboarding.complete"));
  const canProvisionAccount =
    !isReadOnlyViewer && (isOwner || isSystemAdmin || hasPermission("user.provision_account"));

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [candidate, setCandidate] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  // Stage actions state
  const [validating, setValidating] = useState(false);
  const [activating, setActivating] = useState(false);
  const [activationErrors, setActivationErrors] = useState([]);

  // Checklist state
  const [checklistBusyKey, setChecklistBusyKey] = useState("");
  const [customChecklistLabel, setCustomChecklistLabel] = useState("");
  const [addingChecklistItem, setAddingChecklistItem] = useState(false);

  // Provision login modal state
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    roleId: "",
    password: "",
    showPass: false,
    isActive: true,
  });
  const [provisioning, setProvisioning] = useState(false);

  const loadWorkspace = useCallback(async ({ silent = false } = {}) => {
    if (!id) return;
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const res = await fetchOnboardingById(id);
      const data = res?.data?.data || res?.data || res || null;
      if (!data) {
        throw new Error("Candidate workspace record not found.");
      }
      setCandidate(data);
    } catch (err) {
      setLoadError(err?.message || "Failed to load candidate lifecycle workspace.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWorkspace();
    dispatch(fetchAccessMasters()).catch(() => null);
  }, [loadWorkspace, dispatch]);

  const emp = useMemo(() => {
    return candidate?.employeeId && typeof candidate.employeeId === "object"
      ? candidate.employeeId
      : {};
  }, [candidate?.employeeId]);

  const profile = useMemo(() => candidate?.profileDetails || {}, [candidate?.profileDetails]);
  const linkedAccount = useMemo(() => candidate?.linkedAccount || {}, [candidate?.linkedAccount]);

  const fullName = useMemo(() => {
    const first = profile.personal?.firstName || emp.firstName || "";
    const last = profile.personal?.lastName || emp.lastName || "";
    return `${first} ${last}`.trim() || candidate?.name || "Candidate";
  }, [profile.personal, emp, candidate?.name]);

  const avatarSrc = resolveMediaUrl(
    profile.personal?.avatarUrl || emp.avatarUrl || emp.profilePicUrl || emp.profilePic || ""
  );

  const initials = useMemo(() => {
    const parts = fullName.split(" ").filter(Boolean);
    if (parts.length === 0) return "C";
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [fullName]);

  const branchObj = candidate?.branchId || emp.branchId || profile.companyRole?.branchId || null;
  const branchLabel =
    branchObj && typeof branchObj === "object"
      ? `${branchObj.branchName || "Branch"}${branchObj.branchCode ? ` · ${branchObj.branchCode}` : ""}`
      : "Unassigned Branch";

  const employeeCode = profile.companyRole?.employeeCode || emp.employeeCode || "—";
  const email = profile.personal?.email || emp.email || "—";
  const department = profile.companyRole?.department || emp.department || "General";
  const designation = profile.companyRole?.designation || emp.designation || "Employee";

  const onboardingStatus = String(candidate?.status || "ONBOARDING").toUpperCase();
  const isOnboardingCompleted = onboardingStatus === "COMPLETED";
  const lifecycleStatus = String(
    linkedAccount.lifecycleStatus || emp.lifecycleStatus || "ONBOARDING"
  ).toUpperCase();
  const isEmpActive = lifecycleStatus === "ACTIVE";

  const hasLogin = Boolean(
    candidate?.hasLogin ?? linkedAccount.hasLogin ?? emp.hasLoginAccess
  );
  const loginStatus = String(
    candidate?.loginStatus ||
      linkedAccount.loginStatus ||
      (hasLogin ? (emp.isBlocked ? "SUSPENDED" : "ACTIVE") : "NOT_PROVISIONED")
  ).toUpperCase();
  const assignedRole =
    candidate?.assignedRole || linkedAccount.assignedRole || emp.role || null;

  const validation = useMemo(() => {
    const v = candidate?.validation || {};
    const sections = Array.isArray(v.sections) ? v.sections : [];
    const totalSections = v.totalSections || sections.length || 9;
    const validCount =
      v.validCount !== undefined
        ? v.validCount
        : sections.filter((s) => s.valid).length;
    const mandatorySections = sections.filter((s) => s.requirementLevel !== "OPTIONAL");
    const mandatoryTotalCount =
      v.mandatoryTotalCount !== undefined ? v.mandatoryTotalCount : mandatorySections.length;
    const mandatoryValidCount =
      v.mandatoryValidCount !== undefined
        ? v.mandatoryValidCount
        : mandatorySections.filter((s) => s.valid).length;
    const mandatorySectionsPassed =
      v.mandatorySectionsPassed !== undefined
        ? Boolean(v.mandatorySectionsPassed)
        : mandatorySections.length > 0
          ? mandatoryValidCount === mandatoryTotalCount
          : Boolean(v.passed);
    const canComplete = Boolean(
      v.canComplete !== undefined
        ? v.canComplete
        : v.passed ?? (sections.length > 0 && validCount === totalSections)
    );
    return {
      canComplete,
      passed: canComplete,
      mandatorySectionsPassed,
      mandatoryValidCount,
      mandatoryTotalCount,
      validCount,
      totalSections,
      sections,
      missingRequirements: Array.isArray(v.missingRequirements) ? v.missingRequirements : [],
      checklistStatus: v.checklistStatus || null,
      policy: v.policy || candidate?.policy || null,
    };
  }, [candidate?.validation, candidate?.policy]);

  const checklist = useMemo(
    () => (Array.isArray(candidate?.hrChecklist) ? candidate.hrChecklist : []),
    [candidate?.hrChecklist]
  );

  const requireChecklistGate =
    candidate?.policy?.requireHrChecklistBeforeComplete ??
    validation.policy?.requireHrChecklistBeforeComplete ??
    validation.checklistStatus?.required ??
    true;
  const checklistPendingCount = checklist.filter((i) => !i.completed).length;
  const checklistReady = !requireChecklistGate || checklistPendingCount === 0;
  const canProceedToCompleteAndActivate = Boolean(
    validation.mandatorySectionsPassed && checklistReady
  );
  const stage2BlockReason = !validation.mandatorySectionsPassed
    ? `Verify all mandatory rules (${validation.mandatoryValidCount}/${validation.mandatoryTotalCount} passed)`
    : !checklistReady
      ? `Verify ${checklistPendingCount} pending HR Checklist item(s) in Tab 3`
      : "";

  const allDocuments = useMemo(() => {
    const items = [];
    const seenUrls = new Set();

    const pushDoc = (label, fileName, url, status = "UPLOADED", docId = null) => {
      const resolved = resolveMediaUrl(url);
      if (!resolved || seenUrls.has(resolved)) return;
      seenUrls.add(resolved);
      items.push({
        id: docId || resolved,
        label: label || "Document",
        fileName: fileName || label || "Attachment",
        url: resolved,
        status,
      });
    };

    (Array.isArray(candidate?.documents) ? candidate.documents : []).forEach((d) => {
      pushDoc(d.documentType, d.originalFileName, d.fileUrl, d.verificationStatus || "PENDING_VERIFICATION", d._id);
    });

    (Array.isArray(profile.documents) ? profile.documents : []).forEach((d) => {
      pushDoc(d.documentType, d.originalFileName, d.fileUrl, d.verificationStatus || "PENDING_VERIFICATION", d._id);
    });

    const legacyAtts =
      candidate?.legacyDocument?.attachments || profile.legacyDocument?.attachments || [];
    legacyAtts.forEach((a) => {
      pushDoc(a.title || a.documentType, a.fileName || a.title, a.fileUrl, a.verificationStatus || "UPLOADED", a._id);
    });

    const edu = profile.education || {};
    pushDoc("SSLC Marksheet", "SSLC Document", edu.sslcDocumentUrl || edu.sslcDoc || edu.sslcCertificate);
    pushDoc("HSC Marksheet", "HSC Document", edu.hscDocumentUrl || edu.hscDoc || edu.hscCertificate);
    pushDoc("ITI Certificate", "ITI Document", edu.itiDocumentUrl);
    pushDoc("Diploma Certificate", "Diploma Document", edu.diplomaDocumentUrl);
    pushDoc("UG Certificate", "UG Document", edu.ugDocumentUrl || edu.ugDoc || edu.ugCertificate);
    pushDoc("PG Certificate", "PG Document", edu.pgDocumentUrl || edu.pgDoc || edu.pgCertificate);
    pushDoc("PhD Certificate", "PhD Document", edu.phdDocumentUrl || edu.phdDoc || edu.phdCertificate);

    const bank = profile.bankStatutory?.bankDetails || emp.bankDetails || {};
    pushDoc("Bank Passbook / Proof", bank.passbookFileName || "Bank Passbook", bank.passbookUrl);

    const cc = profile.currentCompany || {};
    pushDoc(cc.documentType || "Employment Document", "Employment Document", cc.documentUrl);

    return items;
  }, [candidate?.documents, candidate?.legacyDocument, profile, emp.bankDetails]);

  const targetBackendId = candidate?._id || candidate?.userId || emp._id || id;
  const editQueryId = candidate?._id || emp._id || id;

  const refreshGlobalCaches = useCallback(() => {
    dispatch(fetchPipeline({ limit: 100, force: true })).catch(() => null);
    dispatch(fetchDirectory({ force: true })).catch(() => null);
  }, [dispatch]);

  // ── Stage 1: Run Compliance Validation ──
  const handleRunValidation = async () => {
    if (!targetBackendId || !canUpdateOnboarding) return;
    setValidating(true);
    setActivationErrors([]);
    try {
      const report = await validateOnboarding(targetBackendId);
      setCandidate((prev) =>
        prev
          ? {
              ...prev,
              status: report.status || prev.status,
              policy: report.policy || prev.policy,
              validation: {
                canComplete: Boolean(report.canComplete ?? report.passed ?? report.valid),
                passed: Boolean(report.passed ?? report.valid),
                mandatorySectionsPassed: report.mandatorySectionsPassed,
                mandatoryValidCount: report.mandatoryValidCount ?? 0,
                mandatoryTotalCount: report.mandatoryTotalCount ?? 0,
                validCount: report.validCount ?? 0,
                totalSections: report.totalSections ?? 9,
                sections: Array.isArray(report.sections) ? report.sections : [],
                missingRequirements: report.missingRequirements || [],
                checklistStatus: report.checklistStatus || null,
                policy: report.policy || prev.policy || null,
              },
            }
          : prev
      );
      refreshGlobalCaches();
      if (report.canComplete ?? report.passed) {
        toast.success(
          "Compliance verified",
          `${report.mandatoryValidCount ?? 0}/${report.mandatoryTotalCount ?? 0} mandatory sections passed.`
        );
      } else {
        toast.info(
          "Compliance scan complete",
          `${report.mandatoryValidCount ?? 0}/${report.mandatoryTotalCount ?? 0} mandatory sections verified.`
        );
      }
    } catch (err) {
      toast.error("Validation failed", err.message || "Could not run validation check.");
    } finally {
      setValidating(false);
    }
  };

  // ── Stage 2: Complete & Activate ──
  const handleCompleteAndActivate = async () => {
    if (!targetBackendId || !canCompleteOnboarding) return;
    setActivating(true);
    setActivationErrors([]);
    try {
      if (!isOnboardingCompleted) {
        await completeOnboarding(targetBackendId);
      }
      if (!isEmpActive) {
        await activateEmployee(targetBackendId);
      }
      toast.success("Completed & Active", `${fullName} has been completed and activated.`);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      const missing = Array.isArray(err?.missingRequirements) && err.missingRequirements.length > 0
        ? err.missingRequirements
        : [err?.message || "Mandatory onboarding fields must be completed before activation."];
      setActivationErrors(missing);
      toast.error("Activation blocked", err?.message || "Please review missing requirements.");
    } finally {
      setActivating(false);
    }
  };

  // ── Stage 3: Provision Login Account ──
  const handleOpenProvisionModal = () => {
    const currentRoleId =
      assignedRole?._id ||
      (typeof assignedRole === "string" ? assignedRole : "") ||
      assignableRoles[0]?._id ||
      "";
    setProvisionForm({
      roleId: currentRoleId,
      password: "",
      showPass: false,
      isActive: true,
    });
    setShowProvisionModal(true);
  };

  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    if (!provisionForm.roleId) {
      toast.warning("Role required", "Please assign a role before provisioning.");
      return;
    }
    if (!provisionForm.password || provisionForm.password.trim().length < 6) {
      toast.warning("Invalid password", "Temporary password must be at least 6 characters.");
      return;
    }
    if (!isOnboardingCompleted || !isEmpActive) {
      toast.warning("Complete & activate first", "Complete HR verification and activate the employee before provisioning login access.");
      return;
    }
    setProvisioning(true);
    try {
      if (candidate?._id) {
        await provisionOnboardingAccount(candidate._id, {
          roleId: provisionForm.roleId,
          password: provisionForm.password.trim(),
          isActive: provisionForm.isActive,
        });
      } else {
        await provisionUserAccount({
          employeeId: candidate?.userId || emp._id || id,
          roleId: provisionForm.roleId,
          password: provisionForm.password.trim(),
          isActive: provisionForm.isActive,
        });
      }
      setShowProvisionModal(false);
      toast.success("Login Provisioned", `Login access enabled for ${fullName}.`);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Provisioning failed", err?.message || "Failed to provision login account.");
    } finally {
      setProvisioning(false);
    }
  };

  // ── Tab 3: Interactive HR Checklist Handlers ──
  const handleToggleChecklistItem = async (item) => {
    if (!targetBackendId || !canUpdateOnboarding || checklistBusyKey) return;
    setChecklistBusyKey(item.key);
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        key: item.key,
        completed: !item.completed,
      });
      setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
    } catch (err) {
      toast.error("Checklist update failed", err?.message || "Could not update checklist item.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleAddChecklistItem = async (e) => {
    e.preventDefault();
    const clean = customChecklistLabel.trim();
    if (!clean || !targetBackendId || !canUpdateOnboarding) return;
    setAddingChecklistItem(true);
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "add",
        label: clean,
      });
      setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      setCustomChecklistLabel("");
    } catch (err) {
      toast.error("Could not add item", err?.message || "Failed to add verification item.");
    } finally {
      setAddingChecklistItem(false);
    }
  };

  const handleRemoveChecklistItem = async (item) => {
    if (!item?.isCustom || !targetBackendId || !canUpdateOnboarding || checklistBusyKey) return;
    setChecklistBusyKey(item.key);
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "remove",
        key: item.key,
      });
      setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
    } catch (err) {
      toast.error("Remove failed", err?.message || "Could not remove custom item.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  if (loading) {
    return (
      <PageShell>
        <div className="cws-shell d-flex flex-column align-items-center justify-content-center py-5">
          <LoadingSpinner color="success" size="md" />
          <div className="small text-muted mt-3">Loading candidate lifecycle workspace...</div>
        </div>
      </PageShell>
    );
  }

  if (loadError || !candidate) {
    return (
      <PageShell>
        <div className="cws-shell py-4">
          <div className="cws-back-row">
            <button
              type="button"
              className="cws-back-btn"
              onClick={() => navigate("/hr-onboarding")}
            >
              <FaArrowLeft size={12} /> Back to HR Onboarding
            </button>
          </div>
          <Alert variant="danger" className="rounded-3 border">
            <div className="fw-bold mb-1">Unable to load candidate workspace</div>
            <div className="small">{loadError || "Record not found or access denied."}</div>
          </Alert>
        </div>
      </PageShell>
    );
  }

  const personal = profile.personal || emp || {};
  const addresses = Array.isArray(profile.addresses) ? profile.addresses : [];
  const familyMembers = Array.isArray(profile.family?.familyMembers) ? profile.family.familyMembers : [];
  const emergencyContact = profile.bankStatutory?.emergencyContact || emp.emergencyContact || {};
  const education = profile.education || null;
  const experienceList = Array.isArray(profile.experience) ? profile.experience : [];
  const isFresher = Boolean(
    profile.currentCompany?.isFresher ||
      (Array.isArray(profile.professional) && profile.professional.some((p) => p?.isFresher))
  );
  const comp = profile.compensation || candidate.compensation || {};
  const companyRole = profile.companyRole || {};
  const bankDetails = profile.bankStatutory?.bankDetails || emp.bankDetails || {};
  const statutory = profile.bankStatutory?.statutoryDetails || emp.statutoryDetails || {};

  const isUnpaid =
    comp.compensationType === "UNPAID" ||
    comp.employmentType === "VOLUNTEER" ||
    emp.isUnpaid === true ||
    emp.salary === "UNPAID";

  const checklistCompletedCount = checklist.filter((i) => i.completed).length;

  const lifecyclePill = isEmpActive
    ? { cls: "is-success", label: "Active" }
    : isOnboardingCompleted
      ? { cls: "is-info", label: "Completed" }
      : onboardingStatus === "READY_FOR_COMPLETION"
        ? { cls: "is-info", label: "Ready" }
        : { cls: "is-warning", label: "In Progress" };

  const loginPill = hasLogin
    ? loginStatus === "SUSPENDED"
      ? { cls: "is-danger", label: "Suspended" }
      : { cls: "is-success", label: "Login Active" }
    : { cls: "is-warning", label: "Not Provisioned" };

  return (
    <PageShell>
      <div className="cws-shell">
        {/* ── Back Bar ── */}
        <div className="cws-back-row">
          <button
            type="button"
            className="cws-back-btn"
            onClick={() => navigate("/hr-onboarding")}
          >
            <FaArrowLeft size={12} /> Back to HR Onboarding
          </button>
        </div>

        {/* ── 1. Top Workspace Header ── */}
        <div className="cws-header-card">
          <div className="cws-identity">
            {avatarSrc ? (
              <img src={avatarSrc} alt={fullName} className="cws-avatar" />
            ) : (
              <div className="cws-avatar">{initials}</div>
            )}
            <div className="min-w-0">
              <div className="cws-name-line">
                <h1 className="cws-name">{fullName}</h1>
                <span className="cws-code-pill">{employeeCode}</span>
              </div>
              <div className="cws-meta-line">
                <span>{email}</span>
                <span>•</span>
                <span className="fw-semibold text-dark">
                  {department} · {designation}
                </span>
                <span className="cws-branch-chip">
                  <FaBuilding size={10} /> {branchLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="cws-header-actions">
            <span className={`cws-status-pill ${lifecyclePill.cls}`}>
              {lifecyclePill.label}
            </span>
            <span className={`cws-status-pill ${loginPill.cls}`}>
              {!hasLogin && <FaLock size={10} />}
              {hasLogin && <FaCheckCircle size={11} />}
              {loginPill.label}
            </span>
            {canUpdateOnboarding && (
              <Button
                variant="primary"
                className="cws-edit-btn"
                onClick={() =>
                  navigate(
                    `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}`
                  )
                }
              >
                <FaEdit size={12} /> Edit 9-Step Profile
              </Button>
            )}
          </div>
        </div>

        {/* ── 2. Guided 3-Stage Activation Bar ── */}
        <div className="cws-stages-grid">
          {/* Stage 1: Compliance Verification */}
          <div className="cws-stage-card">
            <div className="cws-stage-info">
              <div className="cws-stage-step">Stage 1 · Compliance</div>
              <div className="cws-stage-title">Company Rules &amp; Verification</div>
              <div className="d-flex flex-wrap align-items-center gap-1.5">
                <span
                  className={`cws-status-pill ${
                    validation.mandatorySectionsPassed ? "is-success" : "is-warning"
                  }`}
                  style={{ padding: "2px 9px", fontSize: "11.5px" }}
                >
                  {validation.mandatoryValidCount}/{validation.mandatoryTotalCount} Mandatory
                </span>
                <span className="extra-small text-muted" style={{ fontSize: "11px" }}>
                  ({validation.validCount}/{validation.totalSections} total)
                </span>
              </div>
            </div>
            {canUpdateOnboarding && (
              <Button
                variant="outline"
                size="sm"
                className="cws-stage-btn"
                onClick={handleRunValidation}
                disabled={validating}
              >
                <FaSyncAlt className={validating ? "fa-spin" : ""} size={11} />
                {validating ? "Checking..." : "Run Check"}
              </Button>
            )}
          </div>

          {/* Stage 2: Sign-Off & Activation */}
          <div className="cws-stage-card">
            <div className="cws-stage-info">
              <div className="cws-stage-step">Stage 2 · Sign-Off</div>
              <div className="cws-stage-title">Complete &amp; Activate</div>
              <div className="small text-muted" style={{ fontSize: "11.5px" }}>
                {isOnboardingCompleted && isEmpActive
                  ? `Activated${candidate.completedDate ? ` · ${formatDate(candidate.completedDate)}` : ""}`
                  : canProceedToCompleteAndActivate
                    ? "Ready to finalize & activate"
                    : stage2BlockReason}
              </div>
            </div>
            {isOnboardingCompleted && isEmpActive ? (
              <span className="cws-status-pill is-success">
                <FaCheckCircle size={12} /> Completed &amp; Active
              </span>
            ) : (
              canCompleteOnboarding && (
                <Button
                  variant="primary"
                  size="sm"
                  className="cws-stage-btn"
                  onClick={handleCompleteAndActivate}
                  disabled={activating || !canProceedToCompleteAndActivate}
                  title={
                    !canProceedToCompleteAndActivate
                      ? stage2BlockReason
                      : "Mark onboarding complete and activate employee"
                  }
                >
                  <FaPlay size={10} />
                  {activating ? "Activating..." : "Complete & Activate"}
                </Button>
              )
            )}
          </div>

          {/* Stage 3: System Login Access */}
          <div className="cws-stage-card">
            <div className="cws-stage-info">
              <div className="cws-stage-step">Stage 3 · Access</div>
              <div className="cws-stage-title">System Login Access</div>
              <div className="small text-muted" style={{ fontSize: "11.5px" }}>
                {hasLogin
                  ? `Role: ${assignedRole?.roleName || "Assigned"}`
                  : isOnboardingCompleted && isEmpActive
                    ? "Ready to issue credentials"
                    : "Complete & activate employee first"}
              </div>
            </div>
            {hasLogin ? (
              <span className="cws-status-pill is-success">
                <FaCheckCircle size={12} /> Login Active
              </span>
            ) : (
              canProvisionAccount && (
                <Button
                  variant="outline"
                  size="sm"
                  className="cws-stage-btn"
                  onClick={handleOpenProvisionModal}
                  disabled={!isOnboardingCompleted || !isEmpActive}
                  title={
                    !isOnboardingCompleted || !isEmpActive
                      ? "Complete & activate employee first"
                      : "Create login credentials for this employee"
                  }
                >
                  <FaKey size={11} /> Provision Login
                </Button>
              )
            )}
          </div>
        </div>

        {/* Onboarding Complete & Login Active Confirmation Banner */}
        {hasLogin && (
          <div className="cws-complete-banner">
            <div className="d-flex align-items-center gap-2 min-w-0">
              <FaCheckCircle className="text-success flex-shrink-0" size={16} />
              <div className="min-w-0">
                <div className="fw-bold small text-dark">
                  Onboarding Complete &amp; Login Active
                </div>
                <div className="extra-small text-muted">
                  {fullName} is activated with {assignedRole?.roleName || "assigned"} portal access.
                </div>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="cws-stage-btn"
              onClick={() => navigate("/people")}
            >
              View in Staff Directory &rarr;
            </Button>
          </div>
        )}

        {/* Inline 422 / Missing Requirements Banner */}
        {activationErrors.length > 0 && (
          <Alert
            variant="warning"
            dismissible
            onClose={() => setActivationErrors([])}
            className="rounded-3 border mb-3"
          >
            <div className="d-flex align-items-start gap-2">
              <FaExclamationTriangle className="mt-1 flex-shrink-0 text-warning" />
              <div className="flex-grow-1">
                <div className="fw-bold small mb-1">
                  Cannot complete onboarding — missing required details:
                </div>
                <ul className="mb-2 ps-3 small">
                  {activationErrors.map((errMsg, idx) => (
                    <li key={idx}>{errMsg}</li>
                  ))}
                </ul>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab("compliance")}
                  >
                    Inspect Documents &amp; Compliance
                  </Button>
                  {canUpdateOnboarding && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}`
                        )
                      }
                    >
                      Fix in 9-Step Form
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Alert>
        )}

        {/* ── 3. Clean 3-Tab Switcher ── */}
        <div className="cws-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={`cws-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <FaUser size={12} /> Profile Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "compliance"}
            className={`cws-tab-btn ${activeTab === "compliance" ? "active" : ""}`}
            onClick={() => setActiveTab("compliance")}
          >
            <FaShieldAlt size={12} /> Documents &amp; Compliance
            <span className="cws-tab-count">
              {validation.validCount}/{validation.totalSections}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            className={`cws-tab-btn ${activeTab === "checklist" ? "active" : ""}`}
            onClick={() => setActiveTab("checklist")}
          >
            <FaUserCheck size={12} /> HR Verification Checklist
            <span className="cws-tab-count">
              {checklistCompletedCount}/{checklist.length}
            </span>
          </button>
        </div>

        {/* ── TAB 1: PROFILE OVERVIEW (8 Read-Only Summary Cards) ── */}
        {activeTab === "overview" && (
          <div className="cws-overview-grid">
            {/* 1. Personal Information */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaUser /></span>
                <h3 className="cws-domain-title">Personal Information</h3>
              </div>
              <div className="cws-kv-grid">
                <KVItem label="Full Name" value={fullName} />
                <KVItem label="Personal Email" value={personal.email || emp.email} />
                <KVItem label="Mobile Number" value={personal.mobileNo || emp.mobileNo} />
                <KVItem label="Date of Birth" value={formatDate(personal.dob || emp.dob)} />
                <KVItem label="Gender" value={personal.gender || emp.gender} />
                <KVItem label="Marital Status" value={personal.marriageStatus || emp.marriageStatus} />
                <KVItem label="Blood Group" value={personal.bloodGroup || emp.bloodGroup} />
              </div>
            </div>

            {/* 2. Residential Address */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaHome /></span>
                <h3 className="cws-domain-title">Residential Address</h3>
              </div>
              {addresses.length === 0 ? (
                <div className="cws-kv-grid">
                  <KVItem label="Primary Address" value={null} full />
                </div>
              ) : (
                addresses.map((addr, idx) => (
                  <div key={addr._id || idx} className="cws-sub-item">
                    <div className="cws-kv-grid">
                      <KVItem label="Type" value={addr.addressType || "Permanent"} />
                      <KVItem label="Pincode" value={addr.pincode || addr.postalCode} />
                      <KVItem
                        label="Street / Line 1"
                        value={[addr.address1 || addr.addressLine1, addr.address2 || addr.addressLine2].filter(Boolean).join(", ")}
                        full
                      />
                      <KVItem label="City" value={addr.city} />
                      <KVItem label="State & Country" value={[addr.state, addr.country].filter(Boolean).join(", ")} />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 3. Family & Emergency */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaUsers /></span>
                <h3 className="cws-domain-title">Family &amp; Emergency Contact</h3>
              </div>
              <div className="cws-kv-grid mb-2">
                <KVItem label="Emergency Contact" value={emergencyContact.name} />
                <KVItem label="Relationship" value={emergencyContact.relationship} />
                <KVItem label="Emergency Phone" value={emergencyContact.phone || emergencyContact.mobileNo} />
              </div>
              {familyMembers.length > 0 && (
                <div className="mt-2 pt-2 border-top">
                  <div className="cws-kv-label mb-1">Family Members ({familyMembers.length})</div>
                  {familyMembers.map((fm, idx) => (
                    <div key={fm._id || idx} className="cws-sub-item d-flex justify-content-between align-items-center">
                      <div>
                        <span className="fw-semibold small text-dark">{fm.name}</span>
                        <span className="text-muted extra-small ms-2">({fm.relationship || "Family"})</span>
                      </div>
                      <span className="extra-small text-muted">{fm.phone || fm.occupation || "—"}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Education History */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaGraduationCap /></span>
                <h3 className="cws-domain-title">Education History</h3>
              </div>
              {!education ? (
                <div className="cws-kv-grid">
                  <KVItem label="Qualifications" value={null} full />
                </div>
              ) : (
                <div className="cws-kv-grid">
                  <KVItem label="Highest Qualification" value={education.highestQualification} />
                  <KVItem
                    label="SSLC (10th)"
                    value={
                      education.sslcSchoolName
                        ? `${education.sslcSchoolName}${education.sslcYearOfPassing ? ` (${education.sslcYearOfPassing})` : ""}${education.sslcPercentage ? ` · ${education.sslcPercentage}%` : ""}`
                        : null
                    }
                  />
                  <KVItem
                    label="HSC (12th)"
                    value={
                      education.hscSchoolName
                        ? `${education.hscSchoolName}${education.hscYearOfPassing ? ` (${education.hscYearOfPassing})` : ""}${education.hscPercentage ? ` · ${education.hscPercentage}%` : ""}`
                        : null
                    }
                  />
                  <KVItem
                    label="UG Degree"
                    value={
                      education.ugInstituteName || education.ugDegree
                        ? `${[education.ugDegree, education.ugDepartmentCourse].filter(Boolean).join(" - ")}${education.ugInstituteName ? ` · ${education.ugInstituteName}` : ""}${education.ugYearOfPassing ? ` (${education.ugYearOfPassing})` : ""}`
                        : null
                    }
                  />
                  {(education.pgInstituteName || education.pgDegree) && (
                    <KVItem
                      label="PG Degree"
                      value={`${[education.pgDegree, education.pgDepartmentCourse].filter(Boolean).join(" - ")}${education.pgInstituteName ? ` · ${education.pgInstituteName}` : ""}`}
                    />
                  )}
                  {(education.diplomainstitution || education.itiinstituteName) && (
                    <KVItem
                      label="Diploma / ITI"
                      value={education.diplomainstitution || education.itiinstituteName}
                    />
                  )}
                </div>
              )}
            </div>

            {/* 5. Work Experience */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaBriefcase /></span>
                <h3 className="cws-domain-title">Work Experience</h3>
              </div>
              {isFresher && experienceList.length === 0 ? (
                <div className="d-flex align-items-center gap-2">
                  <span className="cws-status-pill is-info">Fresher (No Prior Experience)</span>
                </div>
              ) : experienceList.length === 0 ? (
                <div className="cws-kv-grid">
                  <KVItem label="Prior Experience" value={null} full />
                </div>
              ) : (
                experienceList.map((exp, idx) => (
                  <div key={exp._id || idx} className="cws-sub-item">
                    <div className="cws-kv-grid">
                      <KVItem label="Company" value={exp.companyName} />
                      <KVItem label="Designation" value={exp.designation} />
                      <KVItem
                        label="Tenure"
                        value={`${formatDate(exp.startDate) || "—"} to ${exp.isCurrentJob ? "Present" : formatDate(exp.endDate) || "—"}`}
                      />
                      <KVItem label="Experience" value={exp.experience || exp.employmentStatus} />
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 6. Company & Role */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaBuilding /></span>
                <h3 className="cws-domain-title">Company &amp; Role</h3>
              </div>
              <div className="cws-kv-grid">
                <KVItem label="Assigned Branch" value={branchLabel} />
                <KVItem label="Employee Code" value={employeeCode} />
                <KVItem label="Department" value={department} />
                <KVItem label="Designation" value={designation} />
                <KVItem label="Joining Date" value={formatDate(companyRole.joiningDate || emp.joiningDate || candidate.targetJoiningDate)} />
                <KVItem label="Assigned Role" value={assignedRole?.roleName} />
                <KVItem
                  label="Reporting Manager"
                  value={
                    companyRole.reportingManager?.firstName || emp.reportingManager?.firstName
                      ? `${companyRole.reportingManager?.firstName || emp.reportingManager?.firstName} ${companyRole.reportingManager?.lastName || emp.reportingManager?.lastName || ""}`.trim()
                      : null
                  }
                />
              </div>
            </div>

            {/* 7. Salary Structure */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaMoneyBillWave /></span>
                <h3 className="cws-domain-title">Salary Structure</h3>
              </div>
              <div className="cws-kv-grid">
                <KVItem label="Employment Type" value={comp.employmentType} />
                <KVItem label="Compensation Type" value={isUnpaid ? "UNPAID" : comp.compensationType} />
                <KVItem
                  label={comp.compensationType === "STIPEND" ? "Stipend" : comp.compensationType === "CONTRACT_PAYMENT" ? "Contract Rate" : "Annual CTC"}
                  value={
                    isUnpaid
                      ? "Unpaid"
                      : formatCurrency(
                          comp.annualCtc || comp.stipendAmount || comp.contractRate || comp.compensationAmount,
                          comp.currency || "INR"
                        )
                  }
                />
                <KVItem
                  label="Monthly Gross"
                  value={isUnpaid ? "N/A" : formatCurrency(comp.monthlyGross, comp.currency || "INR")}
                />
                <KVItem label="Pay Frequency" value={comp.paymentFrequency} />
                <KVItem label="Payment Method" value={comp.paymentMethod} />
              </div>
            </div>

            {/* 8. Bank & Statutory */}
            <div className="cws-domain-card">
              <div className="cws-domain-header">
                <span className="cws-domain-icon"><FaUniversity /></span>
                <h3 className="cws-domain-title">Bank &amp; Statutory Details</h3>
              </div>
              <div className="cws-kv-grid">
                <KVItem label="Bank Name" value={isUnpaid && !bankDetails.bankName ? "Not required (Unpaid)" : bankDetails.bankName} />
                <KVItem label="Account Number" value={maskAccount(bankDetails.accountNumber)} />
                <KVItem label="IFSC Code" value={bankDetails.ifscCode || bankDetails.ifsc} />
                <KVItem label="Bank Branch" value={bankDetails.branchName} />
                <KVItem label="PAN Number" value={statutory.panNo} />
                <KVItem label="Aadhaar Number" value={maskAccount(statutory.aadhaarNo)} />
                <KVItem label="PF UAN" value={statutory.pfUan} />
                <KVItem label="ESI Number" value={statutory.esiNo} />
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 2: DOCUMENTS & COMPLIANCE ── */}
        {activeTab === "compliance" && (
          <div>
            {/* Top: Live 9-Section Validation Matrix */}
            <div className="cws-section-card">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: "15px" }}>
                    9-Section Validation Matrix
                  </h5>
                  <span className="extra-small text-muted">
                    {validation.mandatoryValidCount}/{validation.mandatoryTotalCount} mandatory sections passed · {validation.validCount}/{validation.totalSections} total valid
                  </span>
                </div>
                {canUpdateOnboarding && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="cws-stage-btn"
                    onClick={handleRunValidation}
                    disabled={validating}
                  >
                    <FaSyncAlt className={validating ? "fa-spin" : ""} size={11} />
                    {validating ? "Scanning..." : "Run Check"}
                  </Button>
                )}
              </div>

              <div className="cws-validation-grid">
                {validation.sections.map((sec) => {
                  const isMandatory = sec.requirementLevel !== "OPTIONAL";
                  const cardStateClass = sec.valid
                    ? "is-valid"
                    : isMandatory
                      ? "is-incomplete"
                      : "is-optional-incomplete";
                  return (
                    <div
                      key={sec.key}
                      className={`cws-val-item ${cardStateClass}`}
                    >
                      <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                        <span className="fw-bold small text-dark">{sec.label}</span>
                        <div className="d-flex align-items-center gap-1">
                          <span
                            className={`cws-req-badge ${isMandatory ? "is-mandatory" : "is-optional"}`}
                          >
                            {isMandatory ? "Mandatory" : "Optional"}
                          </span>
                          <span
                            className={`cws-status-pill ${
                              sec.valid ? "is-success" : isMandatory ? "is-warning" : "is-neutral"
                            }`}
                            style={{ padding: "2px 8px", fontSize: "11px" }}
                          >
                            {sec.valid ? "Valid" : "Incomplete"}
                          </span>
                        </div>
                      </div>
                      {!sec.valid && Array.isArray(sec.missingFields) && sec.missingFields.length > 0 && (
                        <ul className="cws-val-missing">
                          {sec.missingFields.map((mf, i) => (
                            <li key={i}>{mf}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom: Uploaded Documents */}
            <div className="cws-section-card">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: "15px" }}>
                    Uploaded Documents
                  </h5>
                  <span className="extra-small text-muted">
                    {allDocuments.length} file{allDocuments.length !== 1 ? "s" : ""} attached to candidate profile
                  </span>
                </div>
              </div>

              {allDocuments.length === 0 ? (
                <div className="text-center py-4 bg-light rounded-3 border">
                  <FaFileAlt size={24} className="text-muted mb-2 opacity-50" />
                  <div className="small fw-semibold text-dark">No documents uploaded yet</div>
                  <div className="extra-small text-muted">
                    Upload certificates, ID proofs, or bank passbook inside Edit 9-Step Profile.
                  </div>
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {allDocuments.map((doc) => (
                    <div key={doc.id} className="cws-doc-row">
                      <div className="d-flex align-items-center gap-3 min-w-0">
                        <span className="cws-domain-icon"><FaFileAlt /></span>
                        <div className="min-w-0">
                          <div className="fw-semibold small text-dark text-truncate">{doc.label}</div>
                          <div className="extra-small text-muted text-truncate">{doc.fileName}</div>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <Badge
                          bg={
                            doc.status === "VERIFIED"
                              ? "success"
                              : doc.status === "REJECTED"
                                ? "danger"
                                : "secondary"
                          }
                          className="rounded-pill px-2 py-1"
                          style={{ fontSize: "10.5px" }}
                        >
                          {doc.status}
                        </Badge>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                          style={{ height: "30px", fontSize: "12px" }}
                        >
                          <FaExternalLinkAlt size={10} /> Preview
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 3: HR VERIFICATION CHECKLIST ── */}
        {activeTab === "checklist" && (
          <div className="cws-section-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: "15px" }}>
                  HR Verification Checklist
                </h5>
                <span className="extra-small text-muted">
                  Track internal HR sign-offs and custom verification items ({checklistCompletedCount} of {checklist.length} completed)
                </span>
              </div>
              <span className={`cws-status-pill ${checklist.length > 0 && checklistCompletedCount === checklist.length ? "is-success" : "is-neutral"}`}>
                {checklistCompletedCount}/{checklist.length} Verified
              </span>
            </div>

            <div className="d-flex flex-column gap-2 mb-3">
              {checklist.map((item) => {
                const isBusy = checklistBusyKey === item.key;
                const checkboxId = `cws-chk-${item.key}`;
                return (
                  <div
                    key={item.key}
                    className={`cws-checklist-row ${item.completed ? "is-done" : ""}`}
                  >
                    <div className="d-flex align-items-start gap-3 min-w-0">
                      <Form.Check
                        type="checkbox"
                        id={checkboxId}
                        checked={Boolean(item.completed)}
                        disabled={!canUpdateOnboarding || Boolean(checklistBusyKey)}
                        onChange={() => handleToggleChecklistItem(item)}
                        className="mt-1"
                      />
                      <div className="min-w-0">
                        <label htmlFor={checkboxId} className="cws-checklist-label mb-0">
                          {item.label}
                        </label>
                        <div className="cws-checklist-meta">
                          {item.isCustom ? "Custom item" : "Core HR check"}
                          {item.completed && item.completedAt && (
                            <> · Verified {formatDate(item.completedAt)}</>
                          )}
                        </div>
                      </div>
                    </div>

                    {item.isCustom && canUpdateOnboarding && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleRemoveChecklistItem(item)}
                        title="Remove custom verification item"
                        className="text-danger p-1"
                      >
                        <FaTrash size={12} />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Inline Add Custom Verification Item */}
            {canUpdateOnboarding && (
              <Form onSubmit={handleAddChecklistItem} className="pt-2 border-top">
                <InputGroup size="sm">
                  <Form.Control
                    type="text"
                    placeholder="Add custom verification item..."
                    value={customChecklistLabel}
                    onChange={(e) => setCustomChecklistLabel(e.target.value)}
                    disabled={addingChecklistItem}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={addingChecklistItem || !customChecklistLabel.trim()}
                    className="cws-stage-btn"
                  >
                    <FaPlus size={11} /> {addingChecklistItem ? "Adding..." : "Add"}
                  </Button>
                </InputGroup>
              </Form>
            )}
          </div>
        )}
      </div>

      {/* ── Provision Login Modal ── */}
      <Modal
        show={showProvisionModal}
        onHide={() => setShowProvisionModal(false)}
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2">
            <FaKey className="text-success" /> Provision Login Account
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleProvisionSubmit}>
          <Modal.Body className="p-4">
            <Card className="bg-light border-0 mb-3 p-3 rounded-3">
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <h6 className="fw-bold mb-0 text-dark">{fullName}</h6>
                  <span className="extra-small text-muted">{email}</span>
                </div>
                <span className="cws-code-pill">{employeeCode}</span>
              </div>
            </Card>

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Assign Role *</Form.Label>
              <Form.Select
                value={provisionForm.roleId}
                onChange={(e) => setProvisionForm((p) => ({ ...p, roleId: e.target.value }))}
                required
              >
                <option value="">-- Select Role --</option>
                {assignableRoles.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.roleName}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Temporary Password *</Form.Label>
              <InputGroup>
                <Form.Control
                  type={provisionForm.showPass ? "text" : "password"}
                  value={provisionForm.password}
                  onChange={(e) => setProvisionForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Min 6 characters"
                  minLength={6}
                  required
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setProvisionForm((p) => ({ ...p, showPass: !p.showPass }))}
                >
                  {provisionForm.showPass ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
            </Form.Group>

            <Form.Check
              type="checkbox"
              id="cws-provision-active"
              label="Enable login access immediately"
              checked={provisionForm.isActive}
              onChange={(e) => setProvisionForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="small fw-semibold"
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline" size="sm" onClick={() => setShowProvisionModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={provisioning}>
              {provisioning ? "Provisioning..." : "Provision Login"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </PageShell>
  );
}

export default CandidateWorkspacePage;
