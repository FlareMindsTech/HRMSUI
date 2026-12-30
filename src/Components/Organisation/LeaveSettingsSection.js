import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuCalendarCheck, LuLayers, LuSlidersHorizontal, LuPlus } from "react-icons/lu";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
} from "react-bootstrap";
import {
  FaCalendarCheck,
  FaEdit,
  FaTrash,
  FaSlidersH,
  FaLayerGroup,
  FaBuilding,
  FaCheckCircle,
  FaTimesCircle,
  FaToggleOff,
  FaToggleOn,
  FaUndo,
  FaUmbrellaBeach,
} from "react-icons/fa";
import {
  fetchLeaveTypesApi,
  createLeaveTypeApi,
  updateLeaveTypeApi,
  deleteLeaveTypeApi,
  fetchLeavePoliciesApi,
  createOrUpdateLeavePolicyApi,
  deleteLeavePolicyApi,
} from "../../Api/leave/leave";
import { fetchBranchesDropdown } from "../../services/organizationService";
import { useSelector } from "react-redux";
import { selectAuthUser, selectAuthAccessLevel, useHasPermission, selectIsSystemAdmin } from "../../redux/slices/authSlice";
import { toast } from "../Common/StateToast";
import EmptyState from "../Common/EmptyState";
import QuickStartTemplates from "./QuickStartTemplates";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import "./LeaveSettingsSection.css";
import CrudModal from "../Common/CrudModal";

const LEAVE_TYPE_TEMPLATES = [
  {
    id: "casual-leave",
    title: "Casual Leave (CL - 12/yr, Paid)",
    badge: "12 Days/Yr · Paid",
    badgeTone: "info",
    subtitle: "Short personal time off with 12 paid days per year.",
    highlights: ["Category: Casual", "Paid Leave", "12/yr entitlement"],
    icon: <FaUmbrellaBeach />,
    matchNames: ["Casual Leave", "Casual Leave (CL)"],
    entitlement: 12,
    payload: {
      name: "Casual Leave",
      code: "",
      category: "CASUAL",
      isPaid: true,
      isActive: true,
      color: "#3B82F6",
      description: "Paid casual leave for short personal needs (12 days/year).",
    },
  },
  {
    id: "sick-leave",
    title: "Sick Leave (SL - 12/yr, Paid)",
    badge: "12 Days/Yr · Paid",
    badgeTone: "success",
    subtitle: "Paid medical and health recovery leave (12 days/year).",
    highlights: ["Category: Sick", "Paid Leave", "12/yr entitlement"],
    icon: <FaCalendarCheck />,
    matchNames: ["Sick Leave", "Sick Leave (SL)"],
    entitlement: 12,
    payload: {
      name: "Sick Leave",
      code: "",
      category: "SICK",
      isPaid: true,
      isActive: true,
      color: "#10B981",
      description: "Paid medical and sick leave (12 days/year).",
    },
  },
  {
    id: "earned-leave",
    title: "Earned Leave (EL - 15/yr, Paid)",
    badge: "15 Days/Yr · Paid",
    badgeTone: "warning",
    subtitle: "Planned privilege or annual vacation leave (15 days/year).",
    highlights: ["Category: Earned", "Paid Leave", "15/yr entitlement"],
    icon: <FaLayerGroup />,
    matchNames: ["Earned Leave", "Earned Leave (EL)", "Privilege Leave"],
    entitlement: 15,
    payload: {
      name: "Earned Leave",
      code: "",
      category: "EARNED",
      isPaid: true,
      isActive: true,
      color: "#8B5CF6",
      description: "Paid earned / privilege leave (15 days/year).",
    },
  },
  {
    id: "loss-of-pay",
    title: "Loss of Pay (LOP - Unpaid)",
    badge: "Unpaid",
    badgeTone: "neutral",
    subtitle: "Unpaid leave applied when paid leave balances are exhausted.",
    highlights: ["Category: Unpaid / LOP", "Unpaid Leave"],
    icon: <FaTimesCircle />,
    matchNames: ["Loss of Pay", "Loss of Pay (LOP)", "Unpaid Leave"],
    entitlement: 0,
    payload: {
      name: "Loss of Pay",
      code: "",
      category: "UNPAID",
      isPaid: false,
      isActive: true,
      color: "#EF4444",
      description: "Unpaid leave when paid leave balances are exhausted.",
    },
  },
];

function LeaveSettingsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission();
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [applyingTemplateId, setApplyingTemplateId] = useState(null);

  const canManage = isSystemAdmin || hasPermission("leave.policy.manage") || hasPermission("*");
  const canRead = canManage || hasPermission("leave.policy.read") || hasPermission("leave.read.own");

  const [activeSubTab, setActiveSubTab] = useState("types"); // "types" | "policies"

  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leavePolicies, setLeavePolicies] = useState([]);
  const [branches, setBranches] = useState([]);

  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterBranchId, setFilterBranchId] = useState(lockedBranchId || "");
  const [filterLeaveTypeId, setFilterLeaveTypeId] = useState("");

  // ── Leave Type Modal State ──
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeFormData, setTypeFormData] = useState({
    code: "",
    name: "",
    description: "",
    category: "CASUAL",
    isPaid: true,
    isActive: true,
    color: "#3B82F6",
    branchId: lockedBranchId || "",
  });

  // ── Leave Policy Modal State ──
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [policyFormData, setPolicyFormData] = useState({
    leaveTypeId: "",
    branchId: lockedBranchId || "",
    entitlement: 12,
    accrualFrequency: "Yearly",
    accrualAmount: 0,
    maximumBalance: 30,
    carryForwardEnabled: false,
    carryForwardLimit: 0,
    allowNegativeBalance: false,
    maxNegativeBalance: 0,
    allowHalfDay: true,
    allowBackdatedDays: 0,
    minimumNoticeDays: 0,
    maximumConsecutiveDays: 0,
    probationRestriction: false,
    probationDays: 0,
    effectiveFrom: "",
    effectiveTo: "",
    isActive: true,
  });

  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Delete Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingItemType, setDeletingItemType] = useState(""); // "type" | "policy"
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  useEffect(() => {
    if (lockedBranchId) {
      setFilterBranchId(lockedBranchId);
      setTypeFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
      setPolicyFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
    }
  }, [lockedBranchId]);

  // Load Branches
  useEffect(() => {
    fetchBranchesDropdown()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || [];
        setBranches(list);
      })
      .catch(() => setBranches([]));
  }, []);

  // Load Data
  const extractList = (res, key) => {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.data)) return res.data;
    if (key && Array.isArray(res?.[key])) return res[key];
    if (key && Array.isArray(res?.data?.[key])) return res.data[key];
    return [];
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (activeSubTab === "types") {
        const params = {
          includeInactive: "true",
          branchId: filterBranchId || "all",
        };
        const res = await fetchLeaveTypesApi(params);
        setLeaveTypes(extractList(res, "leaveTypes"));
      } else {
        const typeParams = {
          includeInactive: "true",
          branchId: filterBranchId || "all",
        };
        const params = {
          branchId: filterBranchId || "all",
        };
        if (filterBranchId && filterBranchId !== "org" && filterBranchId !== "all") {
          params.includeInherited = "true";
        }
        if (filterLeaveTypeId) params.leaveTypeId = filterLeaveTypeId;
        const [polRes, typeRes] = await Promise.all([
          fetchLeavePoliciesApi(params),
          fetchLeaveTypesApi(typeParams).catch(() => null),
        ]);
        setLeavePolicies(extractList(polRes, "leavePolicies"));
        if (typeRes) {
          setLeaveTypes(extractList(typeRes, "leaveTypes"));
        }
      }
    } catch (err) {
      toast.error("Failed to load leave settings", err.message || "Failed to load leave settings");
    } finally {
      setLoading(false);
    }
  }, [activeSubTab, filterBranchId, filterLeaveTypeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Open Type Modal ──
  const handleOpenTypeModal = (type = null) => {
    setModalError("");
    if (type) {
      setEditingType(type);
      setTypeFormData({
        code: type.code || "",
        name: type.name || "",
        description: type.description || "",
        category: type.category || "CASUAL",
        isPaid: type.isPaid !== undefined ? type.isPaid : true,
        isActive: type.isActive !== undefined ? type.isActive : true,
        color: type.color || "#3B82F6",
        branchId: type.branchId?._id || type.branchId || lockedBranchId || "",
      });
    } else {
      setEditingType(null);
      setTypeFormData({
        code: "",
        name: "",
        description: "",
        category: "CASUAL",
        isPaid: true,
        isActive: true,
        color: "#3B82F6",
        branchId: lockedBranchId || "",
      });
    }
    setShowTypeModal(true);
  };

  // ── Submit Type Form ──
  const handleSaveType = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setModalError("");
    try {
      const payload = {
        ...typeFormData,
        branchId: typeFormData.branchId || null,
      };

      if (editingType) {
        const res = await updateLeaveTypeApi(editingType._id, payload);
        toast.success("Leave type updated", res?.message || "Leave type updated successfully.");
      } else {
        const res = await createLeaveTypeApi(payload);
        toast.success("Leave type created", res?.message || "Leave type created successfully.");
      }

      setShowTypeModal(false);
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadData();
    } catch (err) {
      setModalError(err.message || "Failed to save leave type.");
    } finally {
      setModalLoading(false);
    }
  };

  const handleUseLeaveTemplate = async (tpl) => {
    if (!canManage || !tpl?.payload) return;
    try {
      setApplyingTemplateId(tpl.id);
      const scopedBranchId =
        lockedBranchId ||
        (filterBranchId && filterBranchId !== "all" && filterBranchId !== "org" ? filterBranchId : "") ||
        (isBranchScoped ? (authUser?.branchId?._id || authUser?.branchId || "") : "") ||
        null;

      const createdRes = await createLeaveTypeApi({
        ...tpl.payload,
        branchId: scopedBranchId,
      });
      if (!createdRes || createdRes.success === false) {
        throw new Error(createdRes?.message || `Failed to create ${tpl.title}.`);
      }

      const createdLeaveTypeId = createdRes?.data?._id || createdRes?._id || null;
      let policyWarning = "";
      if (createdLeaveTypeId && tpl.entitlement > 0) {
        try {
          await createOrUpdateLeavePolicyApi({
            leaveTypeId: createdLeaveTypeId,
            branchId: scopedBranchId,
            entitlement: tpl.entitlement,
            accrualFrequency: "Yearly",
            accrualAmount: 0,
            maximumBalance: tpl.entitlement * 2,
            allowHalfDay: true,
            isActive: true,
          });
        } catch (policyErr) {
          policyWarning = policyErr?.message || "Default leave policy could not be saved.";
        }
      }

      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      await loadData();
      if (policyWarning) {
        toast.warning(
          "Leave type created, policy failed",
          `${tpl.title} was created, but its default leave policy failed to save: ${policyWarning}`
        );
      } else {
        toast.success("Leave type added", createdRes?.message || `${tpl.title} added successfully.`);
      }
    } catch (err) {
      toast.error("Failed to create leave type", err?.message || `Failed to create ${tpl.title}.`);
    } finally {
      setApplyingTemplateId(null);
    }
  };

  // ── Open Policy Modal ──
  const handleOpenPolicyModal = (policy = null) => {
    setModalError("");
    if (policy) {
      setEditingPolicy(policy);
      setPolicyFormData({
        leaveTypeId: policy.leaveTypeId?._id || policy.leaveTypeId || "",
        branchId: policy.branchId?._id || policy.branchId || lockedBranchId || "",
        entitlement: policy.entitlement || 0,
        accrualFrequency: policy.accrualFrequency || "Yearly",
        accrualAmount: policy.accrualAmount || 0,
        maximumBalance: policy.maximumBalance || 0,
        carryForwardEnabled: policy.carryForwardEnabled || false,
        carryForwardLimit: policy.carryForwardLimit || 0,
        allowNegativeBalance: policy.allowNegativeBalance || false,
        maxNegativeBalance: policy.maxNegativeBalance || 0,
        allowHalfDay: policy.allowHalfDay !== undefined ? policy.allowHalfDay : true,
        allowBackdatedDays: policy.allowBackdatedDays || 0,
        minimumNoticeDays: policy.minimumNoticeDays || 0,
        maximumConsecutiveDays: policy.maximumConsecutiveDays || 0,
        probationRestriction: policy.probationRestriction || false,
        probationDays: policy.probationDays || 0,
        effectiveFrom: policy.effectiveFrom ? new Date(policy.effectiveFrom).toISOString().split("T")[0] : "",
        effectiveTo: policy.effectiveTo ? new Date(policy.effectiveTo).toISOString().split("T")[0] : "",
        isActive: policy.isActive !== undefined ? policy.isActive : true,
      });
    } else {
      setEditingPolicy(null);
      setPolicyFormData({
        leaveTypeId: leaveTypes.length > 0 ? leaveTypes[0]._id : "",
        branchId: lockedBranchId || "",
        entitlement: 12,
        accrualFrequency: "Yearly",
        accrualAmount: 0,
        maximumBalance: 30,
        carryForwardEnabled: false,
        carryForwardLimit: 0,
        allowNegativeBalance: false,
        maxNegativeBalance: 0,
        allowHalfDay: true,
        allowBackdatedDays: 0,
        minimumNoticeDays: 0,
        maximumConsecutiveDays: 0,
        probationRestriction: false,
        probationDays: 0,
        effectiveFrom: "",
        effectiveTo: "",
        isActive: true,
      });
    }
    setShowPolicyModal(true);
  };

  // ── Open Override Modal for Inherited Policy ──
  const handleOpenOverrideModal = (inheritedPolicy) => {
    setModalError("");
    setEditingPolicy(null);
    const targetBranchId = filterBranchId && filterBranchId !== "org" && filterBranchId !== "all"
      ? filterBranchId
      : (inheritedPolicy.branchId?._id || inheritedPolicy.branchId || "");

    setPolicyFormData({
      leaveTypeId: inheritedPolicy.leaveTypeId?._id || inheritedPolicy.leaveTypeId || "",
      branchId: targetBranchId,
      entitlement: inheritedPolicy.entitlement !== undefined ? inheritedPolicy.entitlement : 12,
      accrualFrequency: inheritedPolicy.accrualFrequency || "Yearly",
      accrualAmount: inheritedPolicy.accrualAmount || 0,
      maximumBalance: inheritedPolicy.maximumBalance || 0,
      carryForwardEnabled: Boolean(inheritedPolicy.carryForwardEnabled),
      carryForwardLimit: inheritedPolicy.carryForwardLimit || 0,
      allowNegativeBalance: Boolean(inheritedPolicy.allowNegativeBalance),
      maxNegativeBalance: inheritedPolicy.maxNegativeBalance || 0,
      allowHalfDay: inheritedPolicy.allowHalfDay !== undefined ? Boolean(inheritedPolicy.allowHalfDay) : true,
      allowBackdatedDays: inheritedPolicy.allowBackdatedDays || 0,
      minimumNoticeDays: inheritedPolicy.minimumNoticeDays || 0,
      maximumConsecutiveDays: inheritedPolicy.maximumConsecutiveDays || 0,
      probationRestriction: Boolean(inheritedPolicy.probationRestriction),
      probationDays: inheritedPolicy.probationDays || 0,
      effectiveFrom: inheritedPolicy.effectiveFrom ? new Date(inheritedPolicy.effectiveFrom).toISOString().split("T")[0] : "",
      effectiveTo: inheritedPolicy.effectiveTo ? new Date(inheritedPolicy.effectiveTo).toISOString().split("T")[0] : "",
      isActive: inheritedPolicy.isActive !== undefined ? Boolean(inheritedPolicy.isActive) : true,
    });
    setShowPolicyModal(true);
  };

  // ── Open Revert Modal for Branch Override ──
  const handleOpenRevertModal = (policy) => {
    setDeletingItemType("revert_policy");
    setDeletingId(policy._id);
    const branchName = policy.branchId?.name || policy.branchId?.branchName || "this branch";
    setDeletingName(`override for ${policy.leaveTypeId?.name || "Leave"} in ${branchName}`);
    setShowDeleteModal(true);
  };

  // ── Submit Policy Form ──
  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setModalError("");
    try {
      const payload = {
        ...policyFormData,
        branchId: policyFormData.branchId || null,
      };

      const res = await createOrUpdateLeavePolicyApi(payload);
      toast.success("Leave policy saved", res?.message || "Leave policy saved successfully.");
      setShowPolicyModal(false);
      loadData();
    } catch (err) {
      setModalError(err.message || "Failed to save leave policy.");
    } finally {
      setModalLoading(false);
    }
  };

  // ── Quick Toggle Leave Type Active Status ──
  const handleToggleTypeStatus = async (lt) => {
    try {
      const res = await updateLeaveTypeApi(lt._id, { isActive: !lt.isActive });
      toast.success(
        "Status updated",
        res?.message || `Leave type '${lt.name}' ${lt.isActive ? "deactivated" : "activated"}.`
      );
      loadData();
    } catch (err) {
      toast.error("Failed to update status", err.message || "Failed to update leave type status.");
    }
  };

  // ── Delete / Revert Actions ──
  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    setLoading(true);
    try {
      if (deletingItemType === "type") {
        const res = await deleteLeaveTypeApi(deletingId);
        toast.success("Leave type deleted", res?.message || "Leave type deleted / deactivated successfully.");
      } else if (deletingItemType === "revert_policy") {
        const res = await deleteLeavePolicyApi(deletingId);
        toast.success(
          "Override reverted",
          res?.message || "Branch override reverted successfully. The branch will now inherit the organization default policy."
        );
      } else {
        const res = await deleteLeavePolicyApi(deletingId);
        toast.success("Leave policy deleted", res?.message || "Leave policy deleted successfully.");
      }
      setShowDeleteModal(false);
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadData();
    } catch (err) {
      toast.error("Action failed", err.message || "Action failed.");
    } finally {
      setLoading(false);
    }
  };

  // Filtered Leave Types
  const filteredTypes = leaveTypes.filter((t) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      t.name?.toLowerCase().includes(term) ||
      t.code?.toLowerCase().includes(term) ||
      t.category?.toLowerCase().includes(term)
    );
  });

  // Filtered Policies
  const filteredPolicies = leavePolicies.filter((p) => {
    if (!search) return true;
    const term = search.toLowerCase();
    const ltName = p.leaveTypeId?.name || "";
    const ltCode = p.leaveTypeId?.code || "";
    return ltName.toLowerCase().includes(term) || ltCode.toLowerCase().includes(term);
  });

  return (
    <div className="leave-settings-container leave-settings-section">
      {/* ── Section Header ── */}
      <PageHeader
        title="Leave Types & Policies"
        subtitle="Configure company leave entitlements, accrual rules, and branch-level leave policies."
        icon={<LuCalendarCheck size={20} />}
        actions={
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <div className="org-view-toggle" role="tablist" aria-label="Leave settings view">
              <button
                type="button"
                className={`org-view-toggle-btn ${activeSubTab === "types" ? "active" : ""}`}
                onClick={() => {
                  setActiveSubTab("types");
                  setSearch("");
                }}
              >
                <LuLayers size={13} /> Leave Types
              </button>
              <button
                type="button"
                className={`org-view-toggle-btn ${activeSubTab === "policies" ? "active" : ""}`}
                onClick={() => {
                  setActiveSubTab("policies");
                  setSearch("");
                }}
              >
                <LuSlidersHorizontal size={13} /> Leave Policies
              </button>
            </div>

            {canManage && activeSubTab === "types" && (
              <QuickStartTemplates
                variant="dropdown"
                templates={LEAVE_TYPE_TEMPLATES}
                onUseTemplate={handleUseLeaveTemplate}
                applyingId={applyingTemplateId}
                disabled={!canManage}
                existingKeys={leaveTypes.map((lt) => lt.name)}
              />
            )}
            {canManage && activeSubTab === "types" && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenTypeModal()}
                className="leave-settings-header-action"
              >
                <LuPlus size={14} aria-hidden="true" />
                <span>Add Leave Type</span>
              </Button>
            )}
            {canManage && activeSubTab === "policies" && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenPolicyModal()}
                className="leave-settings-header-action"
              >
                <LuPlus size={14} aria-hidden="true" />
                <span>Configure Policy</span>
              </Button>
            )}
          </div>
        }
      />

      {/* ── Filter & Search Toolbar ── */}
      <Card className="shadow-sm mb-4 border-0">
        <Card.Body className="p-3">
          <Row className="g-3 align-items-center">
            <Col md={4}>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={activeSubTab === "types" ? "Search leave types by name or code..." : "Search policies by leave type..."}
              />
            </Col>
            {!lockedBranchId && (
              <Col md={3}>
                <Form.Select
                  value={filterBranchId}
                  onChange={(e) => setFilterBranchId(e.target.value)}
                >
                  <option value="">All Scopes (Org & Branches)</option>
                  <option value="org">Organization-Wide Only</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.branchName || b.name}
                    </option>
                  ))}
                </Form.Select>
              </Col>
            )}
            {activeSubTab === "policies" && (
              <Col md={3}>
                <Form.Select
                  value={filterLeaveTypeId}
                  onChange={(e) => setFilterLeaveTypeId(e.target.value)}
                >
                  <option value="">All Leave Types</option>
                  {leaveTypes.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}{t.code ? ` (${t.code})` : ""}
                    </option>
                  ))}
                </Form.Select>
              </Col>
            )}
          </Row>
        </Card.Body>
      </Card>

      {/* ── SUBTAB 1: LEAVE TYPES ── */}
      {activeSubTab === "types" && (
        <Card className="org-table-card">
          <Card.Body className="p-0">
            <DataTable
              responsive
              hover
              rows={filteredTypes}
              loading={loading}
              loadingComponent={
                <tr>
                  <td colSpan={6} className="text-center py-5 text-muted">
                    Loading leave types...
                  </td>
                </tr>
              }
              emptyComponent={
                <EmptyState
                  variant="table"
                  colSpan={6}
                  icon={FaLayerGroup}
                  iconSize={26}
                  iconClassName="text-muted opacity-50 mb-2"
                  title="No Leave Types Found"
                  description="Use Quick Templates or + Add Leave Type above to create leave categories."
                  bodyClassName="py-5"
                />
              }
              columns={[
                {
                  key: "codeName",
                  header: "Code & Name",
                  render: (lt) => (
                    <div className="d-flex align-items-center gap-2">
                      <span
                        className="badge px-2 py-1"
                        style={{
                          backgroundColor: lt.color || "#3B82F6",
                          color: "#fff",
                          fontWeight: 600,
                          minWidth: "46px",
                        }}
                      >
                        {lt.code || "—"}
                      </span>
                      <div>
                        <div className="fw-semibold text-dark">{lt.name}</div>
                        {lt.description ? (
                          <div className="small text-muted">{lt.description}</div>
                        ) : null}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "category",
                  header: "Category",
                  render: (lt) => <Badge bg="secondary">{lt.category || "OTHER"}</Badge>,
                },
                {
                  key: "scope",
                  header: "Scope",
                  render: (lt) =>
                    lt.branchId ? (
                      <span className="text-primary small d-inline-flex align-items-center gap-1">
                        <FaBuilding /> {lt.branchId?.branchName || lt.branchId?.name || "Branch Specific"}
                      </span>
                    ) : (
                      <span className="text-muted small">Organization-Wide</span>
                    ),
                },
                {
                  key: "isPaid",
                  header: "Paid / Unpaid",
                  render: (lt) =>
                    lt.isPaid !== false ? (
                      <Badge bg="success">Paid</Badge>
                    ) : (
                      <Badge bg="warning" text="dark">Unpaid</Badge>
                    ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (lt) =>
                    lt.isActive !== false ? (
                      <Badge bg="success" className="d-inline-flex align-items-center gap-1">
                        <FaCheckCircle /> Active
                      </Badge>
                    ) : (
                      <Badge bg="danger" className="d-inline-flex align-items-center gap-1">
                        <FaTimesCircle /> Inactive
                      </Badge>
                    ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (lt) =>
                    canManage ? (
                      <div className="d-inline-flex gap-2 justify-content-end">
                        <Button
                          variant="outline-primary"
                          size="sm"
                          onClick={() => handleOpenTypeModal(lt)}
                          title="Edit Leave Type"
                        >
                          <FaEdit />
                        </Button>
                        <Button
                          variant={lt.isActive !== false ? "outline-secondary" : "outline-success"}
                          size="sm"
                          onClick={() => handleToggleTypeStatus(lt)}
                          title={lt.isActive !== false ? "Deactivate Leave Type" : "Activate Leave Type"}
                        >
                          {lt.isActive !== false ? <FaToggleOn /> : <FaToggleOff />}
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => {
                            setDeletingItemType("type");
                            setDeletingId(lt._id);
                            setDeletingName(`${lt.name} (${lt.code})`);
                            setShowDeleteModal(true);
                          }}
                          title="Delete / Deactivate"
                        >
                          <FaTrash />
                        </Button>
                      </div>
                    ) : null,
                },
              ]}
            />
          </Card.Body>
        </Card>
      )}

      {/* ── SUBTAB 2: LEAVE POLICIES ── */}
      {activeSubTab === "policies" && (
        <Card className="org-table-card">
          <Card.Body className="p-0">
            <DataTable
              responsive
              hover
              rows={filteredPolicies}
              loading={loading}
              loadingComponent={
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    Loading leave policies...
                  </td>
                </tr>
              }
              emptyComponent={
                <EmptyState
                  variant="table"
                  colSpan={9}
                  icon={FaSlidersH}
                  iconSize={26}
                  iconClassName="text-muted opacity-50 mb-2"
                  title="No Leave Policies Configured"
                  description="Click + Configure Policy above to set annual entitlements and accrual rules."
                  bodyClassName="py-5"
                />
              }
              columns={[
                {
                  key: "leaveType",
                  header: "Leave Type",
                  render: (pol) => (
                    <div>
                      <div className="fw-semibold">{pol.leaveTypeId?.name || "Unknown"}</div>
                      <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                        {pol.leaveTypeId?.code || "—"}
                      </span>
                    </div>
                  ),
                },
                {
                  key: "scope",
                  header: "Scope",
                  render: (pol) =>
                    pol.isInherited ? (
                      <Badge bg="secondary" className="d-inline-flex align-items-center gap-1">
                        <FaBuilding /> Inherited ({pol.branchId?.branchName || pol.branchId?.name || "Branch"})
                      </Badge>
                    ) : pol.isOverride || pol.branchId ? (
                      <Badge bg="primary" className="d-inline-flex align-items-center gap-1">
                        <FaCheckCircle /> {pol.branchId?.branchName || pol.branchId?.name || "Branch"}
                      </Badge>
                    ) : (
                      <Badge bg="dark">Organization-Wide</Badge>
                    ),
                },
                {
                  key: "entitlement",
                  header: "Entitlement",
                  render: (pol) => <span className="fw-bold">{pol.entitlement} day(s)</span>,
                },
                {
                  key: "accrual",
                  header: "Accrual",
                  render: (pol) => pol.accrualFrequency || "Yearly",
                },
                {
                  key: "carryForward",
                  header: "Carry Forward",
                  render: (pol) =>
                    pol.carryForwardEnabled ? (
                      <Badge bg="success">Max {pol.carryForwardLimit || pol.entitlement}d</Badge>
                    ) : (
                      <span className="text-muted small">Disabled</span>
                    ),
                },
                {
                  key: "halfDay",
                  header: "Half-Day",
                  render: (pol) =>
                    pol.allowHalfDay ? (
                      <span className="text-success small fw-semibold">Yes</span>
                    ) : (
                      <span className="text-danger small fw-semibold">No</span>
                    ),
                },
                {
                  key: "notice",
                  header: "Advance Notice",
                  render: (pol) => (
                    <span>
                      {pol.minimumNoticeDays > 0 ? `${pol.minimumNoticeDays}d notice` : "0d notice"}
                      {pol.allowBackdatedDays > 0 ? ` / ${pol.allowBackdatedDays}d backdated` : ""}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (pol) =>
                    pol.isActive !== false ? (
                      <Badge bg="success">Active</Badge>
                    ) : (
                      <Badge bg="secondary">Inactive</Badge>
                    ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (pol) =>
                    canManage ? (
                      <div className="d-inline-flex gap-2 justify-content-end">
                        {pol.isInherited ? (
                          <Button
                            variant="outline-warning"
                            size="sm"
                            onClick={() => handleOpenOverrideModal(pol)}
                            title="Create Branch Override for this policy"
                            className="d-flex align-items-center gap-1"
                          >
                            <FaSlidersH /> Override
                          </Button>
                        ) : pol.isOverride || pol.branchId ? (
                          <>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleOpenPolicyModal(pol)}
                              title="Edit Branch Policy"
                            >
                              <FaEdit />
                            </Button>
                            <Button
                              variant="outline-info"
                              size="sm"
                              onClick={() => handleOpenRevertModal(pol)}
                              title="Revert to Organization Default"
                              className="d-flex align-items-center gap-1"
                            >
                              <FaUndo /> Revert
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              onClick={() => handleOpenPolicyModal(pol)}
                              title="Edit Organization Default Policy"
                            >
                              <FaEdit />
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              onClick={() => {
                                setDeletingItemType("policy");
                                setDeletingId(pol._id);
                                setDeletingName(`Org Default Policy for ${pol.leaveTypeId?.name || "Leave"}`);
                                setShowDeleteModal(true);
                              }}
                              title="Delete Policy"
                            >
                              <FaTrash />
                            </Button>
                          </>
                        )}
                      </div>
                    ) : null,
                },
              ]}
            />
          </Card.Body>
        </Card>
      )}

      {/* ── CREATE / EDIT LEAVE TYPE MODAL ── */}
      <CrudModal
        show={showTypeModal}
        onClose={() => !modalLoading && setShowTypeModal(false)}
        title={editingType ? "Edit Leave Type" : "Create Leave Type"}
        onSubmit={handleSaveType}
        saving={modalLoading}
        modalError={modalError}
        saveLabel={editingType ? "Update" : "Create"}
      >
        <Row className="g-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Leave Type Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
              <Form.Control
                type="text"
                value={typeFormData.code}
                onChange={(e) => setTypeFormData({ ...typeFormData, code: e.target.value.toUpperCase() })}
                placeholder="Auto — e.g. CL, SL, PL"
                disabled={Boolean(editingType)}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Name <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="text"
                value={typeFormData.name}
                onChange={(e) => setTypeFormData({ ...typeFormData, name: e.target.value })}
                placeholder="e.g. Casual Leave"
                required
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Category</Form.Label>
              <Form.Select
                value={typeFormData.category}
                onChange={(e) => setTypeFormData({ ...typeFormData, category: e.target.value })}
              >
                <option value="CASUAL">Casual</option>
                <option value="SICK">Sick</option>
                <option value="EARNED">Earned / Privilege</option>
                <option value="UNPAID">Unpaid / LOP</option>
                <option value="MATERNITY">Maternity</option>
                <option value="PATERNITY">Paternity</option>
                <option value="BEREAVEMENT">Bereavement</option>
                <option value="COMPENSATORY">Compensatory Off</option>
                <option value="SPECIAL">Special</option>
                <option value="OTHER">Other</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Badge Color</Form.Label>
              <div className="d-flex gap-2 align-items-center">
                <Form.Control
                  type="color"
                  value={typeFormData.color}
                  onChange={(e) => setTypeFormData({ ...typeFormData, color: e.target.value })}
                  style={{ width: "50px", height: "38px", padding: "2px" }}
                />
                <Form.Control
                  type="text"
                  value={typeFormData.color}
                  onChange={(e) => setTypeFormData({ ...typeFormData, color: e.target.value })}
                  placeholder="#3B82F6"
                />
              </div>
            </Form.Group>
          </Col>
          <Col md={12}>
            <Form.Group>
              <Form.Label>Branch Scope</Form.Label>
              <Form.Select
                value={typeFormData.branchId}
                onChange={(e) => setTypeFormData({ ...typeFormData, branchId: e.target.value })}
                disabled={Boolean(lockedBranchId)}
              >
                <option value="">Organization-Wide (All Branches)</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.branchName || b.name}
                  </option>
                ))}
              </Form.Select>
              {lockedBranchId && <Form.Text className="text-muted">Locked to current branch.</Form.Text>}
            </Form.Group>
          </Col>
          <Col md={12}>
            <Form.Group>
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={typeFormData.description}
                onChange={(e) => setTypeFormData({ ...typeFormData, description: e.target.value })}
                placeholder="Optional description of leave type purpose"
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="isPaidCheck"
              label="Paid Leave"
              checked={typeFormData.isPaid}
              onChange={(e) => setTypeFormData({ ...typeFormData, isPaid: e.target.checked })}
              className="mt-2"
            />
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="isActiveCheck"
              label="Active Status"
              checked={typeFormData.isActive}
              onChange={(e) => setTypeFormData({ ...typeFormData, isActive: e.target.checked })}
              className="mt-2"
            />
          </Col>
        </Row>
      </CrudModal>

      {/* ── CREATE / EDIT LEAVE POLICY MODAL ── */}
      <CrudModal
        show={showPolicyModal}
        onClose={() => !modalLoading && setShowPolicyModal(false)}
        title={editingPolicy ? "Edit Leave Policy" : "Configure Leave Policy"}
        onSubmit={handleSavePolicy}
        saving={modalLoading}
        modalError={modalError}
        saveLabel={editingPolicy ? "Update Policy" : "Save Policy"}
      >
        <Row className="g-3">
          <Col md={6}>
            <Form.Group>
              <Form.Label>Leave Type <span className="text-danger">*</span></Form.Label>
              <Form.Select
                value={policyFormData.leaveTypeId}
                onChange={(e) => setPolicyFormData({ ...policyFormData, leaveTypeId: e.target.value })}
                required
                disabled={Boolean(editingPolicy)}
              >
                <option value="">Select Leave Type...</option>
                {leaveTypes.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}{t.code ? ` (${t.code})` : ""}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Branch Scope</Form.Label>
              <Form.Select
                value={policyFormData.branchId}
                onChange={(e) => setPolicyFormData({ ...policyFormData, branchId: e.target.value })}
                disabled={Boolean(lockedBranchId || editingPolicy)}
              >
                <option value="">Organization-Wide Default</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    Override: {b.branchName || b.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Annual Entitlement (Days) <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="number"
                step="0.5"
                min="0"
                value={policyFormData.entitlement}
                onChange={(e) => setPolicyFormData({ ...policyFormData, entitlement: Number(e.target.value) })}
                required
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Accrual Frequency</Form.Label>
              <Form.Select
                value={policyFormData.accrualFrequency}
                onChange={(e) => setPolicyFormData({ ...policyFormData, accrualFrequency: e.target.value })}
              >
                <option value="Yearly">Yearly (prorated for new joiners)</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="None">None</option>
              </Form.Select>
              <Form.Text className="text-muted d-block">
                Yearly is prorated by months worked for new joiners (a month counts from the 15th).
                Monthly credits each started month, Quarterly each started quarter, and None relies
                on HR adjustments.
              </Form.Text>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Minimum Advance Notice (Days)</Form.Label>
              <Form.Control
                type="number"
                min="0"
                value={policyFormData.minimumNoticeDays}
                onChange={(e) => setPolicyFormData({ ...policyFormData, minimumNoticeDays: Number(e.target.value) })}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Allow Backdated Days (Past Dates)</Form.Label>
              <Form.Control
                type="number"
                min="0"
                value={policyFormData.allowBackdatedDays}
                onChange={(e) => setPolicyFormData({ ...policyFormData, allowBackdatedDays: Number(e.target.value) })}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Maximum Consecutive Days (0 for unlimited)</Form.Label>
              <Form.Control
                type="number"
                min="0"
                value={policyFormData.maximumConsecutiveDays}
                onChange={(e) => setPolicyFormData({ ...policyFormData, maximumConsecutiveDays: Number(e.target.value) })}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="carryForwardCheck"
              label="Enable Carry Forward"
              checked={policyFormData.carryForwardEnabled}
              onChange={(e) => setPolicyFormData({ ...policyFormData, carryForwardEnabled: e.target.checked })}
              className="mt-2"
            />
            {policyFormData.carryForwardEnabled && (
              <>
                <Form.Label htmlFor="carryForwardLimit" className="small fw-semibold mt-2 mb-1">
                  Most days that can move to next year
                </Form.Label>
                <Form.Control
                  id="carryForwardLimit"
                  type="number"
                  min="0"
                  placeholder="e.g. 15"
                  value={policyFormData.carryForwardLimit}
                  onChange={(e) => setPolicyFormData({ ...policyFormData, carryForwardLimit: Number(e.target.value) })}
                />
                <Form.Text className="text-muted">
                  Unused leave moves over on 1 January, up to this many days.
                  {Number(policyFormData.carryForwardLimit) > 0
                    ? ` Up to ${policyFormData.carryForwardLimit} day(s) will move.`
                    : ` Left at 0, up to one year's quota (${policyFormData.entitlement || 0} days) moves.`}
                </Form.Text>
                <Form.Label htmlFor="maximumBalance" className="small fw-semibold mt-2 mb-1">
                  Most days an employee can hold
                </Form.Label>
                <Form.Control
                  id="maximumBalance"
                  type="number"
                  min="0"
                  value={policyFormData.maximumBalance}
                  onChange={(e) => setPolicyFormData({ ...policyFormData, maximumBalance: Number(e.target.value) })}
                />
                <Form.Text className="text-muted">
                  {Number(policyFormData.maximumBalance) > 0
                    ? `This year's quota plus carried days can't go above ${policyFormData.maximumBalance} days.`
                    : "0 = no limit."}
                </Form.Text>
              </>
            )}
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="allowHalfDayCheck"
              label="Allow Half-Day Applications"
              checked={policyFormData.allowHalfDay}
              onChange={(e) => setPolicyFormData({ ...policyFormData, allowHalfDay: e.target.checked })}
              className="mt-2"
            />
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="allowNegativeCheck"
              label="Allow Negative Balance (Advance)"
              checked={policyFormData.allowNegativeBalance}
              onChange={(e) => setPolicyFormData({ ...policyFormData, allowNegativeBalance: e.target.checked })}
              className="mt-2"
            />
            {policyFormData.allowNegativeBalance && (
              <Form.Control
                type="number"
                min="0"
                placeholder="Max Negative Balance Limit"
                value={policyFormData.maxNegativeBalance}
                onChange={(e) => setPolicyFormData({ ...policyFormData, maxNegativeBalance: Number(e.target.value) })}
                className="mt-2"
              />
            )}
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Effective From Date</Form.Label>
              <Form.Control
                type="date"
                value={policyFormData.effectiveFrom}
                onChange={(e) => setPolicyFormData({ ...policyFormData, effectiveFrom: e.target.value })}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Effective To Date</Form.Label>
              <Form.Control
                type="date"
                value={policyFormData.effectiveTo}
                onChange={(e) => setPolicyFormData({ ...policyFormData, effectiveTo: e.target.value })}
              />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="probationRestrictionCheck"
              label="Probation Period Restriction"
              checked={policyFormData.probationRestriction}
              onChange={(e) => setPolicyFormData({ ...policyFormData, probationRestriction: e.target.checked })}
              className="mt-2"
            />
            {policyFormData.probationRestriction && (
              <Form.Control
                type="number"
                min="0"
                placeholder="Probation Days Required"
                value={policyFormData.probationDays}
                onChange={(e) => setPolicyFormData({ ...policyFormData, probationDays: Number(e.target.value) })}
                className="mt-2"
              />
            )}
            <Form.Text className="text-muted d-block">
              {policyFormData.probationRestriction
                ? Number(policyFormData.probationDays) > 0
                  ? `New joiners can use this leave ${policyFormData.probationDays} days after their joining date.`
                  : "New joiners can't use this leave until their probation is confirmed. Or enter days after joining."
                : "Off: new joiners can use this leave from day one."}
            </Form.Text>
          </Col>
          <Col md={6}>
            <Form.Check
              type="checkbox"
              id="policyActiveCheck"
              label="Policy Active"
              checked={policyFormData.isActive}
              onChange={(e) => setPolicyFormData({ ...policyFormData, isActive: e.target.checked })}
              className="mt-2"
            />
          </Col>
        </Row>
      </CrudModal>

      {/* ── DELETE / REVERT CONFIRMATION MODAL ── */}
      <ConfirmModal
        show={showDeleteModal}
        onHide={() => setShowDeleteModal(false)}
        title={deletingItemType === "revert_policy" ? "Revert to Organization Default?" : `Confirm Delete ${deletingItemType === "type" ? "Leave Type" : "Leave Policy"}`}
        message={
          deletingItemType === "revert_policy"
            ? `Are you sure you want to revert ${deletingName}? This will remove the branch-specific override and resume inheriting the organization default policy.`
            : `Are you sure you want to delete ${deletingName}?`
        }
        onConfirm={handleConfirmDelete}
        confirmVariant={deletingItemType === "revert_policy" ? "warning" : "danger"}
        confirmText={deletingItemType === "revert_policy" ? "Revert to Default" : "Delete"}
      />
    </div>
  );
}

export default LeaveSettingsSection;
