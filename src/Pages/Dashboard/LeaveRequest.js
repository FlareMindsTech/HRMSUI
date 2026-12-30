import React, { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../Components/Common/Button";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import {
  Row,
  Col,
  Card,
  Form,
  Table,
  Tab,
  Badge,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import {
  FaCalendarAlt, FaClock, FaCheckCircle,
  FaTimesCircle, FaPlus, FaBan, FaHistory, FaUserCheck, FaExclamationTriangle, FaUsers, FaUndo
} from "react-icons/fa";
import { LuArrowRight } from "react-icons/lu";
import { useSelector } from 'react-redux';
import { selectAuthUser, useHasPermission } from '../../redux/slices/authSlice';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import EmptyState from '../../Components/Common/EmptyState';
import DataTable from '../../Components/Common/DataTable';
import SearchInput from '../../Components/Common/SearchInput';
import PaginationBar from '../../Components/Common/PaginationBar';
import ConfirmModal from '../../Components/Common/ConfirmModal';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import NoticePeriodCard from '../../Components/Common/NoticePeriodCard';
import { toast } from '../../Components/Common/StateToast';
import {
  applyLeaveApi,
  fetchLeaveBalanceApi,
  fetchMyLeavesApi,
  fetchTeamLeavesApi,
  fetchAllLeavesApi,
  fetchPendingApprovalLeavesApi,
  fetchLeavesDecidedByMeApi,
  cancelLeaveApi,
  approveLeaveApi,
  rejectLeaveApi,
  fetchLeaveAuditApi,
  fetchLeaveTypesApi,
  calculateLeaveDaysApi,
  fetchEffectiveLeaveViewConfigApi
} from "../../Api/leave/leave";
import { MyCompOffCard, PendingCompOffCard } from "../../Components/Leave/CompOffPanel";
import "./LeaveRequest.css";
import { formatShortDate } from '../../utils/dateFormatter';

const entitlementHelperText = (balance) => {
  const basis = balance?.entitlementBasis || {};
  if (basis.fallback) return "Joining date unavailable — full entitlement applied";
  const formatDate = (value) => (value
    ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "");
  if (basis.frequency === "Monthly" || basis.frequency === "Quarterly") {
    const per = Number(basis.perPeriodDays || 0);
    const period = basis.frequency === "Monthly" ? "month" : "quarter";
    const next = basis.nextCreditAt
      ? new Date(basis.nextCreditAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
      : null;
    return `Accrues ${per} day${per === 1 ? "" : "s"} per ${period}${next ? ` (next credit ${next})` : ""}`;
  }
  if (basis.frequency === "None") return "No automatic accrual — HR adjustments only";
  if (basis.joiningDate && basis.prorated) {
    return `Prorated from joining date ${formatDate(basis.joiningDate)}`;
  }
  return null;
};

function LeaveRequest({ page = "my-leave" }) {
  const user = useSelector(selectAuthUser);
  const hasPermission = useHasPermission();
  const [searchParams, setSearchParams] = useSearchParams();

  const canReadOwn = hasPermission("leave.read.own");
  const canCreateOwn = hasPermission("leave.create.own") || hasPermission("leave.apply");
  const canCancelOwn = hasPermission("leave.cancel.own") || hasPermission("leave.cancel");
  const canReadTeam = hasPermission("leave.read.team");
  const canReadAll = hasPermission("leave.read.all");
  const canApprove = hasPermission("leave.approve");
  const canReject = hasPermission("leave.reject");
  const canAudit = hasPermission("leave.audit");
  const canConfigureApproval = hasPermission("approval.configure");

  // Configurable Role-Based View Configuration State
  const [effectiveViewConfig, setEffectiveViewConfig] = useState(null);
  const [viewConfigLoading, setViewConfigLoading] = useState(true);

  const routeFilter = searchParams.get("filter");
  const canActOnLeave = canApprove || canReject;
  const initialApprovalFilter =
    routeFilter === "team" && canReadTeam
      ? "team"
      : routeFilter === "decided" && canActOnLeave
        ? "decided"
        : canActOnLeave
          ? "pending"
          : "team";
  const [approvalFilter, setApprovalFilter] = useState(initialApprovalFilter);
  const activeTab = page === "approvals"
    ? approvalFilter === "team" ? "team" : "approvals"
    : page;

  // Load Effective Role-Based View Config
  const loadEffectiveViewConfig = useCallback(async () => {
    try {
      const res = await fetchEffectiveLeaveViewConfigApi();
      if (res?.data) {
        setEffectiveViewConfig(res.data);
        return res.data;
      }
    } catch (err) {
      console.warn("Could not load effective leave view config, falling back to RBAC defaults:", err);
    } finally {
      setViewConfigLoading(false);
    }
    return null;
  }, []);

  // Each route exposes one permission-checked view; team requests are a filter
  // within the approvals workspace rather than a separate page.
  const isTabVisible = useCallback((tabKey) => {
    if (tabKey !== activeTab) return false;
    if (tabKey === "my-leave") {
      return canReadOwn;
    }
    if (tabKey === "approvals") {
      return canActOnLeave;
    }
    if (tabKey === "team") {
      if (!canReadTeam) return false;
      return true;
    }
    if (tabKey === "all") {
      return canReadAll;
    }
    if (tabKey === "calendar") {
      return canReadTeam || canReadAll;
    }
    return false;
  }, [activeTab, canReadOwn, canActOnLeave, canReadTeam, canReadAll]);

  // Determine Action Permission (Defense in Depth: explicit permission AND configured permitted action)
  const isActionPermitted = useCallback((actionKey) => {
    if (actionKey === "apply_leave") {
      if (!canCreateOwn) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("apply_leave") : true;
    }
    if (actionKey === "cancel_leave") {
      if (!canCancelOwn) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("cancel_leave") : true;
    }
    if (actionKey === "approve_leave") {
      if (!canApprove) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("approve_leave") : true;
    }
    if (actionKey === "reject_leave") {
      if (!canReject) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("reject_leave") : true;
    }
    if (actionKey === "view_audit") {
      if (!canAudit) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("view_audit") : true;
    }
    if (actionKey === "manage_workflow") {
      if (!canConfigureApproval) return false;
      return effectiveViewConfig?.permittedActions ? effectiveViewConfig.permittedActions.includes("manage_workflow") : true;
    }
    return false;
  }, [canCreateOwn, canCancelOwn, canApprove, canReject, canAudit, canConfigureApproval, effectiveViewConfig]);

  // Load optional action customization without changing the route's selected view.
  useEffect(() => {
    loadEffectiveViewConfig();
  }, [loadEffectiveViewConfig]);

  // Data States
  const [balance, setBalance] = useState(null);
  const [dynamicBalancesList, setDynamicBalancesList] = useState([]);
  const [myLeaves, setMyLeaves] = useState([]);
  const [teamLeaves, setTeamLeaves] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);
  const [pendingApprovalLeaves, setPendingApprovalLeaves] = useState([]);
  const [decidedByMeLeaves, setDecidedByMeLeaves] = useState([]);
  const [loading, setLoading] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Page-level messages use the global unified StateToast system. Field-level
  // validation hints stay inline beside the invalid input.
  useEffect(() => {
    if (errorMsg) toast.error("Leave request failed", errorMsg);
  }, [errorMsg]);

  useEffect(() => {
    if (successMsg) toast.success("Success", successMsg);
  }, [successMsg]);

  // Form State
  // Local date (toISOString is UTC and shows yesterday before 05:30 IST).
  const localKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayStr = localKey(new Date());
  // Default the form to the next weekday so a weekend visit does not open on an error.
  const defaultLeaveDate = (() => {
    const d = new Date();
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return localKey(d);
  })();
  const [availableLeaveTypes, setAvailableLeaveTypes] = useState([]);
  const [formData, setFormData] = useState({
    leaveType: "",
    leaveTypeId: null,
    startDate: defaultLeaveDate,
    endDate: defaultLeaveDate,
    isHalfDay: false,
    halfDayPeriod: "Morning",
    reason: ""
  });
  const [calculationPreview, setCalculationPreview] = useState(null);
  const [calculatingDays, setCalculatingDays] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formValidationErr, setFormValidationErr] = useState("");

  // Modal States
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Cancel-confirmation Modal State (replaces window.confirm)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [pendingCancelId, setPendingCancelId] = useState(null);

  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditData, setAuditData] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);

  // Filters & Pagination State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 5;

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (val) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  const handleTypeFilterChange = (val) => {
    setTypeFilter(val);
    setCurrentPage(1);
  };

  const handleApprovalFilterChange = (filter) => {
    if (filter === "team" && !canReadTeam) return;
    if (filter !== "team" && !canActOnLeave) return;
    setApprovalFilter(filter);
    setSearchParams(filter === "pending" ? {} : { filter }, { replace: true });
    setCurrentPage(1);
    setErrorMsg("");
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setTypeFilter("ALL");
    setCurrentPage(1);
  };

  const formatLeaveDateRange = (item) => {
    if (!item?.startDate) return "-";
    const startStr = new Date(item.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    if (!item.endDate) return startStr;
    const endStr = new Date(item.endDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return startStr === endStr ? startStr : `${startStr} - ${endStr}`;
  };

  const formatLeaveDuration = (item) => {
    if (!item) return "-";
    const days = item.totalDays ?? (item.isHalfDay ? 0.5 : 1.0);
    return item.isHalfDay ? `Half Day (${item.halfDayPeriod || "0.5d"})` : `${days} Day${days === 1 ? "" : "s"}`;
  };

  const getLeaveTypeName = useCallback((item) => {
    if (!item) return "-";
    if (item.leaveTypeId?.name) return item.leaveTypeId.name;
    if (typeof item.leaveTypeId === "string") {
      const found = availableLeaveTypes.find((lt) => lt._id === item.leaveTypeId);
      if (found?.name) return found.name;
    }
    if (item.leaveType) {
      const found = availableLeaveTypes.find((lt) => lt.code === item.leaveType);
      if (found?.name) return found.name;
      return item.leaveType;
    }
    return "Leave";
  }, [availableLeaveTypes]);

  const renderLeaveTypeBadge = useCallback((item, extraText = "") => {
    const name = getLeaveTypeName(item);
    const code = item.leaveTypeId?.code || item.leaveType;
    const leaveTypeObj = (item.leaveTypeId && typeof item.leaveTypeId === "object")
      ? item.leaveTypeId
      : availableLeaveTypes.find((lt) => lt.code === code || lt._id === item.leaveTypeId);

    const badgeColor = leaveTypeObj?.color || "#3B82F6";
    const customStyle = {
      backgroundColor: `${badgeColor}18`,
      color: badgeColor,
      border: `1px solid ${badgeColor}40`,
    };

    return (
      <span className="leave-type-badge custom" style={customStyle}>
        {name}{extraText ? ` ${extraText}` : ""}
      </span>
    );
  }, [getLeaveTypeName, availableLeaveTypes]);

  // Load Dynamic Leave Types
  useEffect(() => {
    fetchLeaveTypesApi({ activeOnly: "true" })
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || [];
        if (list.length > 0) {
          setAvailableLeaveTypes(list);
          setFormData((prev) => ({
            ...prev,
            leaveType: list[0].code,
            leaveTypeId: list[0]._id,
          }));
        }
      })
      .catch(() => {});
  }, []);

  // Load Balance
  const loadBalance = useCallback(async () => {
    if (!canReadOwn) return;
    try {
      setBalanceLoading(true);
      const res = await fetchLeaveBalanceApi();
      if (res?.data?.balance) {
        setBalance(res.data.balance);
      }
      if (res?.data?.balances) {
        setDynamicBalancesList(res.data.balances);
      }
    } catch (err) {
      console.warn("Balance load warning:", err.message);
    } finally {
      setBalanceLoading(false);
    }
  }, [canReadOwn]);

  // Load My Leaves
  const loadMyLeaves = useCallback(async () => {
    if (!canReadOwn) return;
    try {
      setLoading(true);
      const res = await fetchMyLeavesApi();
      if (res?.data) {
        setMyLeaves(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [canReadOwn]);

  // Load Team Leaves
  const loadTeamLeaves = useCallback(async () => {
    if (!canReadTeam) return;
    try {
      setLoading(true);
      const res = await fetchTeamLeavesApi();
      if (res?.data) {
        setTeamLeaves(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [canReadTeam]);

  // Load All Leaves
  const loadAllLeaves = useCallback(async () => {
    if (!canReadAll) return;
    try {
      setLoading(true);
      const res = await fetchAllLeavesApi();
      if (res?.data) {
        setAllLeaves(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [canReadAll]);

  // Approvals queue for users with approval rights but restricted leave reads.
  const loadPendingApprovalLeaves = useCallback(async () => {
    if (!canActOnLeave) return;
    try {
      setLoading(true);
      const res = await fetchPendingApprovalLeavesApi();
      setPendingApprovalLeaves(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [canActOnLeave]);

  const loadDecidedByMeLeaves = useCallback(async () => {
    if (!canActOnLeave) return;
    try {
      setLoading(true);
      const res = await fetchLeavesDecidedByMeApi();
      setDecidedByMeLeaves(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [canActOnLeave]);

  useEffect(() => {
    if (activeTab === "my-leave") {
      loadBalance();
      loadMyLeaves();
    } else if (activeTab === "approvals") {
      if (approvalFilter === "decided") loadDecidedByMeLeaves();
      else loadPendingApprovalLeaves();
    } else if (activeTab === "team") {
      loadTeamLeaves();
    } else if (activeTab === "all") {
      loadAllLeaves();
    } else if (activeTab === "calendar") {
      if (canReadAll) loadAllLeaves();
      else loadTeamLeaves();
    }
  }, [
    activeTab,
    approvalFilter,
    loadBalance,
    loadMyLeaves,
    loadTeamLeaves,
    loadAllLeaves,
    loadPendingApprovalLeaves,
    loadDecidedByMeLeaves,
    canReadAll,
  ]);

  // Resolve Effective Policy for currently selected leave type
  const activeEffectivePolicy = React.useMemo(() => {
    if (!formData.leaveType && !formData.leaveTypeId) return null;
    const match = dynamicBalancesList.find(
      (item) =>
        item.leaveType?.code === formData.leaveType ||
        item.leaveType?._id === formData.leaveTypeId
    );
    return match?.effectivePolicy || calculationPreview?.effectivePolicy || null;
  }, [formData.leaveType, formData.leaveTypeId, dynamicBalancesList, calculationPreview?.effectivePolicy]);

  // Compute dynamic minimum start date based on policy backdated allowance
  const minStartDate = React.useMemo(() => {
    const allowBackdated = activeEffectivePolicy?.allowBackdatedDays || 0;
    if (allowBackdated > 0) {
      const d = new Date();
      d.setDate(d.getDate() - allowBackdated);
      return d.toISOString().split("T")[0];
    }
    return todayStr;
  }, [activeEffectivePolicy, todayStr]);

  // Live Working Days Calculation Preview & Policy Feedback
  useEffect(() => {
    if (!canCreateOwn || !formData.startDate) return;

    let isMounted = true;
    const timer = setTimeout(async () => {
      if (formData.isHalfDay && formData.endDate && formData.startDate !== formData.endDate) {
        if (isMounted) {
          setCalculationPreview(null);
          setFormValidationErr("Half-day leave can only be applied for a single working day.");
          setCalculatingDays(false);
        }
        return;
      }

      try {
        setCalculatingDays(true);
        const res = await calculateLeaveDaysApi({
          startDate: formData.startDate,
          endDate: formData.endDate || formData.startDate,
          isHalfDay: formData.isHalfDay,
          halfDayPeriod: formData.halfDayPeriod,
          leaveTypeId: formData.leaveTypeId || undefined,
        });
        if (isMounted && res?.data) {
          setCalculationPreview(res.data);
          const policyErrors = res.data.policyValidation?.errors || [];
          if (policyErrors.length > 0) {
            setFormValidationErr(policyErrors[0]);
          } else if (res.data.isHalfDay && res.data.totalWorkingDays !== 1) {
            setFormValidationErr("Half-day leave can only be applied for a single working day.");
          } else if (res.data.totalDays === 0) {
            setFormValidationErr("Selected date range has no working days (all days are weekly offs or holidays).");
          } else {
            setFormValidationErr("");
          }
        }
      } catch (err) {
        if (isMounted) {
          setCalculationPreview(null);
          setFormValidationErr(err.message || "Failed to calculate working days");
        }
      } finally {
        if (isMounted) setCalculatingDays(false);
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [canCreateOwn, formData.startDate, formData.endDate, formData.isHalfDay, formData.halfDayPeriod, formData.leaveTypeId]);

  // Form Input Change Handler
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === "checkbox" ? checked : value;

    if (name === "leaveType") {
      const selectedLt = availableLeaveTypes.find((lt) => lt.code === value);
      const match = dynamicBalancesList.find(
        (item) => item.leaveType?.code === value || item.leaveType?._id === selectedLt?._id
      );
      const policyForSelected = match?.effectivePolicy;

      setFormData((prev) => ({
        ...prev,
        leaveType: value,
        leaveTypeId: selectedLt?._id || null,
        isHalfDay: policyForSelected && !policyForSelected.allowHalfDay ? false : prev.isHalfDay
      }));
      return;
    }

    setFormData((prev) => {
      const updated = { ...prev, [name]: val };
      if (name === "isHalfDay") {
        if (val) {
          updated.endDate = updated.startDate;
          setFormValidationErr("");
        }
      }
      if (name === "startDate") {
        if (updated.isHalfDay) {
          updated.endDate = val;
        } else if (updated.endDate && updated.endDate < val) {
          updated.endDate = val;
        }
        if (val < minStartDate) {
          const allowBackdated = activeEffectivePolicy?.allowBackdatedDays || 0;
          setFormValidationErr(
            allowBackdated > 0
              ? `Selected date exceeds allowable backdated limit (${allowBackdated} day(s)).`
              : "Self-service leave cannot be requested for past dates."
          );
        } else {
          setFormValidationErr("");
        }
      } else if (name === "endDate") {
        if (updated.isHalfDay && val !== updated.startDate) {
          setFormValidationErr("Half-day leave can only be applied for a single working day.");
        } else if (val < updated.startDate) {
          setFormValidationErr("End date must be greater than or equal to start date.");
        } else {
          setFormValidationErr("");
        }
      }
      return updated;
    });
  };

  // Submit Leave Request Handler
  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setFormValidationErr("");

    if (!canCreateOwn) {
      setErrorMsg("You do not have permission to submit leave applications.");
      return;
    }

    // Client-side validations aligned with backend rules
    if (!formData.reason || formData.reason.trim().length < 5) {
      setFormValidationErr("Reason must be at least 5 characters long.");
      return;
    }

    // Check backdated policy allowance
    if (formData.startDate < todayStr) {
      const allowBackdated = activeEffectivePolicy?.allowBackdatedDays || 0;
      const todayDate = new Date(`${todayStr}T00:00:00Z`);
      const startDateObj = new Date(`${formData.startDate}T00:00:00Z`);
      const daysAgo = Math.round((todayDate - startDateObj) / (1000 * 60 * 60 * 24));
      if (allowBackdated <= 0) {
        setFormValidationErr("Self-service leave cannot be requested for past dates.");
        return;
      }
      if (daysAgo > allowBackdated) {
        setFormValidationErr(`Policy allows at most ${allowBackdated} backdated day(s). Date is ${daysAgo} day(s) in the past.`);
        return;
      }
    }

    // Check minimum advance notice policy
    if (activeEffectivePolicy?.minimumNoticeDays > 0) {
      const todayDate = new Date(`${todayStr}T00:00:00Z`);
      const startDateObj = new Date(`${formData.startDate}T00:00:00Z`);
      const diffDays = Math.round((startDateObj - todayDate) / (1000 * 60 * 60 * 24));
      if (diffDays < activeEffectivePolicy.minimumNoticeDays) {
        setFormValidationErr(`Policy requires at least ${activeEffectivePolicy.minimumNoticeDays} day(s) advance notice for this leave type.`);
        return;
      }
    }

    // Check consecutive days policy
    if (activeEffectivePolicy?.maximumConsecutiveDays > 0 && calculationPreview?.totalDays > activeEffectivePolicy.maximumConsecutiveDays) {
      setFormValidationErr(`Leave request exceeds maximum consecutive days allowed by policy (${activeEffectivePolicy.maximumConsecutiveDays} day(s)).`);
      return;
    }

    if (formData.endDate < formData.startDate) {
      setFormValidationErr("End date must be greater than or equal to start date.");
      return;
    }

    if (formData.isHalfDay && (formData.startDate !== formData.endDate || calculationPreview?.totalWorkingDays !== 1)) {
      setFormValidationErr("Half-day leave can only be applied for a single working day.");
      return;
    }

    if (formData.isHalfDay && activeEffectivePolicy && !activeEffectivePolicy.allowHalfDay) {
      setFormValidationErr("Half-day leave is not permitted by policy for this leave type.");
      return;
    }

    if (calculationPreview && calculationPreview.totalDays <= 0) {
      setFormValidationErr("Selected date range contains no working days (all dates are weekly offs or holidays).");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        leaveType: formData.leaveType,
        leaveTypeId: formData.leaveTypeId || undefined,
        startDate: formData.startDate,
        endDate: formData.endDate,
        isHalfDay: formData.isHalfDay,
        halfDayPeriod: formData.isHalfDay ? formData.halfDayPeriod : undefined,
        reason: formData.reason.trim()
      };

      await applyLeaveApi(payload);
      setSuccessMsg("Leave application submitted successfully!");
      setFormData((prev) => ({
        ...prev,
        startDate: defaultLeaveDate,
        endDate: defaultLeaveDate,
        isHalfDay: false,
        halfDayPeriod: "Morning",
        reason: ""
      }));
      setCalculationPreview(null);
      loadBalance();
      loadMyLeaves();
    } catch (err) {
      setErrorMsg(err.message || "Failed to submit leave application.");
    } finally {
      setSubmitting(false);
    }
  };

  // Cancel Pending Request Handler
  // Opens the shared ConfirmModal; the actual cancel runs in
  // handleConfirmCancel so accept/cancel semantics stay identical
  // to the previous window.confirm flow.
  const handleCancelRequest = (leaveId) => {
    const cleanId = leaveId?._id ? String(leaveId._id) : (leaveId ? String(leaveId) : "");
    if (!cleanId || cleanId === "undefined" || cleanId === "null") {
      setErrorMsg("Valid leave request ID is required for cancellation.");
      return;
    }
    setPendingCancelId(cleanId);
    setShowCancelConfirm(true);
  };

  const handleCloseCancelConfirm = () => {
    setShowCancelConfirm(false);
    setPendingCancelId(null);
  };

  const handleConfirmCancel = async () => {
    if (!pendingCancelId || typeof pendingCancelId !== "string" || !pendingCancelId.trim() || pendingCancelId === "undefined" || pendingCancelId === "null") {
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");

    try {
      setActionLoading(true);
      await cancelLeaveApi(pendingCancelId);
      setSuccessMsg("Leave request cancelled successfully.");
      setShowCancelConfirm(false);
      setPendingCancelId(null);
      loadBalance();
      loadMyLeaves();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Approve Request Handler
  const handleApproveRequest = async (leaveId) => {
    const cleanId = leaveId?._id ? String(leaveId._id) : (leaveId ? String(leaveId) : "");
    if (!cleanId || cleanId === "undefined" || cleanId === "null") {
      setErrorMsg("Valid leave request ID is required for approval.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");

    try {
      setActionLoading(true);
      await approveLeaveApi(cleanId);
      setSuccessMsg("Leave request approved successfully.");
      loadPendingApprovalLeaves();
      loadDecidedByMeLeaves();
      if (canReadTeam) loadTeamLeaves();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Reject Modal
  const openRejectModal = (leaveId) => {
    const cleanId = leaveId?._id ? String(leaveId._id) : (leaveId ? String(leaveId) : "");
    if (!cleanId || cleanId === "undefined" || cleanId === "null") {
      setErrorMsg("Valid leave request ID is required for rejection.");
      return;
    }
    setSelectedLeaveId(cleanId);
    setRejectionReasonInput("");
    setShowRejectModal(true);
  };

  // Confirm Reject Handler
  const handleConfirmReject = async () => {
    if (!selectedLeaveId || typeof selectedLeaveId !== "string" || !selectedLeaveId.trim() || selectedLeaveId === "undefined" || selectedLeaveId === "null") {
      setErrorMsg("Valid leave request ID is required for rejection.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");

    try {
      setActionLoading(true);
      await rejectLeaveApi(selectedLeaveId, rejectionReasonInput);
      setSuccessMsg("Leave request rejected.");
      setShowRejectModal(false);
      loadPendingApprovalLeaves();
      loadDecidedByMeLeaves();
      if (canReadTeam) loadTeamLeaves();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // View Audit History
  const handleViewAudit = async (leaveId) => {
    if (!canAudit) return;
    const cleanId = leaveId?._id ? String(leaveId._id) : (leaveId ? String(leaveId) : "");
    if (!cleanId || cleanId === "undefined" || cleanId === "null") {
      setErrorMsg("Valid leave request ID is required to inspect audit logs.");
      return;
    }
    try {
      setAuditLoading(true);
      setShowAuditModal(true);
      const res = await fetchLeaveAuditApi(cleanId);
      if (res?.data) {
        setAuditData(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message);
      setShowAuditModal(false);
    } finally {
      setAuditLoading(false);
    }
  };

  // Format Status Badge
  const getStatusBadge = (status) => {
    switch (status) {
      case "Approved":
        return <span className="leave-badge leave-badge-approved"><FaCheckCircle className="me-1" /> Approved</span>;
      case "Rejected":
        return <span className="leave-badge leave-badge-rejected"><FaTimesCircle className="me-1" /> Rejected</span>;
      case "Cancelled":
        return <span className="leave-badge leave-badge-cancelled"><FaBan className="me-1" /> Cancelled</span>;
      default:
        return <span className="leave-badge leave-badge-pending"><FaClock className="me-1" /> Pending</span>;
    }
  };

  // Pending Approvals List (Filtered for Approvers according to scope)
  const pendingApprovalsList = (pendingApprovalLeaves || []).filter((leave) => leave.status === "Pending");
  const activeApprovalList =
    approvalFilter === "decided" ? decidedByMeLeaves : pendingApprovalsList;

  // Filtered List Helper (Status, Type & Multi-field text search)
  const filterList = (list) => {
    return (list || []).filter((item) => {
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
      const itemCode = item.leaveTypeId?.code || item.leaveType;
      const matchesType =
        typeFilter === "ALL" ||
        itemCode === typeFilter ||
        item.leaveTypeId?._id === typeFilter ||
        item.leaveType === typeFilter;
      const empName = item.employeeId
        ? `${item.employeeId.firstName || ""} ${item.employeeId.lastName || ""} ${item.employeeId.employeeCode || ""}`
        : "";
      const leaveTypeName = getLeaveTypeName(item);
      const matchesSearch =
        !searchQuery ||
        empName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.reason || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.leaveType || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        leaveTypeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.title || "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesType && matchesSearch;
    });
  };

  // Reusable Compact Pagination Component (5 records per page)
  const renderPagination = (totalRecords) => {
    if (totalRecords === 0) return null;
    const totalPages = Math.ceil(totalRecords / PAGE_SIZE) || 1;
    const startIdx = (currentPage - 1) * PAGE_SIZE + 1;
    const endIdx = Math.min(currentPage * PAGE_SIZE, totalRecords);

    return (
      <PaginationBar
        size="sm"
        page={currentPage}
        totalPages={totalPages}
        onPageChange={(pg) => setCurrentPage(pg)}
        showEllipsis
        prevLabel="Previous"
        nextLabel="Next"
        info={
          <div className="leave-pagination-info">
            Showing <span className="fw-bold text-dark">{startIdx}–{endIdx}</span> of{" "}
            <span className="fw-bold text-dark">{totalRecords}</span> records
          </div>
        }
        wrapperClassName="leave-pagination-bar"
        paginationClassName="leave-pagination mb-0"
      />
    );
  };

  // Data sets for the active tabs
  const filteredAllLeaves = filterList(allLeaves);
  const paginatedAllLeaves = filteredAllLeaves.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const handleExportCompanyLeaves = () => {
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = filteredAllLeaves.map((item) => [
      `${item.employeeId?.firstName || ""} ${item.employeeId?.lastName || ""}`.trim(),
      getLeaveTypeName(item),
      formatLeaveDateRange(item),
      formatLeaveDuration(item),
      item.status,
      item.reason,
    ]);
    const csv = [
      ["Employee", "Leave Type", "Dates", "Duration", "Status", "Reason"],
      ...rows,
    ].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const fileUrl = window.URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const downloadLink = document.createElement("a");
    downloadLink.href = fileUrl;
    downloadLink.download = "company-leaves.csv";
    downloadLink.click();
    window.URL.revokeObjectURL(fileUrl);
  };

  const filteredTeamLeaves = filterList(teamLeaves);
  const paginatedTeamLeaves = filteredTeamLeaves.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const filteredApprovals = filterList(activeApprovalList);
  const paginatedApprovals = filteredApprovals.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const filteredMyLeaves = filterList(myLeaves);
  const paginatedMyLeaves = filteredMyLeaves.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <PageShell className="leave-page-shell">
      {/* Header Section */}
      <PageHeader
        title={{
          "my-leave": "My Leave",
          approvals: "Leave Approvals",
          calendar: "Leave Calendar",
          all: "Company Leaves",
        }[page] || "My Leave"}
        subtitle={
          page === "my-leave"
            ? "View your leave balance, apply for leave, and review your history."
            : page === "approvals"
              ? "Review requests routed to you and track decisions you have made."
              : page === "calendar"
                ? "See who is away and when."
                : "Review and export company-wide leave requests."
        }
      />

      {/* Separation notice card on My Leave */}
      {page === "my-leave" && <NoticePeriodCard />}

      {/* Balance Summary Header Cards (Hidden for Owner or if my-leave hidden) */}
      {isTabVisible("my-leave") && (
        <Row className="g-2 mb-3">
          {dynamicBalancesList.length > 0 ? (
            dynamicBalancesList.map((item) => {
              const code = item.leaveType?.code || "LEAVE";
              const name = item.leaveType?.name || code;
              const carried = Number(item.balance?.carriedForward || 0);
              const allocated = Number(item.balance?.allocated ?? 0) + carried + Number(item.balance?.adjusted || 0);
              const remaining = item.balance?.available ?? 0;
              const used = item.balance?.used ?? 0;
              const color = item.leaveType?.color || "#3B82F6";
              const pct = allocated > 0 ? Math.min(100, Math.max(0, (remaining / allocated) * 100)) : 0;
              const helper = entitlementHelperText(item.balance);
              return (
                <Col md={4} sm={6} xs={12} key={item.leaveType?._id || code}>
                  <Card className="leave-balance-card shadow-xs">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <span className="leave-balance-label">
                          {name} ({code})
                        </span>
                        <h5 className="leave-balance-value">
                          {balanceLoading ? (
                            <LoadingSpinner variant="inline" size="sm" color="info" />
                          ) : (
                            `${remaining} / ${allocated} Days`
                          )}
                        </h5>
                        <span className="extra-small text-muted">{used} day(s) used</span>
                        {carried > 0 && (
                          <div className="extra-small text-success mt-1">
                            Includes {carried} day(s) carried from {item.balance?.carryForwardMeta?.fromYear || "last year"}
                          </div>
                        )}
                        {helper && (
                          <div className="extra-small text-muted mt-1">{helper}</div>
                        )}
                      </div>
                      <div
                        className="leave-balance-tag"
                        style={{
                          backgroundColor: `${color}18`,
                          color: color,
                          border: `1px solid ${color}40`,
                        }}
                      >
                        {code}
                      </div>
                    </div>
                    <div className="leave-progress-track">
                      <div
                        className="leave-progress-bar"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </Card>
                </Col>
              );
            })
          ) : balance && Object.keys(balance).length > 0 ? (
            Object.entries(balance).map(([code, val]) => {
              const leaveTypeObj = availableLeaveTypes.find((lt) => lt.code === code || lt._id === code);
              const name = leaveTypeObj?.name || code;
              const color = leaveTypeObj?.color || "#3B82F6";
              const allocated = val?.allocated ?? 0;
              const remaining = val?.remaining ?? 0;
              const used = val?.used ?? 0;
              const pct = allocated > 0 ? Math.min(100, Math.max(0, (remaining / allocated) * 100)) : 0;
              const helper = entitlementHelperText(val);
              return (
                <Col md={4} sm={6} xs={12} key={code}>
                  <Card className="leave-balance-card shadow-xs">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <span className="leave-balance-label">
                          {name} ({code})
                        </span>
                        <h5 className="leave-balance-value">
                          {balanceLoading ? (
                            <LoadingSpinner variant="inline" size="sm" color="info" />
                          ) : (
                            `${remaining} / ${allocated} Days`
                          )}
                        </h5>
                        <span className="extra-small text-muted">{used} day(s) used</span>
                        {helper && (
                          <div className="extra-small text-muted mt-1">{helper}</div>
                        )}
                      </div>
                      <div
                        className="leave-balance-tag"
                        style={{
                          backgroundColor: `${color}18`,
                          color: color,
                          border: `1px solid ${color}40`,
                        }}
                      >
                        {code}
                      </div>
                    </div>
                    <div className="leave-progress-track">
                      <div
                        className="leave-progress-bar"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </Card>
                </Col>
              );
            })
          ) : (
            <Col xs={12}>
              <div className="text-muted small py-2 px-3 border rounded bg-light">
                {balanceLoading ? "Loading leave balances..." : "No active leave policy balances configured."}
              </div>
            </Col>
          )}
        </Row>
      )}

      {page === "approvals" && (
        <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mb-3">
          <div className="d-flex align-items-center gap-2">
            <Form.Select
              size="sm"
              value={approvalFilter}
              onChange={(event) => handleApprovalFilterChange(event.target.value)}
              aria-label="Leave approvals filter"
              className="leave-status-select shadow-none"
            >
              {canActOnLeave && <option value="pending">Pending</option>}
              {canActOnLeave && <option value="decided">Decided by me</option>}
              {canReadTeam && <option value="team">My team</option>}
            </Form.Select>
            {approvalFilter === "pending" && (
              <span className="leave-count-badge">{pendingApprovalsList.length} Pending</span>
            )}
          </div>
          {canConfigureApproval && (
            <Link className="small text-decoration-none" to="/approval-workflows">
              Configure approval steps
            </Link>
          )}
        </div>
      )}

      {page === "approvals" && approvalFilter === "pending" && canApprove && <PendingCompOffCard />}

      <Tab.Container activeKey={activeTab}>
        <Card className="leave-main-card">
          <Card.Body className="p-3">
            {!["my-leave", "approvals", "team", "all", "calendar"].some(isTabVisible) && !viewConfigLoading ? (
              <div className="text-center p-5 bg-white rounded-4 border shadow-xs my-3">
                <FaBan size={36} className="text-muted mb-3" />
                <h6 className="fw-bold text-dark">No Leave Tabs Visible</h6>
                <p className="text-muted small mb-0">No Leave Management views are currently configured for your role. Contact your administrator if you need access.</p>
              </div>
            ) : (
            <Tab.Content>
              {/* TAB 1: MY LEAVE (Apply Form + History) */}
              {isTabVisible("my-leave") && (
                <Tab.Pane eventKey="my-leave">
                  <Row className="g-3">
                    {/* Left: Apply Leave Form */}
                    {isActionPermitted("apply_leave") && (
                      <Col lg={5}>
                        <div className="leave-apply-card">
                          <h6 className="fw-bold mb-3 text-dark d-flex align-items-center gap-2">
                            <FaPlus className="text-success" /> Apply for Leave
                          </h6>
                          {formValidationErr && (
                            <FeedbackAlert variant="warning" className="small py-1 px-2 mb-2 rounded-2" message={<><FaExclamationTriangle className="me-1" /> {formValidationErr}</>} />
                          )}

                          <Form onSubmit={handleSubmitLeave}>
                            <Form.Group className="mb-2">
                              <Form.Label className="small fw-bold text-dark mb-1">Leave Type</Form.Label>
                              <Form.Select
                                name="leaveType"
                                value={formData.leaveType}
                                onChange={handleInputChange}
                                className="form-select-sm shadow-none border"
                              >
                                {availableLeaveTypes.length > 0 ? (
                                  availableLeaveTypes.map((lt) => (
                                    <option key={lt._id} value={lt.code}>
                                      {lt.name} ({lt.code})
                                    </option>
                                  ))
                                ) : (
                                  <option value="">No configured leave types available</option>
                                )}
                              </Form.Select>
                              {activeEffectivePolicy && (
                                <div className="d-flex flex-wrap gap-1 mt-1">
                                  {activeEffectivePolicy.source && (
                                    <Badge bg="secondary" className="extra-small px-2 py-1 fw-normal">
                                      {activeEffectivePolicy.source === "BRANCH" ? "Branch Policy" : "Org Policy"}
                                    </Badge>
                                  )}
                                  <Badge bg="info" className="extra-small px-2 py-1 fw-normal">
                                    Notice: {activeEffectivePolicy.minimumNoticeDays || 0}d
                                  </Badge>
                                  <Badge bg={activeEffectivePolicy.allowBackdatedDays > 0 ? "success" : "light"} text={activeEffectivePolicy.allowBackdatedDays > 0 ? "white" : "dark"} className="extra-small px-2 py-1 fw-normal border">
                                    Backdated: {activeEffectivePolicy.allowBackdatedDays || 0}d
                                  </Badge>
                                  {activeEffectivePolicy.maximumConsecutiveDays > 0 && (
                                    <Badge bg="warning" text="dark" className="extra-small px-2 py-1 fw-normal">
                                      Max Consec: {activeEffectivePolicy.maximumConsecutiveDays}d
                                    </Badge>
                                  )}
                                  <Badge bg={activeEffectivePolicy.allowHalfDay ? "primary" : "secondary"} className="extra-small px-2 py-1 fw-normal">
                                    {activeEffectivePolicy.allowHalfDay ? "Half-day allowed" : "Full-day only"}
                                  </Badge>
                                </div>
                              )}
                            </Form.Group>

                            <Row className="g-2 mb-2">
                              <Col sm={6}>
                                <Form.Group>
                                  <Form.Label className="small fw-bold text-dark mb-1">Start Date</Form.Label>
                                  <Form.Control
                                    type="date"
                                    name="startDate"
                                    min={minStartDate}
                                    value={formData.startDate}
                                    onChange={handleInputChange}
                                    className="form-control-sm shadow-none border"
                                    required
                                  />
                                </Form.Group>
                              </Col>
                              <Col sm={6}>
                                <Form.Group>
                                  <Form.Label className="small fw-bold text-dark mb-1">End Date</Form.Label>
                                  <Form.Control
                                    type="date"
                                    name="endDate"
                                    min={formData.startDate || todayStr}
                                    value={formData.isHalfDay ? formData.startDate : formData.endDate}
                                    disabled={formData.isHalfDay}
                                    onChange={handleInputChange}
                                    className="form-control-sm shadow-none border"
                                    required
                                  />
                                </Form.Group>
                              </Col>
                            </Row>

                            {/* Working Days & Exclusions Preview */}
                            {calculationPreview && (
                              <div className="p-2 mb-2 bg-light border rounded small">
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                  <span className="text-muted">Working Days:</span>
                                  <strong className="text-primary">
                                    {calculationPreview.totalDays} day{calculationPreview.totalDays === 1 ? "" : "s"}
                                    {calculatingDays && " (updating...)"}
                                  </strong>
                                </div>
                                <div className="d-flex justify-content-between align-items-center mb-1 extra-small text-muted">
                                  <span>Date Range:</span>
                                  <span className="d-inline-flex align-items-center gap-1">
                                    <span>{formatShortDate(calculationPreview.startDate)}</span>
                                    <LuArrowRight size={11} aria-hidden="true" />
                                    <span>{formatShortDate(calculationPreview.endDate)} ({calculationPreview.totalCalendarDays} cal days)</span>
                                  </span>
                                </div>
                                {calculationPreview.excludedWeeklyOffs?.length > 0 && (
                                  <div className="extra-small text-secondary mb-1">
                                    Weekly Offs ({calculationPreview.excludedWeeklyOffs.length}):{" "}
                                    {calculationPreview.excludedWeeklyOffs.map((o) => `${formatShortDate(o.date)} (${o.dayName})`).join(", ")}
                                  </div>
                                )}
                                {calculationPreview.excludedHolidays?.length > 0 && (
                                  <div className="extra-small text-success mb-1">
                                    Holidays ({calculationPreview.excludedHolidays.length}):{" "}
                                    {calculationPreview.excludedHolidays.map((h) => `${formatShortDate(h.date)} (${h.title})`).join(", ")}
                                  </div>
                                )}
                                {calculationPreview.balance && (
                                  <div className="d-flex justify-content-between align-items-center pt-1 border-top extra-small">
                                    <span className="text-muted">Available: {calculationPreview.balance.available}d</span>
                                    <span className="fw-semibold text-info">Projected Remaining: {calculationPreview.balance.projectedRemaining}d</span>
                                  </div>
                                )}
                              </div>
                            )}

                            <Form.Group className="mb-2">
                              <div className="leave-halfday-box">
                                <Form.Check
                                  type="checkbox"
                                  id="isHalfDay"
                                  name="isHalfDay"
                                  label={
                                    activeEffectivePolicy && !activeEffectivePolicy.allowHalfDay
                                      ? "Half Day Leave (Disabled by Policy)"
                                      : "Apply as Half Day Leave (0.5 day)"
                                  }
                                  disabled={Boolean(activeEffectivePolicy && !activeEffectivePolicy.allowHalfDay)}
                                  checked={formData.isHalfDay}
                                  onChange={handleInputChange}
                                  className="small text-dark fw-semibold"
                                />
                                {formData.isHalfDay && (
                                  <div className="mt-2 pt-2 border-top">
                                    <Form.Label className="extra-small fw-bold text-muted mb-1 text-uppercase">Half Day Period</Form.Label>
                                    <div className="d-flex gap-4">
                                      <Form.Check
                                        type="radio"
                                        name="halfDayPeriod"
                                        id="morning"
                                        label="Morning"
                                        value="Morning"
                                        checked={formData.halfDayPeriod === "Morning"}
                                        onChange={handleInputChange}
                                        className="small"
                                      />
                                      <Form.Check
                                        type="radio"
                                        name="halfDayPeriod"
                                        id="afternoon"
                                        label="Afternoon"
                                        value="Afternoon"
                                        checked={formData.halfDayPeriod === "Afternoon"}
                                        onChange={handleInputChange}
                                        className="small"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </Form.Group>

                            <Form.Group className="mb-3">
                              <Form.Label className="small fw-bold text-dark mb-1">Reason for Leave</Form.Label>
                              <Form.Control
                                as="textarea"
                                rows={2}
                                name="reason"
                                placeholder="State reason clearly (minimum 5 characters)..."
                                value={formData.reason}
                                onChange={handleInputChange}
                                className="form-control-sm shadow-none border"
                                required
                              />
                            </Form.Group>

                            <Button variant="primary" type="submit" disabled={submitting || Boolean(formValidationErr)} loading={submitting} icon={FaPlus}>Submit Application</Button>
                          </Form>
                        </div>
                      </Col>
                    )}

                    {/* Right: My Leave History */}
                    <Col lg={isActionPermitted("apply_leave") ? 7 : 12}>
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                          <FaHistory className="text-success" /> My Leave History
                        </h6>
                        <span className="leave-count-badge">
                          {filteredMyLeaves.length} Records
                        </span>
                      </div>

                      <div className="table-responsive">
                        <DataTable
                          hover
                          className="leave-table align-middle mb-0"
                          columns={[
                            {
                              key: "type",
                              header: "Leave Type",
                              headerClassName: "py-2 px-2",
                              cellClassName: "py-2 px-2",
                              render: (item) => (
                                <>
                                  <div className="fw-bold text-dark leave-emp-name">{getLeaveTypeName(item)}</div>
                                  <small className="text-muted extra-small">{item.title}</small>
                                </>
                              ),
                            },
                            {
                              key: "date",
                              header: "Date & Duration",
                              headerClassName: "py-2 px-2",
                              cellClassName: "py-2 px-2",
                              render: (item) => (
                                <>
                                  <div className="fw-semibold text-dark leave-date-text">{formatLeaveDateRange(item)}</div>
                                  <small className="text-muted extra-small">{formatLeaveDuration(item)}</small>
                                </>
                              ),
                            },
                            {
                              key: "reason",
                              header: "Reason",
                              headerClassName: "py-2 px-2",
                              cellClassName: "py-2 px-2 leave-reason-cell",
                              render: (item) => (
                                <span className="leave-reason-text" title={item.reason}>{item.reason}</span>
                              ),
                            },
                            {
                              key: "status",
                              header: "Status",
                              headerClassName: "py-2 px-2 text-center",
                              cellClassName: "py-2 px-2 text-center",
                              render: (item) => getStatusBadge(item.status),
                            },
                            {
                              key: "action",
                              header: "Action",
                              headerClassName: "py-2 px-2 text-end",
                              cellClassName: "py-2 px-2 text-end",
                              render: (item) => (
                                <div className="d-flex justify-content-end align-items-center gap-1">
                                  {isActionPermitted("cancel_leave") && item.status === "Pending" && (
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      className="p-1 px-2 extra-small rounded-pill"
                                      disabled={actionLoading}
                                      onClick={() => handleCancelRequest(item._id)}
                                    >
                                      Cancel
                                    </Button>
                                  )}
                                  {isActionPermitted("view_audit") && (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      className="leave-audit-btn p-1 text-muted border-0 shadow-none"
                                      title="View Audit Trail"
                                      aria-label="View Audit Trail"
                                      onClick={() => handleViewAudit(item._id)}
                                    >
                                      <FaHistory size={13} />
                                    </Button>
                                  )}
                                </div>
                              ),
                            },
                          ]}
                          rows={paginatedMyLeaves}
                          rowKey={(item) => item._id}
                          loading={loading}
                          loadingComponent={
                            <LoadingSpinner variant="table" colSpan={5} color="success" size="sm" />
                          }
                          emptyComponent={
                            <EmptyState variant="table" colSpan={5} className="text-center py-4 text-muted" title="No personal leave applications found." />
                          }
                        />
                      </div>
                      {renderPagination(filteredMyLeaves.length)}
                    </Col>
                  </Row>
                </Tab.Pane>
              )}

              {/* TAB 2: PENDING APPROVALS */}
              {isTabVisible("approvals") && (
                <Tab.Pane eventKey="approvals">
                  <div className="leave-toolbar d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-2">
                      <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                        <FaUserCheck className="text-success" />
                        {approvalFilter === "decided" ? "Decided by me" : "Pending Leave Approvals"}
                      </h6>
                      <span className="leave-count-badge">
                        {filteredApprovals.length} {approvalFilter === "decided" ? "Decisions" : "Action Required"}
                      </span>
                    </div>

                    {activeApprovalList.length > 0 && (
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <SearchInput
                          size="sm"
                          iconSize={12}
                          inputGroupClassName="leave-search-group"
                          inputGroupTextClassName="bg-white border-end-0 text-muted"
                          inputClassName="border-start-0 shadow-none leave-search-input"
                          type="text"
                          placeholder={approvalFilter === "decided" ? "Search decisions..." : "Search pending..."}
                          value={searchQuery}
                          onChange={(e) => handleSearchChange(e.target.value)}
                        />

                        <Form.Select
                          size="sm"
                          value={typeFilter}
                          onChange={(e) => handleTypeFilterChange(e.target.value)}
                          className="leave-type-select shadow-none"
                        >
                          <option value="ALL">All Types</option>
                          {availableLeaveTypes.map((lt) => (
                            <option key={lt._id || lt.code} value={lt.code}>
                              {lt.name} ({lt.code})
                            </option>
                          ))}
                        </Form.Select>

                        {(searchQuery || typeFilter !== "ALL") && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleResetFilters}
                            className="leave-reset-btn d-flex align-items-center gap-1"
                            title="Reset filters"
                          >
                            <FaUndo size={11} /> Reset
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {activeApprovalList.length === 0 ? (
                    <div className="text-center py-4 bg-light rounded-3">
                      <FaCheckCircle size={30} className="text-success mb-2" />
                      <h6 className="fw-bold text-dark mb-1">
                        {approvalFilter === "decided" ? "No decisions found" : "Queue is clear!"}
                      </h6>
                      <p className="text-muted extra-small mb-0">
                        {approvalFilter === "decided"
                          ? "You have not decided any leave requests."
                          : "No pending leave requests are routed to you."}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="table-responsive">
                        <Table hover className="leave-table align-middle mb-0">
                          <thead>
                            <tr>
                              <th className="py-2 px-3">Employee</th>
                              <th className="py-2 px-3">Leave Type</th>
                              <th className="py-2 px-3">Requested Date</th>
                              <th className="py-2 px-3">Duration</th>
                              <th className="py-2 px-3">Reason</th>
                              <th className="py-2 px-3 text-end">
                                {approvalFilter === "decided" ? "Status" : "Actions"}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedApprovals.length === 0 ? (
                              <EmptyState variant="table" colSpan={6} className="text-center py-4 text-muted" title="No pending leave requests match your search criteria." />
                            ) : (
                              paginatedApprovals.map((item) => {
                                const isSelf = item.employeeId?._id === user?.id || item.employeeId === user?.id;
                                return (
                                  <tr key={item._id}>
                                    <td className="py-2 px-3">
                                      <div className="d-flex align-items-center gap-2">
                                        <div className="leave-avatar-chip">
                                          {(item.employeeId?.firstName?.[0] || "E") + (item.employeeId?.lastName?.[0] || "")}
                                        </div>
                                        <div className="leave-emp-info">
                                          <div className="fw-bold text-dark leave-emp-name">{item.employeeId?.firstName} {item.employeeId?.lastName}</div>
                                          <span className="leave-emp-code">{item.employeeId?.employeeCode || item.employeeId?.email || "Employee"}</span>
                                          {item.routedVia && (
                                            <Badge bg="light" text="dark" className="mt-1 border fw-normal" title={item.routedToName || undefined}>
                                              {item.routedVia === "MANAGER"
                                                ? "Your direct report"
                                                : item.routedVia === "OWNER_OVERRIDE"
                                                  ? "Owner override"
                                                  : item.routedVia === "ROLE"
                                                    ? `Role approver: ${item.routedToName || "you"}`
                                                    : "Routed to you: no reporting manager"}
                                            </Badge>
                                          )}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3">
                                      {renderLeaveTypeBadge(item)}
                                    </td>
                                    <td className="py-2 px-3 fw-semibold text-dark leave-date-text">
                                      {formatLeaveDateRange(item)}
                                    </td>
                                    <td className="py-2 px-3 extra-small text-muted">
                                      {formatLeaveDuration(item)}
                                    </td>
                                    <td className="py-2 px-3 leave-reason-cell-wide">
                                      <span className="leave-reason-text" title={item.reason}>{item.reason}</span>
                                    </td>
                                    <td className="py-2 px-3 text-end">
                                      {approvalFilter === "decided" ? (
                                        getStatusBadge(item.status)
                                      ) : isSelf ? (
                                        <span className="badge bg-light text-muted border px-2 py-1 rounded-pill extra-small">Self-approval Disabled</span>
                                      ) : (
                                        <div className="d-flex justify-content-end align-items-center gap-1">
                                          {isActionPermitted("approve_leave") && (
                                            <Button variant="primary" size="sm" disabled={actionLoading} onClick={() => handleApproveRequest(item._id)}>Approve</Button>
                                          )}
                                          {isActionPermitted("reject_leave") && (
                                            <Button
                                              variant="danger"
                                              size="sm"
                                              disabled={actionLoading}
                                              onClick={() => openRejectModal(item._id)}
                                              className="leave-btn-reject"
                                            >
                                              Reject
                                            </Button>
                                          )}
                                          {isActionPermitted("view_audit") && (
                                            <Button
                                              variant="secondary"
                                              size="sm"
                                              className="leave-audit-btn p-1 text-muted border-0 shadow-none"
                                              onClick={() => handleViewAudit(item._id)}
                                              title="Audit Trail"
                                              aria-label="Audit Trail"
                                            >
                                              <FaHistory size={13} />
                                            </Button>
                                          )}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </Table>
                      </div>
                      {renderPagination(filteredApprovals.length)}
                    </>
                  )}
                </Tab.Pane>
              )}

              {/* TAB 3: TEAM LEAVES */}
              {isTabVisible("team") && (
                <Tab.Pane eventKey="team">
                  <div className="leave-toolbar d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-2">
                      <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                        <FaUsers className="text-success" /> Team Leave Requests
                      </h6>
                      <span className="leave-count-badge">
                        {filteredTeamLeaves.length} Records
                      </span>
                    </div>

                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <SearchInput
                        size="sm"
                        iconSize={12}
                        inputGroupClassName="leave-search-group"
                        inputGroupTextClassName="bg-white border-end-0 text-muted"
                        inputClassName="border-start-0 shadow-none leave-search-input"
                        type="text"
                        placeholder="Search employee / reason..."
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                      />

                      <Form.Select
                        size="sm"
                        value={statusFilter}
                        onChange={(e) => handleStatusFilterChange(e.target.value)}
                        className="leave-status-select shadow-none"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Cancelled">Cancelled</option>
                      </Form.Select>

                      <Form.Select
                        size="sm"
                        value={typeFilter}
                        onChange={(e) => handleTypeFilterChange(e.target.value)}
                        className="leave-type-select shadow-none"
                      >
                        <option value="ALL">All Types</option>
                        {availableLeaveTypes.map((lt) => (
                          <option key={lt._id || lt.code} value={lt.code}>
                            {lt.name} ({lt.code})
                          </option>
                        ))}
                      </Form.Select>

                      {(searchQuery || statusFilter !== "ALL" || typeFilter !== "ALL") && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="leave-reset-btn d-flex align-items-center gap-1"
                          title="Reset filters"
                        >
                          <FaUndo size={11} /> Reset
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="table-responsive">
                    <Table hover className="leave-table align-middle mb-0">
                      <thead>
                        <tr>
                          <th className="py-2 px-3">Employee</th>
                          <th className="py-2 px-3">Leave Type</th>
                          <th className="py-2 px-3">Date & Duration</th>
                          <th className="py-2 px-3">Reason</th>
                          <th className="py-2 px-3 text-center">Status</th>
                          <th className="py-2 px-3 text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedTeamLeaves.length === 0 ? (
                          <EmptyState variant="table" colSpan={6} className="text-center py-4 text-muted" title="No team leave records found." />
                        ) : (
                          paginatedTeamLeaves.map((item) => (
                            <tr key={item._id}>
                              <td className="py-2 px-3">
                                <div className="d-flex align-items-center gap-2">
                                  <div className="leave-avatar-chip">
                                    {(item.employeeId?.firstName?.[0] || "E") + (item.employeeId?.lastName?.[0] || "")}
                                  </div>
                                  <div className="leave-emp-info">
                                    <div className="fw-bold text-dark leave-emp-name">{item.employeeId?.firstName} {item.employeeId?.lastName}</div>
                                    <span className="leave-emp-code">{item.employeeId?.employeeCode || "Employee"}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                {renderLeaveTypeBadge(item)}
                              </td>
                              <td className="py-2 px-3">
                                <div className="fw-semibold text-dark leave-date-text">{formatLeaveDateRange(item)}</div>
                                <small className="text-muted extra-small">{formatLeaveDuration(item)}</small>
                              </td>
                              <td className="py-2 px-3 leave-reason-cell">
                                <span className="leave-reason-text" title={item.reason}>{item.reason}</span>
                              </td>
                              <td className="py-2 px-3 text-center">{getStatusBadge(item.status)}</td>
                              <td className="py-2 px-3 text-end">
                                {isActionPermitted("view_audit") && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    className="leave-audit-btn p-1 text-muted border-0 shadow-none"
                                    onClick={() => handleViewAudit(item._id)}
                                    title="Audit Trail"
                                  >
                                    <FaHistory size={13} />
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </Table>
                  </div>
                  {renderPagination(filteredTeamLeaves.length)}
                </Tab.Pane>
              )}

              {/* TAB 4: ALL COMPANY LEAVES (Company-Wide Leave Directory - Main Focus) */}
              {isTabVisible("all") && (
                <Tab.Pane eventKey="all">
                  <div className="leave-toolbar d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
                    <div className="d-flex align-items-center gap-2">
                      <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                        <FaUsers className="text-success" /> Company-Wide Leave Directory
                      </h6>
                      <span className="leave-count-badge">
                        {filteredAllLeaves.length} Records
                      </span>
                    </div>

                    {/* Single-Row Compact Filter Toolbar */}
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <SearchInput
                        size="sm"
                        iconSize={12}
                        inputGroupClassName="leave-search-group"
                        inputGroupTextClassName="bg-white border-end-0 text-muted"
                        inputClassName="border-start-0 shadow-none leave-search-input"
                        type="text"
                        placeholder="Search employee / code..."
                        value={searchQuery}
                        onChange={(e) => handleSearchChange(e.target.value)}
                      />

                      <Form.Select
                        size="sm"
                        value={statusFilter}
                        onChange={(e) => handleStatusFilterChange(e.target.value)}
                        className="leave-status-select shadow-none"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Cancelled">Cancelled</option>
                      </Form.Select>

                      <Form.Select
                        size="sm"
                        value={typeFilter}
                        onChange={(e) => handleTypeFilterChange(e.target.value)}
                        className="leave-type-select shadow-none"
                      >
                        <option value="ALL">All Types</option>
                        {availableLeaveTypes.map((lt) => (
                          <option key={lt._id || lt.code} value={lt.code}>
                            {lt.name} ({lt.code})
                          </option>
                        ))}
                      </Form.Select>

                      {(searchQuery || statusFilter !== "ALL" || typeFilter !== "ALL") && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleResetFilters}
                          className="leave-reset-btn d-flex align-items-center gap-1"
                          title="Reset filters"
                        >
                          <FaUndo size={11} /> Reset
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportCompanyLeaves}
                        className="d-flex align-items-center gap-1"
                      >
                        Export
                      </Button>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <Table hover className="leave-table align-middle mb-0">
                      <thead>
                        <tr>
                          <th className="py-2 px-3">Employee</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Date & Duration</th>
                          <th className="py-2 px-3">Reason</th>
                          <th className="py-2 px-3 text-center">Status</th>
                          <th className="py-2 px-3">Handled By</th>
                          <th className="py-2 px-3 text-end">Audit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedAllLeaves.length === 0 ? (
                          <EmptyState variant="table" colSpan={7} className="text-center py-4 text-muted" title="No company leave records found matching current filters." />
                        ) : (
                          paginatedAllLeaves.map((item) => (
                            <tr key={item._id}>
                              <td className="py-2 px-3">
                                <div className="d-flex align-items-center gap-2">
                                  <div className="leave-avatar-chip">
                                    {(item.employeeId?.firstName?.[0] || "E") + (item.employeeId?.lastName?.[0] || "")}
                                  </div>
                                  <div className="leave-emp-info">
                                    <div className="fw-bold text-dark leave-emp-name">{item.employeeId?.firstName} {item.employeeId?.lastName}</div>
                                    <span className="leave-emp-code">{item.employeeId?.employeeCode || "Employee"}</span>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2 px-3">
                                {renderLeaveTypeBadge(item)}
                              </td>
                              <td className="py-2 px-3">
                                <div className="fw-semibold text-dark leave-date-text">{formatLeaveDateRange(item)}</div>
                                <small className="text-muted extra-small">{formatLeaveDuration(item)}</small>
                              </td>
                              <td className="py-2 px-3 leave-reason-cell">
                                <span className="leave-reason-text" title={item.reason}>{item.reason}</span>
                              </td>
                              <td className="py-2 px-3 text-center">{getStatusBadge(item.status)}</td>
                              <td className="py-2 px-3">
                                <span className="text-dark extra-small fw-medium">
                                  {item.approvedBy ? `${item.approvedBy.firstName} ${item.approvedBy.lastName}` : "—"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-end">
                                {isActionPermitted("view_audit") && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    className="leave-audit-btn p-1 text-muted border-0 shadow-none"
                                    onClick={() => handleViewAudit(item._id)}
                                    title="Audit Trail"
                                  >
                                    <FaHistory size={13} />
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </Table>
                  </div>
                  {renderPagination(filteredAllLeaves.length)}
                </Tab.Pane>
              )}

              {/* TAB 5: LEAVE CALENDAR */}
              {isTabVisible("calendar") && (
                <Tab.Pane eventKey="calendar">
                  <h6 className="fw-bold mb-2 text-dark d-flex align-items-center gap-2">
                    <FaCalendarAlt className="text-success" /> Approved Leave Schedule
                  </h6>
                  <div className="bg-light p-3 rounded-3 text-center">
                    <p className="text-muted extra-small mb-2">Displaying scheduled approved employee leaves for upcoming days.</p>
                    <div className="d-flex flex-wrap gap-2 justify-content-center">
                      {(allLeaves.length > 0 ? allLeaves : teamLeaves)
                        .filter((l) => l.status === "Approved")
                        .map((item) => (
                          <div key={item._id} className="leave-calendar-card text-start">
                            <div className="fw-bold text-dark small">{item.employeeId?.firstName} {item.employeeId?.lastName}</div>
                            <small className="text-muted extra-small">{new Date(item.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</small>
                            <div className="mt-1">
                              {renderLeaveTypeBadge(item, `(${item.isHalfDay ? "0.5 Day" : "1.0 Day"})`)}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </Tab.Pane>
              )}
            </Tab.Content>
            )}
          </Card.Body>
        </Card>
      </Tab.Container>

      {page === "my-leave" && canReadOwn && (
        <MyCompOffCard canRequest={hasPermission("leave.create.own")} />
      )}

      {/* Reject Reason Modal */}
      <Modal show={showRejectModal} onHide={() => setShowRejectModal(false)} centered>
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h6 fw-bold text-danger d-flex align-items-center gap-2">
            <FaTimesCircle /> Reject Leave Request
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group>
            <Form.Label className="small fw-bold text-dark">Rejection Reason</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              placeholder="Provide a clear explanation for this rejection..."
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
              className="rounded-3 shadow-none border"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer className="border-0 pt-0">
          <Button variant="secondary" size="sm" onClick={() => setShowRejectModal(false)}>Cancel</Button>
          <Button variant="danger" size="sm" disabled={actionLoading} onClick={handleConfirmReject} className="fw-bold px-3">
            {actionLoading ? <LoadingSpinner variant="button" size="sm" /> : "Confirm Reject"}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Audit History Modal */}
      <Modal show={showAuditModal} onHide={() => setShowAuditModal(false)} centered size="lg">
        <Modal.Header closeButton className="border-0 pb-0">
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2">
            <FaHistory className="text-secondary" /> Leave Workflow Audit Log
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {auditLoading ? (
            <div className="text-center py-4"><LoadingSpinner color="success" /></div>
          ) : auditData ? (
            <div>
              <div className="mb-3 p-3 bg-light rounded-3 border">
                <div className="fw-bold text-dark">{auditData.title}</div>
                <small className="text-muted">Status: {auditData.status}</small>
              </div>

              <div className="leave-audit-heading">Status Transition History</div>
              <div className="leave-audit-timeline">
                {auditData.auditTrail?.map((log, idx) => (
                  <div key={idx} className="mb-2 position-relative">
                    <div className="fw-bold small text-dark">
                      {log.action} : {log.oldStatus || "New"} &rarr; <span className="text-primary">{log.newStatus}</span>
                    </div>
                    <small className="text-muted d-block extra-small">
                      By: {log.performedByName || log.performedBy?.firstName || "System"} at {new Date(log.performedAt).toLocaleString()}
                    </small>
                    {log.reason && <small className="text-danger d-block mt-1 extra-small">Reason: {log.reason}</small>}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-muted mb-0 text-center py-3">No audit records available.</p>
          )}
        </Modal.Body>
      </Modal>

      {/* Cancel Leave Confirmation */}
      <ConfirmModal
        show={showCancelConfirm}
        onClose={handleCloseCancelConfirm}
        onConfirm={handleConfirmCancel}
        loading={actionLoading}
        title={<><FaBan /> Cancel Leave Request</>}
        message="Are you sure you want to cancel this pending leave request?"
        confirmLabel="Yes, Cancel"
      />
    </PageShell>
  );
}

export default LeaveRequest;