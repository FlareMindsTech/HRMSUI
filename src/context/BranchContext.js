import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import {
  selectAuthUser,
  selectIsSystemAdmin,
  selectAuthStatus,
  selectIsAuthenticated,
  selectAuthNextAction,
  selectAuthAccessLevel,
} from "../redux/slices/authSlice";
import { setBranchMismatchHandler, setBranchHeaderProvider, getAuthToken } from "../config/api";
import { fetchMyOrganization, fetchBranchesDropdown, fetchBranches } from "../services/organizationService";

const BranchContext = createContext(null);

export const BranchProvider = ({ children }) => {
  const user = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const authStatus = useSelector(selectAuthStatus);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const nextAction = useSelector(selectAuthNextAction);
  const authAccessLevel = useSelector(selectAuthAccessLevel);

  const [organization, setOrganization] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);

  // Read saved selectedBranchId from localStorage
  const [selectedBranchId, setSelectedBranchIdState] = useState(() => {
    return localStorage.getItem("selectedBranchId") || "";
  });

  // Determine user access properties
  // Stable identity for the signed-in user. The user object reference changes
  // on every auth sync (login.fulfilled then fetchAuth.fulfilled) even when
  // it is the same person — keying effects on the object re-fired
  // loadOrganization + loadBranches on every login.
  const userId = user?._id || user?.id || user?.email || null;
  const orgLoadedForRef = useRef(null);
  const branchesLoadedForRef = useRef(null);
  const isOwner = user?.isOwner === true || String(user?.roleCode || "").toUpperCase() === "OWNER";
  // Authoritative scope from backend context
  const accessLevel = isOwner ? "ORGANIZATION" : (authAccessLevel || "BRANCH");

  const primaryBranchId = user?.branchId || null;
  const userBranchIds = useMemo(() => {
    if (!Array.isArray(user?.assignedBranchIds)) return [];
    return user.assignedBranchIds.filter(Boolean).map(String);
  }, [user]);

  const hasOrganization = Boolean(
    user?.organizationId ||
    user?.tenantId ||
    user?.tenant?._id ||
    localStorage.getItem("organizationId") ||
    localStorage.getItem("tenantId")
  );

  // Publish the authoritative branch selection to api.js so x-branch-id
  // follows the active BranchContext instead of stale localStorage.
  useEffect(() => {
    setBranchHeaderProvider(() => selectedBranchId || null);
    return () => setBranchHeaderProvider(null);
  }, [selectedBranchId]);

  // Reset branch state immediately when the session or tenant identity is lost
  // or changes. Refs are cleared so the load effects can refetch for the new org.
  const organizationId = user?.organizationId || user?.tenantId || user?.tenant?._id || null;
  const lastOrgIdRef = useRef(organizationId);
  useEffect(() => {
    const identityChanged = lastOrgIdRef.current !== organizationId;
    lastOrgIdRef.current = organizationId;
    if (!isAuthenticated || !userId || !organizationId || identityChanged) {
      setOrganization(null);
      setBranches([]);
      setSelectedBranchIdState("");
      orgLoadedForRef.current = null;
      branchesLoadedForRef.current = null;
      setLoading(false);
    }
  }, [isAuthenticated, userId, organizationId]);

  // Load Organization
  const loadOrganization = useCallback(async () => {
    if (!getAuthToken() || !isAuthenticated || nextAction === "SETUP_ORGANIZATION" || !hasOrganization) {
      setOrganization(null);
      return;
    }
    try {
      const org = await fetchMyOrganization(true);
      if (org && (org._id || org.id || org.organizationName || org.name)) {
        setOrganization(org);
        const orgId = org._id || org.id;
        if (orgId) {
          localStorage.setItem("organizationId", orgId);
          localStorage.setItem("tenantId", orgId);
        }
      } else {
        setOrganization(null);
      }
    } catch (err) {
      console.warn("BranchContext: Failed to load organization:", err.message);
      setOrganization(null);
    }
  }, [isAuthenticated, nextAction, hasOrganization]);

  // Load Branches
  const loadBranches = useCallback(async () => {
    if (!getAuthToken() || !isAuthenticated || nextAction === "SETUP_ORGANIZATION" || !hasOrganization) {
      setBranches([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      let list = await fetchBranchesDropdown().catch(() => []);
      if (!list || list.length === 0) {
        const fullRes = await fetchBranches({ limit: 100, status: "ACTIVE" }).catch(() => null);
        list = fullRes?.data || [];
      }

      // Filter branches if user has BRANCH-specific access and is not Owner/SuperAdmin
      let accessible = list || [];
      if (!isOwner && !isSystemAdmin && accessLevel === "BRANCH" && userBranchIds.length > 0) {
        accessible = accessible.filter((b) => {
          const bId = String(b._id || b.id);
          return userBranchIds.some((ubId) => String(ubId) === bId);
        });
      }

      setBranches(accessible);

      // Auto-validate and select branch
      if (accessible.length === 1) {
        const singleId = String(accessible[0]._id || accessible[0].id);
        setSelectedBranchIdState(singleId);
        localStorage.setItem("selectedBranchId", singleId);
      } else if (accessible.length > 1) {
        const saved = localStorage.getItem("selectedBranchId");
        if (saved && saved !== "" && saved !== "all") {
          const isValid = accessible.some((b) => String(b._id || b.id) === String(saved));
          if (!isValid) {
            // Reset to primary branch or empty
            const fallback = primaryBranchId && accessible.some((b) => String(b._id || b.id) === String(primaryBranchId))
              ? String(primaryBranchId)
              : "";
            setSelectedBranchIdState(fallback);
            localStorage.setItem("selectedBranchId", fallback);
          }
        }
      }
    } catch (err) {
      console.warn("BranchContext: Failed to load branches:", err.message);
      setBranches([]);
    } finally {
      setLoading(false);
    }
  }, [accessLevel, isOwner, isSystemAdmin, userBranchIds, primaryBranchId, isAuthenticated, nextAction, hasOrganization]);

  // Organization does not depend on the access filter — load once per person.
  useEffect(() => {
    if (!isAuthenticated || !userId || nextAction === "SETUP_ORGANIZATION" || !hasOrganization) {
      orgLoadedForRef.current = null;
      setOrganization(null);
      return;
    }
    if (orgLoadedForRef.current === userId) return;
    orgLoadedForRef.current = userId;
    loadOrganization();
  }, [isAuthenticated, userId, nextAction, hasOrganization, loadOrganization]);

  // Keep authoritative React state in sync when apiFetch recovers from a
  // branch mismatch: it already cleared storage and retried without the
  // branch header, so mirror the reset here ("All branches") instead of
  // diverging until reload. Ownership stays in this context — apiFetch only
  // notifies; the state write below is the single writer.
  useEffect(() => {
    setBranchMismatchHandler(() => {
      setSelectedBranchIdState("");
    });
    return () => setBranchMismatchHandler(null);
  }, []);

  // Branches depend on the access filter, so reload when the filter inputs
  // actually change — but not mid-refresh (authStatus === 'loading' means the
  // enriched fetchAuth user is incoming) and not twice for the same filter.
  const branchIdsKey = Array.isArray(user?.assignedBranchIds)
    ? user.assignedBranchIds.map(String).join(',')
    : '';
  const branchesFilterKey = `${userId || ''}|${accessLevel}|${branchIdsKey}`;
  useEffect(() => {
    if (!isAuthenticated || !userId || nextAction === "SETUP_ORGANIZATION" || !hasOrganization) {
      branchesLoadedForRef.current = null;
      setBranches([]);
      setLoading(false);
      return;
    }
    if (authStatus === 'loading') return;
    if (branchesLoadedForRef.current === branchesFilterKey) return;
    branchesLoadedForRef.current = branchesFilterKey;
    loadBranches();
    // loadBranches carries the access filter in its identity; branchIdsKey /
    // accessLevel are folded into branchesFilterKey above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, userId, nextAction, hasOrganization, authStatus, branchesFilterKey, loadBranches]);

  // Set Selected Branch with authorization check
  const setSelectedBranchId = useCallback(
    (branchId) => {
      if (!branchId || branchId === "all" || branchId === "") {
        if (accessLevel === "BRANCH" && branches.length === 1) {
          // If only 1 branch, keep that branch
          const singleId = String(branches[0]._id || branches[0].id);
           setSelectedBranchIdState(singleId);
          localStorage.setItem("selectedBranchId", singleId);
          return;
        }
        setSelectedBranchIdState("");
        localStorage.setItem("selectedBranchId", "");
        return;
      }

      // Verify branch is in accessible branches
      const isAllowed = isOwner || isSystemAdmin || accessLevel === "ORGANIZATION" || branches.some((b) => String(b._id || b.id) === String(branchId));
      if (!isAllowed) {
        console.warn("BranchContext: Blocked selection of unauthorized branch:", branchId);
        return;
      }

      const validId = String(branchId);
      setSelectedBranchIdState(validId);
      localStorage.setItem("selectedBranchId", validId);
    },
    [accessLevel, branches, isOwner, isSystemAdmin]
  );

  const isBranchAuthorized = useCallback(
    (branchId) => {
      if (!branchId) return true;
      if (isOwner || isSystemAdmin || accessLevel === "ORGANIZATION") return true;
      return branches.some((b) => String(b._id || b.id) === String(branchId));
    },
    [accessLevel, branches, isOwner, isSystemAdmin]
  );

  const selectedBranchObj = useMemo(() => {
    if (!selectedBranchId) return null;
    return branches.find((b) => String(b._id || b.id) === String(selectedBranchId)) || null;
  }, [branches, selectedBranchId]);

  return (
    <BranchContext.Provider
      value={{
        organization,
        branches,
        accessLevel,
        primaryBranchId,
        branchIds: userBranchIds,
        selectedBranchId,
        selectedBranchObj,
        loading,
        setSelectedBranchId,
        isBranchAuthorized,
        refreshBranches: loadBranches,
        refreshOrganization: loadOrganization,
      }}
    >
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => {
  const context = useContext(BranchContext);
  if (!context) {
    throw new Error("useBranch must be used within a BranchProvider");
  }
  return context;
};

export default BranchContext;
