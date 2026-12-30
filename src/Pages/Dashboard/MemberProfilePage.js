import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { Row, Col, Card, Badge, Table } from "react-bootstrap";
import {
  FaArrowLeft,
  FaEnvelope,
  FaPhone,
  FaCopy,
  FaEdit,
  FaUserPlus,
  FaKey,
  FaUserShield,
  FaUserCheck,
  FaUserSlash,
  FaExclamationTriangle,
  FaLock,
  FaEye,
  FaSyncAlt,
  FaExternalLinkAlt,
  FaBriefcase,
  FaCalendarCheck,
  FaUmbrellaBeach,
  FaRupeeSign,
  FaFileAlt,
  FaLaptop,
  FaUser,
  FaFileSignature,
} from "react-icons/fa";
import PageShell from "../../Components/Common/PageShell";
import HrLettersModal from "../../Components/Letters/HrLettersModal";
import Button from "../../Components/Common/Button";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import EmptyState from "../../Components/Common/EmptyState";
import { toast } from "../../Components/Common/StateToast";
import { apiFetch, apiError } from "../../config/api";
import { resolveBackendFileUrl } from "../../config/brand";
import {
  selectAuthUser,
  selectIsSystemAdmin,
  useHasPermission,
  fetchAuth,
} from "../../redux/slices/authSlice";
import {
  fetchAccessMasters,
  selectRoles,
  selectAssignableRoles,
} from "../../redux/slices/accessSlice";
import { useBranch } from "../../context/BranchContext";
import {
  fetchOnboardingByEmployeeId,
  fetchAddressByEmployeeId,
  fetchFamilyByUserId,
  fetchCompensationByEmployeeId,
  fetchOnboardingAssets,
} from "../../Api/Hr/hr";
import { fetchAttendanceByMonth } from "../../Api/Attendance/attendance";
import {
  fetchLeaveBalanceApi,
  fetchMyLeavesApi,
  fetchTeamLeavesApi,
  fetchAllLeavesApi,
} from "../../Api/leave/leave";
import { getDocumentByUserId, getEmployeeDocuments } from "../../Api/Document/documentApi";
import { getEducationByUserId } from "../../Api/Education/educationApi";
import { getExperienceByUserId } from "../../Api/Experience/experienceApi";
import { getAssets } from "../../services/assetService";
import {
  fetchShiftsDropdown,
  fetchWorkCalendarsDropdown,
  fetchHolidayCalendarsDropdown,
  fetchDepartmentsDropdown,
} from "../../services/organizationService";
import { openSecureDocument } from "../../utils/secureDocument";
import { getEmployeeRoleMeta } from "../../utils/employeeDisplay";
import { isFoundingOwner } from "../../utils/roleModalAccess";
import { WORK_TYPE_OPTIONS, deriveWorkTypeFromMember } from "../../utils/attendanceWorkType";
import {
  ProvisionAccountModal,
  ManageAccountModal,
} from "../../Components/People/MemberAccountModals";
import { useMemberAccountActions } from "../../hooks/useMemberAccountActions";
import {
  getInitials,
  loginStatusOf,
  canEditMemberProfileAuthority,
  getMemberRowAction,
  formatDateIN,
  formatCurrencyIN,
  byPriorityThenName,
} from "../../utils/memberAuthority";
import "./MemberProfilePage.css";

const LIFECYCLE_BADGE = {
  ACTIVE: { label: "Active", bg: "success" },
  ONBOARDING: { label: "Onboarding", bg: "info" },
  NOTICE_PERIOD: { label: "Notice period", bg: "warning" },
  INACTIVE: { label: "Inactive", bg: "secondary" },
  EXITED: { label: "Exited", bg: "secondary" },
  TERMINATED: { label: "Terminated", bg: "danger" },
};

const extractList = (res) => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.records)) return res.records;
  if (Array.isArray(res.leaves)) return res.leaves;
  if (Array.isArray(res.balances)) return res.balances;
  if (Array.isArray(res.assets)) return res.assets;
  if (Array.isArray(res.items)) return res.items;
  return [];
};

const KVField = ({ label, value, children }) => {
  const hasVal =
    children !== undefined
      ? Boolean(children)
      : value !== undefined && value !== null && String(value).trim() !== "" && !Number.isNaN(value);

  return (
    <div>
      <div className="member-profile-kv-label">{label}</div>
      {children ? (
        <div className="member-profile-kv-value">{children}</div>
      ) : hasVal ? (
        <div className="member-profile-kv-value">{value}</div>
      ) : (
        <div className="member-profile-kv-empty">Not added</div>
      )}
    </div>
  );
};

const TabSkeleton = () => (
  <Card className="member-profile-section-card p-4 border-0 shadow-sm">
    <Row className="g-3">
      {[1, 2, 3, 4, 5, 6].map((idx) => (
        <Col md={6} key={idx}>
          <div className="member-profile-skeleton mb-2" style={{ width: "38%", height: "12px" }} />
          <div className="member-profile-skeleton" style={{ width: "75%" }} />
        </Col>
      ))}
    </Row>
  </Card>
);

const TabErrorState = ({ message, onRetry }) => (
  <Card className="member-profile-section-card p-4 border-0 shadow-sm text-center">
    <FaExclamationTriangle size={26} className="text-warning mb-2 mx-auto" />
    <div className="fw-semibold text-dark small mb-1">Unable to load section</div>
    <div className="text-muted extra-small mb-3">{message || "Request failed."}</div>
    <div>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <FaSyncAlt className="me-1" /> Retry
      </Button>
    </div>
  </Card>
);

const statusVariant = (raw = "") => {
  const val = String(raw || "").toUpperCase();
  if (val.includes("VERIFIED") || val === "APPROVED" || val === "PRESENT" || val === "ASSIGNED") return "success";
  if (val.includes("REJECT") || val === "ABSENT" || val === "EXPIRED") return "danger";
  if (val.includes("PENDING") || val.includes("HALF") || val === "LATE") return "warning";
  if (val === "LEAVE" || val === "HOLIDAY") return "info";
  return "secondary";
};

const resolveSafeAvatarUrl = (emp) => {
  const raw = emp?.avatarUrl || emp?.profilePicUrl || emp?.avatar || "";
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (
    !trimmed ||
    ["null", "undefined", "none", "n/a", "false", "[object object]"].includes(trimmed.toLowerCase()) ||
    /^[a-f0-9]{24}$/i.test(trimmed)
  ) {
    return "";
  }
  const normalized = trimmed.replace(/\\/g, "/");
  const isValidSource =
    /^https?:\/\//i.test(normalized) ||
    normalized.startsWith("data:image/") ||
    normalized.startsWith("blob:") ||
    normalized.startsWith("/uploads/") ||
    normalized.startsWith("uploads/");
  if (!isValidSource) return "";
  return resolveBackendFileUrl(normalized);
};

function MemberProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const hasPermission = useHasPermission();
  // Issuing HR letters uses the same right as probation and offboarding.
  const canIssueLetters = hasPermission("user.manage_status");
  const [showLetters, setShowLetters] = useState(false);
  const rawRoles = useSelector(selectRoles);
  const rawAssignableRoles = useSelector(selectAssignableRoles);
  const { organization, branches: contextBranches } = useBranch();

  const roleCode = String(currentUser?.roleCode || "").toUpperCase();
  const isOwnerOrSuperAdmin =
    roleCode === "OWNER" ||
    roleCode === "SAAS_SUPER_ADMIN" ||
    currentUser?.priority === 1 ||
    currentUser?.isOwner === true;
  const isAdminRole = roleCode === "ADMIN" || isOwnerOrSuperAdmin;
  const isChairman = roleCode === "CHAIRMAN";

  const isSelf = Boolean(
    currentUser && id && String(currentUser._id || currentUser.id) === String(id)
  );
  const canViewDirectory =
    isOwnerOrSuperAdmin ||
    isSystemAdmin ||
    hasPermission("user.read") ||
    hasPermission("people.members.view") ||
    hasPermission("onboarding.read");
  const canReadOwn = hasPermission("user.read_own");
  const hasPageAccess = isSelf ? canViewDirectory || canReadOwn : canViewDirectory;

  const canViewSalaryAndBank =
    isOwnerOrSuperAdmin ||
    isAdminRole ||
    (!isChairman && hasPermission("employee.pii.read"));

  const roles = useMemo(
    () => (rawRoles || []).filter((r) => String(r?.roleCode || "").toUpperCase() !== "SAAS_SUPER_ADMIN"),
    [rawRoles]
  );
  const assignableByPriority = useMemo(
    () =>
      [...(rawAssignableRoles || [])]
        .filter((r) => String(r?.roleCode || "").toUpperCase() !== "SAAS_SUPER_ADMIN")
        .sort(byPriorityThenName),
    [rawAssignableRoles]
  );

  // Header state
  const [member, setMember] = useState(null);
  const [headerLoading, setHeaderLoading] = useState(true);
  const [headerError, setHeaderError] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Tabs state + non-reactive refs to prevent effect loops & stale responses
  const [activeTab, setActiveTab] = useState("overview");
  const [tabState, setTabState] = useState({});
  const activeIdRef = useRef(id);
  activeIdRef.current = id;
  const tabStateRef = useRef(tabState);
  tabStateRef.current = tabState;
  const inFlightRef = useRef({});
  const onboardingCacheRef = useRef(undefined);

  const canReadAttendance =
    isSelf ||
    isOwnerOrSuperAdmin ||
    hasPermission("attendance.read.team") ||
    hasPermission("attendance.read.all");
  const canReadAllLeaves = isOwnerOrSuperAdmin || hasPermission("leave.read.all");
  const canReadTeamLeaves = hasPermission("leave.read.team");
  const canReadAssets = isOwnerOrSuperAdmin || isSystemAdmin || hasPermission("asset.read");

  const loadMemberHeader = useCallback(async () => {
    const requestedId = id;
    if (!requestedId || !hasPageAccess) {
      setHeaderLoading(false);
      return;
    }
    setHeaderLoading(true);
    setHeaderError("");
    try {
      const res = await apiFetch(`/user/${requestedId}`, { method: "GET" });
      if (activeIdRef.current !== requestedId) return;
      if (!res.ok) {
        throw apiError(res, "Failed to load employee profile.");
      }
      const userData = res.data?.data || res.data?.user || res.data;
      setMember(userData);
      setAvatarFailed(false);
    } catch (err) {
      if (activeIdRef.current !== requestedId) return;
      setHeaderError(err?.message || "Failed to load employee profile.");
    } finally {
      if (activeIdRef.current === requestedId) {
        setHeaderLoading(false);
      }
    }
  }, [id, hasPageAccess]);

  useEffect(() => {
    activeIdRef.current = id;
    inFlightRef.current = {};
    tabStateRef.current = {};
    onboardingCacheRef.current = undefined;
    setActiveTab("overview");
    setMember(null);
    setTabState({});
    loadMemberHeader();
  }, [id, loadMemberHeader]);

  // Ensure RBAC masters are loaded if user may manage actions
  useEffect(() => {
    if (canViewDirectory && roles.length === 0) {
      dispatch(fetchAccessMasters()).catch(() => null);
    }
  }, [canViewDirectory, roles.length, dispatch]);

  const accountActions = useMemberAccountActions({
    currentUser,
    roles,
    assignableRoles: assignableByPriority,
    organization,
    onSuccess: async () => {
      inFlightRef.current = {};
      tabStateRef.current = {};
      onboardingCacheRef.current = undefined;
      setTabState({});
      await loadMemberHeader();
      await dispatch(fetchAuth({ force: true })).catch(() => null);
    },
  });

  const canReadOnboarding = isOwnerOrSuperAdmin || isSystemAdmin || hasPermission("onboarding.read");

  const getCachedOnboarding = useCallback(async () => {
    const requestedId = id;
    if (!canReadOnboarding || !requestedId) return null;
    if (onboardingCacheRef.current !== undefined) return onboardingCacheRef.current;
    try {
      const res = await fetchOnboardingByEmployeeId(requestedId);
      const data = res?.data || res || null;
      if (activeIdRef.current === requestedId) {
        onboardingCacheRef.current = data;
      }
      return data;
    } catch {
      if (activeIdRef.current === requestedId) {
        onboardingCacheRef.current = null;
      }
      return null;
    }
  }, [canReadOnboarding, id]);

  const loadTabData = useCallback(
    async (tabKey, force = false) => {
      const requestedId = id;
      if (!requestedId || !hasPageAccess) return;
      const existing = tabStateRef.current[tabKey];
      if (!force && (existing?.loaded || existing?.error || inFlightRef.current[tabKey])) {
        return;
      }

      inFlightRef.current[tabKey] = true;
      setTabState((prev) => ({
        ...prev,
        [tabKey]: { ...prev[tabKey], loading: true, error: "" },
      }));

      try {
        if (tabKey === "overview") {
          const [addrRes, famRes, onbRes] = await Promise.allSettled([
            fetchAddressByEmployeeId(requestedId),
            fetchFamilyByUserId(requestedId),
            getCachedOnboarding(),
          ]);
          if (activeIdRef.current !== requestedId) return;
          if (addrRes.status === "rejected" && famRes.status === "rejected") {
            throw new Error(
              addrRes.reason?.message ||
                famRes.reason?.message ||
                "Failed to load overview details."
            );
          }
          const addresses =
            addrRes.status === "fulfilled" && Array.isArray(addrRes.value) ? addrRes.value : [];
          const families =
            famRes.status === "fulfilled" && Array.isArray(famRes.value) ? famRes.value : [];
          const onb = onbRes.status === "fulfilled" ? onbRes.value : null;
          setTabState((prev) => ({
            ...prev,
            overview: {
              loading: false,
              loaded: true,
              error: "",
              data: { addresses, families, onboarding: onb },
            },
          }));
          return;
        }

        if (tabKey === "job") {
          const [onb, shiftsRes, wcRes, hcRes, deptRes] = await Promise.all([
            getCachedOnboarding(),
            fetchShiftsDropdown().catch(() => []),
            fetchWorkCalendarsDropdown().catch(() => []),
            fetchHolidayCalendarsDropdown().catch(() => []),
            fetchDepartmentsDropdown().catch(() => []),
          ]);
          if (activeIdRef.current !== requestedId) return;
          const shifts = extractList(shiftsRes);
          const workCalendars = extractList(wcRes);
          const holidayCalendars = extractList(hcRes);
          const departments = extractList(deptRes);

          setTabState((prev) => ({
            ...prev,
            job: {
              loading: false,
              loaded: true,
              error: "",
              data: { onboarding: onb, shifts, workCalendars, holidayCalendars, departments },
            },
          }));
          return;
        }

        if (tabKey === "attendance") {
          if (!canReadAttendance) {
            if (activeIdRef.current !== requestedId) return;
            setTabState((prev) => ({
              ...prev,
              attendance: { loading: false, loaded: true, error: "", data: { denied: true, days: [] } },
            }));
            return;
          }
          const now = new Date();
          const res = await fetchAttendanceByMonth(now.getMonth() + 1, now.getFullYear(), requestedId);
          if (activeIdRef.current !== requestedId) return;
          const days = extractList(res);
          setTabState((prev) => ({
            ...prev,
            attendance: { loading: false, loaded: true, error: "", data: { denied: false, days } },
          }));
          return;
        }

        if (tabKey === "leave") {
          const canReadLeave = isSelf || canReadAllLeaves || canReadTeamLeaves;
          if (!canReadLeave) {
            if (activeIdRef.current !== requestedId) return;
            setTabState((prev) => ({
              ...prev,
              leave: {
                loading: false,
                loaded: true,
                error: "",
                data: { denied: true, balances: [], requests: [] },
              },
            }));
            return;
          }
          const year = new Date().getFullYear();
          const [balRes, listRes] = await Promise.allSettled([
            fetchLeaveBalanceApi({ year, userId: requestedId }),
            isSelf && !canReadAllLeaves && !canReadTeamLeaves
              ? fetchMyLeavesApi()
              : canReadAllLeaves
              ? fetchAllLeavesApi()
              : fetchTeamLeavesApi(),
          ]);
          if (activeIdRef.current !== requestedId) return;

          if (balRes.status === "rejected" && listRes.status === "rejected") {
            throw new Error(balRes.reason?.message || "Failed to load leave information.");
          }

          const balData =
            balRes.status === "fulfilled"
              ? extractList(balRes.value?.balances || balRes.value?.data || balRes.value)
              : [];
          const allRequests =
            listRes.status === "fulfilled" ? extractList(listRes.value) : [];
          const memberRequests = allRequests
            .filter((r) => {
              const empId = r?.employeeId?._id || r?.employeeId || r?.userId?._id || r?.userId;
              return String(empId || "") === String(requestedId);
            })
            .sort((a, b) => new Date(b.startDate || b.createdAt) - new Date(a.startDate || a.createdAt))
            .slice(0, 5);

          setTabState((prev) => ({
            ...prev,
            leave: {
              loading: false,
              loaded: true,
              error: "",
              data: { denied: false, balances: balData, requests: memberRequests },
            },
          }));
          return;
        }

        if (tabKey === "salary") {
          const [compRes, onb, docRes] = await Promise.all([
            fetchCompensationByEmployeeId(requestedId),
            getCachedOnboarding(),
            getDocumentByUserId(requestedId),
          ]);
          if (activeIdRef.current !== requestedId) return;
          const comp = compRes?.data || compRes || onb?.compensation || null;
          setTabState((prev) => ({
            ...prev,
            salary: {
              loading: false,
              loaded: true,
              error: "",
              data: { compensation: comp, onboarding: onb, document: docRes },
            },
          }));
          return;
        }

        if (tabKey === "documents") {
          const [docSettled, sysSettled, eduSettled, expSettled, onbSettled] =
            await Promise.allSettled([
              getDocumentByUserId(requestedId),
              getEmployeeDocuments(requestedId),
              getEducationByUserId(requestedId),
              getExperienceByUserId(requestedId),
              getCachedOnboarding(),
            ]);
          if (activeIdRef.current !== requestedId) return;

          if (
            docSettled.status === "rejected" &&
            sysSettled.status === "rejected" &&
            expSettled.status === "rejected"
          ) {
            throw new Error(
              docSettled.reason?.message ||
                sysSettled.reason?.message ||
                "Failed to load member documents."
            );
          }

          setTabState((prev) => ({
            ...prev,
            documents: {
              loading: false,
              loaded: true,
              error: "",
              data: {
                documentRecord: docSettled.status === "fulfilled" ? docSettled.value : null,
                systemDocs: sysSettled.status === "fulfilled" ? extractList(sysSettled.value) : [],
                education: eduSettled.status === "fulfilled" ? eduSettled.value : null,
                experiences: expSettled.status === "fulfilled" ? extractList(expSettled.value) : [],
                onboarding: onbSettled.status === "fulfilled" ? onbSettled.value : null,
              },
            },
          }));
          return;
        }

        if (tabKey === "assets") {
          let list = [];
          if (canReadAssets) {
            const res = await getAssets({ employeeId: requestedId });
            list = extractList(res);
          } else {
            const onb = await getCachedOnboarding();
            if (onb?._id) {
              const onbAssets = await fetchOnboardingAssets(onb._id);
              list = extractList(onbAssets);
            }
          }
          if (activeIdRef.current !== requestedId) return;
          setTabState((prev) => ({
            ...prev,
            assets: { loading: false, loaded: true, error: "", data: { assets: list } },
          }));
        }
      } catch (err) {
        if (activeIdRef.current !== requestedId) return;
        setTabState((prev) => ({
          ...prev,
          [tabKey]: {
            loading: false,
            loaded: false,
            error: err?.message || "Failed to load data.",
            data: null,
          },
        }));
      } finally {
        if (activeIdRef.current === requestedId) {
          delete inFlightRef.current[tabKey];
        }
      }
    },
    [
      id,
      hasPageAccess,
      getCachedOnboarding,
      canReadAttendance,
      canReadAllLeaves,
      canReadTeamLeaves,
      canReadAssets,
      isSelf,
    ]
  );

  useEffect(() => {
    if (member && hasPageAccess) {
      loadTabData(activeTab);
    }
  }, [activeTab, member, hasPageAccess, loadTabData]);

  const handleCopy = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(String(value));
      toast.success("Copied", `${label} copied to clipboard.`);
    } catch {
      toast.error("Copy failed", `Unable to copy ${label.toLowerCase()}.`);
    }
  };

  const handleBack = () => {
    if (canViewDirectory) {
      const backSearch = location.state?.backSearch || "";
      navigate(`/people${backSearch}`);
    } else {
      navigate("/dashboard");
    }
  };

  if (!hasPageAccess) {
    return (
      <PageShell className="member-profile-shell">
        <div className="member-profile-back-bar">
          <button type="button" className="member-profile-back-link" onClick={handleBack}>
            <FaArrowLeft size={12} /> {canViewDirectory ? "Members & Staff" : "Dashboard"}
          </button>
        </div>
        <Card className="member-profile-section-card p-5 border-0 shadow-sm text-center">
          <FaLock size={34} className="text-secondary mb-3 mx-auto" />
          <h5 className="fw-bold text-dark">You don&apos;t have access</h5>
          <p className="text-muted small mb-3">
            You can only view your own employee profile or members within your authorized permissions.
          </p>
          <div>
            <Button variant="primary" size="sm" onClick={handleBack}>
              Go back
            </Button>
          </div>
        </Card>
      </PageShell>
    );
  }

  if (headerLoading) {
    return (
      <PageShell className="member-profile-shell">
        <div className="text-center py-5">
          <LoadingSpinner size="md" color="primary" message="Loading member profile..." />
        </div>
      </PageShell>
    );
  }

  if (headerError || !member) {
    return (
      <PageShell className="member-profile-shell">
        <div className="member-profile-back-bar">
          <button type="button" className="member-profile-back-link" onClick={handleBack}>
            <FaArrowLeft size={12} /> {canViewDirectory ? "Members & Staff" : "Dashboard"}
          </button>
        </div>
        <TabErrorState message={headerError || "Member not found."} onRetry={loadMemberHeader} />
      </PageShell>
    );
  }

  const fullName =
    `${member.firstName || ""} ${member.middleName ? `${member.middleName} ` : ""}${member.lastName || ""}`.trim() ||
    "Employee";
  const roleMeta = getEmployeeRoleMeta(member);
  const lifecycleMeta = LIFECYCLE_BADGE[String(member.lifecycleStatus || "ACTIVE").toUpperCase()] || {
    label: member.lifecycleStatus || "Active",
    bg: "secondary",
  };
  const loginKey = loginStatusOf(member);
  const loginBadge =
    loginKey === "ACTIVE"
      ? { label: "Active login", bg: "success" }
      : loginKey === "NO_ACCOUNT"
      ? { label: "Not provisioned", bg: "warning" }
      : loginKey === "BLOCKED"
      ? { label: "Disabled / Locked", bg: "danger" }
      : { label: "Disabled", bg: "secondary" };

  const branchObj =
    (member.primaryBranch && typeof member.primaryBranch === "object" ? member.primaryBranch : null) ||
    (member.branchId && typeof member.branchId === "object" ? member.branchId : null) ||
    contextBranches.find((b) => String(b._id || b.id) === String(member.primaryBranchId || member.branchId)) ||
    null;
  const branchName = branchObj?.branchName || member.branchName || null;
  const managerCandidates = [
    member.reportingManagerId,
    member.reportingManager,
    member.tlCode,
  ];
  const managerObj =
    managerCandidates.find(
      (candidate) =>
        candidate &&
        typeof candidate === "object" &&
        (candidate._id || candidate.id)
    ) || null;
  const managerId = managerObj?._id || managerObj?.id || null;
  const managerName = managerObj
    ? `${managerObj.firstName || ""} ${managerObj.lastName || ""}`.trim() || managerObj.employeeCode
    : null;
  const workTypeKey = deriveWorkTypeFromMember(member);
  const workTypeLabel =
    workTypeKey === "LEGACY_GPS"
      ? "Legacy: GPS Override"
      : workTypeKey === "LEGACY_IP"
      ? "Legacy: IP Override"
      : WORK_TYPE_OPTIONS.find((o) => o.value === workTypeKey)?.label || "Office";
  const avatarSrc = resolveSafeAvatarUrl(member);

  const canEdit = canEditMemberProfileAuthority(currentUser, member, {
    isOwnerOrSuperAdmin,
    isSystemAdmin,
    hasPermission,
  });
  const rowAction = getMemberRowAction(currentUser, member, { isSystemAdmin, hasPermission });

  const tabs = [
    { key: "overview", label: "Overview", icon: FaUser },
    { key: "job", label: "Job", icon: FaBriefcase },
    { key: "attendance", label: "Attendance", icon: FaCalendarCheck },
    { key: "leave", label: "Leave", icon: FaUmbrellaBeach },
    ...(canViewSalaryAndBank ? [{ key: "salary", label: "Salary & Bank", icon: FaRupeeSign }] : []),
    { key: "documents", label: "Documents", icon: FaFileAlt },
    { key: "assets", label: "Assets", icon: FaLaptop },
  ];

  const currentTabState = tabState[activeTab] || { loading: true, error: "", data: null };

  const renderOverviewTab = () => {
    const { addresses = [], families = [], onboarding } = currentTabState.data || {};
    const empOnb = onboarding?.employeeId || {};
    const emergency = member.emergencyContact || empOnb.emergencyContact || onboarding?.emergencyContact || {};

    return (
      <Row className="g-3">
        <Col lg={6}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Personal & Emergency Contact</h6>
            <div className="member-profile-kv-grid">
              <KVField label="Date of Birth" value={formatDateIN(member.dob || onboarding?.dob)} />
              <KVField label="Gender" value={member.gender || onboarding?.gender} />
              <KVField label="Blood Group" value={member.bloodGroup || onboarding?.bloodGroup} />
              <KVField label="Marital Status" value={member.marriageStatus || onboarding?.marriageStatus} />
              <KVField label="Emergency Contact Name" value={emergency.name || emergency.contactName} />
              <KVField
                label="Emergency Contact Phone"
                value={
                  emergency.phone || emergency.mobileNo
                    ? `${emergency.phone || emergency.mobileNo}${emergency.relationship ? ` (${emergency.relationship})` : ""}`
                    : null
                }
              />
            </div>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Addresses</h6>
            {addresses.length === 0 ? (
              <EmptyState title="No addresses added" message="Current or permanent address has not been added yet." />
            ) : (
              <div className="d-flex flex-column gap-2.5">
                {addresses.map((addr, idx) => {
                  const line = [
                    addr.addressLine1 || addr.address1 || addr.street,
                    addr.addressLine2 || addr.address2,
                    addr.city,
                    addr.state,
                    addr.pincode || addr.postalCode,
                    addr.country,
                  ]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <div key={addr._id || idx} className="p-2.5 rounded-3 bg-light border">
                      <div className="extra-small fw-bold text-uppercase text-muted mb-1">
                        {addr.addressType || addr.type || (idx === 0 ? "Current Address" : "Permanent Address")}
                      </div>
                      <div className="small text-dark">{line || "Not added"}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>

        <Col xs={12}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Family Details</h6>
            {families.length === 0 ? (
              <EmptyState title="No family records" message="Family member details have not been added yet." />
            ) : (
              <div className="table-responsive">
                <Table hover size="sm" className="mb-0 small align-middle">
                  <thead className="table-light extra-small text-uppercase text-muted">
                    <tr>
                      <th>Name</th>
                      <th>Relationship</th>
                      <th>Phone</th>
                      <th>Occupation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {families.map((fam, idx) => (
                      <tr key={fam._id || idx}>
                        <td className="fw-semibold text-dark">{fam.name || fam.fullName || "Not added"}</td>
                        <td>{fam.relationship || "Not added"}</td>
                        <td>{fam.phone || fam.mobileNo || fam.mobilePhone || "Not added"}</td>
                        <td>{fam.occupation || "Not added"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Card>
        </Col>
      </Row>
    );
  };

  const renderJobTab = () => {
    const { onboarding, shifts = [], workCalendars = [], holidayCalendars = [], departments = [] } =
      currentTabState.data || {};
    const empData = onboarding?.employeeId || {};

    const resolveMasterName = (val, list, keys = ["name", "shiftName", "calendarName", "departmentName"]) => {
      if (!val) return null;
      if (typeof val === "object") {
        for (const k of keys) {
          if (val[k]) return val[k];
        }
      }
      const match = list.find((item) => String(item._id || item.id) === String(val));
      if (match) {
        for (const k of keys) {
          if (match[k]) return match[k];
        }
      }
      return null;
    };

    const shiftName = resolveMasterName(
      empData.shiftId || member.shiftId || onboarding?.shiftId,
      shifts,
      ["shiftName", "name"]
    );
    const workCalName = resolveMasterName(
      empData.workCalendarId || member.workCalendarId || onboarding?.workCalendarId,
      workCalendars,
      ["name", "calendarName"]
    );
    const holidayCalName = resolveMasterName(
      empData.holidayCalendarId || member.holidayCalendarId || onboarding?.holidayCalendarId,
      holidayCalendars,
      ["name", "calendarName"]
    );
    const deptName =
      member.department ||
      resolveMasterName(member.departmentId, departments, ["departmentName", "name"]);

    return (
      <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h6 className="fw-bold text-dark mb-0">Job & Scheduling Details</h6>
          {onboarding?._id && canReadOnboarding && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate(`/hr-onboarding/candidate/${onboarding._id}`)}
            >
              <FaExternalLinkAlt size={11} className="me-1" /> Open Candidate Workspace
            </Button>
          )}
        </div>
        <div className="member-profile-kv-grid">
          <KVField label="Employment Type" value={member.employmentType || onboarding?.employmentType} />
          <KVField label="Designation" value={member.designation || onboarding?.designation} />
          <KVField label="Department" value={deptName} />
          <KVField label="Branch" value={branchName} />
          <KVField label="Reporting Manager">
            {managerName && managerId ? (
              <button
                type="button"
                className="member-profile-manager-link"
                onClick={() => navigate(`/people/${managerId}`, { state: location.state })}
              >
                {managerName}
              </button>
            ) : (
              <span className="member-profile-kv-empty">Not added</span>
            )}
          </KVField>
          <KVField label="Work Type / Attendance Mode" value={workTypeLabel} />
          <KVField label="Shift" value={shiftName} />
          <KVField label="Work Calendar" value={workCalName} />
          <KVField label="Holiday Calendar" value={holidayCalName} />
          <KVField label="Joining Date" value={formatDateIN(member.joiningDate || onboarding?.joiningDate)} />
          {(member.probationStatus === "CONFIRMED" || member.probationMonths || onboarding?.probationMonths || member.probationEndDate) && (
            <KVField
              label="Probation"
              value={
                member.probationStatus === "CONFIRMED"
                  ? `Confirmed${member.confirmationDate ? ` on ${formatDateIN(member.confirmationDate)}` : ""}`
                  : member.probationEndDate
                  ? `Ends ${formatDateIN(member.probationEndDate)}${member.probationStatus === "EXTENDED" ? " (extended)" : ""}`
                  : `${member.probationMonths || onboarding?.probationMonths} month(s)`
              }
            />
          )}
          {(member.noticePeriodDays || onboarding?.noticePeriodDays) && (
            <KVField
              label="Notice Period"
              value={`${member.noticePeriodDays || onboarding?.noticePeriodDays} days`}
            />
          )}
          <KVField
            label="Onboarding Status"
            value={
              onboarding?.onboardingStatus ||
              (member.profileDetailsPending ? "Fast-track (Details pending)" : lifecycleMeta.label)
            }
          />
        </div>
      </Card>
    );
  };

  const renderAttendanceTab = () => {
    const { denied, days = [] } = currentTabState.data || {};
    if (denied) {
      return (
        <Card className="member-profile-section-card p-4 border-0 shadow-sm">
          <EmptyState
            title="Attendance restricted"
            message="You don't have permission to view this employee's attendance."
          />
        </Card>
      );
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const pastOrToday = days.filter((d) => !d?.date || String(d.date) <= todayStr);
    const presentCount = pastOrToday.filter((d) =>
      ["PRESENT", "HALF DAY"].includes(String(d.status || "").toUpperCase())
    ).length;
    const absentCount = pastOrToday.filter(
      (d) => String(d.status || "").toUpperCase() === "ABSENT"
    ).length;
    const lateCount = pastOrToday.filter(
      (d) => d.isLate === true || String(d.status || "").toUpperCase() === "LATE"
    ).length;
    const leaveCount = pastOrToday.filter((d) =>
      ["LEAVE", "HALF DAY LEAVE"].includes(String(d.status || "").toUpperCase())
    ).length;

    const last10Days = [...pastOrToday]
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      .slice(0, 10);

    const canTeamAttendance =
      isOwnerOrSuperAdmin || hasPermission("attendance.read.team") || hasPermission("attendance.read.all");
    const attendanceLink = canTeamAttendance
      ? `/attendance?tab=daily&q=${encodeURIComponent(member.employeeCode || fullName)}`
      : "/attendance?tab=my-attendance";

    return (
      <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h6 className="fw-bold text-dark mb-0">This Month&apos;s Attendance</h6>
          <Button size="sm" variant="outline" onClick={() => navigate(attendanceLink)}>
            <FaExternalLinkAlt size={11} className="me-1" /> View full attendance
          </Button>
        </div>

        <Row className="g-2 mb-3">
          <Col sm={3} xs={6}>
            <div className="p-2.5 rounded-3 bg-success-subtle border border-success-subtle">
              <div className="extra-small text-success-emphasis fw-bold text-uppercase">Present</div>
              <div className="fs-5 fw-bold text-success">{presentCount}</div>
            </div>
          </Col>
          <Col sm={3} xs={6}>
            <div className="p-2.5 rounded-3 bg-danger-subtle border border-danger-subtle">
              <div className="extra-small text-danger-emphasis fw-bold text-uppercase">Absent</div>
              <div className="fs-5 fw-bold text-danger">{absentCount}</div>
            </div>
          </Col>
          <Col sm={3} xs={6}>
            <div className="p-2.5 rounded-3 bg-warning-subtle border border-warning-subtle">
              <div className="extra-small text-warning-emphasis fw-bold text-uppercase">Late</div>
              <div className="fs-5 fw-bold text-warning-emphasis">{lateCount}</div>
            </div>
          </Col>
          <Col sm={3} xs={6}>
            <div className="p-2.5 rounded-3 bg-info-subtle border border-info-subtle">
              <div className="extra-small text-info-emphasis fw-bold text-uppercase">Leave</div>
              <div className="fs-5 fw-bold text-info-emphasis">{leaveCount}</div>
            </div>
          </Col>
        </Row>

        {last10Days.length === 0 ? (
          <EmptyState title="No attendance records" message="No attendance entries found for this month." />
        ) : (
          <div className="table-responsive">
            <Table hover size="sm" className="mb-0 small align-middle">
              <thead className="table-light extra-small text-uppercase text-muted">
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                </tr>
              </thead>
              <tbody>
                {last10Days.map((row, idx) => (
                  <tr key={row._id || row.date || idx}>
                    <td className="fw-semibold text-dark">{formatDateIN(row.date) || row.date}</td>
                    <td>
                      <Badge bg={statusVariant(row.status)} className="rounded-pill">
                        {row.status || "—"}
                      </Badge>
                      {row.isLate && (
                        <Badge bg="warning" text="dark" className="ms-1 rounded-pill">
                          Late
                        </Badge>
                      )}
                    </td>
                    <td>
                      {row.loginTime
                        ? new Date(row.loginTime).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Not added"}
                    </td>
                    <td>
                      {row.logoutTime
                        ? new Date(row.logoutTime).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Not added"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    );
  };

  const renderLeaveTab = () => {
    const { denied, balances = [], requests = [] } = currentTabState.data || {};
    if (denied) {
      return (
        <Card className="member-profile-section-card p-4 border-0 shadow-sm">
          <EmptyState title="Leave restricted" message="You don't have permission to view this employee's leave data." />
        </Card>
      );
    }

    return (
      <Row className="g-3">
        <Col xs={12}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h6 className="fw-bold text-dark mb-0">Leave Balances ({new Date().getFullYear()})</h6>
              <Button size="sm" variant="outline" onClick={() => navigate("/leave")}>
                <FaExternalLinkAlt size={11} className="me-1" /> Open leave page
              </Button>
            </div>
            {balances.length === 0 ? (
              <EmptyState title="No leave balances" message="Leave balances have not been configured for this member yet." />
            ) : (
              <Row className="g-2">
                {balances.map((b, idx) => (
                  <Col md={3} sm={6} key={b.leaveTypeId?._id || b._id || idx}>
                    <div className="p-2.5 rounded-3 bg-light border">
                      <div className="extra-small fw-bold text-dark text-truncate">
                        {b.leaveTypeName || b.leaveType?.name || b.leaveType || "Leave Type"}
                      </div>
                      <div className="mt-1 d-flex justify-content-between small">
                        <span className="text-muted">Available</span>
                        <span className="fw-bold text-success">
                          {b.available ?? b.remaining ?? b.balance ?? 0}
                        </span>
                      </div>
                      <div className="extra-small text-muted d-flex justify-content-between">
                        <span>
                          Allocated: {b.allocated ?? b.total ?? 0}
                          {Number(b.carriedForward || 0) > 0 ? ` + ${b.carriedForward} carried` : ""}
                        </span>
                        <span>Used: {b.used ?? 0}</span>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            )}
          </Card>
        </Col>

        <Col xs={12}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Last 5 Leave Requests</h6>
            {requests.length === 0 ? (
              <EmptyState title="No leave requests" message="No leave applications found for this member." />
            ) : (
              <div className="table-responsive">
                <Table hover size="sm" className="mb-0 small align-middle">
                  <thead className="table-light extra-small text-uppercase text-muted">
                    <tr>
                      <th>Dates</th>
                      <th>Leave Type</th>
                      <th>Days</th>
                      <th>Status</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((req, idx) => (
                      <tr key={req._id || idx}>
                        <td className="text-nowrap fw-semibold">
                          {formatDateIN(req.startDate)}
                          {req.endDate && req.endDate !== req.startDate ? ` – ${formatDateIN(req.endDate)}` : ""}
                        </td>
                        <td>{req.leaveTypeId?.name || req.leaveTypeName || req.leaveType || "Leave"}</td>
                        <td>{req.totalDays ?? req.days ?? "—"}</td>
                        <td>
                          <Badge bg={statusVariant(req.status)} className="rounded-pill">
                            {req.status || "Pending"}
                          </Badge>
                        </td>
                        <td className="text-muted">{req.reason || "Not added"}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Card>
        </Col>
      </Row>
    );
  };

  const renderSalaryTab = () => {
    const { compensation, document: docRecord } = currentTabState.data || {};
    const bank = member.bankDetails || {};
    const stat = member.statutoryDetails || {};
    const piiLocked = member.piiMasked === true || docRecord?.piiMasked === true;

    const ctc = compensation?.annualCtc ?? compensation?.ctc ?? member.salary;
    const gross = compensation?.monthlyGross ?? compensation?.grossSalary;
    const payType = compensation?.compensationType || member.compensationType;

    return (
      <Row className="g-3">
        <Col lg={6}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Compensation Structure</h6>
            <div className="member-profile-kv-grid">
              <KVField label="Annual CTC" value={formatCurrencyIN(ctc)} />
              <KVField label="Monthly Gross" value={formatCurrencyIN(gross)} />
              <KVField label="Pay Type" value={payType} />
              <KVField label="Employment Type" value={compensation?.employmentType || member.employmentType} />
              <KVField label="Payment Frequency" value={compensation?.paymentFrequency || compensation?.payFrequency} />
              <KVField label="Effective Date" value={formatDateIN(compensation?.effectiveFrom)} />
              <KVField label="Basic Salary" value={formatCurrencyIN(compensation?.basicSalary)} />
              <KVField label="HRA" value={formatCurrencyIN(compensation?.hra)} />
            </div>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h6 className="fw-bold text-dark mb-0">Bank & Statutory Details</h6>
              {piiLocked && (
                <Badge bg="light" text="secondary" className="border d-inline-flex align-items-center gap-1">
                  <FaLock size={10} /> Hidden: you don&apos;t have permission to view
                </Badge>
              )}
            </div>
            <div className="member-profile-kv-grid">
              <KVField label="Bank Name" value={bank.bankName || docRecord?.bankName} />
              <KVField label="Branch Name" value={bank.branchName || docRecord?.branchName} />
              <KVField
                label="Account Number"
                value={bank.accountNumber || bank.accountNo || docRecord?.accountNo}
              />
              <KVField label="IFSC Code" value={bank.ifscCode || bank.ifsc || docRecord?.ifsc} />
              <KVField label="PAN Number" value={stat.panNo || docRecord?.panNo} />
              <KVField label="Aadhaar Number" value={stat.aadhaarNo || docRecord?.aadhaarNo} />
              <KVField label="UAN / PF UAN" value={stat.pfUan || stat.uanNo || docRecord?.uanNo} />
              <KVField label="ESI Number" value={stat.esiNo || docRecord?.esiNo} />
            </div>
          </Card>
        </Col>
      </Row>
    );
  };

  const renderDocumentsTab = () => {
    const { documentRecord, systemDocs = [], education, experiences = [], onboarding } =
      currentTabState.data || {};
    const piiLocked = documentRecord?.piiMasked === true || member.piiMasked === true;

    const docRows = [];
    const seen = new Set();
    const addFileRow = (title, category, status, fileUrl) => {
      if (!fileUrl || seen.has(fileUrl)) return;
      seen.add(fileUrl);
      docRows.push({ title, category, status: status || "PENDING_VERIFICATION", fileUrl });
    };

    systemDocs.forEach((d) => {
      addFileRow(
        d.originalFileName || d.documentType || "Document",
        d.module || "Onboarding",
        d.verificationStatus || "PENDING_VERIFICATION",
        d.fileUrl
      );
    });

    (Array.isArray(documentRecord?.attachments) ? documentRecord.attachments : []).forEach((att) => {
      addFileRow(att.title || att.category, "Identity / HR", att.verificationStatus || "PENDING", att.fileUrl);
    });

    if (member.bankDetails?.passbookUrl) {
      addFileRow("Bank Passbook / Cancelled Cheque", "Bank", "UPLOADED", member.bankDetails.passbookUrl);
    }

    if (education) {
      [
        ["SSLC Marksheet", education.sslcDocumentUrl || education.sslcDoc],
        ["HSC Certificate", education.hscDocumentUrl || education.hscDoc],
        ["ITI Certificate", education.itiDocumentUrl],
        ["Diploma Certificate", education.diplomaDocumentUrl],
        ["UG Degree Certificate", education.ugDocumentUrl || education.ugDoc],
        ["PG Degree Certificate", education.pgDocumentUrl || education.pgDoc],
        ["PhD Certificate", education.phdDocumentUrl || education.phdDoc],
      ].forEach(([label, url]) => addFileRow(label, "Education", "UPLOADED", url));
    }

    experiences.forEach((exp) => {
      const comp = exp.companyName || "Previous Company";
      addFileRow(`${comp} — Experience Letter`, "Experience", "UPLOADED", exp.experienceLetterUrl || exp.experienceLetter);
      addFileRow(`${comp} — Relieving Letter`, "Experience", "UPLOADED", exp.relievingLetterUrl || exp.relievingLetter);
      addFileRow(`${comp} — Payslip`, "Experience", "UPLOADED", exp.payslipUrl || exp.payslip);
      addFileRow(`${comp} — Credential`, "Experience", "UPLOADED", exp.documentUrl);
    });

    (Array.isArray(onboarding?.documents) ? onboarding.documents : []).forEach((d) => {
      addFileRow(d.originalFileName || d.documentType, "Onboarding", d.verificationStatus, d.fileUrl || d.url);
    });

    return (
      <Row className="g-3">
        {documentRecord && (
          <Col xs={12}>
            <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h6 className="fw-bold text-dark mb-0">Identity Record Summary</h6>
                {piiLocked && (
                  <Badge bg="light" text="secondary" className="border d-inline-flex align-items-center gap-1">
                    <FaLock size={10} /> Hidden: you don&apos;t have permission to view
                  </Badge>
                )}
              </div>
              <div className="member-profile-kv-grid">
                <KVField label="Aadhaar Number" value={documentRecord.aadhaarNo} />
                <KVField label="PAN Number" value={documentRecord.panNo} />
                <KVField label="Passport Number" value={documentRecord.passportNo} />
                <KVField label="Bank Account" value={documentRecord.accountNo} />
              </div>
            </Card>
          </Col>
        )}

        <Col xs={12}>
          <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
            <h6 className="fw-bold text-dark mb-3">Uploaded Documents & Certificates</h6>
            {docRows.length === 0 ? (
              <EmptyState title="No documents uploaded" message="No identity, education, experience, or onboarding documents found." />
            ) : (
              <div className="table-responsive">
                <Table hover size="sm" className="mb-0 small align-middle">
                  <thead className="table-light extra-small text-uppercase text-muted">
                    <tr>
                      <th>Document</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {docRows.map((item, idx) => (
                      <tr key={`${item.fileUrl}-${idx}`}>
                        <td className="fw-semibold text-dark">{item.title}</td>
                        <td className="text-muted">{item.category}</td>
                        <td>
                          <Badge bg={statusVariant(item.status)} className="rounded-pill">
                            {String(item.status || "PENDING").replace(/_/g, " ")}
                          </Badge>
                        </td>
                        <td className="text-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openSecureDocument(item.fileUrl, { title: item.title })}
                          >
                            <FaEye className="me-1" /> View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </Card>
        </Col>
      </Row>
    );
  };

  const renderAssetsTab = () => {
    const { assets = [] } = currentTabState.data || {};
    return (
      <Card className="member-profile-section-card p-3.5 border-0 shadow-sm">
        <h6 className="fw-bold text-dark mb-3">Assigned Assets</h6>
        {assets.length === 0 ? (
          <EmptyState title="No assigned assets" message="No company assets are currently assigned to this member." />
        ) : (
          <div className="table-responsive">
            <Table hover size="sm" className="mb-0 small align-middle">
              <thead className="table-light extra-small text-uppercase text-muted">
                <tr>
                  <th>Asset Code</th>
                  <th>Asset Name</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Assigned On</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset, idx) => (
                  <tr key={asset._id || asset.assetId || idx}>
                    <td className="font-monospace fw-semibold">
                      {asset.assetCode || asset.code || "Not added"}
                    </td>
                    <td className="fw-semibold text-dark">{asset.name || asset.assetName || "Not added"}</td>
                    <td>{asset.category || "Not added"}</td>
                    <td>
                      <Badge bg={statusVariant(asset.status)} className="rounded-pill">
                        {asset.status || "ASSIGNED"}
                      </Badge>
                    </td>
                    <td>{formatDateIN(asset.assignedDate || asset.updatedAt) || "Not added"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    );
  };

  const renderActiveTabContent = () => {
    if (currentTabState.loading) return <TabSkeleton />;
    if (currentTabState.error) {
      return (
        <TabErrorState
          message={currentTabState.error}
          onRetry={() => loadTabData(activeTab, true)}
        />
      );
    }

    switch (activeTab) {
      case "overview":
        return renderOverviewTab();
      case "job":
        return renderJobTab();
      case "attendance":
        return renderAttendanceTab();
      case "leave":
        return renderLeaveTab();
      case "salary":
        return renderSalaryTab();
      case "documents":
        return renderDocumentsTab();
      case "assets":
        return renderAssetsTab();
      default:
        return null;
    }
  };

  const isDisabledOrLocked = !member.isActive || member.isBlocked;

  return (
    <PageShell className="member-profile-shell">
      <div className="member-profile-back-bar">
        <button type="button" className="member-profile-back-link" onClick={handleBack}>
          <FaArrowLeft size={12} /> {canViewDirectory ? "Members & Staff" : "Dashboard"}
        </button>
      </div>

      {/* Persistent Member Header Card */}
      <Card className="member-profile-header-card p-3 p-md-4 border-0 shadow-sm">
        <div className="member-profile-header-grid">
          <div className="member-profile-identity">
            <div className="member-profile-avatar">
              {avatarSrc && !avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={fullName}
                  onError={() => setAvatarFailed((prev) => (prev ? prev : true))}
                />
              ) : (
                getInitials(member.firstName, member.lastName)
              )}
            </div>
            <div className="min-w-0 flex-grow-1">
              <div className="member-profile-name-row">
                <h1 className="member-profile-name">{fullName}</h1>
                {member.employeeCode && (
                  <span className="member-profile-code">{member.employeeCode}</span>
                )}
                <Badge bg="light" text="dark" className="border rounded-pill">
                  {member.role?.roleName || roleMeta.label}
                </Badge>
                <Badge bg={lifecycleMeta.bg} className="rounded-pill">
                  {lifecycleMeta.label}
                </Badge>
                <Badge bg={loginBadge.bg} className="rounded-pill">
                  {loginBadge.label}
                </Badge>
              </div>

              <div className="member-profile-facts">
                <span>{member.designation || "Designation not added"}</span>
                <span className="member-profile-fact-sep">·</span>
                <span>{member.department || "Department not added"}</span>
                <span className="member-profile-fact-sep">·</span>
                <span>{branchName || "Branch not added"}</span>
                <span className="member-profile-fact-sep">·</span>
                <span>
                  Manager:{" "}
                  {managerName && managerId ? (
                    <button
                      type="button"
                      className="member-profile-manager-link"
                      onClick={() => navigate(`/people/${managerId}`, { state: location.state })}
                    >
                      {managerName}
                    </button>
                  ) : (
                    <span className="text-muted">Not added</span>
                  )}
                </span>
                <span className="member-profile-fact-sep">·</span>
                <span>Joined {formatDateIN(member.joiningDate) || "Not added"}</span>
                <span className="member-profile-fact-sep">·</span>
                <span>{workTypeLabel}</span>
              </div>

              <div className="member-profile-contact-row">
                <div className="member-profile-contact-item">
                  <FaEnvelope size={12} className="text-muted" />
                  <span>{member.email || "Not added"}</span>
                  {member.email && (
                    <button
                      type="button"
                      className="member-profile-copy-btn"
                      title="Copy email"
                      aria-label="Copy email"
                      onClick={() => handleCopy("Email", member.email)}
                    >
                      <FaCopy size={11} />
                    </button>
                  )}
                </div>
                <div className="member-profile-contact-item">
                  <FaPhone size={12} className="text-muted" />
                  <span>{member.mobileNo || "Not added"}</span>
                  {member.mobileNo && (
                    <button
                      type="button"
                      className="member-profile-copy-btn"
                      title="Copy phone number"
                      aria-label="Copy phone number"
                      onClick={() => handleCopy("Phone number", member.mobileNo)}
                    >
                      <FaCopy size={11} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="member-profile-actions">
            {canIssueLetters && (
              <Button size="sm" variant="outline" onClick={() => setShowLetters(true)}>
                <FaFileSignature size={11} className="me-1" /> Letters
              </Button>
            )}
            {canEdit && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/hr-onboarding?editId=${id}`)}
              >
                <FaEdit size={11} className="me-1" /> Edit profile
              </Button>
            )}
            {rowAction === "open_onboarding" && (
              <Button
                allowReadOnly
                size="sm"
                variant="outline"
                onClick={() => navigate(`/hr-onboarding/candidate/${encodeURIComponent(id)}`)}
              >
                Open onboarding
              </Button>
            )}
            {rowAction === "create" && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => accountActions.handleOpenProvisionModal(member)}
              >
                <FaUserPlus size={11} className="me-1" /> Give login
              </Button>
            )}
            {rowAction === "manage" && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    accountActions.handleOpenManageModal(member, { focusSection: "password" })
                  }
                >
                  <FaKey size={11} className="me-1" /> Reset password
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    accountActions.handleOpenManageModal(member, { focusSection: "status" })
                  }
                >
                  {isDisabledOrLocked ? (
                    <>
                      <FaUserCheck size={11} className="me-1" /> Enable login
                    </>
                  ) : (
                    <>
                      <FaUserSlash size={11} className="me-1" /> Disable login
                    </>
                  )}
                </Button>
                {!isFoundingOwner(member) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      accountActions.handleOpenManageModal(member, { focusSection: "role" })
                    }
                  >
                    <FaUserShield size={11} className="me-1" /> Change role
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {canIssueLetters && (
          <HrLettersModal
            show={showLetters}
            onHide={() => setShowLetters(false)}
            userId={id}
            employeeName={[member.firstName, member.lastName].filter(Boolean).join(" ")}
          />
        )}

        {member.profileDetailsPending === true && (
          <div className="member-profile-pending-bar">
            <div className="d-flex align-items-center gap-2 fw-semibold">
              <FaExclamationTriangle />
              <span>Profile details pending</span>
            </div>
            {canEdit && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigate(`/hr-onboarding?editId=${id}`)}
              >
                Complete profile
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Tabs Bar */}
      <div className="member-profile-tabs-wrap">
        <div className="member-profile-tabs" role="tablist" aria-label="Member profile tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`member-profile-tab-btn${isActive ? " active" : ""}`}
                onClick={() => setActiveTab(tab.key)}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3">{renderActiveTabContent()}</div>

      <ProvisionAccountModal
        show={accountActions.showProvisionModal}
        onHide={() => accountActions.setShowProvisionModal(false)}
        provisioningUser={accountActions.provisioningUser}
        provisionForm={accountActions.provisionForm}
        setProvisionForm={accountActions.setProvisionForm}
        assignableByPriority={assignableByPriority}
        modalLoading={accountActions.modalLoading}
        provisionError={accountActions.provisionError}
        provisionOnboardingId={accountActions.provisionOnboardingId}
        onOpenOnboarding={(onbId) => {
          accountActions.setShowProvisionModal(false);
          navigate(
            onbId
              ? `/hr-onboarding/candidate/${encodeURIComponent(onbId)}`
              : "/hr-onboarding"
          );
        }}
        onGeneratePassword={accountActions.handleGenerateProvisionPassword}
        onCopyPassword={accountActions.handleCopyProvisionPassword}
        onSubmit={accountActions.handleProvisionSubmit}
      />

      <ManageAccountModal
        show={accountActions.showManageModal}
        onHide={() => accountActions.setShowManageModal(false)}
        managingUser={accountActions.managingUser}
        manageModalTab={accountActions.manageModalTab}
        setManageModalTab={accountActions.setManageModalTab}
        focusSection={accountActions.manageFocusSection}
        manageForm={accountActions.manageForm}
        setManageForm={accountActions.setManageForm}
        manageAccessData={accountActions.manageAccessData}
        setManageAccessData={accountActions.setManageAccessData}
        manageAccessValidation={accountActions.manageAccessValidation}
        setManageAccessValidation={accountActions.setManageAccessValidation}
        loadingAccess={accountActions.loadingAccess}
        assignableByPriority={assignableByPriority}
        modalLoading={accountActions.modalLoading}
        onSubmit={accountActions.handleManageSubmit}
      />
    </PageShell>
  );
}

export default MemberProfilePage;
