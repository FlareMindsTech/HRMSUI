import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import PageHeader from "../Common/PageHeader";
import { LuUmbrella, LuPlus } from "react-icons/lu";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
} from "react-bootstrap";
import {
  FaUmbrellaBeach,
  FaEdit,
  FaTrash,
  FaCalendarAlt,
  FaCodeBranch,
} from "react-icons/fa";
import {
  fetchHolidayCalendars,
  fetchHolidayCalendarsDropdown,
  createHolidayCalendar,
  updateHolidayCalendar,
  deleteHolidayCalendar,
  fetchDeclaredHolidays,
  declareBulkHoliday,
  cancelDeclaredHoliday,
  fetchBranchesDropdown,
  fetchDepartmentsDropdown,
} from "../../services/organizationService";
import { useSelector, useDispatch } from 'react-redux';
import { invalidateOrgResource } from '../../redux/slices/organizationSlice';
import { useHasPermission, selectIsSystemAdmin } from '../../redux/slices/authSlice';
import { toast } from "../Common/StateToast";
import EmptyState from "../Common/EmptyState";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import "./HolidayCalendarsSection.css";
import CrudModal from "../Common/CrudModal";
import { formatShortDate } from '../../utils/dateFormatter';

const CURRENT_CALENDAR_YEAR = new Date().getFullYear();

function HolidayCalendarsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin); const dispatch = useDispatch();
  const [activeSubTab, setActiveSubTab] = useState("holidays"); // "holidays" | "calendars"
  const [applyingTemplateId, setApplyingTemplateId] = useState(null);

  const [holidayCalendars, setHolidayCalendars] = useState([]);
  const [calendarsDropdown, setCalendarsDropdown] = useState([]);
  const [declaredHolidays, setDeclaredHolidays] = useState([]);
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());
  const [calendarFilterId, setCalendarFilterId] = useState("");
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Calendar Modal State
  const [showCalModal, setShowCalModal] = useState(false);
  const [editingCal, setEditingCal] = useState(null);
  const [calFormData, setCalFormData] = useState({
    calendarName: "",
    calendarCode: "",
    year: new Date().getFullYear(),
    branchId: lockedBranchId || "",
    description: "",
    status: "ACTIVE",
  });

  // Holiday Declaration Modal State
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayFormData, setHolidayFormData] = useState({
    title: "",
    date: new Date().toISOString().split("T")[0],
    holidayType: "COMPANY_HOLIDAY",
    holidayCalendarId: "",
    scope: lockedBranchId ? "BRANCH" : "ALL",
    branchId: lockedBranchId || "",
    targetDepartment: "",
    reason: "",
    isOptional: false,
  });

  useEffect(() => {
    if (lockedBranchId) {
      setCalFormData((prev) => ({ ...prev, branchId: lockedBranchId }));
      setHolidayFormData((prev) => ({ ...prev, branchId: lockedBranchId, scope: "BRANCH" }));
    }
  }, [lockedBranchId]);

  const [showHolidayMore, setShowHolidayMore] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Delete / Cancel Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingType, setDeletingType] = useState(""); // "calendar" | "holiday"
  const [deletingId, setDeletingId] = useState(null);
  const [deletingName, setDeletingName] = useState("");

  const canManageCalendars = isSystemAdmin || hasPermission("holidayCalendar.create") || hasPermission("holidayCalendar.update");
  const canDeclareHoliday = isSystemAdmin || hasPermission("attendance.modify") || hasPermission("holiday.create");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      if (activeSubTab === "calendars") {
        const res = await fetchHolidayCalendars({
          page,
          limit: 10,
          search,
          year: filterYear,
          branchId: lockedBranchId || undefined,
        });
        if (res.success) {
          setHolidayCalendars(res.data || []);
          if (res.pagination) {
            setTotalRecords(res.pagination.totalRecords || 0);
          }
        }
      } else {
        const res = await fetchDeclaredHolidays({
          year: filterYear,
          holidayCalendarId: calendarFilterId || undefined,
          branchId: lockedBranchId || undefined,
        });
        if (res.success || Array.isArray(res.data)) {
          const list = res.data || [];
          setDeclaredHolidays(list);
          setTotalRecords(list.length);
        }
      }
    } catch (err) {
      toast.error("Failed to load holiday data", err.message || "Failed to load holiday data");
    } finally {
      setLoading(false);
    }
  }, [activeSubTab, page, search, filterYear, calendarFilterId, lockedBranchId]);

  const loadAuxiliaryData = useCallback(async () => {
    try {
      const [brList, deptList, calList] = await Promise.all([
        fetchBranchesDropdown().catch(() => []),
        fetchDepartmentsDropdown(lockedBranchId ? { branchId: lockedBranchId } : {}).catch(() => []),
        fetchHolidayCalendarsDropdown().catch(() => []),
      ]);
      setBranches(brList);
      setDepartments(deptList);
      setCalendarsDropdown(Array.isArray(calList) ? calList : []);
    } catch (err) {
      console.warn("Failed to load branches/departments:", err);
    }
  }, [lockedBranchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadAuxiliaryData();
  }, [loadAuxiliaryData]);

  // When the holiday form branch changes, reload scoped departments and clear
  // a stale department selection so a previous scope's option cannot be submitted.
  const handleHolidayBranchChange = async (selectedBranchId) => {
    setHolidayFormData((prev) => ({
      ...prev,
      branchId: selectedBranchId,
      targetDepartment: "",
    }));
    try {
      const deptList = await fetchDepartmentsDropdown(selectedBranchId ? { branchId: selectedBranchId } : {}).catch(() => []);
      setDepartments(deptList);
    } catch (err) {
      console.warn("Failed to reload branch-scoped data:", err);
    }
  };

  // Open Calendar Form
  const handleOpenCalendarCreate = () => {
    setEditingCal(null);
    setCalFormData({
      calendarName: `Holiday Calendar ${filterYear}`,
      calendarCode: "",
      year: filterYear,
      branchId: lockedBranchId || "",
      description: "",
      status: "ACTIVE",
    });
    setModalError("");
    setShowCalModal(true);
  };

  const handleOpenCalendarEdit = (cal) => {
    setEditingCal(cal);
    setCalFormData({
      calendarName: cal.calendarName || "",
      calendarCode: cal.calendarCode || "",
      year: cal.year || filterYear,
      branchId: cal.branchId?._id || cal.branchId || "",
      description: cal.description || "",
      status: cal.status || "ACTIVE",
    });
    setModalError("");
    setShowCalModal(true);
  };

  // Open Holiday Declaration Form
  const handleOpenHolidayCreate = (presetCalendarId = null) => {
    const selectedCalId =
      typeof presetCalendarId === "string" ? presetCalendarId : calendarFilterId || "";
    const matchedCal = calendarsDropdown.find((c) => c._id === selectedCalId);
    const baseYear = matchedCal?.year || filterYear || new Date().getFullYear();
    const todayIso = new Date().toISOString().split("T")[0];
    const defaultDate = String(baseYear) === todayIso.slice(0, 4) ? todayIso : `${baseYear}-01-26`;
    setHolidayFormData({
      title: "",
      date: defaultDate,
      holidayType: "COMPANY_HOLIDAY",
      holidayCalendarId: selectedCalId,
      scope: lockedBranchId ? "BRANCH" : "ALL",
      branchId: lockedBranchId || "",
      targetDepartment: "",
      reason: "",
      isOptional: false,
    });
    setShowHolidayMore(false);
    setModalError("");
    setShowHolidayModal(true);
  };

  const handleManageCalendarHolidays = (cal) => {
    if (!cal?._id) return;
    setFilterYear(Number(cal.year) || filterYear);
    setCalendarFilterId(cal._id);
    setActiveSubTab("holidays");
    setPage(1);
  };

  const handleSaveCalendar = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        calendarName: calFormData.calendarName.trim(),
        calendarCode: calFormData.calendarCode.trim().toUpperCase(),
        year: Number(calFormData.year) || filterYear,
        branchId: calFormData.branchId || null,
        description: calFormData.description,
        status: calFormData.status,
      };

      if (editingCal) {
        const res = await updateHolidayCalendar(editingCal._id, payload);
        toast.success("Holiday calendar updated", res.message || "Holiday calendar updated successfully");
      } else {
        const res = await createHolidayCalendar(payload);
        toast.success("Holiday calendar created", res.message || "Holiday calendar created successfully");
      }
      setShowCalModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadData();
      loadAuxiliaryData();
    } catch (err) {
      const msg = String(err?.message || "");
      if (/already exists/i.test(msg) && /year/i.test(msg)) {
        const branchName = branches.find((b) => b._id === calFormData.branchId)?.branchName;
        setModalError(
          branchName
            ? `${branchName} already has a holiday list for ${calFormData.year}. Add holidays to that list instead.`
            : `The company already has a holiday list for ${calFormData.year}, so you don't need another one. To give one branch different holidays, choose that branch below.`
        );
      } else {
        setModalError(msg || "Could not save the holiday list");
      }
    } finally {
      setModalLoading(false);
    }
  };

  // Every holiday belongs to a holiday list (calendar) for its year. The client
  // never has to make that list by hand: it is created the first time a
  // holiday for that year is added.
  const findYearCalendar = (year) => {
    const wantBranch = lockedBranchId || "";
    const sameYear = calendarsDropdown.filter((c) => Number(c.year) === Number(year));
    return (
      sameYear.find((c) => String(c.branchId?._id || c.branchId || "") === String(wantBranch)) ||
      (lockedBranchId ? null : sameYear[0])
    );
  };

  // Looks up the year's list among all lists, including ones switched off.
  // A switched-off company list for the year is switched back on, because the
  // server allows only one list per year and would refuse a second one.
  const findOrReviveYearCalendar = async (year) => {
    const res = await fetchHolidayCalendars({ page: 1, limit: 50, year: Number(year) }).catch(() => null);
    const list = Array.isArray(res?.data) ? res.data : [];
    const wantBranch = String(lockedBranchId || "");
    const match =
      list.find((c) => String(c.branchId?._id || c.branchId || "") === wantBranch && c.status === "ACTIVE") ||
      list.find((c) => String(c.branchId?._id || c.branchId || "") === wantBranch) ||
      (lockedBranchId ? null : list.find((c) => c.status === "ACTIVE") || list[0]);
    if (!match?._id) return null;
    if (match.status !== "ACTIVE" && canManageCalendars) {
      await updateHolidayCalendar(match._id, { status: "ACTIVE" });
    }
    return match._id;
  };

  const ensureYearCalendar = async (year) => {
    const existing = findYearCalendar(year);
    if (existing?._id) return existing._id;
    const found = await findOrReviveYearCalendar(year);
    if (found) return found;
    if (!canManageCalendars) return null;
    const res = await createHolidayCalendar({
      calendarName: `Holiday Calendar ${year}`,
      calendarCode: "",
      year: Number(year),
      branchId: lockedBranchId || null,
      description: `Holidays for ${year}.`,
      status: "ACTIVE",
    });
    if (!res || res.success === false) {
      throw new Error(res?.message || `Could not create the ${year} holiday list.`);
    }
    dispatch(invalidateOrgResource("holidayCalendars"));
    return res?.data?._id || null;
  };

  const handleAddNationalHolidays = async () => {
    const year = Number(filterYear);
    const national = [
      { date: `${year}-01-26`, title: "Republic Day" },
      { date: `${year}-08-15`, title: "Independence Day" },
      { date: `${year}-10-02`, title: "Gandhi Jayanti" },
    ];
    const taken = new Set(
      declaredHolidays
        .filter((h) => h.status !== "CANCELLED")
        .map((h) => String(h.date || "").slice(0, 10))
    );
    const toAdd = national.filter((h) => !taken.has(h.date));
    if (toAdd.length === 0) {
      toast.success("Already added", `Republic Day, Independence Day and Gandhi Jayanti are already in ${year}.`);
      return;
    }
    try {
      setApplyingTemplateId("national");
      const calendarId = await ensureYearCalendar(year);
      for (const h of toAdd) {
        await declareBulkHoliday({
          title: h.title,
          date: h.date,
          holidayType: "NATIONAL",
          holidayCalendarId: calendarId,
          scope: lockedBranchId ? "BRANCH" : "ALL",
          branchId: lockedBranchId || null,
          targetDepartment: null,
          reason: h.title,
          isOptional: false,
        });
      }
      toast.success("National holidays added", `${toAdd.map((h) => h.title).join(", ")} added for ${year}.`);
      dispatch(invalidateOrgResource("holidays"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      await loadAuxiliaryData();
      await loadData();
    } catch (err) {
      toast.error("Could not add national holidays", err?.message || "Please try again.");
    } finally {
      setApplyingTemplateId(null);
    }
  };

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      let calendarId = holidayFormData.holidayCalendarId || null;
      if (!calendarId && holidayFormData.scope !== "BRANCH") {
        calendarId = await ensureYearCalendar(String(holidayFormData.date).slice(0, 4));
      }

      const payload = {
        title: holidayFormData.title.trim(),
        date: holidayFormData.date,
        holidayType: holidayFormData.isOptional ? "OPTIONAL" : holidayFormData.holidayType,
        holidayCalendarId: calendarId,
        scope: holidayFormData.scope,
        branchId: holidayFormData.branchId || null,
        targetDepartment: holidayFormData.targetDepartment || null,
        reason: holidayFormData.reason || holidayFormData.title,
        isOptional: holidayFormData.isOptional,
      };

      const res = await declareBulkHoliday(payload);
      toast.success("Holiday added", res.message || "Holiday added");
      setShowHolidayModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadData();
      loadAuxiliaryData();
    } catch (err) {
      setModalError(err.message || "Could not add the holiday");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      setModalLoading(true);
      if (deletingType === "calendar") {
        await deleteHolidayCalendar(deletingId);
        toast.success("Holiday list switched off", "Its holidays no longer apply. Add a holiday for that year to switch it back on.");
      } else {
        const res = await cancelDeclaredHoliday(deletingId);
        toast.success("Declared holiday cancelled", res.message || "Declared holiday cancelled");
      }
      setShowDeleteModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      window.dispatchEvent(new CustomEvent("teamhub:setup-checklist-updated"));
      loadData();
      loadAuxiliaryData();
    } catch (err) {
      toast.error("Operation failed", err.message || "Operation failed");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-section-container holiday-calendars-section">
      {/* â”€â”€ Section Header â”€â”€ */}
      <PageHeader
        title={activeSubTab === "calendars" ? "Holiday lists" : "Holidays"}
        subtitle={
          activeSubTab === "calendars"
            ? "Only needed when one branch has different holidays. Most companies need just one list per year, made automatically."
            : "Paid days off for everyone, like Republic Day or Diwali. Payroll and attendance use these dates."
        }
        icon={<LuUmbrella size={20} />}
        actions={
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {activeSubTab === "holidays" ? (
              <>
                {canDeclareHoliday && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleAddNationalHolidays}
                    disabled={applyingTemplateId === "national"}
                  >
                    {applyingTemplateId === "national" ? "Adding..." : `Add national holidays (${filterYear})`}
                  </Button>
                )}
                {canDeclareHoliday && (
                  <Button variant="primary" size="sm" className="org-action-btn holiday-calendar-action-btn" onClick={handleOpenHolidayCreate}>
                    <LuPlus size={14} aria-hidden="true" />
                    <span>Add holiday</span>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" onClick={() => { setActiveSubTab("holidays"); setPage(1); }}>
                  Back to holidays
                </Button>
                {canManageCalendars && (
                  <Button variant="primary" size="sm" className="org-action-btn holiday-calendar-action-btn" onClick={handleOpenCalendarCreate}>
                    <LuPlus size={14} aria-hidden="true" />
                    <span>New holiday list</span>
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {/* Year picker */}
      <Card className="org-filter-card mb-3">
        <Card.Body className="py-2">
          <Row className="g-2 align-items-center">
            <Col xs="auto">
              <Form.Group className="d-flex align-items-center gap-2">
                <Form.Label className="mb-0 small fw-semibold text-secondary" htmlFor="holiday-year">Year</Form.Label>
                <Form.Select
                  id="holiday-year"
                  size="sm"
                  style={{ width: 110 }}
                  value={filterYear}
                  onChange={(e) => { setFilterYear(Number(e.target.value)); setCalendarFilterId(""); setPage(1); }}
                >
                  {[CURRENT_CALENDAR_YEAR - 1, CURRENT_CALENDAR_YEAR, CURRENT_CALENDAR_YEAR + 1, CURRENT_CALENDAR_YEAR + 2].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            {activeSubTab === "holidays" && calendarsDropdown.filter((c) => Number(c.year) === Number(filterYear)).length > 1 && (
              <Col xs="auto">
                <Form.Select
                  size="sm"
                  aria-label="Holiday list"
                  value={calendarFilterId}
                  onChange={(e) => { setCalendarFilterId(e.target.value); setPage(1); }}
                >
                  <option value="">All holiday lists</option>
                  {calendarsDropdown
                    .filter((c) => Number(c.year) === Number(filterYear))
                    .map((cal) => (
                      <option key={cal._id} value={cal._id}>{cal.calendarName}</option>
                    ))}
                </Form.Select>
              </Col>
            )}
            {activeSubTab === "calendars" && (
              <Col md={5}>
                <SearchInput
                  size="sm"
                  inputGroupTextClassName=""
                  inputClassName=""
                  iconClassName="text-muted"
                  placeholder="Search holiday lists..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
              </Col>
            )}
            <Col className="text-end text-muted small">
              {activeSubTab === "holidays" ? (
                <>
                  <strong>{declaredHolidays.filter((h) => h.status !== "CANCELLED").length}</strong> holidays in {filterYear}
                  {canManageCalendars && (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm ms-3 d-inline-flex align-items-center gap-1"
                        onClick={() => { setActiveSubTab("calendars"); setPage(1); }}
                        title="Only needed when one branch has different holidays"
                      >
                        <FaCodeBranch aria-hidden="true" /> Branch holiday lists
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>Total: <strong>{totalRecords}</strong></>
              )}
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* â”€â”€ Table: Declared Holidays or Calendars â”€â”€ */}
      <Card className="org-table-card">
        {activeSubTab === "holidays" ? (
          <DataTable
            responsive
            hover
            className="org-table mb-0 align-middle"
            rows={declaredHolidays}
            loading={loading}
            loadingComponent={
              <tr>
                <td colSpan={5} className="text-center py-5 text-muted">
                  <Spinner animation="border" size="sm" variant="success" className="me-2" />
                  Loading declared holidays...
                </td>
              </tr>
            }
            emptyComponent={
              <EmptyState
                variant="table"
                colSpan={5}
                icon={FaUmbrellaBeach}
                iconSize={26}
                iconClassName="text-muted opacity-50 mb-2"
                title={`No holidays added for ${filterYear} yet.`}
                description="Click Add national holidays to start with Republic Day, Independence Day and Gandhi Jayanti, then use Add holiday for festivals like Pongal or Diwali."

                bodyClassName="py-5"
              />
            }
            columns={[
              {
                key: "date",
                header: "Date",
                render: (h) => {
                  const dateObj = h.date ? new Date(h.date) : null;
                  const dayName = dateObj ? dateObj.toLocaleDateString("en-US", { weekday: "short" }) : "";
                  return (
                    <>
                      <div className="fw-semibold text-dark">{formatShortDate(h.date, { weekday: true })}</div>
                      <div className="small text-muted">{dayName}</div>
                    </>
                  );
                },
              },
              {
                key: "name",
                header: "Holiday",
                render: (h) => (
                  <>
                    <div className="fw-semibold text-dark">{h.title || h.holidayName}</div>
                    {h.reason && h.reason !== (h.title || h.holidayName) && <div className="small text-muted">{h.reason}</div>}
                  </>
                ),
              },
              {
                key: "scope",
                header: "Who gets it",
                render: (h) => (
                  <span className="small text-secondary">
                    {h.scope === "BRANCH"
                      ? h.branchId?.branchName || "One branch"
                      : h.scope === "DEPARTMENT"
                        ? h.targetDepartment || "One department"
                        : "Everyone"}
                  </span>
                ),
              },
              {
                key: "optional",
                header: "Kind",
                render: (h) =>
                  h.status === "CANCELLED" ? (
                    <Badge bg="secondary">Cancelled</Badge>
                  ) : h.isOptional ? (
                    <Badge bg="warning" text="dark">Optional</Badge>
                  ) : (
                    <span className="text-muted small">Day off</span>
                  ),
              },
              {
                key: "actions",
                header: "Actions",
                headerClassName: "text-end",
                cellClassName: "text-end",
                render: (h) => (
                  <>
                    {canDeclareHoliday && h.status !== "CANCELLED" && (
                      <Button
                        variant="link"
                        size="sm"
                        className="text-danger p-1"
                        title="Cancel Holiday"
                        onClick={() => {
                          setDeletingType("holiday");
                          setDeletingId(h._id);
                          setDeletingName(h.title || h.holidayName);
                          setShowDeleteModal(true);
                        }}
                      >
                        <FaTrash />
                      </Button>
                    )}
                  </>
                ),
              },
            ]}
          />
        ) : (
          <DataTable
            responsive
            hover
            className="org-table mb-0 align-middle"
            rows={holidayCalendars}
            loading={loading}
            loadingComponent={
              <tr>
                <td colSpan={6} className="text-center py-5 text-muted">
                  <Spinner animation="border" size="sm" variant="success" className="me-2" />
                  Loading holiday calendars...
                </td>
              </tr>
            }
            emptyComponent={
              <EmptyState
                variant="table"
                colSpan={6}
                icon={FaCalendarAlt}
                iconSize={26}
                iconClassName="text-muted opacity-50 mb-2"
                title={`No holiday calendars found for ${filterYear}.`}
                description="Use Quick Templates or + Add Calendar above to set up your annual calendar."
                bodyClassName="py-5"
              />
            }
            columns={[
              {
                key: "calendar",
                header: "Name",
                render: (cal) => <div className="fw-semibold text-dark">{cal.calendarName}</div>,
              },
              {
                key: "year",
                header: "Year",
                render: (cal) => (
                  <Badge bg="light" className="text-primary border font-monospace">
                    {cal.year}
                  </Badge>
                ),
              },
              {
                key: "branch",
                header: "For",
                render: (cal) =>
                  cal.branchId ? (
                    <div className="small">
                      <FaCodeBranch className="text-secondary me-1" />
                      {cal.branchId.branchName}
                    </div>
                  ) : (
                    <span className="text-muted small">Whole company</span>
                  ),
              },
              {
                key: "holidayCount",
                header: "Holidays",
                render: (cal) => {
                  const count = cal.holidayCount ?? 0;
                  return (
                    <Badge
                      bg="light"
                      className="text-dark border"
                      style={{ cursor: "pointer" }}
                      onClick={() => handleManageCalendarHolidays(cal)}
                    >
                      {count} {count === 1 ? "holiday" : "holidays"}
                    </Badge>
                  );
                },
              },
              {
                key: "status",
                header: "Status",
                render: (cal) => (
                  <Badge bg={cal.status === "ACTIVE" ? "success" : "secondary"}>
                    {cal.status === "ACTIVE" ? "In use" : "Switched off"}
                  </Badge>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                headerClassName: "text-end",
                cellClassName: "text-end",
                render: (cal) => (
                  <div className="d-inline-flex align-items-center gap-1">
                    <Button
                      variant="outline-success"
                      size="sm"
                      onClick={() => handleManageCalendarHolidays(cal)}
                      title="View and manage holiday dates for this calendar"
                    >
                      View holidays
                    </Button>
                    {canManageCalendars && (
                      <Button
                        variant="link"
                        size="sm"
                        className="text-primary p-1"
                        title="Edit Calendar"
                        onClick={() => handleOpenCalendarEdit(cal)}
                      >
                        <FaEdit />
                      </Button>
                    )}
                    {canManageCalendars && (
                      <Button
                        variant="link"
                        size="sm"
                        className="text-danger p-1"
                        title="Switch off this list"
                        onClick={() => {
                          setDeletingType("calendar");
                          setDeletingId(cal._id);
                          setDeletingName(cal.calendarName);
                          setShowDeleteModal(true);
                        }}
                      >
                        <FaTrash />
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* Add holiday */}
          <CrudModal
            show={showHolidayModal}
            onClose={() => setShowHolidayModal(false)}
            title={<><FaUmbrellaBeach className="text-success" /> Add holiday</>}
            onSubmit={handleSaveHoliday}
            saving={modalLoading}
            saveLabel="Add holiday"
            modalError={modalError}
          >
            <Row className="g-3">
              <Col md={8}>
                <Form.Group>
                  <Form.Label htmlFor="holiday-title">Holiday name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    id="holiday-title"
                    required
                    autoFocus
                    placeholder="For example Pongal, Diwali, Company Day"
                    value={holidayFormData.title}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, title: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label htmlFor="holiday-date">Date <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    id="holiday-date"
                    type="date"
                    required
                    value={holidayFormData.date}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, date: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={lockedBranchId ? 12 : 6}>
                <Form.Group>
                  <Form.Label htmlFor="holiday-scope">Who gets this day off?</Form.Label>
                  <Form.Select
                    id="holiday-scope"
                    value={holidayFormData.scope}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, scope: e.target.value })}
                    disabled={Boolean(lockedBranchId)}
                  >
                    <option value="ALL">Everyone in the company</option>
                    <option value="BRANCH">Only one branch</option>
                    <option value="DEPARTMENT">Only one department</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              {holidayFormData.scope === "BRANCH" && !lockedBranchId && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label htmlFor="holiday-branch">Branch <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      id="holiday-branch"
                      required
                      value={holidayFormData.branchId}
                      onChange={(e) => handleHolidayBranchChange(e.target.value)}
                    >
                      <option value="">Choose a branch</option>
                      {branches.map((b) => (
                        <option key={b._id} value={b._id}>{b.branchName}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}

              {holidayFormData.scope === "DEPARTMENT" && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label htmlFor="holiday-dept">Department <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      id="holiday-dept"
                      required
                      value={holidayFormData.targetDepartment}
                      onChange={(e) => setHolidayFormData({ ...holidayFormData, targetDepartment: e.target.value })}
                    >
                      <option value="">Choose a department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d.departmentName}>{d.departmentName}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}

              <Col md={12}>
                <Form.Check
                  type="switch"
                  id="optHolidayCheck"
                  label="Optional holiday (each employee chooses whether to take it)"
                  checked={holidayFormData.isOptional}
                  onChange={(e) => setHolidayFormData({ ...holidayFormData, isOptional: e.target.checked })}
                />
              </Col>

              <Col md={12}>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0"
                  onClick={() => setShowHolidayMore((v) => !v)}
                  aria-expanded={showHolidayMore}
                >
                  {showHolidayMore ? "Hide more options" : "More options (type, holiday list, note)"}
                </button>
              </Col>

              {showHolidayMore && (
                <>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label htmlFor="holiday-type">Type</Form.Label>
                      <Form.Select
                        id="holiday-type"
                        value={holidayFormData.holidayType}
                        onChange={(e) => setHolidayFormData({ ...holidayFormData, holidayType: e.target.value })}
                      >
                        <option value="COMPANY_HOLIDAY">Company holiday</option>
                        <option value="NATIONAL">National holiday</option>
                        <option value="FESTIVAL">Festival</option>
                        <option value="REGIONAL">State holiday</option>
                        <option value="PUBLIC">Public holiday</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label htmlFor="holiday-cal">Holiday list</Form.Label>
                      <Form.Select
                        id="holiday-cal"
                        value={holidayFormData.holidayCalendarId || ""}
                        onChange={(e) => setHolidayFormData({ ...holidayFormData, holidayCalendarId: e.target.value })}
                      >
                        <option value="">Automatic (the list for that year)</option>
                        {calendarsDropdown.map((cal) => (
                          <option key={cal._id} value={cal._id}>{cal.calendarName} ({cal.year})</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group>
                      <Form.Label htmlFor="holiday-note">Note</Form.Label>
                      <Form.Control
                        id="holiday-note"
                        as="textarea"
                        rows={2}
                        placeholder="Optional note shown to employees"
                        value={holidayFormData.reason}
                        onChange={(e) => setHolidayFormData({ ...holidayFormData, reason: e.target.value })}
                      />
                    </Form.Group>
                  </Col>
                </>
              )}
            </Row>
          </CrudModal>

      {/* New / edit holiday list (only needed for branch-specific holidays) */}
          <CrudModal
            show={showCalModal}
            onClose={() => setShowCalModal(false)}
            title={<><FaCalendarAlt className="text-success" />{editingCal ? "Edit holiday list" : "New holiday list"}</>}
            onSubmit={handleSaveCalendar}
            saving={modalLoading}
            saveLabel={editingCal ? "Save" : "Create list"}
            modalError={modalError}
          >
            <p className="small text-muted mb-3">
              Use this only when a branch has different holidays from the rest of the company. The company list for each year is made automatically when you add a holiday.
            </p>
            <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label htmlFor="cal-name">Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    id="cal-name"
                    required
                    placeholder="For example Chennai holidays 2026"
                    value={calFormData.calendarName}
                    onChange={(e) => setCalFormData({ ...calFormData, calendarName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label htmlFor="cal-year">Year</Form.Label>
                  <Form.Control
                    id="cal-year"
                    type="number"
                    min="2000"
                    max="2100"
                    value={calFormData.year}
                    onChange={(e) => {
                      const nextYear = e.target.value;
                      setCalFormData((prev) => ({
                        ...prev,
                        year: nextYear,
                        // Keep the suggested name in step with the year.
                        calendarName: /\b(19|20)\d{2}\b/.test(prev.calendarName)
                          ? prev.calendarName.replace(/\b(19|20)\d{2}\b/, nextYear)
                          : prev.calendarName,
                      }));
                    }}
                  />
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label htmlFor="cal-branch">For which branch?</Form.Label>
                  <Form.Select
                    id="cal-branch"
                    value={calFormData.branchId}
                    onChange={(e) => setCalFormData({ ...calFormData, branchId: e.target.value })}
                  >
                    <option value="">Whole company</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>{b.branchName}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              {editingCal && (
                <Col md={12}>
                  <Form.Check
                    type="switch"
                    id="cal-active"
                    label="In use"
                    checked={calFormData.status === "ACTIVE"}
                    onChange={(e) => setCalFormData({ ...calFormData, status: e.target.checked ? "ACTIVE" : "INACTIVE" })}
                  />
                </Col>
              )}
            </Row>
          </CrudModal>

      {/* â”€â”€ Delete / Cancel Confirmation Modal â”€â”€ */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> {deletingType === "calendar" ? "Switch off holiday list" : "Cancel holiday"}</>}
        message={
          deletingType === "calendar"
            ? <>Switch off <strong>{deletingName}</strong>? Its holidays will stop applying to attendance and payroll.</>
            : <>Cancel <strong>{deletingName}</strong>? It becomes a normal working day.</>
        }
        onConfirm={handleDeleteConfirm}
        confirmLabel="Yes, Proceed"
        loading={modalLoading}
      />
    </div>
  );
}

export default HolidayCalendarsSection;
