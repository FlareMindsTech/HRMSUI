import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  Alert,
  Badge,
  Card,
  Dropdown,
  Form,
  InputGroup,
  Table,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  LuArrowLeft,
  LuArrowRight,
  LuTriangleAlert,
  LuBriefcase,
  LuBuilding2,
  LuCalendar,
  LuCheck,
  LuCircleCheck,
  LuCopy,
  LuPencil,
  LuExternalLink,
  LuEye,
  LuEyeOff,
  LuFileText,
  LuHouse,
  LuKey,
  LuBanknote,
  LuLandmark,
  LuLock,
  LuMail,
  LuMinus,
  LuEllipsis,
  LuPlus,
  LuRefreshCw,
  LuShuffle,
  LuTrash2,
  LuUpload,
  LuUser,
  LuUsers,
} from "react-icons/lu";
import PageShell from "../../Components/Common/PageShell";
import Button from "../../Components/Common/Button";
import { toast } from "../../Components/Common/StateToast";
import {
  resolveOnboardingStage,
  getAvatarTint,
  toTitleCase,
} from "../../utils/onboardingStage";
import {
  WORK_TYPE_OPTIONS,
  deriveWorkTypeFromMember,
} from "../../utils/attendanceWorkType";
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
  fetchOnboardingPolicy,
  uploadSystemDocument,
  verifyOnboardingDocument,
  rejectOnboardingDocument,
  resolveBackendFileUrl,
} from "../../Api/Hr/hr";
import { fetchSetupChecklist } from "../../services/organizationService";
import { provisionUserAccount } from "../../services/rbacService";
import { generateTemporaryPassword, isValidPassword } from "../../utils/passwordPolicy";
import { openSecureDocument, fetchSecureDocumentBlobUrl } from "../../utils/secureDocument";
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

const formatVerifierName = (completedBy) => {
  if (!completedBy) return "HR";
  if (typeof completedBy === "object") {
    return completedBy.name || completedBy.email || "HR";
  }
  return String(completedBy);
};

const SECTION_KEY_TO_WIZARD_TAB = {
  personal: "personal",
  companyRole: "professional",
  professional: "professional",
  salary: "compensation",
  compensation: "compensation",
  bankStatutory: "documents",
  documents: "documents",
  address: "address",
  family: "family",
  education: "education",
  experience: "experience",
};

const mapSectionToWizardTab = (key) =>
  SECTION_KEY_TO_WIZARD_TAB[String(key || "").trim()] || "personal";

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
  const [coreSetupState, setCoreSetupState] = useState({
    loaded: false,
    coreReady: true,
    requiredCompletedCount: 4,
    requiredTotalCount: 4,
    missingLabels: [],
    missingItems: [],
  });
  const [candidate, setCandidate] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get("tab");
      return ["overview", "compliance", "checklist"].includes(requested)
        ? requested
        : "overview";
    } catch {
      return "overview";
    }
  });

  // Stage actions state
  const [validating, setValidating] = useState(false);
  const [activating, setActivating] = useState(false);
  const [activationErrors, setActivationErrors] = useState([]);

  // Checklist & Document verification state
  const [customChecklistLabel, setCustomChecklistLabel] = useState("");
  const [checklistBusyKey, setChecklistBusyKey] = useState("");
  const [naModalItem, setNaModalItem] = useState(null);
  const [naReasonText, setNaReasonText] = useState("");
  const [naModalError, setNaModalError] = useState("");
  const [showUncheckAllConfirm, setShowUncheckAllConfirm] = useState(false);
  const [rejectDocTarget, setRejectDocTarget] = useState(null);
  const [rejectReasonText, setRejectReasonText] = useState("");
  const [docActionBusyId, setDocActionBusyId] = useState("");
  const quickDocUploadInputRef = useRef(null);

  // Provision login modal state
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    roleId: "",
    password: "",
    showPass: false,
    isActive: true,
  });
  const [provisioning, setProvisioning] = useState(false);
  const [uploadingProofType, setUploadingProofType] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewLoadError, setPreviewLoadError] = useState(false);
  const [previewTriedProxy, setPreviewTriedProxy] = useState(false);
  const [resolvedAvatarSrc, setResolvedAvatarSrc] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [avatarTriedProxy, setAvatarTriedProxy] = useState(false);
  const proofFileInputsRef = useRef({});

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
      const hasEmbeddedReqs =
        (Array.isArray(data?.policy?.documentRequirements) && data.policy.documentRequirements.length > 0) ||
        (Array.isArray(data?.documentRequirements) && data.documentRequirements.length > 0);
      if (!hasEmbeddedReqs) {
        const policyRes = await fetchOnboardingPolicy().catch(() => null);
        if (policyRes?.documentRequirements?.length) {
          data.documentRequirements = policyRes.documentRequirements;
          data.policy = {
            ...(data.policy || {}),
            ...(policyRes.policy || {}),
            documentRequirements: policyRes.documentRequirements,
          };
        }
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
    fetchSetupChecklist()
      .then((data) => {
        const modules = Array.isArray(data?.modules) ? data.modules : [];
        const reqModules = modules.filter((m) => m?.required !== false);
        const missing = reqModules.filter((m) => !m?.done);
        setCoreSetupState({
          loaded: true,
          coreReady:
            typeof data?.coreReady === "boolean"
              ? data.coreReady
              : missing.length === 0,
          requiredCompletedCount:
            typeof data?.requiredCompletedCount === "number"
              ? data.requiredCompletedCount
              : reqModules.filter((m) => m?.done).length,
          requiredTotalCount:
            typeof data?.requiredTotalCount === "number"
              ? data.requiredTotalCount
              : reqModules.length || 4,
          missingLabels: missing.map((m) => m.label),
          missingItems: missing.map((m) => ({ key: m.key || m.label, label: m.label, href: m.href || "" })),
        });
      })
      .catch(() => null);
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
    const raw = `${first} ${last}`.trim() || candidate?.name || "Candidate";
    return toTitleCase(raw);
  }, [profile.personal, emp, candidate?.name]);

  const avatarSrc = resolveBackendFileUrl(
    profile.personal?.avatarUrl ||
      profile.personal?.avatar ||
      profile.personal?.profilePhoto ||
      candidate?.employee?.profilePhoto ||
      candidate?.employee?.avatarUrl ||
      emp.avatarUrl ||
      emp.profilePicUrl ||
      emp.profilePic ||
      (Array.isArray(candidate?.documents)
        ? candidate.documents.find((d) =>
            ["PROFILE_PICTURE", "PROFILE_IMAGE", "AVATAR"].includes(
              String(d?.documentType || "").toUpperCase()
            )
          )?.fileUrl
        : "") ||
      ""
  );

  useEffect(() => {
    setResolvedAvatarSrc(avatarSrc);
    setAvatarFailed(false);
    setAvatarTriedProxy(false);
  }, [avatarSrc]);

  useEffect(() => {
    return () => {
      if (resolvedAvatarSrc && resolvedAvatarSrc.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(resolvedAvatarSrc);
        } catch {
          // ignore
        }
      }
    };
  }, [resolvedAvatarSrc]);

  const handleAvatarError = useCallback(async () => {
    if (
      !avatarTriedProxy &&
      /^https?:\/\/[^/]*(b-cdn\.net|storage\.bunnycdn\.com|cloudinary\.com)/i.test(String(avatarSrc))
    ) {
      setAvatarTriedProxy(true);
      try {
        const blobUrl = await fetchSecureDocumentBlobUrl(avatarSrc, { title: "Avatar" });
        if (blobUrl) {
          setResolvedAvatarSrc(blobUrl);
          return;
        }
      } catch {
        // fall through to avatarFailed
      }
    }
    setAvatarFailed(true);
  }, [avatarSrc, avatarTriedProxy]);

  useEffect(() => {
    let cancelled = false;
    let createdBlob = "";

    setPreviewLoadError(false);
    setPreviewTriedProxy(false);
    setPreviewLoading(false);
    setPreviewBlobUrl((prev) => {
      if (prev && prev.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(prev);
        } catch {
          // ignore
        }
      }
      return "";
    });

    if (!previewDoc) return undefined;

    const directUrl = resolveBackendFileUrl(
      previewDoc.url || previewDoc.fileUrl || previewDoc.path
    );

    if (directUrl && !directUrl.startsWith("blob:") && !directUrl.startsWith("data:")) {
      setPreviewLoading(true);
      setPreviewTriedProxy(true);
      (async () => {
        let blobUrl = "";
        try {
          blobUrl = await fetchSecureDocumentBlobUrl(
            previewDoc.url || previewDoc.fileUrl || previewDoc.path,
            { title: previewDoc.fileName || previewDoc.label || "Document" }
          );
        } catch {
          blobUrl = "";
        }
        if (cancelled) {
          if (blobUrl) {
            try {
              URL.revokeObjectURL(blobUrl);
            } catch {
              // ignore
            }
          }
          return;
        }
        if (blobUrl) {
          createdBlob = blobUrl;
          setPreviewBlobUrl(blobUrl);
        } else {
          setPreviewLoadError(true);
        }
        setPreviewLoading(false);
      })();
    }

    return () => {
      cancelled = true;
      if (createdBlob && createdBlob.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(createdBlob);
        } catch {
          // ignore
        }
      }
    };
  }, [previewDoc]);

  const handlePreviewImageError = useCallback(async () => {
    if (!previewDoc) return;
    const rawTarget = previewDoc.url || previewDoc.fileUrl || previewDoc.path;
    const directUrl = resolveBackendFileUrl(rawTarget);
    if (!previewTriedProxy && directUrl && !directUrl.startsWith("blob:") && !directUrl.startsWith("data:")) {
      setPreviewTriedProxy(true);
      setPreviewLoading(true);
      try {
        const blobUrl = await fetchSecureDocumentBlobUrl(rawTarget, {
          title: previewDoc.fileName || previewDoc.label || "Document",
        });
        setPreviewLoading(false);
        if (blobUrl) {
          setPreviewBlobUrl(blobUrl);
          return;
        }
      } catch {
        setPreviewLoading(false);
      }
    }
    setPreviewLoadError(true);
  }, [previewDoc, previewTriedProxy]);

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
  const isFastTrack = Boolean(candidate?.isFastTrack || emp?.isFastTrack);
  const isProfileDetailsPending = Boolean(
    candidate?.profileDetailsPending ?? emp?.profileDetailsPending
  );

  const hasLogin = Boolean(
    candidate?.hasLogin ?? linkedAccount.hasLogin ?? emp.hasLoginAccess
  );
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

  const isChecklistItemReq = (item) =>
    Boolean(item?.isCustom || item?.required !== false);
  const requiredChecklistItems = checklist.filter(isChecklistItemReq);
  const optionalChecklistItems = checklist.filter((i) => !isChecklistItemReq(i));

  const requireChecklistGate =
    candidate?.policy?.requireHrChecklistBeforeComplete ??
    validation.policy?.requireHrChecklistBeforeComplete ??
    validation.checklistStatus?.required ??
    true;
  const checklistPendingCount = requiredChecklistItems.filter(
    (i) => !i.completed && !i.notApplicable
  ).length;
  const checklistReady = !requireChecklistGate || checklistPendingCount === 0;
  const canProceedToCompleteAndActivate = Boolean(
    validation.mandatorySectionsPassed &&
      checklistReady &&
      (!coreSetupState.loaded || coreSetupState.coreReady)
  );
  const stage2BlockReason =
    coreSetupState.loaded && !coreSetupState.coreReady
      ? `Finish core setup first (${coreSetupState.requiredCompletedCount}/${coreSetupState.requiredTotalCount} done${
          coreSetupState.missingLabels.length > 0
            ? `: missing ${coreSetupState.missingLabels.join(", ")}`
            : ""
        }).`
      : !validation.mandatorySectionsPassed
        ? `Complete required profile sections (${validation.mandatoryValidCount}/${validation.mandatoryTotalCount} passed)`
        : !checklistReady
          ? `Verify ${checklistPendingCount} pending required HR check(s) in Verification`
          : "";

  const allDocuments = useMemo(() => {
    const items = [];
    const seenUrls = new Set();

    const pushDoc = (
      label,
      fileName,
      rawUrl,
      status = "UPLOADED",
      docId = null,
      documentType = "",
      mimeType = "",
      uploadedAt = null,
      isSystemDoc = false,
      rejectionReason = ""
    ) => {
      const resolved = resolveBackendFileUrl(rawUrl);
      if (!resolved || seenUrls.has(resolved)) return;
      seenUrls.add(resolved);
      items.push({
        id: docId || resolved,
        systemDocId: isSystemDoc ? docId : null,
        isSystemDoc: Boolean(isSystemDoc && docId),
        label: label || "Document",
        fileName: fileName || label || "Attachment",
        url: resolved,
        status,
        uploadedAt: uploadedAt || null,
        rejectionReason: rejectionReason || "",
        documentType: String(documentType || label || "").toUpperCase().trim(),
        mimeType: mimeType || "",
      });
    };

    (Array.isArray(candidate?.documents) ? candidate.documents : []).forEach((d) => {
      pushDoc(
        d.title || d.documentType,
        d.originalFileName,
        d.fileUrl || d.url || d.path,
        d.verificationStatus || "PENDING_VERIFICATION",
        d._id,
        d.documentType,
        d.mimeType,
        d.uploadedAt || d.createdAt,
        Boolean(d._id && d.entityId),
        d.rejectionReason
      );
    });

    (Array.isArray(profile.documents) ? profile.documents : []).forEach((d) => {
      pushDoc(
        d.title || d.documentType,
        d.originalFileName,
        d.fileUrl || d.url || d.path,
        d.verificationStatus || "PENDING_VERIFICATION",
        d._id,
        d.documentType,
        d.mimeType,
        d.uploadedAt || d.createdAt,
        Boolean(d._id && d.entityId),
        d.rejectionReason
      );
    });

    const legacyAtts =
      candidate?.legacyDocument?.attachments || profile.legacyDocument?.attachments || [];
    legacyAtts.forEach((a) => {
      pushDoc(a.title || a.documentType, a.fileName || a.title, a.fileUrl, a.verificationStatus || "PENDING_VERIFICATION", a._id, a.documentType || a.title, "", a.uploadedAt);
    });

    const edu = profile.education || {};
    pushDoc("SSLC Marksheet", "SSLC Document", edu.sslcDocumentUrl || edu.sslcDoc || edu.sslcCertificate, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("HSC Marksheet", "HSC Document", edu.hscDocumentUrl || edu.hscDoc || edu.hscCertificate, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("ITI Certificate", "ITI Document", edu.itiDocumentUrl, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("Diploma Certificate", "Diploma Document", edu.diplomaDocumentUrl, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("UG Certificate", "UG Document", edu.ugDocumentUrl || edu.ugDoc || edu.ugCertificate, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("PG Certificate", "PG Document", edu.pgDocumentUrl || edu.pgDoc || edu.pgCertificate, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");
    pushDoc("PhD Certificate", "PhD Document", edu.phdDocumentUrl || edu.phdDoc || edu.phdCertificate, "PENDING_VERIFICATION", null, "EDUCATION_CERTIFICATE");

    const bank = profile.bankStatutory?.bankDetails || emp.bankDetails || {};
    pushDoc("Bank Passbook / Proof", bank.passbookFileName || "Bank Passbook", bank.passbookUrl, "PENDING_VERIFICATION", null, "BANK_PASSBOOK");

    const cc = profile.currentCompany || {};
    pushDoc(cc.documentType || "Employment Document", "Employment Document", cc.documentUrl, "PENDING_VERIFICATION", null, cc.documentType || "OFFER_LETTER");

    return items;
  }, [candidate?.documents, candidate?.legacyDocument, profile, emp.bankDetails]);

  const configuredProofRequirements = useMemo(() => {
    const raw =
      validation.policy?.documentRequirements ||
      candidate?.policy?.documentRequirements ||
      candidate?.documentRequirements ||
      [];
    return Array.isArray(raw) ? raw.filter((r) => r && r.isActive !== false) : [];
  }, [validation.policy?.documentRequirements, candidate?.policy?.documentRequirements, candidate?.documentRequirements]);

  const matchProofDocument = useCallback((reqDoc) => {
    const reqType = String(reqDoc?.documentType || "").toUpperCase().trim();
    const reqTitleSlug = String(reqDoc?.title || "").toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    const aliasGroups = [
      ["BANK_PROOF", "BANK_PASSBOOK", "PASSBOOK", "CANCELLED_CHEQUE", "BANK_STATEMENT", "BANK_DETAILS"],
      ["GOVERNMENT_ID", "AADHAAR", "AADHAAR_CARD", "PASSPORT", "DRIVING_LICENSE", "VOTER_ID", "ID_PROOF"],
      ["PAN_CARD", "PAN", "PAN_PROOF"],
      ["OFFER_LETTER", "SIGNED_OFFER_LETTER", "APPOINTMENT_LETTER", "EMPLOYMENT_AGREEMENT"],
      ["EDUCATION_CERTIFICATE", "DEGREE_CERTIFICATE", "MARKSHEET", "SSLC", "HSC", "UG", "PG"],
      ["EXPERIENCE_LETTER", "RELIEVING_LETTER", "PAYSLIP", "PREVIOUS_EMPLOYMENT"],
    ];
    const matched = allDocuments.filter((doc) => {
      const docType = String(doc.documentType || doc.label || "").toUpperCase().trim();
      if (!docType) return false;
      if (docType === reqType) return true;
      if (reqTitleSlug && (docType === reqTitleSlug || docType.includes(reqType) || reqType.includes(docType))) {
        return true;
      }
      return aliasGroups.some((grp) => grp.includes(reqType) && grp.includes(docType));
    });
    return (
      matched.find((d) => d.status === "VERIFIED") ||
      matched.find((d) => d.status !== "REJECTED") ||
      matched[0] ||
      null
    );
  }, [allDocuments]);

  const targetBackendId = candidate?._id || candidate?.userId || emp._id || id;
  const editQueryId = candidate?._id || emp._id || id;

  const refreshGlobalCaches = useCallback(() => {
    dispatch(fetchPipeline({ limit: 100, force: true })).catch(() => null);
    dispatch(fetchDirectory({ force: true })).catch(() => null);
  }, [dispatch]);

  const handleProofFileUpload = async (reqDoc, file) => {
    if (!file || !reqDoc) return;
    const docKey = String(reqDoc.documentType || "").toUpperCase().trim();
    const targetEmpId = emp?._id || candidate?.userId || candidate?.employeeId?._id || candidate?.employeeId || targetBackendId;
    setUploadingProofType(docKey);
    try {
      await uploadSystemDocument({
        file,
        employeeId: targetEmpId,
        entityId: candidate?._id || targetEmpId,
        module: "ONBOARDING",
        entityType: "Onboarding",
        documentType: docKey,
        title: reqDoc.title || docKey,
      });
      toast.success("Proof uploaded", `${reqDoc.title || docKey} uploaded successfully.`);
      await validateOnboarding(targetBackendId).catch(() => null);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Upload failed", err?.message || "Could not upload proof file.");
    } finally {
      setUploadingProofType("");
    }
  };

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
      const structuredMissing = Array.isArray(err?.missing) ? err.missing : [];
      const missing = structuredMissing.length > 0
        ? structuredMissing
        : Array.isArray(err?.missingRequirements) && err.missingRequirements.length > 0
          ? err.missingRequirements
          : [err?.message || "Mandatory onboarding fields must be completed before activation."];
      setActivationErrors(missing);
      toast.error("Activation blocked", err?.message || "Please review missing requirements.");
    } finally {
      setActivating(false);
    }
  };

  // ── Stage 3: Provision Login Account ──
  const [provisionModalError, setProvisionModalError] = useState("");
  const handleOpenProvisionModal = () => {
    const currentRoleId =
      assignedRole?._id ||
      (typeof assignedRole === "string" ? assignedRole : "") ||
      assignableRoles[0]?._id ||
      "";
    setProvisionModalError("");
    setProvisionForm({
      roleId: currentRoleId,
      password: "",
      showPass: false,
      isActive: true,
    });
    setShowProvisionModal(true);
  };

  const handleGenerateProvisionPassword = () => {
    const password = generateTemporaryPassword();
    setProvisionForm((prev) => ({ ...prev, password, showPass: true }));
  };

  const handleCopyProvisionPassword = async () => {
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
  };

  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    setProvisionModalError("");
    if (!provisionForm.roleId) {
      setProvisionModalError("Please assign a role before provisioning.");
      toast.warning("Role required", "Please assign a role before provisioning.");
      return;
    }
    const tempPassword = String(provisionForm.password || "").trim();
    if (!isValidPassword(tempPassword)) {
      const msg = "Temporary password must be at least 8 characters and include at least one letter and one number.";
      setProvisionModalError(msg);
      toast.warning("Invalid password", msg);
      return;
    }
    if (!isOnboardingCompleted || !isEmpActive) {
      setProvisionModalError("Complete and activate onboarding first.");
      toast.warning("Complete and activate onboarding first.", "Complete HR verification and activate the employee before provisioning login access.");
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
      const msg = err?.message || "Failed to provision login account.";
      setProvisionModalError(msg);
      toast.error("Provisioning failed", msg);
    } finally {
      setProvisioning(false);
    }
  };

  // ── HR Verification Checklist Handlers (Honest server-backed saves) ──
  const handleVerifyChecklistItem = async (item) => {
    const key = item?.key;
    if (!targetBackendId || !canUpdateOnboarding || !key || String(key).startsWith("custom_temp_")) return;
    setChecklistBusyKey(key);
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "verify",
        key,
        completed: true,
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      }
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Cannot verify item", err?.message || "Could not verify checklist item.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleUnverifyChecklistItem = async (item) => {
    const key = item?.key;
    if (!targetBackendId || !canUpdateOnboarding || !key || isEmpActive) return;
    setChecklistBusyKey(key);
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "unverify",
        key,
        completed: false,
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      }
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Undo failed", err?.message || "Could not reset checklist item.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleOpenNaModal = (item) => {
    setNaModalItem(item);
    setNaReasonText("");
    setNaModalError("");
  };

  const handleSubmitChecklistNA = async (e) => {
    e.preventDefault();
    if (!naModalItem?.key || !targetBackendId) return;
    const reason = naReasonText.trim();
    if (!reason) {
      setNaModalError("A reason is required when marking an item Not applicable.");
      return;
    }
    setChecklistBusyKey(naModalItem.key);
    setNaModalError("");
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "not_applicable",
        key: naModalItem.key,
        reason,
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      }
      setNaModalItem(null);
      setNaReasonText("");
      toast.success("Marked Not applicable", `${naModalItem.label} marked N/A.`);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      setNaModalError(err?.message || "Could not mark item Not applicable.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleVerifyAllReady = async () => {
    if (!targetBackendId || !canUpdateOnboarding || isEmpActive || checklist.length === 0) return;
    setChecklistBusyKey("__all__");
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "verify_all",
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      }
      const verifiedCount = Array.isArray(updatedList?.verifiedKeys) ? updatedList.verifiedKeys.length : 0;
      const skippedCount = Array.isArray(updatedList?.skippedItems) ? updatedList.skippedItems.length : 0;
      if (skippedCount > 0) {
        toast.info(
          "Verified ready items",
          `${verifiedCount} verified · ${skippedCount} skipped (missing required evidence).`
        );
      } else {
        toast.success("Verified ready items", "All ready verification items are now verified.");
      }
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Verify all failed", err?.message || "Could not verify checklist items.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleConfirmUncheckAll = async () => {
    if (!targetBackendId || !canUpdateOnboarding || isEmpActive) return;
    setChecklistBusyKey("__all__");
    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "uncheck_all",
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => (prev ? { ...prev, hrChecklist: updatedList } : prev));
      }
      setShowUncheckAllConfirm(false);
      toast.info("Checklist reset", "All checklist verifications have been removed.");
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Reset failed", err?.message || "Could not reset verification checklist.");
    } finally {
      setChecklistBusyKey("");
    }
  };

  const handleVerifyDocumentRow = async (doc) => {
    if (!doc?.systemDocId || !targetBackendId || !canUpdateOnboarding) return;
    setDocActionBusyId(doc.id);
    try {
      await verifyOnboardingDocument(targetBackendId, doc.systemDocId);
      toast.success("Document verified", `${doc.label} marked Verified.`);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Verification failed", err?.message || "Could not verify document.");
    } finally {
      setDocActionBusyId("");
    }
  };

  const handleSubmitRejectDocument = async (e) => {
    e.preventDefault();
    if (!rejectDocTarget?.systemDocId || !targetBackendId) return;
    const reason = rejectReasonText.trim();
    if (!reason) {
      toast.warning("Reason required", "Please provide a rejection reason.");
      return;
    }
    setDocActionBusyId(rejectDocTarget.id);
    try {
      await rejectOnboardingDocument(targetBackendId, rejectDocTarget.systemDocId, reason);
      toast.info("Document rejected", `${rejectDocTarget.label} marked Rejected.`);
      setRejectDocTarget(null);
      setRejectReasonText("");
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Rejection failed", err?.message || "Could not reject document.");
    } finally {
      setDocActionBusyId("");
    }
  };

  const handleQuickUploadDoc = async (file) => {
    if (!file) return;
    const targetEmpId = emp?._id || candidate?.userId || candidate?.employeeId?._id || candidate?.employeeId || targetBackendId;
    setUploadingProofType("__quick__");
    try {
      await uploadSystemDocument({
        file,
        employeeId: targetEmpId,
        entityId: candidate?._id || targetEmpId,
        module: "ONBOARDING",
        entityType: "Onboarding",
        documentType: "OTHER",
        title: file.name,
      });
      toast.success("Document uploaded", `${file.name} uploaded successfully.`);
      await loadWorkspace({ silent: true });
      refreshGlobalCaches();
    } catch (err) {
      toast.error("Upload failed", err?.message || "Could not upload document.");
    } finally {
      setUploadingProofType("");
    }
  };

  const handleAddChecklistItem = async (e) => {
    e.preventDefault();
    const clean = customChecklistLabel.trim();
    if (!clean || !targetBackendId || !canUpdateOnboarding) return;

    const tempKey = `custom_temp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const optimisticItem = {
      key: tempKey,
      label: clean,
      completed: false,
      completedBy: null,
      completedAt: null,
      isCustom: true,
    };

    setCustomChecklistLabel("");
    setCandidate((prev) => {
      if (!prev) return prev;
      const list = Array.isArray(prev.hrChecklist) ? prev.hrChecklist : [];
      return { ...prev, hrChecklist: [...list, optimisticItem] };
    });

    try {
      const updatedList = await updateOnboardingChecklist(targetBackendId, {
        action: "add",
        label: clean,
      });
      if (Array.isArray(updatedList)) {
        setCandidate((prev) => {
          if (!prev) return prev;
          const currentList = Array.isArray(prev.hrChecklist) ? prev.hrChecklist : [];
          const knownKeys = new Set(currentList.map((i) => i.key));
          const createdServerItem =
            updatedList.find((i) => !knownKeys.has(i.key) && i.label === clean) ||
            updatedList.find((i) => !knownKeys.has(i.key)) ||
            updatedList[updatedList.length - 1];
          if (!createdServerItem) return prev;
          return {
            ...prev,
            hrChecklist: currentList.map((entry) =>
              entry.key === tempKey ? createdServerItem : entry
            ),
          };
        });
      }
    } catch (err) {
      setCandidate((prev) => {
        if (!prev) return prev;
        const list = Array.isArray(prev.hrChecklist) ? prev.hrChecklist : [];
        return { ...prev, hrChecklist: list.filter((entry) => entry.key !== tempKey) };
      });
      setCustomChecklistLabel((curr) => (curr ? curr : clean));
      toast.error("Could not add item", err?.message || "Failed to add verification item.");
    }
  };

  const handleRemoveChecklistItem = async (item) => {
    const key = item?.key;
    if (!item?.isCustom || !key || !targetBackendId || !canUpdateOnboarding || String(key).startsWith("custom_temp_")) {
      return;
    }

    const removedIndex = checklist.findIndex((entry) => entry.key === key);
    const removedSnapshot = { ...item };

    setCandidate((prev) => {
      if (!prev) return prev;
      const list = Array.isArray(prev.hrChecklist) ? prev.hrChecklist : [];
      return { ...prev, hrChecklist: list.filter((entry) => entry.key !== key) };
    });

    try {
      await updateOnboardingChecklist(targetBackendId, {
        action: "remove",
        key,
      });
    } catch (err) {
      setCandidate((prev) => {
        if (!prev) return prev;
        const list = Array.isArray(prev.hrChecklist) ? [...prev.hrChecklist] : [];
        if (!list.some((entry) => entry.key === key)) {
          const insertAt = removedIndex >= 0 && removedIndex <= list.length ? removedIndex : list.length;
          list.splice(insertAt, 0, removedSnapshot);
        }
        return { ...prev, hrChecklist: list };
      });
      toast.error("Remove failed", err?.message || "Could not remove custom item.");
    }
  };

  if (loading) {
    return (
      <PageShell className="cws-page onb-v2">
        <div className="cws-shell" aria-busy="true" aria-label="Loading candidate workspace">
          <div className="cws-hero-card p-4 mb-4">
            <div className="d-flex align-items-center gap-3 mb-4">
              <div className="cws-shimmer" style={{ width: "56px", height: "56px", borderRadius: "12px" }} />
              <div className="flex-grow-1">
                <div className="cws-shimmer mb-2" style={{ width: "220px", height: "20px" }} />
                <div className="cws-shimmer" style={{ width: "360px", height: "14px" }} />
              </div>
            </div>
            <div className="cws-hero-stepper">
              {[1, 2, 3, 4].map((s) => (
                <div key={s} className="cws-step">
                  <div className="cws-shimmer rounded-circle" style={{ width: "24px", height: "24px" }} />
                  <div className="flex-grow-1">
                    <div className="cws-shimmer mb-2" style={{ width: "70%", height: "14px" }} />
                    <div className="cws-shimmer" style={{ width: "50%", height: "12px" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="cws-overview-grid">
            {[1, 2].map((c) => (
              <div key={c} className="cws-card">
                <div className="cws-shimmer mb-3" style={{ width: "140px", height: "16px" }} />
                <div className="cws-shimmer mb-2" style={{ width: "100%", height: "13px" }} />
                <div className="cws-shimmer" style={{ width: "80%", height: "13px" }} />
              </div>
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  if (loadError || !candidate) {
    return (
      <PageShell className="cws-page onb-v2">
        <div className="cws-shell py-4">
          <div className="cws-back-row">
            <button
              type="button"
              className="cws-back-btn"
              onClick={() => navigate("/hr-onboarding")}
            >
              <LuArrowLeft size={14} aria-hidden="true" />
              <span>Back to Onboarding</span>
            </button>
          </div>
          <Alert variant="danger" className="rounded-3 border">
            <div className="fw-semibold mb-1">Unable to load candidate workspace</div>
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
  const comp = profile.compensation || candidate.compensation || {};
  const companyRole = profile.companyRole || {};
  const bankDetails = profile.bankStatutory?.bankDetails || emp.bankDetails || {};
  const statutory = profile.bankStatutory?.statutoryDetails || emp.statutoryDetails || {};
  const piiMasked = Boolean(
    candidate.piiMasked || profile.bankStatutory?.piiMasked || emp.piiMasked
  );

  const isUnpaid =
    comp.compensationType === "UNPAID" ||
    comp.employmentType === "VOLUNTEER" ||
    emp.isUnpaid === true ||
    emp.salary === "UNPAID";

  const checklistTotalCount = requiredChecklistItems.length;
  const checklistCompletedCount = requiredChecklistItems.filter(
    (i) => i.completed || i.notApplicable
  ).length;
  const anyChecklistCheckedCount = checklist.filter(
    (i) => i.completed || i.notApplicable
  ).length;
  const readyPendingItemsCount = checklist.filter(
    (i) => !i.completed && !i.notApplicable && i.evidenceStatus === "ready"
  ).length;
  const missingChecklistItemsCount = requiredChecklistItems.filter(
    (i) => !i.completed && !i.notApplicable && i.evidenceStatus === "missing"
  ).length;

  const optionalSections = validation.sections.filter((s) => s.requirementLevel === "OPTIONAL");
  const optionalValidCount = optionalSections.filter((s) => s.valid).length;
  const optionalTotalCount = optionalSections.length;
  const missingMandatorySections = validation.sections.filter(
    (s) => s.requirementLevel !== "OPTIONAL" && !s.valid
  );

  // Part D3: Single shared stage calculation matching the Onboarding list
  const stageInfo = resolveOnboardingStage({
    status: onboardingStatus,
    lifecycleStatus,
    mandatorySectionsPassed: validation.mandatorySectionsPassed,
    mandatoryValidCount: validation.mandatoryValidCount,
    mandatoryTotalCount: validation.mandatoryTotalCount,
    validationPassed: validation.canComplete,
    checklistCompletedCount,
    checklistTotalCount,
    requireHrChecklistBeforeComplete: requireChecklistGate,
    hasLogin,
    isFastTrack,
  });

  const currentStepNumber = stageInfo.currentStep;
  const detailsDone = stageInfo.detailsDone;
  const verificationDone = stageInfo.verificationDone;
  const activationDone = stageInfo.activationDone;
  const loginDone = stageInfo.loginDone;

  const employeeProfileTargetId = emp._id || candidate?.userId || id;
  const joinDateRaw = companyRole.joiningDate || emp.joiningDate || candidate.targetJoiningDate;
  const joinDateDisplay = formatDate(joinDateRaw);
  // A future joining date still reads "Joining", even after activation.
  const joinDateInFuture = joinDateRaw ? new Date(joinDateRaw).getTime() > Date.now() : false;
  // Part D1: Header job role must match the list (job designation, never RBAC login role)
  const titleName = toTitleCase(fullName);
  const avatarTint = getAvatarTint(titleName);
  const roleDisplay = designation || department || "Employee";
  const employmentTypeDisplay = comp.employmentType
    ? toTitleCase(String(comp.employmentType).replace(/_/g, " "))
    : null;
  const derivedWorkType = deriveWorkTypeFromMember(emp);
  const workTypeDisplay =
    WORK_TYPE_OPTIONS.find((opt) => opt.value === derivedWorkType)?.label || "Office";
  const shiftDisplay =
    emp.shiftId?.shiftName ||
    companyRole.shiftId?.shiftName ||
    candidate?.shiftId?.shiftName ||
    null;
  const pickManagerDoc = (value) =>
    value && typeof value === "object" ? value : null;
  const reportingManagerObj =
    pickManagerDoc(emp.reportingManagerId) ||
    pickManagerDoc(emp.reportingManager) ||
    pickManagerDoc(emp.tlCode) ||
    pickManagerDoc(companyRole.reportingManager) ||
    pickManagerDoc(companyRole.reportedTo) ||
    null;
  const managerDisplay =
    reportingManagerObj?.firstName
      ? `${reportingManagerObj.firstName} ${reportingManagerObj.lastName || ""}`.trim()
      : null;

  const matchedProofsCount = configuredProofRequirements.filter((r) => Boolean(matchProofDocument(r))).length;
  const docsTabBadge =
    configuredProofRequirements.length > 0
      ? `${matchedProofsCount}/${configuredProofRequirements.length}`
      : String(allDocuments.length);

  const verificationPct =
    checklistTotalCount > 0
      ? Math.round((checklistCompletedCount / checklistTotalCount) * 100)
      : 100;
  const ringCircumference = 2 * Math.PI * 24;
  const ringOffset = ringCircumference * (1 - verificationPct / 100);

  return (
    <PageShell className="cws-page onb-v2">
      <div className="cws-shell">
        {/* ── Back Bar ── */}
        <div className="cws-back-row">
          <button
            type="button"
            className="cws-back-btn"
            onClick={() => navigate("/hr-onboarding")}
          >
            <LuArrowLeft size={14} aria-hidden="true" />
            <span>Back to Onboarding</span>
          </button>
        </div>

        {/* ── C1 & C2: Hero Card with Attached 4-Step Stepper ── */}
        <div className="cws-hero-card">
          <div className="cws-hero-top">
            <div className="cws-identity">
              {resolvedAvatarSrc && !avatarFailed ? (
                <img
                  src={resolvedAvatarSrc}
                  alt={titleName}
                  className="cws-avatar"
                  onError={handleAvatarError}
                />
              ) : (
                <div
                  className="cws-avatar"
                  style={{
                    backgroundColor: avatarTint.bg,
                    color: avatarTint.text,
                    border: `1px solid ${avatarTint.border}`,
                  }}
                >
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="cws-name-line">
                  <h1 className="cws-name">{titleName}</h1>
                  <span className="cws-code-pill">{employeeCode}</span>
                  <span className={`cws-stage-chip is-${stageInfo.tone}`}>
                    <span className="cws-stage-dot" aria-hidden="true" />
                    <span>{stageInfo.stageLabel === "Ready to activate" && !canProceedToCompleteAndActivate ? "Waiting for setup" : stageInfo.stageLabel}</span>
                  </span>
                  {isProfileDetailsPending && (
                    <span className="cws-stage-chip is-warning">
                      <span>Fast-track pending</span>
                    </span>
                  )}
                </div>
                <div className="cws-meta-line">
                  <span className="cws-meta-item">
                    <LuBriefcase size={13} aria-hidden="true" />
                    <span>{roleDisplay}</span>
                  </span>
                  <span className="cws-meta-item">
                    <LuBuilding2 size={13} aria-hidden="true" />
                    <span>{branchLabel}</span>
                  </span>
                  <span className="cws-meta-item">
                    <LuCalendar size={13} aria-hidden="true" />
                    <span>
                      {(isEmpActive || isOnboardingCompleted) && !joinDateInFuture ? "Joined" : "Joining"}{" "}
                      {joinDateDisplay || "Not set"}
                    </span>
                  </span>
                  <span className="cws-meta-item">
                    <LuMail size={13} aria-hidden="true" />
                    <span>{email}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="cws-hero-actions">
              {canUpdateOnboarding && (
                <button
                  type="button"
                  className="cws-icon-btn"
                  onClick={handleRunValidation}
                  disabled={validating}
                  title="Refresh section and document validation"
                  aria-label="Refresh validation"
                >
                  <LuRefreshCw size={14} className={validating ? "fa-spin" : ""} aria-hidden="true" />
                </button>
              )}
              {canUpdateOnboarding && (
                <Button
                  variant="outline"
                  className="cws-btn-outline"
                  onClick={() =>
                    navigate(
                      `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}`
                    )
                  }
                >
                  <LuPencil size={14} aria-hidden="true" />
                  <span>Edit profile</span>
                </Button>
              )}
              {currentStepNumber === 3 && canCompleteOnboarding && (
                <Button
                  variant="primary"
                  className="cws-btn-primary"
                  onClick={handleCompleteAndActivate}
                  disabled={activating || !canProceedToCompleteAndActivate}
                  title={!canProceedToCompleteAndActivate ? stage2BlockReason : undefined}
                >
                  <LuCircleCheck size={15} aria-hidden="true" />
                  <span>{activating ? "Activating..." : "Complete & activate"}</span>
                </Button>
              )}
              {currentStepNumber === 4 && canProvisionAccount && (
                <Button
                  variant="primary"
                  className="cws-btn-primary"
                  onClick={handleOpenProvisionModal}
                  disabled={!isOnboardingCompleted || !isEmpActive}
                >
                  <LuKey size={14} aria-hidden="true" />
                  <span>Give login access</span>
                </Button>
              )}
            </div>
          </div>

          {/* Attached 4-Step Stepper (no big primary buttons inside columns) */}
          <div className="cws-hero-stepper">
            {/* Step 1: Details & documents */}
            <div
              className={`cws-step ${
                detailsDone && currentStepNumber > 1
                  ? "is-done"
                  : currentStepNumber === 1
                    ? "is-current"
                    : "is-upcoming"
              }`}
            >
              <span className="cws-step-num" aria-hidden="true">
                {detailsDone && currentStepNumber > 1 ? <LuCheck size={13} /> : "1"}
              </span>
              <div className="min-w-0">
                <div className="cws-step-title">Details &amp; documents</div>
                <div className="cws-step-sub">
                  Required {validation.mandatoryValidCount}/{validation.mandatoryTotalCount} · Optional{" "}
                  {optionalValidCount}/{optionalTotalCount}
                </div>
              </div>
            </div>

            {/* Step 2: HR verification */}
            <div
              className={`cws-step ${
                verificationDone && currentStepNumber > 2
                  ? "is-done"
                  : currentStepNumber === 2
                    ? "is-current"
                    : "is-upcoming"
              }`}
            >
              <span className="cws-step-num" aria-hidden="true">
                {verificationDone && currentStepNumber > 2 ? <LuCheck size={13} /> : "2"}
              </span>
              <div className="min-w-0">
                <div className="cws-step-title">HR verification</div>
                <div className="cws-step-sub">
                  {stageInfo.verificationOptional
                    ? `Optional · ${checklistCompletedCount}/${checklistTotalCount}`
                    : checklistTotalCount > 0
                      ? `${checklistCompletedCount} of ${checklistTotalCount} checks done`
                      : "Checklist ready"}
                </div>
              </div>
            </div>

            {/* Step 3: Activate */}
            <div
              className={`cws-step ${
                activationDone
                  ? "is-done"
                  : currentStepNumber === 3
                    ? "is-current"
                    : "is-upcoming"
              }`}
            >
              <span className="cws-step-num" aria-hidden="true">
                {activationDone ? <LuCheck size={13} /> : "3"}
              </span>
              <div className="min-w-0">
                <div className="cws-step-title">Activate</div>
                <div className="cws-step-sub">
                  {activationDone
                    ? isFastTrack
                      ? "Active (Fast-track)"
                      : candidate.completedDate
                        ? `Active · ${formatDate(candidate.completedDate)}`
                        : "Completed & active"
                    : currentStepNumber === 3
                      ? canProceedToCompleteAndActivate
                        ? "Ready to activate"
                        : "Waiting for setup"
                      : "After verification"}
                </div>
              </div>
            </div>

            {/* Step 4: Login access */}
            <div
              className={`cws-step ${
                loginDone
                  ? "is-done"
                  : currentStepNumber === 4
                    ? "is-current"
                    : "is-upcoming"
              }`}
            >
              <span className="cws-step-num" aria-hidden="true">
                {loginDone ? <LuCheck size={13} /> : "4"}
              </span>
              <div className="min-w-0">
                <div className="cws-step-title">Login access</div>
                <div className="cws-step-sub">
                  {assignedRole?.roleName
                    ? `Login role: ${assignedRole.roleName}`
                    : activationDone
                      ? "Ready to issue login"
                      : "After activation"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Why Complete & activate is not available yet, with a way to fix it */}
        {currentStepNumber === 3 && canCompleteOnboarding && !activationDone && !canProceedToCompleteAndActivate && (
          <div className="cws-blocker" role="status">
            <LuTriangleAlert size={18} className="cws-blocker-icon" aria-hidden="true" />
            <div className="flex-grow-1">
              <div className="cws-blocker-title">Complete &amp; activate is waiting for company setup</div>
              <div className="cws-blocker-text">
                {coreSetupState.loaded && !coreSetupState.coreReady
                  ? `Every employee needs these before they can log in, punch attendance and get paid. ${coreSetupState.requiredCompletedCount} of ${coreSetupState.requiredTotalCount} done. Finish the rest, then come back here.`
                  : stage2BlockReason}
              </div>
              {coreSetupState.loaded && !coreSetupState.coreReady && coreSetupState.missingItems.length > 0 && (
                <div className="cws-blocker-actions">
                  {coreSetupState.missingItems.map((item) => (
                    <Button
                      key={item.key}
                      variant="outline"
                      size="sm"
                      className="cws-btn-outline"
                      onClick={() => item.href && navigate(item.href)}
                      disabled={!item.href}
                    >
                      Set up {item.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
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
              <LuTriangleAlert size={16} className="mt-1 flex-shrink-0 text-warning" aria-hidden="true" />
              <div className="flex-grow-1">
                <div className="fw-semibold small mb-1">
                  Cannot complete onboarding — missing required details:
                </div>
                <ul className="mb-2 ps-3 small">
                  {activationErrors.map((errItem, idx) => {
                    if (errItem && typeof errItem === "object") {
                      return (
                        <li key={errItem.key || idx} className="mb-1">
                          <span className="fw-semibold">{errItem.label || "Requirement"}:</span>{" "}
                          {errItem.message || errItem.detail || ""}
                          {errItem.href && (
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 ms-1 align-baseline"
                              onClick={() => navigate(errItem.href)}
                            >
                              Open page
                            </button>
                          )}
                        </li>
                      );
                    }
                    return <li key={idx}>{String(errItem)}</li>;
                  })}
                </ul>
                <div className="d-flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="cws-btn-outline is-sm"
                    onClick={() => setActiveTab("compliance")}
                  >
                    Inspect documents
                  </Button>
                  {canUpdateOnboarding && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="cws-btn-primary is-sm"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}`
                        )
                      }
                    >
                      Fix in onboarding form
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Alert>
        )}

        {/* ── C3: Clean Underline Tabs ── */}
        <div className="cws-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={`cws-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <span>Overview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "compliance"}
            className={`cws-tab-btn ${activeTab === "compliance" ? "active" : ""}`}
            onClick={() => setActiveTab("compliance")}
          >
            <span>Documents</span>
            <span className="cws-tab-count">{docsTabBadge}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            className={`cws-tab-btn ${activeTab === "checklist" ? "active" : ""}`}
            onClick={() => setActiveTab("checklist")}
          >
            <span>Verification</span>
            <span className="cws-tab-count">
              {checklistCompletedCount}/{checklistTotalCount}
            </span>
          </button>
        </div>

        {/* ── TAB 1: OVERVIEW (Primary Action Banner + 2-Col Summary Cards) ── */}
        {activeTab === "overview" && (
          <div>
            {/* Show blocking reason banner only when step 3 cannot proceed yet */}
            {currentStepNumber === 3 && canCompleteOnboarding && !canProceedToCompleteAndActivate && (
              <div className="cws-action-banner is-info">
                <div>
                  <div className="fw-semibold" style={{ fontSize: "14px", color: "#0F172A" }}>
                    Complete setup before activating {titleName}
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#475569" }}>
                    {stage2BlockReason}
                  </div>
                </div>
              </div>
            )}

            {currentStepNumber === 4 && canProvisionAccount && (!isOnboardingCompleted || !isEmpActive) && (
              <div className="cws-action-banner is-info">
                <div>
                  <div className="fw-semibold" style={{ fontSize: "14px", color: "#0F172A" }}>
                    {titleName} must be active before issuing login access
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#475569" }}>
                    Complete onboarding activation first to enable login credentials.
                  </div>
                </div>
              </div>
            )}

            {currentStepNumber === 5 && (
              <div className="cws-action-banner is-success">
                <div className="d-flex align-items-center gap-2">
                  <LuCircleCheck size={18} style={{ color: "#059669", flexShrink: 0 }} aria-hidden="true" />
                  <div>
                    <div className="fw-semibold" style={{ fontSize: "14px", color: "#0F172A" }}>
                      Onboarding complete &amp; login active
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#475569" }}>
                      {titleName} has portal access ({assignedRole?.roleName || "Assigned"}).
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="cws-btn-outline is-sm"
                  onClick={() => navigate(`/people/${encodeURIComponent(employeeProfileTargetId)}`)}
                >
                  <span>View employee profile</span>
                  <LuArrowRight size={13} aria-hidden="true" />
                </Button>
              </div>
            )}

            {missingMandatorySections.length > 0 && (
              <div className="cws-missing-callout">
                <div className="d-flex align-items-start gap-2">
                  <LuTriangleAlert size={16} className="mt-1 flex-shrink-0" style={{ color: "#B45309" }} aria-hidden="true" />
                  <div className="flex-grow-1">
                    <div className="fw-semibold small text-dark mb-2">
                      Required information missing ({missingMandatorySections.length} section
                      {missingMandatorySections.length === 1 ? "" : "s"})
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {missingMandatorySections.map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          className="cws-btn-outline is-sm"
                          onClick={() =>
                            navigate(
                              `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=${encodeURIComponent(
                                mapSectionToWizardTab(sec.key)
                              )}`
                            )
                          }
                        >
                          <span>{sec.label}: Go to step</span>
                          <LuArrowRight size={12} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="cws-overview-grid">
              {/* 1. Personal */}
              <div className="cws-card">
                <div className="cws-card-header">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuUser size={14} /></span>
                    <h3 className="cws-card-title">Personal</h3>
                  </div>
                  {canUpdateOnboarding && (
                    <button
                      type="button"
                      className="cws-btn-ghost is-accent"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=personal`
                        )
                      }
                    >
                      Edit
                    </button>
                  )}
                </div>
                <div className="cws-kv-grid">
                  <KVItem label="Full Name" value={titleName} />
                  <KVItem label="Personal Email" value={personal.email || emp.email} />
                  <KVItem label="Mobile Number" value={personal.mobileNo || emp.mobileNo} />
                  <KVItem label="Date of Birth" value={formatDate(personal.dob || emp.dob)} />
                  <KVItem label="Gender" value={personal.gender || emp.gender} />
                  <KVItem label="Marital Status" value={personal.marriageStatus || emp.marriageStatus} />
                  <KVItem label="Blood Group" value={personal.bloodGroup || emp.bloodGroup} />
                </div>
              </div>

              {/* 2. Job */}
              <div className="cws-card">
                <div className="cws-card-header">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuBuilding2 size={14} /></span>
                    <h3 className="cws-card-title">Job</h3>
                  </div>
                  {canUpdateOnboarding && (
                    <button
                      type="button"
                      className="cws-btn-ghost is-accent"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=professional`
                        )
                      }
                    >
                      Edit
                    </button>
                  )}
                </div>
                <div className="cws-kv-grid">
                  <KVItem label="Assigned Branch" value={branchLabel} />
                  <KVItem label="Employee Code" value={employeeCode} />
                  <KVItem label="Department" value={department} />
                  <KVItem label="Designation" value={designation} />
                  <KVItem label="Joining Date" value={joinDateDisplay} />
                  <KVItem label="Login Role" value={assignedRole?.roleName} />
                  <KVItem label="Reporting Manager" value={managerDisplay} />
                </div>
              </div>

              {/* 3. Salary */}
              <div className="cws-card">
                <div className="cws-card-header">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuBanknote size={14} /></span>
                    <h3 className="cws-card-title">Salary</h3>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    {(piiMasked || comp.piiMasked) && (
                      <Badge bg="light" className="text-muted border extra-small rounded-pill px-2.5 py-1">
                        <LuLock size={11} className="me-1" aria-hidden="true" />
                        Hidden: you don&apos;t have permission to view
                      </Badge>
                    )}
                    {canUpdateOnboarding && (
                      <button
                        type="button"
                        className="cws-btn-ghost is-accent"
                        onClick={() =>
                          navigate(
                            `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=compensation`
                          )
                        }
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
                {piiMasked || comp.piiMasked ? (
                  <div className="small text-muted py-2 d-flex align-items-center gap-2">
                    <LuLock size={13} aria-hidden="true" />
                    <span>You don&apos;t have permission to view compensation figures.</span>
                  </div>
                ) : (
                  <div className="cws-kv-grid">
                    <KVItem label="Employment Type" value={employmentTypeDisplay} />
                    <KVItem label="Compensation Type" value={isUnpaid ? "Unpaid" : comp.compensationType} />
                    <KVItem
                      label={
                        comp.compensationType === "STIPEND"
                          ? "Stipend"
                          : comp.compensationType === "CONTRACT_PAYMENT"
                            ? "Contract Rate"
                            : "Annual CTC"
                      }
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
                )}
              </div>

              {/* 4. Bank & Statutory */}
              <div className="cws-card">
                <div className="cws-card-header flex-wrap">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuLandmark size={14} /></span>
                    <h3 className="cws-card-title">Bank &amp; Statutory</h3>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    {piiMasked && (
                      <Badge bg="light" className="text-muted border extra-small rounded-pill px-2.5 py-1">
                        <LuLock size={11} className="me-1" aria-hidden="true" />
                        Hidden: you don&apos;t have permission to view
                      </Badge>
                    )}
                    {canUpdateOnboarding && (
                      <button
                        type="button"
                        className="cws-btn-ghost is-accent"
                        onClick={() =>
                          navigate(
                            `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=documents`
                          )
                        }
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
                <div className="cws-kv-grid">
                  <KVItem label="Bank Name" value={isUnpaid && !bankDetails.bankName ? "Not required (Unpaid)" : bankDetails.bankName} />
                  <KVItem
                    label="Account Number"
                    value={piiMasked ? bankDetails.accountNumber : maskAccount(bankDetails.accountNumber)}
                  />
                  <KVItem label="IFSC Code" value={bankDetails.ifscCode || bankDetails.ifsc} />
                  <KVItem label="Bank Branch" value={bankDetails.branchName} />
                  <KVItem label="PAN Number" value={statutory.panNo} />
                  <KVItem
                    label="Aadhaar Number"
                    value={piiMasked ? statutory.aadhaarNo : maskAccount(statutory.aadhaarNo)}
                  />
                  <KVItem label="PF UAN" value={statutory.pfUan || statutory.uanNo} />
                  <KVItem label="ESI Number" value={statutory.esiNo} />
                </div>
              </div>

              {/* 5. Address */}
              <div className="cws-card">
                <div className="cws-card-header">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuHouse size={14} /></span>
                    <h3 className="cws-card-title">Address</h3>
                  </div>
                  {canUpdateOnboarding && (
                    <button
                      type="button"
                      className="cws-btn-ghost is-accent"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=address`
                        )
                      }
                    >
                      Edit
                    </button>
                  )}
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

              {/* 6. Emergency Contact */}
              <div className="cws-card">
                <div className="cws-card-header">
                  <div className="cws-card-title-wrap">
                    <span className="cws-domain-icon" aria-hidden="true"><LuUsers size={14} /></span>
                    <h3 className="cws-card-title">Emergency Contact</h3>
                  </div>
                  {canUpdateOnboarding && (
                    <button
                      type="button"
                      className="cws-btn-ghost is-accent"
                      onClick={() =>
                        navigate(
                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=family`
                        )
                      }
                    >
                      Edit
                    </button>
                  )}
                </div>
                <div className="cws-kv-grid mb-2">
                  <KVItem label="Contact Name" value={emergencyContact.name} />
                  <KVItem label="Relationship" value={emergencyContact.relationship} />
                  <KVItem label="Phone" value={emergencyContact.phone || emergencyContact.mobileNo} />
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
            </div>
          </div>
        )}

        {/* ── TAB 2: DOCUMENTS ── */}
        {activeTab === "compliance" && (
          <div className="d-flex flex-column gap-3">
            <div className="cws-card">
              <div className="cws-card-header">
                <div>
                  <h5 className="cws-card-title mb-1">Candidate documents</h5>
                  <span style={{ fontSize: "12.5px", color: "#64748B" }}>
                    {allDocuments.length} uploaded · opens securely through protected preview
                  </span>
                </div>
                {canUpdateOnboarding && (
                  <div>
                    <input
                      ref={quickDocUploadInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        e.target.value = "";
                        if (picked) handleQuickUploadDoc(picked);
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="cws-btn-outline is-sm"
                      disabled={uploadingProofType === "__quick__"}
                      onClick={() => quickDocUploadInputRef.current?.click()}
                    >
                      <LuUpload size={13} aria-hidden="true" />
                      <span>{uploadingProofType === "__quick__" ? "Uploading..." : "Upload"}</span>
                    </Button>
                  </div>
                )}
              </div>

              {allDocuments.length === 0 ? (
                <div className="text-center py-4 bg-light rounded-3 border">
                  <LuFileText size={22} className="text-muted mb-2 opacity-50" aria-hidden="true" />
                  <div className="small fw-semibold text-dark mb-1">No documents yet</div>
                  {canUpdateOnboarding ? (
                    <button
                      type="button"
                      className="cws-btn-ghost is-accent mx-auto"
                      disabled={uploadingProofType === "__quick__"}
                      onClick={() => quickDocUploadInputRef.current?.click()}
                    >
                      <span>Upload document</span>
                      <LuArrowRight size={13} aria-hidden="true" />
                    </button>
                  ) : (
                    <div className="extra-small text-muted">No files uploaded yet.</div>
                  )}
                </div>
              ) : (
                <Table responsive hover className="cws-doc-table align-middle mb-0" style={{ fontSize: "13px" }}>
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Status</th>
                      <th>Uploaded</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allDocuments.map((doc) => {
                      const isRowBusy = docActionBusyId === doc.id;
                      const badgeBg =
                        doc.status === "VERIFIED"
                          ? "success"
                          : doc.status === "REJECTED"
                            ? "danger"
                            : "secondary";
                      const statusText =
                        doc.status === "VERIFIED"
                          ? "Verified"
                          : doc.status === "REJECTED"
                            ? "Rejected"
                            : "Pending";
                      return (
                        <tr key={doc.id}>
                          <td>
                            <div className="fw-semibold text-dark">{doc.label}</div>
                            <div className="extra-small text-muted">{doc.fileName}</div>
                            {doc.status === "REJECTED" && doc.rejectionReason && (
                              <div className="extra-small text-danger mt-1">
                                Reason: {doc.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td>
                            <Badge bg={badgeBg} className="rounded-pill px-2 py-1" style={{ fontSize: "11px" }}>
                              {statusText}
                            </Badge>
                          </td>
                          <td className="text-muted">{formatDate(doc.uploadedAt) || "—"}</td>
                          <td className="text-end">
                            <div className="d-inline-flex align-items-center gap-1 flex-wrap justify-content-end">
                              <Button
                                variant="outline"
                                size="sm"
                                className="cws-btn-outline is-sm"
                                onClick={() => openSecureDocument(doc.url)}
                              >
                                <LuExternalLink size={12} aria-hidden="true" />
                                <span>View</span>
                              </Button>
                              {canUpdateOnboarding && doc.isSystemDoc && doc.status !== "VERIFIED" && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="cws-btn-primary is-sm"
                                  disabled={isRowBusy}
                                  onClick={() => handleVerifyDocumentRow(doc)}
                                >
                                  <LuCheck size={12} aria-hidden="true" />
                                  <span>{isRowBusy ? "..." : "Verify"}</span>
                                </Button>
                              )}
                              {canUpdateOnboarding && doc.isSystemDoc && doc.status !== "REJECTED" && (
                                <button
                                  type="button"
                                  className="cws-btn-ghost"
                                  style={{ color: "#DC2626" }}
                                  disabled={isRowBusy}
                                  onClick={() => {
                                    setRejectDocTarget(doc);
                                    setRejectReasonText("");
                                  }}
                                >
                                  Reject
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </div>

            {configuredProofRequirements.some((r) => !matchProofDocument(r)) && (
              <div className="cws-card">
                <div className="cws-card-header">
                  <h6 className="cws-card-title">Missing required &amp; configured proofs</h6>
                  <span style={{ fontSize: "12.5px", color: "#64748B" }}>
                    {configuredProofRequirements.filter((r) => Boolean(matchProofDocument(r))).length}/
                    {configuredProofRequirements.length} uploaded
                  </span>
                </div>
                <div className="d-flex flex-column gap-2">
                  {configuredProofRequirements
                    .filter((r) => !matchProofDocument(r))
                    .map((reqDoc) => {
                      const docKey = String(reqDoc.documentType || "").toUpperCase().trim();
                      const isBusy = uploadingProofType === docKey;
                      return (
                        <div key={reqDoc._id || docKey} className="cws-doc-row">
                          <div className="d-flex align-items-center gap-2 min-w-0">
                            <span className="cws-domain-icon" aria-hidden="true"><LuFileText size={14} /></span>
                            <div className="min-w-0">
                              <div className="d-flex align-items-center gap-2">
                                <span className="fw-semibold small text-dark">{reqDoc.title || docKey}</span>
                                <Badge bg={reqDoc.isRequired ? "warning" : "light"} text="dark" className="border rounded-pill" style={{ fontSize: "10.5px" }}>
                                  {reqDoc.isRequired ? "Required" : "Optional"}
                                </Badge>
                              </div>
                              <div className="extra-small text-muted">Not uploaded yet</div>
                            </div>
                          </div>
                          {canUpdateOnboarding && (
                            <div className="flex-shrink-0">
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                                style={{ display: "none" }}
                                ref={(el) => {
                                  if (el) proofFileInputsRef.current[docKey] = el;
                                }}
                                onChange={(e) => {
                                  const pickedFile = e.target.files?.[0];
                                  e.target.value = "";
                                  if (pickedFile) handleProofFileUpload(reqDoc, pickedFile);
                                }}
                              />
                              <Button
                                variant="primary"
                                size="sm"
                                className="cws-btn-primary is-sm"
                                disabled={isBusy}
                                onClick={() => proofFileInputsRef.current[docKey]?.click()}
                              >
                                <LuUpload size={12} aria-hidden="true" />
                                <span>{isBusy ? "Uploading..." : "Upload"}</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── C4: TAB 3: VERIFICATION (2-Column Layout) ── */}
        {activeTab === "checklist" && (
          <div className="cws-verification-layout">
            {/* Left Column: Checklist Card */}
            <div className="cws-card">
              <div className="cws-card-header flex-wrap">
                <div>
                  <h5 className="cws-card-title mb-1">HR verification checklist</h5>
                  <span style={{ fontSize: "12.5px", color: "#64748B" }}>
                    {checklistCompletedCount} of {checklistTotalCount} required verified
                    {optionalChecklistItems.length > 0
                      ? ` · ${optionalChecklistItems.length} optional`
                      : ""}
                  </span>
                </div>
                {canUpdateOnboarding && checklist.length > 0 && (
                  <div className="d-flex align-items-center gap-2">
                    {anyChecklistCheckedCount > 0 && !isEmpActive && (
                      <Dropdown align="end">
                        <Dropdown.Toggle
                          variant="outline-secondary"
                          size="sm"
                          id="cws-checklist-more"
                          className="cws-icon-btn"
                          style={{ width: "30px", height: "30px" }}
                          aria-label="More checklist actions"
                        >
                          <LuEllipsis size={14} aria-hidden="true" />
                        </Dropdown.Toggle>
                        <Dropdown.Menu>
                          <Dropdown.Item
                            className="text-danger small"
                            onClick={() => setShowUncheckAllConfirm(true)}
                          >
                            Uncheck all
                          </Dropdown.Item>
                        </Dropdown.Menu>
                      </Dropdown>
                    )}

                    {readyPendingItemsCount > 0 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        className="cws-btn-primary is-sm"
                        disabled={isEmpActive || checklistBusyKey === "__all__"}
                        onClick={handleVerifyAllReady}
                      >
                        <LuCheck size={13} aria-hidden="true" />
                        <span>
                          Verify {readyPendingItemsCount} ready item
                          {readyPendingItemsCount === 1 ? "" : "s"}
                        </span>
                      </Button>
                    ) : (
                      missingChecklistItemsCount > 0 && (
                        <span style={{ fontSize: "12.5px", color: "#64748B" }}>
                          Add missing details to verify
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="cws-checklist-list">
                {checklist.map((item) => {
                  const isDone = Boolean(item.completed);
                  const isNa = Boolean(item.notApplicable);
                  const isReqItem = isChecklistItemReq(item);
                  const evidenceStatus = item.evidenceStatus || (item.isCustom ? "ready" : "missing");
                  const isOptionalEmpty = !isDone && !isNa && evidenceStatus === "optional_empty";
                  const isMissing = !isDone && !isNa && evidenceStatus === "missing";
                  const isTemp = String(item.key || "").startsWith("custom_temp_");
                  const isRowBusy = checklistBusyKey === item.key;
                  const verifiedDateLabel = formatDate(item.completedAt);
                  const verifierName = formatVerifierName(item.completedBy);

                  return (
                    <div key={item.key} className="cws-checklist-row">
                      <div className="cws-checklist-row-left">
                        <span
                          className={`cws-checklist-status-icon ${
                            isDone
                              ? "is-verified"
                              : isNa || isOptionalEmpty
                                ? "is-na"
                                : isMissing
                                  ? "is-missing"
                                  : "is-ready"
                          }`}
                          aria-hidden="true"
                        >
                          {isDone ? (
                            <LuCheck size={15} />
                          ) : isNa || isOptionalEmpty ? (
                            <LuMinus size={15} />
                          ) : isMissing ? (
                            <LuTriangleAlert size={15} />
                          ) : (
                            <span className="cws-ready-dot" />
                          )}
                        </span>
                        <div className="min-w-0 flex-grow-1">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span className="cws-checklist-title">{item.label}</span>
                            {!isReqItem && !isNa && (
                              <span
                                className="badge rounded-pill border text-secondary bg-light"
                                style={{ fontSize: "10.5px", fontWeight: 500 }}
                              >
                                Optional
                              </span>
                            )}
                          </div>
                          <div className="cws-checklist-evidence">
                            {isDone ? (
                              <>
                                verified by {verifierName}
                                {verifiedDateLabel ? ` · ${verifiedDateLabel}` : ""}
                                {item.evidenceSummary ? ` · ${item.evidenceSummary}` : ""}
                              </>
                            ) : isNa ? (
                              <>
                                N/A · {item.naReason || item.evidenceSummary || "Not applicable"}
                              </>
                            ) : isOptionalEmpty ? (
                              <span>{item.evidenceSummary || "Optional · not added"}</span>
                            ) : isMissing ? (
                              <>
                                <span>
                                  {item.evidenceSummary || `Missing ${item.label.toLowerCase()}`}
                                </span>
                                {item.wizardTab && canUpdateOnboarding && (
                                  <>
                                    {" · "}
                                    <button
                                      type="button"
                                      className="cws-btn-ghost is-accent p-0 align-baseline d-inline-flex"
                                      style={{ fontSize: "12.5px" }}
                                      onClick={() =>
                                        navigate(
                                          `/hr-onboarding?editId=${encodeURIComponent(editQueryId)}&from=workspace&candidateId=${encodeURIComponent(id)}&tab=${encodeURIComponent(
                                            item.wizardTab
                                          )}`
                                        )
                                      }
                                    >
                                      <span>Add details</span>
                                      <LuArrowRight size={12} aria-hidden="true" />
                                    </button>
                                  </>
                                )}
                              </>
                            ) : (
                              <span>{item.evidenceSummary || "Ready to verify"}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="cws-checklist-row-right">
                        {isDone || isNa ? (
                          canUpdateOnboarding &&
                          !isEmpActive &&
                          !isTemp && (
                            <button
                              type="button"
                              className="cws-btn-ghost"
                              disabled={isRowBusy}
                              onClick={() => handleUnverifyChecklistItem(item)}
                            >
                              Undo
                            </button>
                          )
                        ) : isOptionalEmpty ? null : (
                          canUpdateOnboarding &&
                          !isEmpActive &&
                          !isTemp && (
                            isMissing ? (
                              !item.isCustom && (
                                <button
                                  type="button"
                                  className="cws-btn-ghost"
                                  disabled={isRowBusy}
                                  onClick={() => handleOpenNaModal(item)}
                                >
                                  Mark N/A
                                </button>
                              )
                            ) : !isReqItem ? (
                              <button
                                type="button"
                                className="cws-btn-ghost"
                                disabled={isRowBusy}
                                onClick={() => handleVerifyChecklistItem(item)}
                              >
                                {isRowBusy ? "Saving..." : "Verify"}
                              </button>
                            ) : (
                              <Button
                                variant="primary"
                                size="sm"
                                className="cws-btn-primary is-sm"
                                disabled={isRowBusy}
                                onClick={() => handleVerifyChecklistItem(item)}
                              >
                                {isRowBusy ? "Saving..." : "Verify"}
                              </Button>
                            )
                          )
                        )}

                        {item.isCustom && canUpdateOnboarding && !isTemp && (
                          <button
                            type="button"
                            onClick={() => handleRemoveChecklistItem(item)}
                            title="Remove custom verification item"
                            aria-label={`Remove ${item.label}`}
                            className="cws-checklist-remove-btn"
                          >
                            <LuTrash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {canUpdateOnboarding && !isEmpActive && (
                <Form onSubmit={handleAddChecklistItem} className="cws-checklist-add-footer">
                  <InputGroup size="sm" style={{ maxWidth: "420px" }}>
                    <Form.Control
                      type="text"
                      placeholder="Add custom check..."
                      value={customChecklistLabel}
                      onChange={(e) => setCustomChecklistLabel(e.target.value)}
                      style={{ height: "32px", fontSize: "13px" }}
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={!customChecklistLabel.trim()}
                      className="cws-btn-outline is-sm"
                    >
                      <LuPlus size={13} aria-hidden="true" />
                      <span>Add</span>
                    </Button>
                  </InputGroup>
                </Form>
              )}
            </div>

            {/* Right Column: Progress Ring Card + Quick Facts Card */}
            <div className="cws-verification-aside">
              <div className="cws-card">
                <div className="cws-ring-wrap">
                  <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="24"
                      fill="none"
                      stroke="#EEF2F6"
                      strokeWidth="6"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="24"
                      fill="none"
                      stroke={verificationPct === 100 ? "#059669" : "#1E3A8A"}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90 32 32)"
                    />
                    <text
                      x="32"
                      y="36"
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="700"
                      fill="#0F172A"
                    >
                      {verificationPct}%
                    </text>
                  </svg>
                  <div>
                    <div className="fw-semibold" style={{ fontSize: "14px", color: "#0F172A" }}>
                      {checklistCompletedCount} of {checklistTotalCount} required verified
                      {optionalChecklistItems.length > 0
                        ? ` · ${optionalChecklistItems.length} optional`
                        : ""}
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#64748B", marginTop: "2px" }}>
                      {missingChecklistItemsCount > 0
                        ? `${missingChecklistItemsCount} need data before verifying`
                        : readyPendingItemsCount > 0
                          ? `${readyPendingItemsCount} ready to verify`
                          : "All required checks completed"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="cws-card">
                <h6 className="cws-card-title mb-2">Quick facts</h6>
                <div className="cws-quick-facts-list">
                  <div className="cws-quick-fact-row">
                    <span className="cws-quick-fact-label">Employment type</span>
                    <span className="cws-quick-fact-val">{employmentTypeDisplay || "Not added"}</span>
                  </div>
                  <div className="cws-quick-fact-row">
                    <span className="cws-quick-fact-label">Work type</span>
                    <span className="cws-quick-fact-val">{workTypeDisplay}</span>
                  </div>
                  <div className="cws-quick-fact-row">
                    <span className="cws-quick-fact-label">Shift</span>
                    <span className="cws-quick-fact-val">{shiftDisplay || "Default shift"}</span>
                  </div>
                  <div className="cws-quick-fact-row">
                    <span className="cws-quick-fact-label">Manager</span>
                    <span className="cws-quick-fact-val">{managerDisplay || "Not assigned"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Provision Login Modal ── */}
      <Modal
        show={showProvisionModal}
        onHide={() => {
          setShowProvisionModal(false);
          setProvisionModalError("");
        }}
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2">
            <LuKey size={15} className="text-success" aria-hidden="true" /> Provision Login Account
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleProvisionSubmit}>
          <Modal.Body className="p-4">
            {(!isOnboardingCompleted || !isEmpActive) && (
              <Alert variant="warning" className="py-2 px-3 small mb-3">
                Complete and activate onboarding first.
              </Alert>
            )}
            {provisionModalError && (
              <Alert variant="danger" className="py-2 px-3 small mb-3">
                {provisionModalError}
              </Alert>
            )}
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
                  placeholder="Min 8 chars, letter & number"
                  minLength={8}
                  required
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setProvisionForm((p) => ({ ...p, showPass: !p.showPass }))}
                >
                  {provisionForm.showPass ? <LuEyeOff size={15} aria-hidden="true" /> : <LuEye size={15} aria-hidden="true" />}
                </Button>
              </InputGroup>
              <div className="d-flex flex-wrap gap-2 mt-2">
                <Button
                  type="button"
                  variant="outline-secondary"
                  size="sm"
                  onClick={handleGenerateProvisionPassword}
                >
                  <LuShuffle size={13} className="me-1" aria-hidden="true" /> Generate
                </Button>
                <Button
                  type="button"
                  variant="outline-secondary"
                  size="sm"
                  onClick={handleCopyProvisionPassword}
                  disabled={!provisionForm.password}
                >
                  <LuCopy size={13} className="me-1" aria-hidden="true" /> Copy
                </Button>
              </div>
              <div className="extra-small text-muted mt-1">
                The employee must change this password at first login.
              </div>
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowProvisionModal(false);
                setProvisionModalError("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={provisioning || !isOnboardingCompleted || !isEmpActive}
              title={!isOnboardingCompleted || !isEmpActive ? "Complete and activate onboarding first." : undefined}
            >
              {provisioning ? "Provisioning..." : "Provision Login"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Unified Document Preview Modal */}
      <Modal
        show={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        size="lg"
        title={previewDoc?.label || previewDoc?.documentType || "Document Preview"}
        subtitle={previewDoc?.fileName || ""}
        footer={
          previewDoc ? (
            <div className="d-flex align-items-center justify-content-end gap-2 w-100">
              <Button variant="outline" size="sm" onClick={() => setPreviewDoc(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="d-inline-flex align-items-center gap-1.5"
                onClick={() => openSecureDocument(previewDoc.url || previewDoc.fileUrl || previewDoc.path, { title: previewDoc.fileName || previewDoc.label || "Document" })}
              >
                <LuExternalLink size={12} aria-hidden="true" /> Open in New Tab / Download
              </Button>
            </div>
          ) : null
        }
      >
        {previewDoc && (() => {
          const directUrl = resolveBackendFileUrl(previewDoc.url || previewDoc.fileUrl || previewDoc.path);
          const displayUrl =
            previewBlobUrl ||
            (directUrl.startsWith("blob:") || directUrl.startsWith("data:") ? directUrl : "");
          const lowerHint = `${directUrl} ${previewDoc.fileName || ""} ${previewDoc.mimeType || ""}`.toLowerCase();
          const isImageFile =
            /\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(directUrl) ||
            /\.(png|jpe?g|webp|gif)$/i.test(previewDoc.fileName || "") ||
            String(previewDoc.mimeType || "").toLowerCase().startsWith("image/");
          const isPdfFile =
            /\.pdf(\?|#|$)/i.test(directUrl) ||
            /\.pdf$/i.test(previewDoc.fileName || "") ||
            lowerHint.includes("application/pdf");

          if (!directUrl) {
            return (
              <div className="text-center py-5 text-muted small">
                Document URL is unavailable for preview.
              </div>
            );
          }

          if (previewLoading) {
            return (
              <div className="py-5 px-3">
                <div className="cws-shimmer mx-auto mb-2" style={{ width: "260px", height: "16px" }} />
                <div className="extra-small text-muted text-center">Loading document preview...</div>
              </div>
            );
          }

          if (previewLoadError || !displayUrl) {
            return (
              <div className="text-center py-4 bg-light rounded-3 border">
                <LuTriangleAlert size={24} className="text-warning mb-2" aria-hidden="true" />
                <div className="small fw-semibold text-dark mb-1">
                  Unable to load file preview
                </div>
                <div className="extra-small text-muted px-3">
                  This file may have been removed prior to cloud storage migration or is unavailable at its storage URL.
                  You can use <strong>Replace File</strong> in the checklist or click{" "}
                  <strong>Open in New Tab / Download</strong> below.
                </div>
              </div>
            );
          }

          if (isImageFile) {
            return (
              <div className="text-center bg-light rounded-3 p-2">
                <img
                  src={displayUrl}
                  alt={previewDoc.fileName || "Document preview"}
                  onError={handlePreviewImageError}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "70vh",
                    objectFit: "contain",
                    display: "block",
                    margin: "0 auto",
                    borderRadius: "8px",
                  }}
                />
              </div>
            );
          }

          if (isPdfFile) {
            return (
              <iframe
                src={displayUrl}
                title={previewDoc.fileName || "PDF Preview"}
                style={{ width: "100%", height: "70vh", border: 0, borderRadius: "8px" }}
              />
            );
          }

          return (
            <div className="text-center py-4 bg-light rounded-3 border">
              <LuFileText size={26} className="text-muted mb-2 opacity-75" aria-hidden="true" />
              <div className="small fw-semibold text-dark mb-1">
                Inline preview is not available for this file format.
              </div>
              <div className="extra-small text-muted">
                Use Open in New Tab / Download below to inspect {previewDoc.fileName || "the document"}.
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ── Mark Not Applicable Reason Modal ── */}
      <Modal
        show={Boolean(naModalItem)}
        onHide={() => {
          setNaModalItem(null);
          setNaReasonText("");
          setNaModalError("");
        }}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-semibold">Mark item Not applicable</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmitChecklistNA}>
          <Modal.Body className="p-4">
            <div className="small text-muted mb-3">
              Item: <strong className="text-dark">{naModalItem?.label}</strong>
            </div>
            {naModalError && (
              <Alert variant="danger" className="py-2 px-3 small mb-3">
                {naModalError}
              </Alert>
            )}
            <Form.Group>
              <Form.Label className="small fw-semibold">Reason *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={naReasonText}
                onChange={(e) => setNaReasonText(e.target.value)}
                placeholder="Explain why this check does not apply (e.g. Fresher / Unpaid intern)"
                required
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNaModalItem(null);
                setNaReasonText("");
                setNaModalError("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={!naReasonText.trim() || Boolean(checklistBusyKey)}
            >
              {checklistBusyKey ? "Saving..." : "Mark Not applicable"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ── Uncheck All Confirmation Modal ── */}
      <Modal
        show={showUncheckAllConfirm}
        onHide={() => setShowUncheckAllConfirm(false)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-semibold">Reset checklist verifications?</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          <div className="small text-dark">
            This removes {anyChecklistCheckedCount} verification{anyChecklistCheckedCount === 1 ? "" : "s"}.
          </div>
          <div className="extra-small text-muted mt-1">
            You will need to re-verify items before completing onboarding.
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" size="sm" onClick={() => setShowUncheckAllConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={checklistBusyKey === "__all__"}
            onClick={handleConfirmUncheckAll}
          >
            {checklistBusyKey === "__all__" ? "Removing..." : "Remove verifications"}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ── Reject Document Reason Modal ── */}
      <Modal
        show={Boolean(rejectDocTarget)}
        onHide={() => {
          setRejectDocTarget(null);
          setRejectReasonText("");
        }}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-semibold">Reject document</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmitRejectDocument}>
          <Modal.Body className="p-4">
            <div className="small text-muted mb-3">
              Document: <strong className="text-dark">{rejectDocTarget?.label}</strong>
            </div>
            <Form.Group>
              <Form.Label className="small fw-semibold">Rejection reason *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={rejectReasonText}
                onChange={(e) => setRejectReasonText(e.target.value)}
                placeholder="Explain what needs to be re-uploaded (e.g. Blurred scan, expired ID)"
                required
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectDocTarget(null);
                setRejectReasonText("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              type="submit"
              disabled={!rejectReasonText.trim() || Boolean(docActionBusyId)}
            >
              {docActionBusyId ? "Rejecting..." : "Reject document"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </PageShell>
  );
}

export default CandidateWorkspacePage;
