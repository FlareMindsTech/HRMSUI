import React, { useState, useEffect, useCallback } from "react";
import Button from "../Common/Button";
import {
  Card,
  Badge,
  Form,
  Row,
  Col,
  Spinner,
  Nav,
} from "react-bootstrap";
import {
  FaUmbrellaBeach,
  FaPlus,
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
import { selectAuthUser, selectAuthAccessLevel, useHasPermission, selectIsSystemAdmin } from '../../redux/slices/authSlice';
import FeedbackAlert from "../Common/FeedbackAlert";
import EmptyState from "../Common/EmptyState";
import QuickStartTemplates from "./QuickStartTemplates";
import DataTable from "../Common/DataTable";
import SearchInput from "../Common/SearchInput";
import ConfirmModal from "../Common/ConfirmModal";
import "./HolidayCalendarsSection.css";
import CrudModal from "../Common/CrudModal";

const INDIA_HOLIDAY_TEMPLATE_YEARS = [2026, 2027];

const buildIndiaHolidayTemplate = ({ year, holidays, description }) => {
  const calendarName = `India National & Festival Holidays ${year}`;
  const nationalCount = holidays.filter((h) => h.type === "NATIONAL").length;
  const otherCount = holidays.length - nationalCount;
  return {
    id: `india-${year}`,
    title: calendarName,
    // Derive the badge from the actual payload so the count can never drift
    // from the holidays that the template creates.
    badge: `${year} · ${holidays.length} Holidays`,
    badgeTone: "success",
    subtitle: `Creates the ${year} annual calendar with core Indian public and festival holidays ready to edit or customize.`,
    highlights: [
      `Republic Day (Jan 26)`,
      `Independence Day (Aug 15)`,
      `Gandhi Jayanti (Oct 2)`,
      `+${otherCount} Festival & Public Holidays`,
    ],
    icon: <FaUmbrellaBeach />,
    matchNames: [calendarName, "India National & Festival Holidays"],
    payload: {
      calendarName,
      calendarCode: "",
      year,
      description,
      status: "ACTIVE",
      holidays,
    },
  };
};

const HOLIDAY_CALENDAR_TEMPLATES = [
  buildIndiaHolidayTemplate({
    year: 2026,
    description: "Core Indian national and festival holidays for 2026.",
    holidays: [
      { date: "2026-01-01", name: "New Year's Day", type: "COMPANY_HOLIDAY" },
      { date: "2026-01-14", name: "Makar Sankranti / Pongal", type: "FESTIVAL" },
      { date: "2026-01-26", name: "Republic Day", type: "NATIONAL" },
      { date: "2026-03-04", name: "Holi", type: "FESTIVAL" },
      { date: "2026-04-03", name: "Good Friday", type: "PUBLIC" },
      { date: "2026-05-01", name: "May Day / Labour Day", type: "PUBLIC" },
      { date: "2026-08-15", name: "Independence Day", type: "NATIONAL" },
      { date: "2026-10-02", name: "Gandhi Jayanti", type: "NATIONAL" },
      { date: "2026-10-20", name: "Dussehra / Vijayadashami", type: "FESTIVAL" },
      { date: "2026-11-08", name: "Diwali / Deepavali", type: "FESTIVAL" },
      { date: "2026-12-25", name: "Christmas Day", type: "PUBLIC" },
    ],
  }),
  buildIndiaHolidayTemplate({
    year: 2027,
    description: "Core Indian national and festival holidays for 2027.",
    holidays: [
      { date: "2027-01-01", name: "New Year's Day", type: "COMPANY_HOLIDAY" },
      { date: "2027-01-14", name: "Makar Sankranti / Pongal", type: "FESTIVAL" },
      { date: "2027-01-26", name: "Republic Day", type: "NATIONAL" },
      { date: "2027-03-22", name: "Holi", type: "FESTIVAL" },
      { date: "2027-03-26", name: "Good Friday", type: "PUBLIC" },
      { date: "2027-05-01", name: "May Day / Labour Day", type: "PUBLIC" },
      { date: "2027-08-15", name: "Independence Day", type: "NATIONAL" },
      { date: "2027-10-02", name: "Gandhi Jayanti", type: "NATIONAL" },
      { date: "2027-10-09", name: "Dussehra / Vijayadashami", type: "FESTIVAL" },
      { date: "2027-10-29", name: "Diwali / Deepavali", type: "FESTIVAL" },
      { date: "2027-12-25", name: "Christmas Day", type: "PUBLIC" },
    ],
  }),
];


function HolidayCalendarsSection({ lockedBranchId }) {
  const hasPermission = useHasPermission(); const isSystemAdmin = useSelector(selectIsSystemAdmin); const dispatch = useDispatch();
  const authUser = useSelector(selectAuthUser);
  const accessLevel = useSelector(selectAuthAccessLevel);
  const isOwnerUser = authUser?.isOwner === true || String(authUser?.roleCode || "").toUpperCase() === "OWNER" || authUser?.priority === 1;
  const isBranchScoped = !isOwnerUser && (accessLevel === "BRANCH" || Boolean(lockedBranchId) || Boolean(authUser?.branchId));
  const [activeSubTab, setActiveSubTab] = useState("holidays"); // "holidays" | "calendars"
  const [applyingTemplateId, setApplyingTemplateId] = useState(null);
  const [templateYear, setTemplateYear] = useState(() => {
    const current = new Date().getFullYear();
    return INDIA_HOLIDAY_TEMPLATE_YEARS.includes(current)
      ? current
      : INDIA_HOLIDAY_TEMPLATE_YEARS[0];
  });
  const visibleHolidayTemplates = HOLIDAY_CALENDAR_TEMPLATES.filter(
    (tpl) => Number(tpl.payload?.year) === Number(templateYear)
  );

  const [holidayCalendars, setHolidayCalendars] = useState([]);
  const [calendarsDropdown, setCalendarsDropdown] = useState([]);
  const [declaredHolidays, setDeclaredHolidays] = useState([]);
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      setError("");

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
      setError(err.message || "Failed to load holiday data");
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

  const handleUseHolidayTemplate = async (tpl) => {
    if (!canManageCalendars || !tpl?.payload) return;
    try {
      setApplyingTemplateId(tpl.id);
      setError("");
      const resolvedBranchId =
        lockedBranchId ||
        (isBranchScoped ? (authUser?.branchId?._id || authUser?.branchId || "") : "") ||
        null;
      const res = await createHolidayCalendar({
        ...tpl.payload,
        branchId: resolvedBranchId,
      });
      const createdId = res?.data?._id || "";
      setFilterYear(tpl.payload.year || 2026);
      if (createdId) {
        setCalendarFilterId(createdId);
      }
      setSuccess(res.message || `${tpl.title} added with editable holidays.`);
      dispatch(invalidateOrgResource("holidayCalendars"));
      dispatch(invalidateOrgResource("holidays"));
      loadAuxiliaryData();
      loadData();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || `Failed to create ${tpl.title}`);
    } finally {
      setApplyingTemplateId(null);
    }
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
        setSuccess(res.message || "Holiday calendar updated successfully");
      } else {
        const res = await createHolidayCalendar(payload);
        setSuccess(res.message || "Holiday calendar created successfully");
      }
      setShowCalModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      loadData();
      loadAuxiliaryData();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to save holiday calendar");
    } finally {
      setModalLoading(false);
    }
  };

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    try {
      setModalLoading(true);
      setModalError("");

      const payload = {
        title: holidayFormData.title.trim(),
        date: holidayFormData.date,
        holidayType: holidayFormData.holidayType,
        holidayCalendarId: holidayFormData.holidayCalendarId || null,
        scope: holidayFormData.scope,
        branchId: holidayFormData.branchId || null,
        targetDepartment: holidayFormData.targetDepartment || null,
        reason: holidayFormData.reason || holidayFormData.title,
        isOptional: holidayFormData.isOptional,
      };

      const res = await declareBulkHoliday(payload);
      setSuccess(res.message || "Holiday declared successfully");
      setShowHolidayModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      loadData();
      loadAuxiliaryData();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setModalError(err.message || "Failed to declare holiday");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      setModalLoading(true);
      if (deletingType === "calendar") {
        const res = await deleteHolidayCalendar(deletingId);
        setSuccess(res.message || "Holiday calendar deleted");
      } else {
        const res = await cancelDeclaredHoliday(deletingId);
        setSuccess(res.message || "Declared holiday cancelled");
      }
      setShowDeleteModal(false);
      dispatch(invalidateOrgResource("holidayCalendars"));
      loadData();
      loadAuxiliaryData();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(err.message || "Operation failed");
      setShowDeleteModal(false);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="org-section-container holiday-calendars-section">
      {/* â”€â”€ Section Header â”€â”€ */}
      <div className="org-section-header">
        <div>
          <h3 className="org-section-title">
            <FaUmbrellaBeach className="text-success me-2" /> Holiday Calendars & Public Holidays
          </h3>
          <p className="org-section-sub">
            Declare official company holidays, festival breaks, regional days off, and annual holiday catalogs.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <Nav className="holiday-calendars-tabs" variant="pills" activeKey={activeSubTab} onSelect={(k) => { setActiveSubTab(k); setPage(1); }}>
            <Nav.Item>
              <Nav.Link eventKey="holidays" className="py-1 px-3">Declared Holidays</Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="calendars" className="py-1 px-3">Annual Calendars</Nav.Link>
            </Nav.Item>
          </Nav>
          {canManageCalendars && (
            <Form.Select
              size="sm"
              value={templateYear}
              onChange={(e) => setTemplateYear(Number(e.target.value))}
              style={{ width: "150px" }}
              aria-label="Holiday template year"
              title="Choose which year's quick-start holiday template to add"
            >
              {INDIA_HOLIDAY_TEMPLATE_YEARS.map((year) => (
                <option key={year} value={year}>
                  {year} Template
                </option>
              ))}
            </Form.Select>
          )}
          {canManageCalendars && (
            <QuickStartTemplates
              variant="dropdown"
              templates={visibleHolidayTemplates}
              onUseTemplate={handleUseHolidayTemplate}
              applyingId={applyingTemplateId}
              disabled={!canManageCalendars}
              existingKeys={[
                ...holidayCalendars.map((c) => c.calendarName),
                ...calendarsDropdown.map((c) => c.calendarName),
              ]}
            />
          )}
          {activeSubTab === "holidays" && canDeclareHoliday && (
            <Button variant="success" className="org-action-btn holiday-calendar-action-btn ms-2" onClick={handleOpenHolidayCreate}>
              <FaPlus className="me-2" /> Declare Holiday
            </Button>
          )}
          {activeSubTab === "calendars" && canManageCalendars && (
            <Button variant="success" className="org-action-btn holiday-calendar-action-btn ms-2" onClick={handleOpenCalendarCreate}>
              <FaPlus className="me-2" /> Add Calendar
            </Button>
          )}
        </div>
      </div>

      <FeedbackAlert variant="danger" dismissible onClose={() => setError("")} message={error} />
      <FeedbackAlert variant="success" dismissible onClose={() => setSuccess("")} message={success} />

      {/* â”€â”€ Year Filter Bar â”€â”€ */}
      <Card className="org-filter-card mb-3">
        <Card.Body className="py-2">
          <Row className="g-2 align-items-center">
            <Col md={3}>
              <Form.Group className="d-flex align-items-center gap-2">
                <Form.Label className="mb-0 small fw-semibold text-secondary">Year:</Form.Label>
                <Form.Select
                  size="sm"
                  value={filterYear}
                  onChange={(e) => { setFilterYear(Number(e.target.value)); setPage(1); }}
                >
                  {[2024, 2025, 2026, 2027, 2028].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            {activeSubTab === "holidays" && (
              <Col md={4}>
                <Form.Group className="d-flex align-items-center gap-2">
                  <Form.Label className="mb-0 small fw-semibold text-secondary">Calendar:</Form.Label>
                  <Form.Select
                    size="sm"
                    value={calendarFilterId}
                    onChange={(e) => {
                      const nextCalId = e.target.value;
                      setCalendarFilterId(nextCalId);
                      const picked = calendarsDropdown.find((c) => c._id === nextCalId);
                      if (picked?.year) setFilterYear(Number(picked.year));
                      setPage(1);
                    }}
                  >
                    <option value="">All Calendars</option>
                    {calendarsDropdown.map((cal) => (
                      <option key={cal._id} value={cal._id}>
                        {cal.calendarName} ({cal.year})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            )}
            {activeSubTab === "calendars" && (
              <Col md={5}>
                <SearchInput
                  size="sm"
                  inputGroupTextClassName=""
                  inputClassName=""
                  iconClassName="text-muted"
                  placeholder="Search calendar name or code..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                />
              </Col>
            )}
            <Col className="text-end text-muted small">
              Total: <strong>{totalRecords}</strong>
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
                <td colSpan={8} className="text-center py-5 text-muted">
                  <Spinner animation="border" size="sm" variant="success" className="me-2" />
                  Loading declared holidays...
                </td>
              </tr>
            }
            emptyComponent={
              <tr>
                <td colSpan={9} className="p-0">
                  <EmptyState
                    variant="block"
                    icon={FaUmbrellaBeach}
                    title={`No declared holidays for ${filterYear}.`}
                    description={`Start quickly with the India ${templateYear} Holiday Calendar template or declare individual holidays.`}
                    actionLabel={canDeclareHoliday ? "Declare Holiday" : null}
                    onAction={canDeclareHoliday ? () => handleOpenHolidayCreate() : null}
                  />
                  {canManageCalendars && (
                    <QuickStartTemplates
                      variant="cards"
                      templates={visibleHolidayTemplates}
                      onUseTemplate={handleUseHolidayTemplate}
                      applyingId={applyingTemplateId}
                      existingKeys={[
                        ...holidayCalendars.map((c) => c.calendarName),
                        ...calendarsDropdown.map((c) => c.calendarName),
                      ]}
                    />
                  )}
                </td>
              </tr>
            }
            columns={[
              {
                key: "date",
                header: "Date & Day",
                render: (h) => {
                  const dateObj = h.date ? new Date(h.date) : null;
                  const dayName = dateObj ? dateObj.toLocaleDateString("en-US", { weekday: "short" }) : "";
                  return (
                    <>
                      <div className="fw-semibold text-dark font-monospace">{h.date}</div>
                      <div className="small text-muted">{dayName}</div>
                    </>
                  );
                },
              },
              {
                key: "name",
                header: "Holiday Name",
                render: (h) => (
                  <>
                    <div className="fw-semibold text-dark">{h.title || h.holidayName}</div>
                    <div className="small text-muted">{h.reason}</div>
                  </>
                ),
              },
              {
                key: "type",
                header: "Holiday Type",
                render: (h) => (
                  <Badge bg="light" className="text-dark border">
                    {h.holidayType ? h.holidayType.replace("_", " ") : "COMPANY"}
                  </Badge>
                ),
              },
              {
                key: "calendar",
                header: "Calendar",
                render: (h) => (
                  <span className="small text-secondary">
                    {h.holidayCalendarId?.calendarName || "Auto / Default"}
                  </span>
                ),
              },
              {
                key: "scope",
                header: "Applicable Scope",
                render: (h) => (
                  <span className="small text-secondary fw-semibold">
                    {h.scope || "ALL"}
                  </span>
                ),
              },
              {
                key: "branch",
                header: "Branch / Dept",
                render: (h) => (
                  <div className="small text-muted">
                    {h.branchId?.branchName || h.targetDepartment || "Organization-Wide"}
                  </div>
                ),
              },
              {
                key: "optional",
                header: "Optional?",
                render: (h) =>
                  h.isOptional ? (
                    <Badge bg="warning" text="dark">Optional</Badge>
                  ) : (
                    <span className="text-muted small">Mandatory</span>
                  ),
              },
              {
                key: "status",
                header: "Status",
                render: (h) => (
                  <Badge bg={h.status === "ACTIVE" ? "success" : "secondary"}>
                    {h.status || "ACTIVE"}
                  </Badge>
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
              <tr>
                <td colSpan={6} className="p-0">
                  <EmptyState
                    variant="block"
                    icon={FaCalendarAlt}
                    title={`No holiday calendars found for ${filterYear}.`}
                    description="Create your annual holiday calendar with 1 click or configure one manually."
                    actionLabel={canManageCalendars ? "Add Calendar" : null}
                    onAction={canManageCalendars ? handleOpenCalendarCreate : null}
                  />
                  {canManageCalendars && (
                    <QuickStartTemplates
                      variant="cards"
                      templates={visibleHolidayTemplates}
                      onUseTemplate={handleUseHolidayTemplate}
                      applyingId={applyingTemplateId}
                      existingKeys={[
                        ...holidayCalendars.map((c) => c.calendarName),
                        ...calendarsDropdown.map((c) => c.calendarName),
                      ]}
                    />
                  )}
                </td>
              </tr>
            }
            columns={[
              {
                key: "calendar",
                header: "Calendar Code & Name",
                render: (cal) => (
                  <>
                    <div className="fw-semibold text-dark">{cal.calendarName}</div>
                    <span className="badge bg-light text-secondary border font-monospace fw-normal mt-1">
                      {cal.calendarCode || "â€”"}
                    </span>
                  </>
                ),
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
                header: "Associated Branch",
                render: (cal) =>
                  cal.branchId ? (
                    <div className="small">
                      <FaCodeBranch className="text-secondary me-1" />
                      {cal.branchId.branchName}
                    </div>
                  ) : (
                    <span className="text-muted small">Global / All Branches</span>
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
                key: "description",
                header: "Description",
                render: (cal) => (
                  <span className="small text-muted text-truncate d-inline-block" style={{ maxWidth: "200px" }}>
                    {cal.description || "-"}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (cal) => (
                  <Badge bg={cal.status === "ACTIVE" ? "success" : "secondary"}>
                    {cal.status}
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
                      Manage Holidays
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
                        title="Delete Calendar"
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

      {/* â”€â”€ Declare Holiday Modal â”€â”€ */}
          <CrudModal
            show={showHolidayModal}
            onClose={() => setShowHolidayModal(false)}
            title={<><FaUmbrellaBeach className="text-success" /> Declare Official Holiday</>}
            onSubmit={handleSaveHoliday}
            saving={modalLoading}
            saveLabel="Declare Holiday"
            modalError={modalError}
          >
            <Row className="g-3">
              <Col md={8}>
                <Form.Group>
                  <Form.Label>Holiday Title / Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. Independence Day, Diwali"
                    value={holidayFormData.title}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, title: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label>Date <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    type="date"
                    required
                    value={holidayFormData.date}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, date: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Holiday Category</Form.Label>
                  <Form.Select
                    value={holidayFormData.holidayType}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, holidayType: e.target.value })}
                  >
                    <option value="NATIONAL">National Public Holiday</option>
                    <option value="COMPANY_HOLIDAY">Company Holiday</option>
                    <option value="PUBLIC">Public Holiday</option>
                    <option value="REGIONAL">State / Regional Holiday</option>
                    <option value="FESTIVAL">Festival Holiday</option>
                    <option value="BULK_LEAVE">Company-Wide Bulk Leave</option>
                    <option value="OPTIONAL">Optional / Restricted Holiday</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Holiday Calendar</Form.Label>
                  <Form.Select
                    value={holidayFormData.holidayCalendarId || ""}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, holidayCalendarId: e.target.value })}
                  >
                    <option value="">-- Auto-Link Active Calendar --</option>
                    {calendarsDropdown.map((cal) => (
                      <option key={cal._id} value={cal._id}>
                        {cal.calendarName} ({cal.year})
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Applicable Scope</Form.Label>
                  <Form.Select
                    value={holidayFormData.scope}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, scope: e.target.value })}
                  >
                    <option value="ALL">Entire Organization (All Employees)</option>
                    <option value="BRANCH">Specific Branch</option>
                    <option value="DEPARTMENT">Specific Department</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              {holidayFormData.scope === "BRANCH" && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Select Branch <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      required
                      value={holidayFormData.branchId}
                      onChange={(e) => handleHolidayBranchChange(e.target.value)}
                    >
                      <option value="">-- Choose Branch --</option>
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
                    <Form.Label>Select Department <span className="text-danger">*</span></Form.Label>
                    <Form.Select
                      required
                      value={holidayFormData.targetDepartment}
                      onChange={(e) => setHolidayFormData({ ...holidayFormData, targetDepartment: e.target.value })}
                    >
                      <option value="">-- Choose Department --</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d.departmentName}>{d.departmentName}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}

              <Col md={12}>
                <Form.Group>
                  <Form.Label>Description / Reason</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    placeholder="Occasion or compliance notes regarding this declared holiday"
                    value={holidayFormData.reason}
                    onChange={(e) => setHolidayFormData({ ...holidayFormData, reason: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Check
                  type="checkbox"
                  id="optHolidayCheck"
                  label="Is Floating / Optional Holiday (Employees can elect to take this off)"
                  checked={holidayFormData.isOptional}
                  onChange={(e) => setHolidayFormData({ ...holidayFormData, isOptional: e.target.checked })}
                />
              </Col>
            </Row>
          </CrudModal>

      {/* â”€â”€ Create / Edit Calendar Modal â”€â”€ */}
          <CrudModal
            show={showCalModal}
            onClose={() => setShowCalModal(false)}
            title={<><FaCalendarAlt className="text-success" />{editingCal ? "Edit Holiday Calendar" : "Add Holiday Calendar"}</>}
            onSubmit={handleSaveCalendar}
            saving={modalLoading}
            saveLabel="Save Calendar"
            modalError={modalError}
          >
            <Row className="g-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Calendar Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    required
                    placeholder="e.g. National Holidays 2026"
                    value={calFormData.calendarName}
                    onChange={(e) => setCalFormData({ ...calFormData, calendarName: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Calendar Code <span className="text-muted extra-small">(auto-generated when blank)</span></Form.Label>
                  <Form.Control
                    placeholder="Auto â€” e.g. HOL-CAL-2026"
                    value={calFormData.calendarCode}
                    onChange={(e) => setCalFormData({ ...calFormData, calendarCode: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Year</Form.Label>
                  <Form.Control
                    type="number"
                    min="2000"
                    max="2100"
                    value={calFormData.year}
                    onChange={(e) => setCalFormData({ ...calFormData, year: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label>Associated Branch</Form.Label>
                  <Form.Select
                    value={calFormData.branchId}
                    onChange={(e) => setCalFormData({ ...calFormData, branchId: e.target.value })}
                  >
                    <option value="">-- All Branches / Global --</option>
                    {branches.map((b) => (
                      <option key={b._id} value={b._id}>{b.branchName}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group>
                  <Form.Label>Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={calFormData.description}
                    onChange={(e) => setCalFormData({ ...calFormData, description: e.target.value })}
                  />
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group>
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={calFormData.status}
                    onChange={(e) => setCalFormData({ ...calFormData, status: e.target.value })}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
          </CrudModal>

      {/* â”€â”€ Delete / Cancel Confirmation Modal â”€â”€ */}
      <ConfirmModal
        show={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={<><FaTrash /> Cancel / Delete {deletingType === "calendar" ? "Calendar" : "Holiday"}</>}
        message={<>Are you sure you want to {deletingType === "calendar" ? "delete" : "cancel"} <strong>{deletingName}</strong>?</>}
        onConfirm={handleDeleteConfirm}
        confirmLabel="Yes, Proceed"
        loading={modalLoading}
      />
    </div>
  );
}

export default HolidayCalendarsSection;
