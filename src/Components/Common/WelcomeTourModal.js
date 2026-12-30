import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Modal } from "react-bootstrap";
import {
  MdDashboard,
  MdBusiness,
  MdPeople,
  MdAccessTime,
  MdWorkOutline,
  MdAccountBalanceWallet,
  MdTune,
  MdViewSidebar,
  MdChecklist,
  MdPersonAdd,
  MdArrowBack,
  MdArrowForward,
  MdCheck,
  MdGavel,
  MdPayments,
  MdEventRepeat,
  MdLogout,
  MdMenuBook,
  MdSettings,
  MdMoreTime,
  MdEventAvailable,
} from "react-icons/md";
import Button from "./Button";
import { fetchSetupChecklist } from "../../services/organizationService";

const FALLBACK_CHECKLIST_ITEMS = [
  { key: "shifts", label: "Shifts", required: true },
  { key: "workCalendars", label: "Work Calendars", required: true },
  { key: "holidayCalendars", label: "Holiday Calendars", required: true },
  { key: "attendancePolicy", label: "Attendance Method", required: true },
  { key: "leaveTypes", label: "Leave Types", required: false },
];

// Statutory rules the product follows (as of Dec 2026).
const LABOUR_CODE_POINTS = [
  {
    icon: MdPayments,
    title: "Salary that follows the law",
    desc: "Pay type follows the employment type. PF 12% on wages up to Rs 25,000 (EPFO ceiling from 17 Sep 2026), ESI when gross is Rs 21,000 or less, contractor TDS under section 393.",
  },
  {
    icon: MdAccountBalanceWallet,
    title: "Payroll and payslips",
    desc: "Monthly payroll run with loss of pay from attendance and unpaid leave, then lock and publish. Employees download payslip PDFs.",
  },
  {
    icon: MdEventRepeat,
    title: "Leave year end",
    desc: "Unused leave carries forward on 1 January, up to the limit you set for each leave type.",
  },
  {
    icon: MdLogout,
    title: "Full & final settlement",
    desc: "Draft worked out on exit: salary to the last day, leave encashment, gratuity (5 years, or 1 year for fixed-term staff), notice recovery. Due within 2 working days.",
  },
];

// The settings people ask about most, in one line each. The full list is in
// the Settings guide (/help/settings-guide).
const SETTINGS_POINTS = [
  {
    icon: MdSettings,
    title: "Company defaults, branch overrides",
    desc: "Shifts, calendars, holidays and attendance method are set once for the company. A branch can override any of them.",
  },
  {
    icon: MdAccessTime,
    title: "Work type per employee",
    desc: "Office (office Wi-Fi or area), Remote / Hybrid, Field (phone with GPS) or Manual. Optional selfie and registered devices.",
  },
  {
    icon: MdMoreTime,
    title: "Overtime pay",
    desc: "Off for everyone until you switch it on per employee. Extra hours beyond the shift are paid at 2x.",
  },
  {
    icon: MdEventAvailable,
    title: "Comp-off",
    desc: "Worked on a holiday or weekly off? The employee asks, the manager approves, and a day off is added. Use within 60 days.",
  },
];

const NAVBAR_MODULES = [
  {
    name: "Dashboard",
    icon: MdDashboard,
    desc: "Live overview, daily attendance status, approvals, and setup progress.",
  },
  {
    name: "Organization",
    icon: MdBusiness,
    desc: "Company profile, compliance details, branches, departments, and designations.",
  },
  {
    name: "Staff & Roles",
    icon: MdPeople,
    desc: "Employee directory, HR onboarding pipeline, user accounts, and roles.",
  },
  {
    name: "Attendance",
    icon: MdAccessTime,
    desc: "Shifts, work calendars, holidays, attendance tracking, and leave management.",
  },
  {
    name: "Projects",
    icon: MdWorkOutline,
    desc: "Project workspaces, team assignments, and delivery tracking.",
  },
  {
    name: "Finance",
    icon: MdAccountBalanceWallet,
    desc: "Monthly payroll with loss of pay, payslip PDFs, PF/ESI lists, claims and tax declarations.",
  },
  {
    name: "Control",
    icon: MdTune,
    desc: "Password governance, audit logs, and workspace controls.",
  },
];

export default function WelcomeTourModal({
  show,
  onComplete,
  isOwner = false,
  onOpenFastTrack,
  saving = false,
}) {
  const navigate = useNavigate();
  const [slideIndex, setSlideIndex] = useState(0);
  const [checklistItems, setChecklistItems] = useState(FALLBACK_CHECKLIST_ITEMS);

  useEffect(() => {
    if (show) {
      setSlideIndex(0);
      fetchSetupChecklist()
        .then((data) => {
          if (Array.isArray(data?.modules) && data.modules.length > 0) {
            setChecklistItems(data.modules);
          }
        })
        .catch(() => null);
    }
  }, [show]);

  const requiredChecklistItems = checklistItems.filter((item) => item?.required !== false);
  const optionalChecklistItems = checklistItems.filter((item) => item?.required === false);

  const totalSlides = 6;
  const isFirst = slideIndex === 0;
  const isLast = slideIndex === totalSlides - 1;

  const handleFinishOrSkip = () => {
    if (saving) return;
    onComplete?.();
  };

  const handleOpenGuide = () => {
    if (saving) return;
    onComplete?.();
    navigate("/help/settings-guide");
  };

  const handleFastTrackClick = () => {
    if (saving) return;
    onComplete?.();
    onOpenFastTrack?.();
  };

  return (
    <Modal
      show={show}
      onHide={handleFinishOrSkip}
      centered
      scrollable
      size="lg"
      backdrop="static"
      keyboard={!saving}
    >
      <Modal.Header closeButton className="border-bottom px-4 py-3 bg-light">
        <div className="d-flex flex-column">
          <span className="text-uppercase fw-semibold text-primary" style={{ fontSize: "11px", letterSpacing: "0.06em" }}>
            Workspace Tour · Step {slideIndex + 1} of {totalSlides}
          </span>
          <Modal.Title className="h5 fw-bold mb-0 text-dark">
            {slideIndex === 0 && "Explore Your Top Navigation Modules"}
            {slideIndex === 1 && "Dynamic Left Sidebar"}
            {slideIndex === 2 && "Dashboard Setup Checklist"}
            {slideIndex === 3 && "Built for India's Labour Codes"}
            {slideIndex === 4 && "How Your Settings Work"}
            {slideIndex === 5 && (isOwner ? "Add Your Admin / HR" : "Ready to Configure Your Workspace")}
          </Modal.Title>
        </div>
      </Modal.Header>

      <Modal.Body className="px-4 py-4">
        <div className="d-flex gap-2 mb-4" aria-hidden="true">
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <div
              key={idx}
              style={{
                height: "4px",
                flex: 1,
                borderRadius: "999px",
                backgroundColor: idx <= slideIndex ? "#2563eb" : "#e2e8f0",
                transition: "background-color 0.2s ease",
              }}
            />
          ))}
        </div>

        {slideIndex === 0 && (
          <div>
            <p className="text-muted small mb-3">
              TeamHub organizes your HR and operations suite into seven top-level modules along the navbar:
            </p>
            <div className="row g-2">
              {NAVBAR_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div className="col-12 col-md-6" key={mod.name}>
                    <div className="d-flex align-items-start gap-2 p-2 rounded-3 border bg-light-subtle h-100">
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary flex-shrink-0"
                        style={{ width: "30px", height: "30px" }}
                      >
                        <Icon size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="fw-semibold small text-dark">{mod.name}</div>
                        <div className="text-muted" style={{ fontSize: "12px", lineHeight: 1.35 }}>
                          {mod.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {slideIndex === 1 && (
          <div className="p-3 rounded-3 border bg-light-subtle">
            <div className="d-flex align-items-start gap-3">
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary-subtle text-primary flex-shrink-0"
                style={{ width: "44px", height: "44px" }}
              >
                <MdViewSidebar size={24} />
              </span>
              <div>
                <h6 className="fw-bold text-dark mb-1">The left sidebar adapts to your active module</h6>
                <p className="text-muted small mb-2">
                  Whenever you switch modules in the top navbar, the left sidebar automatically updates to display only the relevant sub-pages, masters, and workflows for that section.
                </p>
                <div className="small text-secondary">
                  Example: Select <strong>Organization</strong> to manage branches and policies, or <strong>Staff &amp; Roles</strong> for directory, onboarding, and user access.
                </div>
              </div>
            </div>
          </div>
        )}

        {slideIndex === 2 && (
          <div className="p-3 rounded-3 border bg-light-subtle">
            <div className="d-flex align-items-start gap-3">
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-3 bg-warning-subtle text-warning-emphasis flex-shrink-0"
                style={{ width: "44px", height: "44px" }}
              >
                <MdChecklist size={24} />
              </span>
              <div>
                <h6 className="fw-bold text-dark mb-1">Mandatory core setup before completing onboarding</h6>
                <p className="text-muted small mb-2">
                  The setup checklist on your Dashboard tracks the {requiredChecklistItems.length} operational foundations required before staff onboarding can be completed:
                </p>
                <ul className="small text-dark mb-2 ps-3">
                  {requiredChecklistItems.map((item) => (
                    <li key={item.key || item.label}>{item.label}</li>
                  ))}
                </ul>
                {optionalChecklistItems.length > 0 && (
                  <p className="text-muted small mb-0">
                    Optional ({optionalChecklistItems.map((item) => `${item.label} (optional)`).join(", ")}): needed only before the first leave request.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {slideIndex === 3 && (
          <div>
            <p className="text-muted small mb-3">
              <MdGavel className="me-1 text-primary" aria-hidden="true" />
              The four Labour Codes have been in force since 21 November 2025. TeamHub follows them out of the box, and HR can still change company-policy choices.
            </p>
            <div className="row g-2">
              {LABOUR_CODE_POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <div className="col-12 col-md-6" key={point.title}>
                    <div className="d-flex align-items-start gap-2 p-2 rounded-3 border bg-light-subtle h-100">
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary flex-shrink-0"
                        style={{ width: "30px", height: "30px" }}
                      >
                        <Icon size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="fw-semibold small text-dark">{point.title}</div>
                        <div className="text-muted" style={{ fontSize: "12px", lineHeight: 1.35 }}>
                          {point.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-muted mt-3 mb-0" style={{ fontSize: "11.5px" }}>
              State rules such as professional tax differ by state and local body. Check rates with your accountant before the first payroll.
            </p>
          </div>
        )}

        {slideIndex === 4 && (
          <div>
            <p className="text-muted small mb-3">
              Every setting has a plain explanation, an example and a link to where you change it in the Settings guide.
            </p>
            <div className="row g-2">
              {SETTINGS_POINTS.map((point) => {
                const Icon = point.icon;
                return (
                  <div className="col-12 col-md-6" key={point.title}>
                    <div className="d-flex align-items-start gap-2 p-2 rounded-3 border bg-light-subtle h-100">
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-2 bg-primary-subtle text-primary flex-shrink-0"
                        style={{ width: "30px", height: "30px" }}
                      >
                        <Icon size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="fw-semibold small text-dark">{point.title}</div>
                        <div className="text-muted" style={{ fontSize: "12px", lineHeight: 1.35 }}>
                          {point.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3">
              <Button variant="secondary" size="sm" icon={MdMenuBook} onClick={handleOpenGuide} disabled={saving}>
                Open the Settings guide
              </Button>
            </div>
          </div>
        )}

        {slideIndex === 5 && (
          <div className="p-3 rounded-3 border bg-light-subtle">
            <div className="d-flex align-items-start gap-3">
              <span
                className="d-inline-flex align-items-center justify-content-center rounded-3 bg-success-subtle text-success-emphasis flex-shrink-0"
                style={{ width: "44px", height: "44px" }}
              >
                <MdPersonAdd size={24} />
              </span>
              <div className="flex-grow-1">
                {isOwner ? (
                  <>
                    <h6 className="fw-bold text-dark mb-1">Delegate setup to your Admin / HR right away</h6>
                    <p className="text-muted small mb-3">
                      Never share your Owner credentials. Create a fast-track Admin or HR login in seconds—without waiting for the 5-step core setup or completing full 9-step onboarding first.
                    </p>
                    <Button
                      variant="primary"
                      icon={MdPersonAdd}
                      onClick={handleFastTrackClick}
                      disabled={saving}
                    >
                      Add your Admin / HR
                    </Button>
                  </>
                ) : (
                  <>
                    <h6 className="fw-bold text-dark mb-1">You are ready to configure daily operations</h6>
                    <p className="text-muted small mb-0">
                      Use the Dashboard setup checklist to configure Shifts, Calendars, Leave Types, and Attendance Policy, then manage onboarding and user accounts from Staff &amp; Roles. You can reopen this Product tour and the Settings guide anytime from your profile menu.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="border-top px-4 py-3 bg-light d-flex justify-content-between align-items-center">
        <Button
          variant="outline"
          size="sm"
          onClick={handleFinishOrSkip}
          disabled={saving}
        >
          Skip
        </Button>

        <div className="d-flex align-items-center gap-2">
          {!isFirst && (
            <Button
              variant="secondary"
              size="sm"
              icon={MdArrowBack}
              onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
              disabled={saving}
            >
              Back
            </Button>
          )}
          {!isLast ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSlideIndex((i) => Math.min(totalSlides - 1, i + 1))}
              disabled={saving}
            >
              Next <MdArrowForward className="ms-1" />
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              icon={MdCheck}
              onClick={handleFinishOrSkip}
              disabled={saving}
            >
              Finish
            </Button>
          )}
        </div>
      </Modal.Footer>
    </Modal>
  );
}
