import React, { useState, useEffect, useCallback, useMemo } from "react";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import { useParams, useNavigate, useLocation, Navigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
import {
  FaBuilding,
  FaMapMarkerAlt,
  FaLayerGroup,
  FaMoneyCheckAlt,
  FaBriefcase,
  FaCalendarWeek,
  FaClock,
  FaCalendarAlt,
  FaUmbrellaBeach,
  FaCog,
  FaBolt,
  FaPlus,
  FaCrown,
  FaCalendarCheck,
  FaSitemap,
  FaUsers,
  FaNetworkWired,
} from "react-icons/fa";
import { LuPencil, LuCopy, LuCheck, LuMapPin, LuCalendar, LuGlobe, LuBriefcase, LuReceipt } from "react-icons/lu";
import { useSelector, useDispatch } from 'react-redux';
import { selectAuthUser, useHasPermission } from '../../redux/slices/authSlice';
import { formatFinancialYearPeriod } from '../../utils/employeeDisplay';
import {
  fetchOrgResource,
  invalidateOrgResource,
  setOrgResource,
  selectOrgProfile,
} from '../../redux/slices/organizationSlice';
import { useBranch } from "../../context/BranchContext";
import { normalizeOrganization, resolveMediaUrl } from "../../services/organizationService";
import OrgOverview from "../../Components/Organisation/OrgOverview";
import LocationsSection from "../../Components/Organisation/LocationsSection";
import JobGradesSection from "../../Components/Organisation/JobGradesSection";
import CostCentersSection from "../../Components/Organisation/CostCentersSection";
import WorkCalendarsSection from "../../Components/Organisation/WorkCalendarsSection";
import ShiftsSection from "../../Components/Organisation/ShiftsSection";
import FinancialYearsSection from "../../Components/Organisation/FinancialYearsSection";
import HolidayCalendarsSection from "../../Components/Organisation/HolidayCalendarsSection";
import LeaveSettingsSection from "../../Components/Organisation/LeaveSettingsSection";
import SubscriptionSection from "../../Components/Organisation/SubscriptionSection";
import DepartmentsSection from "../../Components/Organisation/DepartmentsSection";
import DesignationsSection from "../../Components/Organisation/DesignationsSection";
import TeamsSection from "../../Components/Organisation/TeamsSection";
import ReportingHierarchySection from "../../Components/Organisation/ReportingHierarchySection";
import OrgSetupWizard from "../../Components/Organisation/OrgSetupWizard";
import EditOrgProfilePage from "../../Components/Organisation/EditOrgProfilePage";
import "./Organisation.css";
import { toast } from "../../Components/Common/StateToast";

// ── Categorized Navigation Tabs matching Target UI Grouping ──
const ORG_NAV_GROUPS = [
  {
    groupId: "overview",
    groupTitle: "Overview",
    groupIcon: FaBuilding,
    tabs: [
      { key: "overview", label: "Overview", icon: FaBuilding, perm: "organization.view" },
    ],
  },
  {
    groupId: "structure",
    groupTitle: "Structure",
    groupIcon: FaSitemap,
    tabs: [
      { key: "departments", label: "Departments", icon: FaSitemap, perm: "department.view" },
      { key: "designations", label: "Designations", icon: FaBriefcase, perm: "designation.view" },
      { key: "teams", label: "Teams", icon: FaUsers, perm: "team.view" },
      { key: "hierarchy", label: "Reporting Hierarchy", icon: FaNetworkWired, perm: "reportingHierarchy.view" },
    ],
  },
  {
    groupId: "subscription",
    groupTitle: "Subscription",
    groupIcon: FaCrown,
    tabs: [
      { key: "subscription", label: "Plan & Billing", icon: FaCrown, perm: "organization.view" },
    ],
  },
  {
    groupId: "workplace",
    groupTitle: "Workplace",
    groupIcon: FaMapMarkerAlt,
    tabs: [
      { key: "locations", label: "Locations", icon: FaMapMarkerAlt, perm: "location.view" },
      { key: "work-calendars", label: "Work Calendars", icon: FaCalendarWeek, perm: "workCalendar.view" },
    ],
  },
  {
    groupId: "hr-masters",
    groupTitle: "HR Masters",
    groupIcon: FaLayerGroup,
    tabs: [
      { key: "job-grades", label: "Job Grades", icon: FaLayerGroup, perm: "jobGrade.view" },
      { key: "shifts", label: "Shifts", icon: FaClock, perm: "shift.view" },
      { key: "holiday-calendars", label: "Holiday Calendars", icon: FaUmbrellaBeach, perm: "holidayCalendar.view" },
      { key: "leave-settings", label: "Leave Settings", icon: FaCalendarCheck, perm: "leave.policy.manage" },
      { key: "financial-years", label: "Financial Years", icon: FaCalendarAlt, perm: "financialYear.view" },
      { key: "cost-centers", label: "Cost Centers", icon: FaMoneyCheckAlt, perm: "costCenter.view" },
    ],
  },
];

const STANDALONE_SECTIONS = ["edit-profile", "profile"];

const ALL_TABS = ORG_NAV_GROUPS.flatMap((g) => g.tabs);

const isKnownSection = (sec) =>
  Boolean(sec) && (ALL_TABS.some((t) => t.key === sec) || STANDALONE_SECTIONS.includes(sec));

const getStr = (val, fallback = "") => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") return val.trim() !== "" ? val.trim() : fallback;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (typeof val === "object") {
    if (val.url) return String(val.url);
    if (val.secure_url) return String(val.secure_url);
    if (val.path) return String(val.path);
    if (val.src) return String(val.src);
    if (val.location) return String(val.location);
    if (val.name) return String(val.name);
    if (val.code) return String(val.code);
  }
  return fallback;
};

function Organisation() {
  const { section } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const { organization, branches, refreshOrganization, refreshBranches } = useBranch();
  const dispatch = useDispatch();
  const orgProfile = useSelector(selectOrgProfile);

  const isOwnerUser =
    user?.isOwner === true ||
    String(user?.roleCode || "").toUpperCase() === "OWNER" ||
    user?.priority === 1 ||
    user?.permissions?.includes("*");

  const assignedBranch = useMemo(() => {
    const uBId =
      user?.branchId?._id ||
      user?.branchId ||
      user?.primaryBranchId?._id ||
      user?.primaryBranchId;
    if (uBId && Array.isArray(branches) && branches.length > 0) {
      const match = branches.find((b) => String(b._id || b.id) === String(uBId));
      if (match) return match;
    }
    if (user?.branch && typeof user.branch === "object") return user.branch;
    if (user?.branchId && typeof user.branchId === "object") return user.branchId;
    if (!isOwnerUser && Array.isArray(branches) && branches.length === 1) return branches[0];
    return null;
  }, [branches, user, isOwnerUser]);

  const assignedBranchName = assignedBranch?.branchName || user?.branchName || "";
  const assignedBranchCode = assignedBranch?.branchCode || user?.branchCode || "";
  const assignedBranchCity = assignedBranch?.city || user?.branchCity || "";

  const [orgData, setOrgData] = useState(organization || null);
  const [loadingOrg, setLoadingOrg] = useState(!organization);
  const [activeTab, setActiveTab] = useState("overview");
  const [, setActiveCategory] = useState("Overview");

  const isOwner =
    user?.roleCode === "OWNER" ||
    user?.priority === 1 ||
    user?.role === "OWNER" ||
    user?.permissions?.includes("*");

  const canEdit = Boolean(
    (hasPermission && (hasPermission("organization.update") || hasPermission("organisation.update"))) ||
    isOwner
  );

  const loadOrg = useCallback(async () => {
    try {
      await dispatch(fetchOrgResource({ key: "profile", force: true })).catch(() => null);
    } catch (err) {
      console.warn("Could not load organization in parent header:", err);
    } finally {
      setLoadingOrg(false);
    }
  }, [dispatch]);

  useEffect(() => {
    if (orgProfile) {
      setOrgData(normalizeOrganization(orgProfile) || orgProfile);
      setLoadingOrg(false);
    } else if (organization) {
      setOrgData(normalizeOrganization(organization) || organization);
      setLoadingOrg(false);
    } else {
      try {
        const cached = localStorage.getItem("cached_org_profile");
        if (cached) {
          setOrgData(normalizeOrganization(JSON.parse(cached)));
        }
      } catch (e) {
        // corrupt cache: ignore
      }
    }
  }, [orgProfile, organization]);

  const handleOrgCreated = useCallback(
    async (newOrg) => {
      const norm = normalizeOrganization(newOrg) || newOrg;
      setOrgData(norm);
      dispatch(setOrgResource({ key: "profile", data: norm }));
      dispatch(invalidateOrgResource("structure"));
      if (refreshOrganization) await refreshOrganization();
      if (refreshBranches) await refreshBranches();
      loadOrg();
    },
    [dispatch, loadOrg, refreshOrganization, refreshBranches]
  );

  const handleOrgUpdated = useCallback((updated) => {
    if (updated) {
      const norm = normalizeOrganization(updated) || updated;
      setOrgData(norm);
      dispatch(setOrgResource({ key: "profile", data: norm }));
    }
    loadOrg();
  }, [dispatch, loadOrg]);

  useEffect(() => {
    loadOrg();
  }, [loadOrg]);

  useEffect(() => {
    if (section === "settings") {
      navigate("/settings/organization", { replace: true });
      return;
    }
    if (section === "branch-settings") {
      navigate("/settings/branches", { replace: true });
      return;
    }
    if (section === "attendance") {
      navigate("/attendance", { replace: true });
      return;
    }
    if (section === "holidays") {
      setActiveTab("holiday-calendars");
      setActiveCategory("HR Masters");
      return;
    }
    if (section === "teams") {
      navigate("/people/teams", { replace: true });
      return;
    }
    if (section === "hierarchy" || section === "reporting" || section === "reporting-hierarchy") {
      navigate("/people/hierarchy", { replace: true });
      return;
    }
    if (section === "profile") {
      setActiveTab("overview");
      setActiveCategory("Overview");
    } else if (isKnownSection(section)) {
      setActiveTab(section);
      const foundGroup = ORG_NAV_GROUPS.find((g) => g.tabs.some((t) => t.key === section));
      if (foundGroup) setActiveCategory(foundGroup.groupTitle);
    } else if (section === "users" || section === "roles") {
      navigate(`/${section}`, { replace: true });
      return;
    } else if (section === "organization-access") {
      navigate("/settings/organization", { replace: true });
      return;
    } else {
      setActiveTab("overview");
      setActiveCategory("Overview");
    }
  }, [section, location.pathname, navigate]);

  const handleTabSelect = (tabKey) => {
    if (tabKey === "branches") {
      navigate("/organisation/branches");
      return;
    }
    if (tabKey === "settings") {
      navigate("/settings/organization");
      return;
    }
    if (tabKey === "branch-settings") {
      navigate("/settings/branches");
      return;
    }
    if (tabKey === "teams") {
      navigate("/people/teams");
      return;
    }
    if (tabKey === "hierarchy" || tabKey === "reporting" || tabKey === "reporting-hierarchy") {
      navigate("/people/hierarchy");
      return;
    }
    if (tabKey === "attendance") {
      navigate("/attendance");
      return;
    }
    if (tabKey === "profile") {
      tabKey = "overview";
    }
    setActiveTab(tabKey);
    const foundGroup = ORG_NAV_GROUPS.find((g) => g.tabs.some((t) => t.key === tabKey));
    if (foundGroup) setActiveCategory(foundGroup.groupTitle);

    if (tabKey === "overview") {
      navigate("/organisation");
    } else {
      navigate(`/organisation/${tabKey}`);
    }
  };

  const handleCategorySelect = (group) => {
    setActiveCategory(group.groupTitle);
    const hasCurrentTab = group.tabs.some((t) => t.key === activeTab);
    if (!hasCurrentTab && group.tabs.length > 0) {
      handleTabSelect(group.tabs[0].key);
    }
  };

  const [copiedCode, setCopiedCode] = useState(false);

  const copyToClipboard = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
    if (fieldName) {
      toast.success("Copied to clipboard", `${fieldName} copied successfully.`);
    }
  };

  const storedOrgId = localStorage.getItem("organizationId") || localStorage.getItem("tenantId");
  const hasNoOrg = !loadingOrg && !orgData && !user?.organizationId && !storedOrgId;

  const currentOrg = useMemo(() => {
    return orgData ? normalizeOrganization(orgData) || orgData : null;
  }, [orgData]);

  const orgInitials = useMemo(() => {
    const name = getStr(currentOrg?.displayName || currentOrg?.organizationName, "HRMS");
    return name
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [currentOrg]);

  const overviewProfileReadiness = useMemo(() => {
    if (!currentOrg) return 0;
    const checks = [
      Boolean(getStr(currentOrg.organizationName || currentOrg.displayName)),
      Boolean(getStr(currentOrg.organizationCode)),
      Boolean(getStr(currentOrg.email)),
      Boolean(getStr(currentOrg.phone)),
      Boolean(getStr(currentOrg.address) && getStr(currentOrg.city)),
      Boolean(getStr(currentOrg.pan || currentOrg.panNumber || currentOrg.panNo)),
      Boolean(getStr(currentOrg.gstin || currentOrg.gstNo || currentOrg.gstNumber || currentOrg.gst)),
      Boolean(getStr(currentOrg.logo)),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [currentOrg]);

  const renderActiveSection = () => {
    switch (activeTab) {
      case "edit-profile":
        return (
          <EditOrgProfilePage
            orgData={currentOrg}
            onBack={() => handleTabSelect("overview")}
            onOrgUpdated={handleOrgUpdated}
          />
        );
      case "profile":
      case "overview":
        return (
          <OrgOverview
            orgData={currentOrg}
            onNavigateTab={handleTabSelect}
            onOrgUpdated={handleOrgUpdated}
          />
        );
      case "branches":
        return <Navigate to="/organisation/branches" replace />;
      case "subscription":
        return <SubscriptionSection />;
      case "departments":
        return <DepartmentsSection />;
      case "designations":
        return <DesignationsSection />;
      case "teams":
        return <TeamsSection />;
      case "hierarchy":
      case "reporting":
      case "reporting-hierarchy":
        return <ReportingHierarchySection />;
      case "locations":
        return <LocationsSection />;
      case "job-grades":
        return <JobGradesSection />;
      case "cost-centers":
        return <CostCentersSection />;
      case "work-calendars":
        return <WorkCalendarsSection />;
      case "attendance":
        return <Navigate to="/attendance" replace />;
      case "shifts":
        return <ShiftsSection />;
      case "holiday-calendars":
        return <HolidayCalendarsSection />;
      case "leave-settings":
        return <LeaveSettingsSection />;
      case "financial-years":
        return <FinancialYearsSection />;
      case "users":
      case "roles":
        return <Navigate to={`/${activeTab}`} replace />;
      case "organization-access":
        return <Navigate to="/settings/organization" replace />;
      case "settings":
      case "branch-settings":
        return <Navigate to={activeTab === "branch-settings" ? "/settings/branches" : "/settings/organization"} replace />;
      default:
        return (
          <OrgOverview
            orgData={currentOrg}
            onNavigateTab={handleTabSelect}
            onOrgUpdated={handleOrgUpdated}
          />
        );
    }
  };

  if (loadingOrg && !currentOrg) {
    return (
      <PageShell className="org-dashboard-container">
        <div className="org-loader-container-full">
          <div className="spinner-border" style={{ color: "var(--color-brand)", width: "3rem", height: "3rem" }} role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
          <div className="mt-3 fw-bold" style={{ color: "#77736B", fontSize: "0.95rem" }}>
            Loading Enterprise Organization Hub...
          </div>
        </div>
      </PageShell>
    );
  }

  // First-Time Setup Wizard if no organization exists
  if (hasNoOrg) {
    if (isOwner) {
      return (
        <PageShell className="org-dashboard-container">
          <OrgSetupWizard onOrgCreated={handleOrgCreated} />
        </PageShell>
      );
    }
    return (
      <PageShell className="org-dashboard-container p-4 text-center">
        <div className="onboarding-dash-card p-5 bg-white mx-auto shadow-sm" style={{ maxWidth: 640 }}>
          <FaBuilding className="text-warning fs-1 mb-3" />
          <h4 className="fw-bold text-dark">No Organization Setup Found</h4>
          <p className="text-muted">
            Your organization has not been configured yet. Please contact your organization administrator or owner to complete the initial setup.
          </p>
        </div>
      </PageShell>
    );
  }

  // Dedicated Edit Profile Full Page
  if (activeTab === "edit-profile") {
    return (
      <PageShell className="org-dashboard-container">
        <EditOrgProfilePage
          orgData={currentOrg}
          onBack={() => handleTabSelect("overview")}
          onOrgUpdated={handleOrgUpdated}
        />
      </PageShell>
    );
  }

  const isMasterWorkspaceView = !["overview", "profile", "edit-profile", "subscription"].includes(activeTab);

  const quickActionsMenu = (compact = false) => (
    <Dropdown className="org-quick-actions-dropdown">
      <Dropdown.Toggle
        className="org-btn-quick-actions"
        style={compact ? { height: "32px", padding: "0 12px", fontSize: "12px", display: "inline-flex", alignItems: "center" } : undefined}
      >
        <FaBolt className="me-1 text-warning" size={compact ? 11 : 13} /> Quick Actions
      </Dropdown.Toggle>
      <Dropdown.Menu align="end" className="org-dropdown-menu shadow">
        <Dropdown.Item onClick={() => handleTabSelect("departments")}>
          <FaPlus className="me-2 text-primary" /> Add Department
        </Dropdown.Item>
        {(isOwnerUser || (hasPermission && hasPermission("branch.create"))) && (
          <Dropdown.Item onClick={() => navigate("/organisation/branches?action=create")}>
            <FaPlus className="me-2 text-success" /> Add Branch
          </Dropdown.Item>
        )}
        <Dropdown.Item onClick={() => handleTabSelect("hierarchy")}>
          <FaPlus className="me-2 text-info" /> Add Employee Hierarchy
        </Dropdown.Item>
        <Dropdown.Item onClick={() => handleTabSelect("locations")}>
          <FaPlus className="me-2 text-warning" /> Add Location
        </Dropdown.Item>
        <Dropdown.Item onClick={() => handleTabSelect("shifts")}>
          <FaPlus className="me-2 text-danger" /> Configure Shift
        </Dropdown.Item>
        <Dropdown.Item onClick={() => handleTabSelect("work-calendars")}>
          <FaPlus className="me-2 text-success" /> Configure Work Calendar
        </Dropdown.Item>
        <Dropdown.Item onClick={() => handleTabSelect("holiday-calendars")}>
          <FaPlus className="me-2 text-primary" /> Configure Holiday Calendar
        </Dropdown.Item>
        <Dropdown.Item onClick={() => handleTabSelect("leave-settings")}>
          <FaPlus className="me-2 text-info" /> Configure Leave Types
        </Dropdown.Item>
        {(isOwnerUser || (hasPermission && hasPermission("organizationSettings.view"))) && (
          <>
            <Dropdown.Divider />
            <Dropdown.Item onClick={() => navigate("/settings/organization")}>
              <FaCog className="me-2 text-secondary" /> Global Settings
            </Dropdown.Item>
          </>
        )}
      </Dropdown.Menu>
    </Dropdown>
  );

  return (
    <PageShell className={`org-dashboard-container ${isMasterWorkspaceView ? "" : "org-exec-shell"}`.trim()}>
      {isMasterWorkspaceView ? null : activeTab === "subscription" ? (
        <PageHeader
          className="mb-4"
          icon={<LuReceipt size={20} />}
          title="Plan & Billing"
          subtitle="Your plan, what it includes, and how much of it you are using."
          actions={quickActionsMenu(false)}
        />
      ) : (
        <section className="org-exec-hero mb-3" aria-label="Organization Headquarters Overview">
          {/* Subtle architectural geometric pattern (theme-neutral slate) */}
          <svg className="org-exec-hero-pattern" viewBox="0 0 600 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
            <defs>
              <pattern id="org-exec-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(255, 255, 255, 0.06)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="600" height="220" fill="url(#org-exec-grid)" />
            <circle cx="520" cy="40" r="140" fill="rgba(255, 255, 255, 0.035)" />
            <circle cx="440" cy="180" r="95" fill="rgba(255, 255, 255, 0.025)" />
          </svg>

          <div className="org-exec-hero-inner">
            <div className="org-exec-identity">
              {/* Modern Architectural Organization Crest / Logo */}
              <div className="org-exec-crest-wrap">
                {orgData && resolveMediaUrl(getStr(orgData.logo)) ? (
                  <img
                    key={resolveMediaUrl(getStr(orgData.logo))}
                    src={resolveMediaUrl(getStr(orgData.logo))}
                    alt="Organization logo"
                    className="org-exec-crest-img"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      if (e.currentTarget.nextElementSibling) {
                        e.currentTarget.nextElementSibling.style.display = "flex";
                      }
                    }}
                  />
                ) : null}
                <div
                  className="org-exec-crest-emblem"
                  style={{ display: orgData && resolveMediaUrl(getStr(orgData.logo)) ? "none" : "flex" }}
                >
                  <svg className="org-exec-crest-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <path
                      d="M32 4L56 17.5V46.5L32 60L8 46.5V17.5L32 4Z"
                      fill="rgba(255, 255, 255, 0.08)"
                      stroke="rgba(255, 255, 255, 0.45)"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M32 10L50 20.5V43.5L32 54L14 43.5V20.5L32 10Z"
                      stroke="rgba(255, 255, 255, 0.2)"
                      strokeWidth="1"
                    />
                  </svg>
                  <span className="org-exec-crest-initials">{orgInitials}</span>
                </div>
                <span className="org-exec-crest-pulse" title="Verified Organization Active" />
              </div>

              {/* Brand Headline & Architectural Metadata */}
              <div className="min-w-0 flex-grow-1">
                <div className="org-exec-eyebrow-row">
                  <span className="org-exec-eyebrow">Organization HQ</span>
                  {orgData && (
                    <span className="org-exec-status-badge">
                      <span className="org-exec-status-dot" />
                      Active Account
                    </span>
                  )}
                  {orgData && getStr(orgData.organizationType) && (
                    <span className="org-exec-entity-chip">
                      {getStr(orgData.organizationType).replace(/_/g, " ")}
                    </span>
                  )}
                  {!isOwnerUser && assignedBranchName ? (
                    <span className="org-exec-scope-chip" title={assignedBranchCity || undefined}>
                      {assignedBranchName}{assignedBranchCode ? ` (${assignedBranchCode})` : ""}
                    </span>
                  ) : isOwnerUser && orgData ? (
                    <span className="org-exec-scope-chip">All Branches</span>
                  ) : null}
                </div>

                <h1 className="org-exec-title">
                  {getStr(orgData?.displayName || orgData?.organizationName, "Enterprise Organization")}
                </h1>

                {orgData && (
                  <div className="org-exec-meta-strip">
                    {getStr(orgData.organizationCode) && (
                      <button
                        type="button"
                        className="org-exec-meta-chip org-exec-copy-chip"
                        onClick={() => copyToClipboard(getStr(orgData.organizationCode), "Organization Code")}
                        title="Click to copy Organization Code"
                      >
                        <span className="font-monospace fw-bold">{getStr(orgData.organizationCode)}</span>
                        {copiedCode ? <LuCheck size={12} /> : <LuCopy size={12} />}
                      </button>
                    )}
                    {getStr(orgData.industry) && (
                      <span className="org-exec-meta-chip">
                        <LuBriefcase size={13} aria-hidden="true" />
                        <span>{getStr(orgData.industry)}</span>
                      </span>
                    )}
                    {[getStr(orgData.city), getStr(orgData.country)].filter(Boolean).join(", ") && (
                      <span className="org-exec-meta-chip">
                        <LuMapPin size={13} aria-hidden="true" />
                        <span>{[getStr(orgData.city), getStr(orgData.country)].filter(Boolean).join(", ")}</span>
                      </span>
                    )}
                    <span className="org-exec-meta-chip">
                      <LuCalendar size={13} aria-hidden="true" />
                      <span>FY {formatFinancialYearPeriod(getStr(orgData.financialYearStart, "04-01"))}</span>
                    </span>
                    <span className="org-exec-meta-chip">
                      <LuGlobe size={13} aria-hidden="true" />
                      <span>{[getStr(orgData.currency), getStr(orgData.timeZone, "Asia/Kolkata")].filter(Boolean).join(" · ")}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Executive Dock: Readiness + Primary CTAs */}
            <div className="org-exec-actions-dock">
              {orgData && (
                <div className="org-exec-readiness-box" title="Company profile completeness">
                  <div className="org-exec-readiness-meta">
                    <span className="org-exec-readiness-label">Profile Readiness</span>
                    <span className="org-exec-readiness-pct">{overviewProfileReadiness}%</span>
                  </div>
                  <div className="org-exec-readiness-track">
                    <div className="org-exec-readiness-fill" style={{ width: `${overviewProfileReadiness}%` }} />
                  </div>
                </div>
              )}

              <div className="d-flex align-items-center gap-2 flex-wrap justify-content-end">
                {canEdit && orgData && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="org-exec-edit-btn d-inline-flex align-items-center gap-2"
                    onClick={() => handleTabSelect("edit-profile")}
                  >
                    <LuPencil size={14} className="me-1" aria-hidden="true" />
                    <span>Edit Profile</span>
                  </Button>
                )}
                {quickActionsMenu(false)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── ACTIVE MODULE VIEWPORT ── */}
      <div className="org-tab-content-area">
        {renderActiveSection()}
      </div>
    </PageShell>
  );
}

export default Organisation;
