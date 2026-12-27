import { FaPaperclip } from "react-icons/fa";
import React, { useState, useEffect, useCallback, useRef, useMemo, createContext, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "../../Components/Common/PageShell";
import PageHeader from "../../Components/Common/PageHeader";
import BaseButton from "../../Components/Common/Button";
import {
  Alert,
  Container,
  Row,
  Col,
  Card,
  Form,
  ProgressBar,
  Badge,
  Table,
  InputGroup,
  Image,
  Dropdown,
} from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import { toast } from "../../Components/Common/StateToast";
import PaginationBar from "../../Components/Common/PaginationBar";
import { apiFetch } from "../../config/api";
import {
  openSecureDocument,
  downloadSecureDocument,
  fetchSecureDocumentBlobUrl,
} from "../../utils/secureDocument";
import {
  FaUser,
  FaBriefcase,
  FaGraduationCap,
  FaHome,
  FaUsers,
  FaFileAlt,
  FaChevronRight,
  FaChevronLeft,
  FaCheckCircle,
  FaUserPlus,
  FaEye,
  FaEyeSlash,
  FaUserCheck,
  FaCog,
  FaShieldAlt,
  FaSyncAlt,
  FaSearch,
  FaPlus,
  FaTrash,
  FaTools,
  FaCertificate,
  FaUserGraduate,
  FaBook,
  FaCheck,
  FaBuilding,
  FaUniversity,
  FaSave,
  FaCamera,
  FaFileUpload,
  FaEnvelope,
  FaChevronDown,
  FaExternalLinkAlt,
  FaDownload,
  FaMoneyBillWave,
  FaClipboardCheck,
  FaExclamationTriangle,
  FaCopy,
  FaRandom,
  FaLock,
} from "react-icons/fa";
import {
  LuPlus,
  LuUserPlus,
  LuSlidersHorizontal,
  LuArchive,
  LuSearch,
  LuRefreshCw,
  LuX,
  LuUsers,
  LuClock,
  LuCircleCheck,
  LuKeyRound,
  LuPencil,
} from "react-icons/lu";
import {
  resolveOnboardingStage,
  getAvatarTint,
  toTitleCase,
} from "../../utils/onboardingStage";
import AttendanceSetupModal from "../../Components/Organisation/AttendanceSetupModal";
import {
  WORK_TYPE_OPTIONS,
  WORK_TYPE_HELP_TEXT,
  deriveWorkTypeFromMember,
  workTypeToStoredFields,
  getWorkTypeDescription,
} from "../../utils/attendanceWorkType";
import { createEducation, getEducationByUserId, updateEducation } from "../../Api/Education/educationApi";
import { validateEducationForm, hasAnyEducationInput } from "../../utils/educationRules";
import { formatEmployeeOptionLabel } from "../../utils/employeeDisplay";
import EducationSummary from "../../Components/Education/EducationSummary";
import SSLCSection from "../../Components/Education/SSLCSection";
import DocumentUploadBox from "../../Components/Education/DocumentUploadBox";
import HSCSection from "../../Components/Education/HSCSection";
import ITISection from "../../Components/Education/ITISection";
import DiplomaSection from "../../Components/Education/DiplomaSection";
import UGSection from "../../Components/Education/UGSection";
import PGSection from "../../Components/Education/PGSection";
import PhDSection from "../../Components/Education/PhDSection";
import CompensationCard from "../../Components/Compensation/CompensationCard";
import { allowedPayTypes, defaultPayType, defaultPfApplicable, defaultContractTds, calculateSalaryFromCtc } from "../../utils/payRules";
import DocumentSummary from "../../Components/Document/DocumentSummary";
import BankDetailsCard from "../../Components/Document/BankDetailsCard";
import StatutoryDetailsCard from "../../Components/Document/StatutoryDetailsCard";
import IdentityDetailsCard from "../../Components/Document/IdentityDetailsCard";
import CountryCodeDropdown from "../../Components/Common/CountryCodeDropdown";
import { parsePhoneNumber, getCountryByIso2, getCountryByDialCode } from "../../data/countryCallingCodes";
import { addExperienceApi } from "../../Api/Experience/experienceApi";
import { createDocumentApi } from "../../Api/Document/documentApi";
import {
  fetchOnboardings,
  fetchOnboardingById,
  fetchOnboardingByEmployeeId,
  fetchUserById,
  fetchEmployeeInfo,
  updateCandidateCompensation,
  createCurrentCompanyApi,
  updateCurrentCompanyApi,
  createAddressApi,
  createFamilyApi,
  registerUserWithFiles,
  initiateOnboarding,
  updateOnboarding,
  updateEmployeeInfo,
  updatePayroll,
  fetchOnboardingDocuments,
  uploadOnboardingDocument,
  uploadCandidateProfilePic,
  uploadProfessionalDocument,
  uploadEducationCertificate,
  uploadExperienceDocument,
  uploadBankPassbook,
  completeOnboarding,
  activateEmployee,
  provisionOnboardingAccount,
  fetchEmploymentTypes,
  DEFAULT_ONBOARDING_POLICY,
  fetchOnboardingPolicy,
  updateOnboardingPolicy,
  uploadSystemDocument,
  resolveBackendFileUrl,
} from "../../Api/Hr/hr";
import {
  fetchRoleAccessConfig,
  createCustomRole,
  provisionUserAccount,
  updateAccountStatus,
  resetAccountCredentials,
  assignUserRole,
} from "../../services/rbacService";
import {
  fetchDepartmentsDropdown,
  fetchDesignationsDropdown,
  fetchDepartments,
  fetchDesignations,
  fetchShiftsDropdown,
  fetchWorkCalendarsDropdown,
  fetchHolidayCalendarsDropdown,
  fetchShifts,
  fetchWorkCalendars,
  fetchHolidayCalendars,
  fetchBranchReadiness,
  fetchBranchById,
  fetchSetupChecklist,
} from "../../services/organizationService";
import { isFoundingOwner } from "../../utils/roleModalAccess";
import { generateTemporaryPassword, isValidPassword } from "../../utils/passwordPolicy";
import {
  fetchInventory,
} from "../../redux/slices/assetsSlice";
import { useSelector, useDispatch } from 'react-redux';
import { selectAuthUser, useHasPermission, selectIsSystemAdmin, fetchAuth } from '../../redux/slices/authSlice';
import {
  fetchPipeline,
  selectPipelineList,
  selectPipelineError,
} from '../../redux/slices/onboardingSlice';
import {
  fetchAccessMasters,
  selectAssignableRoles,
  selectPermissionCatalog,
  selectAllMenus,
} from '../../redux/slices/accessSlice';
import {
  fetchDirectory,
  selectAllEmployees,
} from '../../redux/slices/directorySlice';
import { useBranch } from "../../context/BranchContext";
import { API_BASE_URL, authHeaders } from "../../config/api";
import "./HrOnboarding.css";

// Read-only roles (e.g. Chairman) must not see any mutation affordance on the
// Members & Staff workspace. Buttons are hidden through context so every
// action button in this large file is covered; navigation-only buttons opt
// out with `allowReadOnly`.
const ReadOnlyButtonContext = createContext(false);
const Button = ({ allowReadOnly, children, ...props }) => {
  const isReadOnly = useContext(ReadOnlyButtonContext);
  if (isReadOnly && !allowReadOnly) return null;
  return <BaseButton {...props}>{children}</BaseButton>;
};

/**
 * Safe Array normalizer
 */
const toArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (Array.isArray(val.data)) return val.data;
  if (Array.isArray(val.documents)) return val.documents;
  if (Array.isArray(val.tasks)) return val.tasks;
  if (Array.isArray(val.missingRequirements)) return val.missingRequirements;
  return [];
};

const EMPTY_TARGET_EMP = Object.freeze({});

/**
 * Automatically infer standard Bank Name from IFSC code prefix
 */
export const deriveBankNameFromIfsc = (ifsc) => {
  if (!ifsc || typeof ifsc !== "string") return "";
  const code = ifsc.trim().toUpperCase().slice(0, 4);
  const bankMap = {
    HDFC: "HDFC Bank",
    SBIN: "State Bank of India",
    ICIC: "ICICI Bank",
    UTIB: "Axis Bank",
    KKBK: "Kotak Mahindra Bank",
    PUNB: "Punjab National Bank",
    BARB: "Bank of Baroda",
    CNRB: "Canara Bank",
    UBIN: "Union Bank of India",
    IDIB: "Indian Bank",
    IOBA: "Indian Overseas Bank",
    YESB: "Yes Bank",
    INDB: "IndusInd Bank",
    FDRL: "Federal Bank",
    IDFB: "IDFC FIRST Bank",
    BKID: "Bank of India",
    CBIN: "Central Bank of India",
    MAHB: "Bank of Maharashtra",
    PSIB: "Punjab & Sind Bank",
    UCOB: "UCO Bank",
    CITI: "Citibank",
    HSBC: "HSBC Bank",
    SCBL: "Standard Chartered Bank",
    DBSS: "DBS Bank",
    RATN: "RBL Bank",
    KVBL: "Karur Vysya Bank",
    SIBL: "South Indian Bank",
    TMBL: "Tamilnad Mercantile Bank",
    CSBK: "CSB Bank",
    DCBL: "DCB Bank",
    BDBL: "Bandhan Bank",
    AUBL: "AU Small Finance Bank",
    ESFB: "Equitas Small Finance Bank",
    UJVN: "Ujjivan Small Finance Bank",
    JSFB: "Jana Small Finance Bank",
    AIRP: "Airtel Payments Bank",
    PYTM: "Paytm Payments Bank",
    IPOS: "India Post Payments Bank",
  };
  return bankMap[code] || (code && code.length >= 4 ? `${code} Bank` : "");
};

/**
 * All 28 States and 8 Union Territories of India
 */
const INDIAN_STATES_AND_UTS = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry"
];

/**
 * Searchable State Dropdown Component
 */
const StateSearchDropdown = ({ value, onChange, placeholder = "Select State" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [openUpwards, setOpenUpwards] = useState(false);
  const dropdownRef = useRef(null);

  const filteredStates = INDIAN_STATES_AND_UTS.filter((st) =>
    st.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleToggle = () => {
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      // If less than 240px below, open upwards so it's fully visible and never cut off
      if (spaceBelow < 240 && rect.top > spaceBelow) {
        setOpenUpwards(true);
      } else {
        setOpenUpwards(false);
      }
    }
    setIsOpen(!isOpen);
    setSearchTerm("");
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="position-relative w-100" ref={dropdownRef} style={{ zIndex: isOpen ? 1050 : "auto" }}>
      <div
        className={`form-control form-control-sm d-flex align-items-center justify-content-between state-search-box ${isOpen ? "open" : ""}`}
        onClick={handleToggle}
      >
        <span className={value ? "text-dark fw-medium text-truncate" : "text-muted text-truncate"}>
          {value || placeholder}
        </span>
        <FaChevronDown
          size={10}
          className={`text-muted ms-2 flex-shrink-0 state-chevron ${isOpen ? (openUpwards ? "open-up" : "open") : ""}`}
        />
      </div>

      {isOpen && (
        <div className={`state-search-menu ${openUpwards ? "open-upwards" : ""}`}>
          <div className="state-search-input-wrap">
            <FaSearch size={11} className="text-muted flex-shrink-0 me-1" />
            <input
              type="text"
              className="state-search-input"
              autoFocus
              placeholder="Type to filter state..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <span
                className="state-search-clear"
                onClick={() => setSearchTerm("")}
                title="Clear filter"
                aria-label="Clear filter"
              >
                <LuX size={12} aria-hidden="true" />
              </span>
            )}
          </div>

          <div className="state-search-list">
            {filteredStates.length > 0 ? (
              filteredStates.map((st) => {
                const isSelected = value === st;
                return (
                  <div
                    key={st}
                    className={`state-search-item ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      onChange(st);
                      setIsOpen(false);
                      setSearchTerm("");
                    }}
                  >
                    <span>{st}</span>
                    {isSelected && <FaCheck size={11} className="text-success flex-shrink-0" />}
                  </div>
                );
              })
            ) : (
              <div className="text-muted text-center py-3 extra-small">
                No matching states found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Helper to convert Education data (object with SSLC/HSC/UG/PG/PhD or array) into qualification rows
 */
const parseEducationToQualificationList = (rawEdu, dbEduRecord = null) => {
  if (!rawEdu && !dbEduRecord) return [];
  const eduSource = dbEduRecord || (typeof rawEdu === "object" && !Array.isArray(rawEdu) ? rawEdu : null);

  const getDocFromDb = (degName) => {
    if (!eduSource) return "";
    const d = (degName || "").toLowerCase().trim();
    if (d.includes("sslc") || d.includes("10th") || d.includes("10_")) {
      return eduSource.sslcDocumentUrl || eduSource.sslcDocument || eduSource.sslcDoc || eduSource.sslcCertificate || eduSource.sslcFile || eduSource.sslcFileUrl || "";
    }
    if (d.includes("hsc") || d.includes("12th") || d.includes("+2") || d.includes("12_")) {
      return eduSource.hscDocumentUrl || eduSource.hscDocument || eduSource.hscDoc || eduSource.hscCertificate || eduSource.hscFile || eduSource.hscFileUrl || "";
    }
    if (d.includes("iti")) {
      return eduSource.itiDocumentUrl || eduSource.itiDocument || eduSource.itiDoc || eduSource.itiCertificate || eduSource.itiFile || "";
    }
    if (d.includes("diploma")) {
      return eduSource.diplomaDocumentUrl || eduSource.diplomaDocument || eduSource.diplomaDoc || eduSource.diplomaCertificate || "";
    }
    if (eduSource.ugDegree && (d === eduSource.ugDegree.toLowerCase().trim() || eduSource.ugDegree.toLowerCase().includes(d) || d.includes(eduSource.ugDegree.toLowerCase()))) {
      return eduSource.ugDocumentUrl || eduSource.ugDocument || eduSource.ugDoc || eduSource.ugCertificate || eduSource.ugFile || eduSource.ugFileUrl || "";
    }
    if (eduSource.pgDegree && (d === eduSource.pgDegree.toLowerCase().trim() || eduSource.pgDegree.toLowerCase().includes(d) || d.includes(eduSource.pgDegree.toLowerCase()))) {
      return eduSource.pgDocumentUrl || eduSource.pgDocument || eduSource.pgDoc || eduSource.pgCertificate || eduSource.pgFile || eduSource.pgFileUrl || "";
    }
    if (d.includes("ug") || d.includes("bachelor") || d.includes("btech") || d.includes("b.") || d.includes("bsc") || d.includes("bca") || d.includes("bcom") || d.includes("be") || d.includes("engineering") || d.includes("degree")) {
      return eduSource.ugDocumentUrl || eduSource.ugDocument || eduSource.ugDoc || eduSource.ugCertificate || eduSource.ugFile || eduSource.ugFileUrl || "";
    }
    if (d.includes("pg") || d.includes("master") || d.includes("mtech") || d.includes("m.") || d.includes("mca") || d.includes("mba") || d.includes("msc") || d.includes("me")) {
      return eduSource.pgDocumentUrl || eduSource.pgDocument || eduSource.pgDoc || eduSource.pgCertificate || eduSource.pgFile || eduSource.pgFileUrl || "";
    }
    if (d.includes("phd") || d.includes("doctor")) {
      return eduSource.phdDocumentUrl || eduSource.phdDocument || eduSource.phdDoc || eduSource.phdCertificate || eduSource.phdFile || "";
    }
    if (Array.isArray(eduSource.documents) && eduSource.documents.length > 0) {
      const matchDoc = eduSource.documents.find((doc) => {
        const qual = (doc.qualification || "").toLowerCase();
        return qual === d || (d.includes(qual) && qual.length > 1) || (qual.includes(d) && d.length > 1);
      });
      if (matchDoc?.fileUrl) return matchDoc.fileUrl;
    }
    // Fallback for UG/higher education row
    if (!d.includes("sslc") && !d.includes("10") && !d.includes("hsc") && !d.includes("12") && !d.includes("iti") && !d.includes("diploma")) {
      return eduSource.ugDocumentUrl || eduSource.ugDocument || eduSource.ugDoc || eduSource.ugCertificate || "";
    }
    return "";
  };

  if (Array.isArray(rawEdu) && rawEdu.length > 0) {
    return rawEdu
      .filter((e) => e && (e.degree || e.stream || e.university || e.percentage || e.yearOfPassing || e.year || e.cgpa))
      .map((ed) => ({
        degree: ed.degree || "Qualification",
        stream: ed.stream || ed.specialization || ed.course || "General",
        university: ed.university || ed.college || ed.schoolName || ed.instituteName || "—",
        percentage: ed.percentage
          ? (String(ed.percentage).includes("%") || String(ed.percentage).includes("CGPA") ? String(ed.percentage) : `${ed.percentage}%`)
          : (ed.cgpa ? `${ed.cgpa} CGPA` : "—"),
        yearOfPassing: ed.yearOfPassing || ed.year || "—",
        certificateUrl: ed.certificateUrl || ed.fileUrl || ed.docUrl || ed.url || ed.documentUrl || ed.filePath || ed.path || ed.certificate || ed.certificateDoc || (typeof ed.file === "string" ? ed.file : "") || getDocFromDb(ed.degree),
      }));
  }

  const list = [];
  const obj = eduSource || rawEdu || {};
  if (obj.sslcSchoolName || obj.sslcPercentage || obj.sslcYearOfPassing || obj.sslcDocument || obj.sslcDocumentUrl) {
    list.push({
      degree: "SSLC / 10th",
      stream: obj.sslcBoard || "General",
      university: obj.sslcSchoolName || "—",
      percentage: obj.sslcPercentage ? `${obj.sslcPercentage}%` : "—",
      yearOfPassing: obj.sslcYearOfPassing || "—",
      certificateUrl: obj.sslcDocumentUrl || obj.sslcDocument || obj.sslcCertificate || obj.sslcDoc || obj.sslcFile || obj.sslcFileUrl || "",
    });
  }
  if (obj.hscSchoolName || obj.hscPercentage || obj.hscYearOfPassing || obj.hscDocument || obj.hscDocumentUrl) {
    list.push({
      degree: "HSC / 12th",
      stream: obj.hscBoard || "General",
      university: obj.hscSchoolName || "—",
      percentage: obj.hscPercentage ? `${obj.hscPercentage}%` : "—",
      yearOfPassing: obj.hscYearOfPassing || "—",
      certificateUrl: obj.hscDocumentUrl || obj.hscDocument || obj.hscCertificate || obj.hscDoc || obj.hscFile || obj.hscFileUrl || "",
    });
  }
  if (obj.itiinstituteName || obj.iticourse || obj.itiDocument || obj.itiDocumentUrl) {
    list.push({
      degree: "ITI",
      stream: obj.iticourse || "Technical",
      university: obj.itiinstituteName || "—",
      percentage: obj.itipercentage ? `${obj.itipercentage}%` : "—",
      yearOfPassing: obj.itiyearOfPassing || "—",
      certificateUrl: obj.itiDocumentUrl || obj.itiDocument || obj.itiCertificate || obj.itiDoc || obj.itiFile || "",
    });
  }
  if (obj.diplomainstitution || obj.diplomacourse || obj.diplomaDocument || obj.diplomaDocumentUrl) {
    list.push({
      degree: "Diploma",
      stream: obj.diplomacourse || "General",
      university: obj.diplomainstitution || "—",
      percentage: obj.diplomapercentage ? `${obj.diplomapercentage}%` : "—",
      yearOfPassing: obj.diplomayearOfPassing || "—",
      certificateUrl: obj.diplomaDocumentUrl || obj.diplomaDocument || obj.diplomaCertificate || obj.diplomaDoc || "",
    });
  }
  if (obj.ugDegree || obj.ugInstituteName || obj.ugUniversityName || obj.ugDocument || obj.ugDocumentUrl) {
    list.push({
      degree: obj.ugDegree || "UG Degree",
      stream: obj.ugDepartmentCourse || "General",
      university: obj.ugInstituteName || obj.ugUniversityName || "—",
      percentage: obj.ugCgpa ? `${obj.ugCgpa} CGPA` : (obj.ugPercentage ? `${obj.ugPercentage}%` : "—"),
      yearOfPassing: obj.ugYearOfPassing || "—",
      certificateUrl: obj.ugDocumentUrl || obj.ugDocument || obj.ugCertificate || obj.ugDoc || obj.ugFile || obj.ugFileUrl || "",
    });
  }
  if (obj.pgDegree || obj.pgInstituteName || obj.pgUniversityName || obj.pgDocument || obj.pgDocumentUrl) {
    list.push({
      degree: obj.pgDegree || "PG Degree",
      stream: obj.pgDepartmentCourse || "General",
      university: obj.pgInstituteName || obj.pgUniversityName || "—",
      percentage: obj.pgCgpa ? `${obj.pgCgpa} CGPA` : (obj.pgPercentage ? `${obj.pgPercentage}%` : "—"),
      yearOfPassing: obj.pgYearOfPassing || "—",
      certificateUrl: obj.pgDocumentUrl || obj.pgDocument || obj.pgCertificate || obj.pgDoc || obj.pgFile || obj.pgFileUrl || "",
    });
  }
  if (obj.phdInstituteName || obj.phdResearchArea || obj.phdDocument || obj.phdDocumentUrl) {
    list.push({
      degree: "PhD",
      stream: obj.phdResearchArea || "Research",
      university: obj.phdInstituteName || obj.phdUniversityName || "—",
      percentage: "—",
      yearOfPassing: obj.phdYearOfPassing || "—",
      certificateUrl: obj.phdDocumentUrl || obj.phdDocument || obj.phdCertificate || obj.phdDoc || "",
    });
  }
  if (Array.isArray(obj.documents) && obj.documents.length > 0 && list.length === 0) {
    obj.documents.forEach((d) => {
      list.push({
        degree: d.qualification || "Certificate",
        stream: "General",
        university: d.fileName || "Uploaded Certificate",
        percentage: "—",
        yearOfPassing: "—",
        certificateUrl: d.fileUrl || d.url || d.filePath || d.path || "",
      });
    });
  }

  return list;
};

// Auto-capitalize the first letter of every word as the user types
// (supports spaces, hyphens and apostrophes, e.g. "mary-anne o'neil" -> "Mary-Anne O'Neil").
const capitalizeWords = (value = "") =>
  String(value).replace(/(^|[\s'-])([a-z])/g, (match, prefix, char) => `${prefix}${char.toUpperCase()}`);

// Onboarding accepts personal email addresses only. Company/custom domains are rejected.
const PERSONAL_EMAIL_DOMAINS = [
  "gmail.com", "googlemail.com",
  "yahoo.com", "yahoo.co.in", "yahoo.co.uk", "yahoo.in",
  "outlook.com", "hotmail.com", "hotmail.co.uk", "live.com", "live.in", "msn.com",
  "icloud.com", "me.com", "mac.com",
  "rediffmail.com",
  "protonmail.com", "proton.me",
  "aol.com", "gmx.com", "gmx.net", "mail.com", "yandex.com",
];

const EMAIL_FORMAT_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

const PERSONAL_EMAIL_ERROR =
  "Please enter a personal email address (Gmail, Yahoo, Outlook, Hotmail, iCloud, etc.). Company email domains are not allowed.";

const isPersonalEmail = (value = "") => {
  const email = String(value).toLowerCase().trim();
  if (!EMAIL_FORMAT_PATTERN.test(email)) return false;
  const domain = email.split("@").pop();
  return PERSONAL_EMAIL_DOMAINS.includes(domain);
};

const getMaximumAdultDob = () => {
  const maximumDob = new Date();
  maximumDob.setFullYear(maximumDob.getFullYear() - 18);
  return [
    maximumDob.getFullYear(),
    String(maximumDob.getMonth() + 1).padStart(2, "0"),
    String(maximumDob.getDate()).padStart(2, "0"),
  ].join("-");
};

const INITIAL_ONBOARDING_FORM_DATA = {
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  dob: "",
  gender: "",
  marriageStatus: "",
  mobileNo: "",
  countryCode: "+91",
  countryIso2: "IN",
  department: "",
  departmentId: "",
  designation: "",
  designationId: "",
  joiningDate: "",
  employmentType: "",
  compensationType: "SALARY",
  compensationAmount: "",
  roleId: "",
  selectedMenuIds: [],
  selectedPermissionCodes: [],
  isCustomRole: false,
  password: "",
  bloodGroup: "",
  employeeCode: "",
  hasLoginAccess: true,
  organizationId: "",
  accessLevel: "ORGANIZATION",
  attendanceMode: "INHERIT",
  workMode: "OFFICE",
  shiftId: "",
  workCalendarId: "",
  holidayCalendarId: "",
  primaryBranchId: null,
  branchIds: [],
  skills: [],
  isFresher: false,
  isUnpaid: false,
  compensation: {
    compensationType: "SALARY",
    payFrequency: "MONTHLY",
    currency: "INR",
    annualCtc: "",
    monthlyGross: "",
    basicSalary: "",
    hra: "",
    conveyanceAllowance: "",
    medicalAllowance: "",
    specialAllowance: "",
    otherAllowances: "",
    variablePay: "",
    bonus: "",
    pfEmployer: "",
    pfEmployee: "",
    esiEmployer: "",
    esiEmployee: "",
    professionalTax: "",
    tdsMonthly: "",
    totalDeductions: "",
    netTakeHome: "",
    stipendAmount: "",
    stipendDurationMonths: "",
    contractRate: "",
    contractRateType: "MONTHLY",
    contractTdsPercentage: "10",
    effectiveDate: new Date().toISOString().split("T")[0],
    paymentMethod: "BANK_TRANSFER",
    remarks: "",
  },
  profilePicFile: null,
  profilePicPreview: "",
  professional: [
    {
      companyName: "",
      companyWebsite: "",
      department: "",
      departmentId: "",
      designation: "",
      designationId: "",
      role: "",
      salary: "",
      compensationType: "SALARY",
      compensationAmount: "",
      employmentType: "",
      isUnpaid: false,
      joiningDate: "",
      reportedTo: "",
      noticePeriod: "",
      expectedLastWorkingDate: "",
      employmentStatus: "",
      isFresher: false,
      location: "",
      isCurrent: true,
      docType: "",
      docFile: null,
      docName: "",
    },
  ],
  education: [
    { degree: "", stream: "", university: "", percentage: "", yearOfPassing: "", certificateFile: null, certificateDocName: "" },
  ],
  sslcSchoolName: "",
  sslcBoard: "",
  sslcYearOfPassing: "",
  sslcPercentage: "",
  sslcDocumentFile: null,
  sslcDocumentName: "",
  sslcDocumentUrl: "",
  hscSchoolName: "",
  hscBoard: "",
  hscYearOfPassing: "",
  hscPercentage: "",
  hscDocumentFile: null,
  hscDocumentName: "",
  hscDocumentUrl: "",
  itiinstituteName: "",
  iticourse: "",
  itiduration: "",
  itiyearOfPassing: "",
  itipercentage: "",
  itiDocumentFile: null,
  itiDocumentName: "",
  itiDocumentUrl: "",
  diplomainstitution: "",
  diplomacourse: "",
  diplomaduration: "",
  diplomayearOfPassing: "",
  diplomapercentage: "",
  diplomaDocumentFile: null,
  diplomaDocumentName: "",
  diplomaDocumentUrl: "",
  ugInstituteName: "",
  ugUniversityName: "",
  ugDegree: "",
  ugDepartmentCourse: "",
  ugYearOfPassing: "",
  ugCgpa: "",
  ugDocumentFile: null,
  ugDocumentName: "",
  ugDocumentUrl: "",
  pgInstituteName: "",
  pgUniversityName: "",
  pgDegree: "",
  pgDepartmentCourse: "",
  pgYearOfPassing: "",
  pgCgpa: "",
  pgDocumentFile: null,
  pgDocumentName: "",
  pgDocumentUrl: "",
  phdInstituteName: "",
  phdUniversityName: "",
  phdResearchArea: "",
  phdYearOfPassing: "",
  phdDocumentFile: null,
  phdDocumentName: "",
  phdDocumentUrl: "",
  highestQualification: "UG",
  experience: [
    {
      companyName: "",
      prevCompany: "",
      designation: "",
      experience: "",
      experienceYears: "",
      description: "",
      roleDescription: "",
      salary: "",
      startDate: "",
      endDate: "",
      isCurrentJob: false,
      noticePeriod: "",
      expectedLastWorkingDate: "",
      employmentStatus: "RELIEVED",
      docType: "EXPERIENCE_LETTER",
      experienceDocFile: null,
      experienceDocName: "",
    },
  ],
  addresses: [
    { addressType: "Permanent", addressLine1: "", addressLine2: "", city: "", state: "", country: "India", pincode: "" },
  ],
  bankName: "",
  accountNo: "",
  ifsc: "",
  branchName: "",
  panNo: "",
  aadhaarNo: "",
  passportNo: "",
  uanNo: "",
  pfNo: "",
  esiNo: "",
  piiMasked: false,
  passbookFile: null,
  passbookFileName: "",
  customProofFiles: {},
  existingDocuments: [],
  familyContacts: [
    { name: "", relationship: "Father", phone: "", email: "", occupation: "" },
  ],
};

const SENSITIVE_ONBOARDING_DRAFT_KEYS = new Set([
  "aadhaarno",
  "panno",
  "passportno",
  "accountno",
  "accountnumber",
  "uanno",
  "pfuan",
  "esino",
  "pfno",
]);

const sanitizeDraftValue = (val) => {
  if (val === null || val === undefined) return val;
  if (typeof File !== "undefined" && val instanceof File) return undefined;
  if (typeof Blob !== "undefined" && val instanceof Blob) return undefined;
  if (typeof val === "string") {
    return val.startsWith("blob:") ? undefined : val;
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => sanitizeDraftValue(item))
      .filter((item) => item !== undefined);
  }
  if (typeof val === "object") {
    const cleaned = {};
    for (const [k, v] of Object.entries(val)) {
      const lower = k.toLowerCase();
      if (lower.includes("password") || lower.includes("token")) continue;
      if (SENSITIVE_ONBOARDING_DRAFT_KEYS.has(lower)) continue;
      const cleanedChild = sanitizeDraftValue(v);
      if (cleanedChild !== undefined) {
        cleaned[k] = cleanedChild;
      }
    }
    return cleaned;
  }
  return val;
};

const stripSensitiveOnboardingDraft = (draft) => {
  if (!draft || typeof draft !== "object") return {};
  return sanitizeDraftValue(draft) || {};
};

const clearOnboardingSessionStorage = () => {
  try {
    const keysToRemove = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith("hrms_onboarding_")) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
  } catch (e) { }
};

const buildOnboardingDirtySnapshot = (data) => {
  if (!data || typeof data !== "object") return "";
  const sanitized = stripSensitiveOnboardingDraft(data);
  const { primaryBranchId, branchIds, organizationId, compensation, ...rest } = sanitized;
  const { effectiveDate, ...compRest } = compensation || {};
  return JSON.stringify({ ...rest, compensation: compRest });
};

const VALID_ONBOARDING_TAB_IDS = new Set([
  "personal",
  "professional",
  "compensation",
  "documents",
  "address",
  "family",
  "education",
  "experience",
  "review",
]);

const resolveValidOnboardingTab = (tabId) => {
  const raw = typeof tabId === "string" ? tabId.trim() : "";
  return VALID_ONBOARDING_TAB_IDS.has(raw) ? raw : "personal";
};

const hasBinaryFileAttached = (val) => {
  if (!val) return false;
  if (typeof File !== "undefined" && val instanceof File) return true;
  if (typeof Blob !== "undefined" && val instanceof Blob) return true;
  if (Array.isArray(val)) return val.some(hasBinaryFileAttached);
  if (typeof val === "object") return Object.values(val).some(hasBinaryFileAttached);
  return false;
};

const ATTENDANCE_MODE_OPTIONS = [
  { value: "INHERIT", label: "Inherit Branch Default" },
  { value: "IP", label: "Office Static IP" },
  { value: "GPS", label: "Office GPS Geofence" },
  { value: "NONE", label: "Field / Manual (No IP Lock)" },
];


// Probation: 6 months for full and part time by default, none for others. HR can change it.
const PROBATION_OPTIONS = [
  { value: 0, label: "No probation" },
  { value: 1, label: "1 month" },
  { value: 3, label: "3 months" },
  { value: 6, label: "6 months" },
  { value: 12, label: "12 months" },
];
const defaultProbationFor = (employmentType) =>
  ["FULL_TIME", "PART_TIME"].includes(String(employmentType || "FULL_TIME").toUpperCase()) ? 6 : 0;
const resolveProbationMonths = (form) => {
  const v = form?.probationMonths;
  if (v !== undefined && v !== null && v !== "") return Number(v);
  return defaultProbationFor(form?.employmentType || form?.professional?.[0]?.employmentType);
};
const probationEndText = (joiningDate, months) => {
  if (!months) return "No probation. The employee is confirmed from the joining date.";
  const start = joiningDate ? new Date(joiningDate) : null;
  if (!start || Number.isNaN(start.getTime())) return "Ends after the joining date is set.";
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, start.getUTCDate()));
  if (end.getUTCDate() === start.getUTCDate()) end.setUTCDate(end.getUTCDate() - 1);
  else end.setUTCDate(0);
  return `Ends on ${end.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })}. HR gets a reminder 15 days before.`;
};

function HrOnboarding() {
  const navigate = useNavigate();
  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const hasPermission = useHasPermission();
  const isReadOnlyViewer = String(currentUser?.roleCode || currentUser?.roleName || '').toUpperCase() === 'CHAIRMAN';
  // Members & Staff mutation capabilities. Read-only oversight roles (Chairman)
  // get none of these, even when they can read the underlying records.
  const canCreateOnboarding = hasPermission('onboarding.create');
  const canUpdateOnboarding = hasPermission('onboarding.update');
  const canCompleteOnboarding = hasPermission('onboarding.complete');
  const canProvisionAccount = hasPermission('user.provision_account');
  const canManageAccountStatus = hasPermission('user.manage_status');
  const canManageRoles = hasPermission('user.manage_roles');
  const canManageAssets = hasPermission('asset.assign') || hasPermission('asset.create');
  const canManageMembers = !isReadOnlyViewer && (
    canCreateOnboarding || canUpdateOnboarding || canCompleteOnboarding ||
    canProvisionAccount || canManageAccountStatus || canManageRoles || canManageAssets ||
    isSystemAdmin
  );
  const dispatch = useDispatch();
  // Post-mutation refresh must bypass the fetchAuth TTL so role/permission
  // changes revalidate immediately.
  const refreshAuthContext = () => dispatch(fetchAuth({ force: true }));
  const [searchParams] = useSearchParams();
  const queryBranchId = searchParams.get("branchId") || "";
  const queryEditId = searchParams.get("editId") || "";
  const queryTab = searchParams.get("tab") || "";
  const queryStart = searchParams.get("start") || "";
  const handledEditIdRef = useRef("");
  const handledStartRef = useRef(false);
  const isOwnerUser =
    String(currentUser?.roleCode || "").toUpperCase() === "OWNER" ||
    currentUser?.isOwner === true ||
    currentUser?.priority === 1;
  const [showAttendanceSetupModal, setShowAttendanceSetupModal] = useState(false);
  const { organization, branches: contextBranches, selectedBranchId, selectedBranchObj, primaryBranchId: contextPrimaryBranchId } = useBranch();

  // Automatically resolve the creator's / selected candidate branch
  const creatorBranch = useMemo(() => {
    if (!isOwnerUser) {
      const userPrimId = currentUser?.primaryBranchId?._id || currentUser?.primaryBranchId || currentUser?.branchId?._id || currentUser?.branchId;
      if (userPrimId && contextBranches?.length) {
        const found = contextBranches.find((b) => String(b._id || b.id) === String(userPrimId));
        if (found) return found;
      }
      if (currentUser?.branch && typeof currentUser.branch === "object") {
        return currentUser.branch;
      }
      if (currentUser?.primaryBranchId && typeof currentUser.primaryBranchId === "object") {
        return currentUser.primaryBranchId;
      }
    }
    if (queryBranchId && contextBranches?.length) {
      const found = contextBranches.find((b) => String(b._id || b.id) === String(queryBranchId));
      if (found) return found;
    }
    if (selectedBranchObj) return selectedBranchObj;
    if (selectedBranchId && contextBranches?.length) {
      const found = contextBranches.find((b) => String(b._id || b.id) === String(selectedBranchId));
      if (found) return found;
    }
    const hqBranch = (contextBranches || []).find(
      (b) => b.branchType === "HEAD_OFFICE" || b.branchCode === "HQ" || b.isHeadOffice
    );
    if (hqBranch) return hqBranch;
    if (contextBranches?.length > 0) {
      return contextBranches[0];
    }
    return null;
  }, [isOwnerUser, queryBranchId, selectedBranchObj, selectedBranchId, contextBranches, currentUser]);

  const creatorBranchId = creatorBranch?._id || creatorBranch?.id || currentUser?.primaryBranchId?._id || currentUser?.primaryBranchId || currentUser?.branchId?._id || currentUser?.branchId || selectedBranchId || contextPrimaryBranchId || null;

  // ── Top Level View: "pipeline" | "onboard" (Restored from session) ──
  const [viewTab, setViewTab] = useState(() => {
    if (queryBranchId) return "onboard";
    try {
      const saved = sessionStorage.getItem("hrms_onboarding_viewTab");
      return saved === "onboard" ? "onboard" : "pipeline";
    } catch {
      return "pipeline";
    }
  });

  // ── Onboarding Records Pipeline State ──
  // The pipeline list lives in the onboarding slice (single guarded fetch
  // with request-identity protection); search/filter/page UI state stays
  // local. Declared here (before first use) to preserve hook order.
  const onboardings = useSelector(selectPipelineList);
  const pipelineError = useSelector(selectPipelineError);
  const [loadingPipeline, setLoadingPipeline] = useState(false);
  const [pipelineSearch, setPipelineSearch] = useState("");
  const [pipelineStatusFilter, setPipelineStatusFilter] = useState("ALL");
  const [pipelineBranchFilter, setPipelineBranchFilter] = useState("ALL");
  const [pipelinePage, setPipelinePage] = useState(1);
  const PIPELINE_PAGE_SIZE = 10;

  const handlePipelineSearchChange = (val) => {
    setPipelineSearch(val);
    setPipelinePage(1);
  };

  const handlePipelineStatusFilterChange = (val) => {
    setPipelineStatusFilter(val);
    setPipelinePage(1);
  };

  const handlePipelineBranchFilterChange = (val) => {
    setPipelineBranchFilter(val);
    setPipelinePage(1);
  };

  const handleResetPipelineFilters = () => {
    setPipelineSearch("");
    setPipelineStatusFilter("ALL");
    setPipelineBranchFilter("ALL");
    setPipelinePage(1);
  };

  const getPipelineStageInfo = useCallback((item) => {
    const emp = item?.employeeId && typeof item.employeeId === "object" ? item.employeeId : {};
    return resolveOnboardingStage({
      status: item?.status,
      lifecycleStatus: emp?.lifecycleStatus,
      mandatorySectionsPassed:
        typeof item?.mandatorySectionsPassed === "boolean"
          ? item.mandatorySectionsPassed
          : undefined,
      mandatoryValidCount: item?.mandatoryValidCount ?? 0,
      mandatoryTotalCount: item?.mandatoryTotalCount ?? 0,
      validationPassed: Boolean(item?.validationPassed),
      checklistCompletedCount: item?.checklistCompletedCount ?? 0,
      checklistTotalCount: item?.checklistTotalCount ?? 0,
      requireHrChecklistBeforeComplete: item?.requireHrChecklistBeforeComplete !== false,
      hasLogin: Boolean(item?.hasLogin ?? emp?.hasLoginAccess),
      isFastTrack: Boolean(item?.isFastTrack ?? emp?.isFastTrack),
    });
  }, []);

  const branchFilteredPipeline = useMemo(() => {
    const query = String(pipelineSearch || "").trim().toLowerCase();
    return onboardings.filter((item) => {
      const emp = item?.employeeId && typeof item.employeeId === "object" ? item.employeeId : {};
      if (pipelineBranchFilter !== "ALL") {
        const bId =
          item?.branchId?._id ||
          item?.branchId ||
          emp?.branchId?._id ||
          emp?.branchId ||
          emp?.primaryBranchId?._id ||
          emp?.primaryBranchId ||
          "";
        if (String(bId) !== String(pipelineBranchFilter)) return false;
      }
      if (query) {
        const fullName = emp.firstName
          ? `${emp.firstName} ${emp.lastName || ""}`.trim().toLowerCase()
          : String(item?.name || "").toLowerCase();
        const email = String(emp.email || item?.email || "").toLowerCase();
        const code = String(emp.employeeCode || item?.candidateCode || "").toLowerCase();
        if (!fullName.includes(query) && !email.includes(query) && !code.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [onboardings, pipelineBranchFilter, pipelineSearch]);

  const pipelineTabCounts = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const counts = {
      ALL: 0,
      DETAILS_PENDING: 0,
      READY_FOR_ACTIVATE: 0,
      WAITING_FOR_LOGIN: 0,
      COMPLETED_30D: 0,
    };
    branchFilteredPipeline.forEach((item) => {
      const info = getPipelineStageInfo(item);
      if (info.stageKey === "IN_PROGRESS" || info.stageKey === "VERIFICATION_PENDING") {
        counts.DETAILS_PENDING += 1;
        counts.ALL += 1;
      } else if (info.stageKey === "READY_FOR_ACTIVATE") {
        counts.READY_FOR_ACTIVATE += 1;
        counts.ALL += 1;
      } else if (info.stageKey === "WAITING_FOR_LOGIN") {
        counts.WAITING_FOR_LOGIN += 1;
        counts.ALL += 1;
      } else if (info.stageKey === "COMPLETED") {
        const dt = item?.completedDate || item?.updatedAt || item?.createdAt;
        const ts = dt ? new Date(dt).getTime() : NaN;
        if (Number.isNaN(ts) || ts >= thirtyDaysAgo) counts.COMPLETED_30D += 1;
      }
    });
    return counts;
  }, [branchFilteredPipeline, getPipelineStageInfo]);

  const filteredPipeline = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return branchFilteredPipeline.filter((item) => {
      const info = getPipelineStageInfo(item);
      if (pipelineStatusFilter === "ALL") {
        return info.stageKey !== "COMPLETED";
      }
      if (pipelineStatusFilter === "DETAILS_PENDING") {
        return info.stageKey === "IN_PROGRESS" || info.stageKey === "VERIFICATION_PENDING";
      }
      if (pipelineStatusFilter === "COMPLETED_30D") {
        if (info.stageKey !== "COMPLETED") return false;
        const dt = item?.completedDate || item?.updatedAt || item?.createdAt;
        const ts = dt ? new Date(dt).getTime() : NaN;
        return Number.isNaN(ts) || ts >= thirtyDaysAgo;
      }
      return info.stageKey === pipelineStatusFilter;
    });
  }, [branchFilteredPipeline, pipelineStatusFilter, getPipelineStageInfo]);

  const totalPipelineCandidates = filteredPipeline.length;
  const totalPipelinePages = Math.ceil(totalPipelineCandidates / PIPELINE_PAGE_SIZE) || 1;
  const paginatedPipeline = useMemo(() => {
    const start = (pipelinePage - 1) * PIPELINE_PAGE_SIZE;
    return filteredPipeline.slice(start, start + PIPELINE_PAGE_SIZE);
  }, [filteredPipeline, pipelinePage]);

  const renderPipelinePagination = () => {
    const startIdx = totalPipelineCandidates === 0 ? 0 : (pipelinePage - 1) * PIPELINE_PAGE_SIZE + 1;
    const endIdx = Math.min(pipelinePage * PIPELINE_PAGE_SIZE, totalPipelineCandidates);

    if (totalPipelineCandidates === 0 && pipelineTabCounts.COMPLETED_30D === 0) return null;

    return (
      <div className="onb-table-footer">
        <div className="d-flex flex-wrap align-items-center gap-3" style={{ fontSize: "12.5px", color: "#475569" }}>
          {totalPipelineCandidates > 0 ? (
            <span>
              Showing <strong style={{ color: "#0F172A" }}>{startIdx}–{endIdx}</strong> of{" "}
              <strong style={{ color: "#0F172A" }}>{totalPipelineCandidates}</strong>
            </span>
          ) : (
            <span>0 matching candidates</span>
          )}
          {pipelineTabCounts.COMPLETED_30D > 0 && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none"
              style={{
                fontSize: "12.5px",
                color: pipelineStatusFilter === "COMPLETED_30D" ? "#1E3A8A" : "#64748B",
                fontWeight: pipelineStatusFilter === "COMPLETED_30D" ? 600 : 500,
              }}
              onClick={() =>
                handlePipelineStatusFilterChange(
                  pipelineStatusFilter === "COMPLETED_30D" ? "ALL" : "COMPLETED_30D"
                )
              }
            >
              Completed (30 days): {pipelineTabCounts.COMPLETED_30D}
            </button>
          )}
        </div>

        {totalPipelinePages > 1 && (
          <PaginationBar
            size="sm"
            page={pipelinePage}
            totalPages={totalPipelinePages}
            onPageChange={(pg) => setPipelinePage(pg)}
            showEllipsis
            prevLabel="Previous"
            nextLabel="Next"
            wrapperClassName="m-0 p-0 border-0 bg-transparent"
            paginationClassName="mb-0 onboarding-pagination"
          />
        )}
      </div>
    );
  };

  // ── Directory & Roles State ──
  // Shared user roster lives in the directory slice (single guarded fetch);
  // search/filter/pagination/selection stay local.
  const employees = useSelector(selectAllEmployees);
  // Shared RBAC masters live in the access slice (single guarded fetch);
  // role forms, permission editing, search/filter/pagination and modals stay local.
  const rawAssignableRoles = useSelector(selectAssignableRoles);
  const assignableRoles = useMemo(
    () => (rawAssignableRoles || []).filter((r) => String(r?.roleCode || "").toUpperCase() !== "SAAS_SUPER_ADMIN"),
    [rawAssignableRoles]
  );
  const permissionCatalog = useSelector(selectPermissionCatalog);
  const allMenus = useSelector(selectAllMenus);
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);

  // ── Branch onboarding readiness (shift/work calendar/holiday/leave/attendance) ──
  const [branchReadiness, setBranchReadiness] = useState(null);
  const [readinessState, setReadinessState] = useState("idle"); // idle | loading | ready | error
  const [readinessError, setReadinessError] = useState("");
  const [readinessGateMissing, setReadinessGateMissing] = useState([]);
  const officeAttendanceModeRef = useRef("INHERIT");

  // ── Pre-Onboarding Core Setup State (Non-blocking banner on Onboarding; blocks Complete & Activate only) ──
  const [coreSetupState, setCoreSetupState] = useState({
    loaded: false,
    coreReady: false,
    isComplete: false,
    modules: [],
    completedCount: 0,
    totalCount: 4,
    error: "",
  });

  const loadCoreSetupChecklist = useCallback(async () => {
    try {
      const data = await fetchSetupChecklist();
      const modules = Array.isArray(data?.modules) ? data.modules : [];
      const requiredModules = modules.filter((m) => m?.required !== false);
      const coreReady =
        typeof data?.coreReady === "boolean"
          ? data.coreReady
          : Boolean(data?.requiredComplete ?? data?.isComplete);
      setCoreSetupState({
        loaded: true,
        coreReady,
        isComplete: Boolean(data?.isComplete),
        modules,
        completedCount:
          typeof data?.requiredCompletedCount === "number"
            ? data.requiredCompletedCount
            : requiredModules.filter((m) => m?.done).length,
        totalCount:
          typeof data?.requiredTotalCount === "number"
            ? data.requiredTotalCount
            : requiredModules.length || 4,
        error: "",
      });
    } catch (err) {
      // Allow fallback open only if checklist endpoint itself fails unexpectedly, while keeping error noted
      setCoreSetupState((prev) => ({
        ...prev,
        loaded: true,
        coreReady: true,
        error: err?.message || "Could not verify core setup checklist.",
      }));
    }
  }, []);

  useEffect(() => {
    loadCoreSetupChecklist();
    const handleUpdated = () => loadCoreSetupChecklist();
    window.addEventListener("teamhub:setup-checklist-updated", handleUpdated);
    return () => window.removeEventListener("teamhub:setup-checklist-updated", handleUpdated);
  }, [loadCoreSetupChecklist]);

  const isCoreSetupReady =
    coreSetupState.loaded && Boolean(coreSetupState.coreReady);
  const coreSetupBlocked = coreSetupState.loaded && !isCoreSetupReady;

  // ── Per-Organization Onboarding Validation & Proof Rules Modal ──
  const canEditPolicy = (isOwnerUser || isSystemAdmin || canUpdateOnboarding) && !isReadOnlyViewer;
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const [orgPolicy, setOrgPolicy] = useState(() => ({
    ...DEFAULT_ONBOARDING_POLICY,
    sectionRules: { ...DEFAULT_ONBOARDING_POLICY.sectionRules },
  }));
  const hasConfiguredValidationRules = Boolean(orgPolicy?.isConfigured);
  const [orgDocRequirements, setOrgDocRequirements] = useState([]);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [loadingPolicy, setLoadingPolicy] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState(() => ({
    sectionRules: { ...DEFAULT_ONBOARDING_POLICY.sectionRules },
    requireHrChecklistBeforeComplete: DEFAULT_ONBOARDING_POLICY.requireHrChecklistBeforeComplete,
    requireDocumentVerification: DEFAULT_ONBOARDING_POLICY.requireDocumentVerification,
    requireDepartmentOnOnboarding: DEFAULT_ONBOARDING_POLICY.requireDepartmentOnOnboarding,
    requireDesignationOnOnboarding: DEFAULT_ONBOARDING_POLICY.requireDesignationOnOnboarding,
  }));
  const [docRules, setDocRules] = useState([]);
  const [newDocRuleTitle, setNewDocRuleTitle] = useState("");
  const [newDocRuleRequired, setNewDocRuleRequired] = useState(true);

  const POLICY_SECTION_META = [
    { key: "personal", label: "Personal Information", desc: "Name, contact, DOB, gender & identity basics", locked: true },
    { key: "companyRole", label: "Company & Role", desc: "Branch, employee code & role; department and designation per policy", locked: true },
    { key: "address", label: "Residential Address", desc: "Current / permanent street, city, state & pincode" },
    { key: "family", label: "Family & Emergency", desc: "Emergency contact name, phone & family members" },
    { key: "education", label: "Education History", desc: "SSLC, HSC & Graduation records" },
    { key: "experience", label: "Work Experience", desc: "Prior companies or Fresher declaration" },
    { key: "salary", label: "Salary Structure", desc: "Compensation type, CTC, stipend or unpaid status" },
    { key: "bankStatutory", label: "Bank & Statutory", desc: "Bank account, IFSC, PAN & Aadhaar identifiers" },
    { key: "documents", label: "Supporting Documents", desc: "Uploaded candidate proofs & certificates" },
  ];

  const STEP_POLICY_KEY_MAP = {
    personal: "personal",
    address: "address",
    family: "family",
    education: "education",
    experience: "experience",
    professional: "companyRole",
    compensation: "salary",
    documents: "bankStatutory",
  };

  const isSectionMandatory = useCallback(
    (stepOrPolicyKey) => {
      const policyKey = STEP_POLICY_KEY_MAP[stepOrPolicyKey] || stepOrPolicyKey;
      if (policyKey === "personal" || policyKey === "companyRole") return true;
      const rule =
        orgPolicy?.sectionRules?.[policyKey] ||
        DEFAULT_ONBOARDING_POLICY.sectionRules?.[policyKey] ||
        "MANDATORY";
      return String(rule).toUpperCase() === "MANDATORY";
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orgPolicy]
  );

  const loadOrgPolicy = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingPolicy(true);
    try {
      const res = await fetchOnboardingPolicy();
      const loadedPolicy = {
        ...DEFAULT_ONBOARDING_POLICY,
        ...(res?.policy || {}),
        sectionRules: {
          ...DEFAULT_ONBOARDING_POLICY.sectionRules,
          ...(res?.policy?.sectionRules || {}),
        },
      };
      const loadedDocs = Array.isArray(res?.documentRequirements) ? res.documentRequirements : [];
      setOrgPolicy({
        ...loadedPolicy,
        documentRequirements: loadedDocs,
      });
      setOrgDocRequirements(loadedDocs);
      setPolicyForm({
        sectionRules: loadedPolicy.sectionRules,
        requireHrChecklistBeforeComplete: Boolean(loadedPolicy.requireHrChecklistBeforeComplete),
        requireDocumentVerification: Boolean(loadedPolicy.requireDocumentVerification),
        requireDepartmentOnOnboarding: Boolean(loadedPolicy.requireDepartmentOnOnboarding),
        requireDesignationOnOnboarding: Boolean(loadedPolicy.requireDesignationOnOnboarding),
      });
      setDocRules(loadedDocs);
      setPolicyLoaded(true);
      return { policy: loadedPolicy, documentRequirements: loadedDocs };
    } catch (err) {
      setPolicyLoaded(true);
      if (!silent) {
        toast.error("Failed to load rules", err?.message || "Could not load onboarding policy.");
      }
      return null;
    } finally {
      if (!silent) setLoadingPolicy(false);
    }
  }, []);

  useEffect(() => {
    loadOrgPolicy({ silent: true });
  }, [loadOrgPolicy]);

  const handleOpenPolicyModal = () => {
    setShowPolicyModal(true);
    if (!policyLoaded) {
      loadOrgPolicy({ silent: false });
    }
  };

  const handleDismissPolicyModal = useCallback(() => {
    setShowPolicyModal(false);
  }, []);

  const handleUseDefaultPolicy = async () => {
    if (!canEditPolicy) return;
    setSavingPolicy(true);
    try {
      const res = await updateOnboardingPolicy({
        sectionRules: DEFAULT_ONBOARDING_POLICY.sectionRules,
        requireHrChecklistBeforeComplete: DEFAULT_ONBOARDING_POLICY.requireHrChecklistBeforeComplete,
        requireDocumentVerification: DEFAULT_ONBOARDING_POLICY.requireDocumentVerification,
        requireDepartmentOnOnboarding: DEFAULT_ONBOARDING_POLICY.requireDepartmentOnOnboarding,
        requireDesignationOnOnboarding: DEFAULT_ONBOARDING_POLICY.requireDesignationOnOnboarding,
        documentRequirements: orgDocRequirements.map((r) => ({
          title: r.title,
          documentType: r.documentType,
          isRequired: Boolean(r.isRequired),
          requiresVerification: Boolean(r.requiresVerification),
        })),
      });
      const savedPolicy = {
        ...DEFAULT_ONBOARDING_POLICY,
        ...(res?.policy || {}),
        isConfigured: true,
        sectionRules: {
          ...DEFAULT_ONBOARDING_POLICY.sectionRules,
          ...(res?.policy?.sectionRules || {}),
        },
      };
      setOrgPolicy(savedPolicy);
      setPolicyForm({
        sectionRules: savedPolicy.sectionRules,
        requireHrChecklistBeforeComplete: Boolean(savedPolicy.requireHrChecklistBeforeComplete),
        requireDocumentVerification: Boolean(savedPolicy.requireDocumentVerification),
        requireDepartmentOnOnboarding: Boolean(savedPolicy.requireDepartmentOnOnboarding),
        requireDesignationOnOnboarding: Boolean(savedPolicy.requireDesignationOnOnboarding),
      });
      toast.success("Default rules enabled", "Your company is ready to onboard candidates.");
      loadPipelineData({ force: true });
    } catch (err) {
      toast.error("Save failed", err?.message || "Could not enable default rules.");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleAddDocRule = () => {
    if (!canEditPolicy) return;
    const clean = newDocRuleTitle.trim();
    if (!clean) return;
    const slug =
      clean
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 48) || `DOC_${Date.now().toString(36).toUpperCase()}`;

    if (docRules.some((r) => String(r.documentType || "").toUpperCase() === slug)) {
      toast.warning("Rule already exists", `'${clean}' is already in the proof list.`);
      return;
    }

    setDocRules((prev) => [
      ...prev,
      {
        title: clean,
        documentType: slug,
        isRequired: Boolean(newDocRuleRequired),
        requiresVerification: Boolean(policyForm.requireDocumentVerification),
      },
    ]);
    setNewDocRuleTitle("");
    setNewDocRuleRequired(true);
  };

  const handleSavePolicy = async () => {
    if (!canEditPolicy) return;
    setSavingPolicy(true);
    try {
      const res = await updateOnboardingPolicy({
        sectionRules: policyForm.sectionRules,
        requireHrChecklistBeforeComplete: policyForm.requireHrChecklistBeforeComplete,
        requireDocumentVerification: policyForm.requireDocumentVerification,
        requireDepartmentOnOnboarding: policyForm.requireDepartmentOnOnboarding,
        requireDesignationOnOnboarding: policyForm.requireDesignationOnOnboarding,
        documentRequirements: docRules.map((r) => ({
          title: r.title,
          documentType: r.documentType,
          isRequired: Boolean(r.isRequired),
          requiresVerification: Boolean(policyForm.requireDocumentVerification),
        })),
      });
      const savedPolicy = {
        ...DEFAULT_ONBOARDING_POLICY,
        ...(res?.policy || policyForm),
        isConfigured: true,
        sectionRules: {
          ...DEFAULT_ONBOARDING_POLICY.sectionRules,
          ...(res?.policy?.sectionRules || policyForm.sectionRules),
        },
      };
      const savedDocs = Array.isArray(res?.documentRequirements) ? res.documentRequirements : docRules;
      setOrgPolicy(savedPolicy);
      setOrgDocRequirements(savedDocs);
      toast.success("Rules updated", "Company onboarding validation & proof rules saved.");
      setShowPolicyModal(false);
      loadPipelineData({ force: true });
    } catch (err) {
      toast.error("Save failed", err?.message || "Could not save onboarding rules.");
    } finally {
      setSavingPolicy(false);
    }
  };
  const [creatingCustomRole, setCreatingCustomRole] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    roleName: "",
    description: "",
    priority: 3,
    isActive: true,
    selectedMenuIds: [],
    selectedPermissionCodes: [],
  });
  const [isCustomizingPermissions, setIsCustomizingPermissions] = useState(false);
  const [loadingRoleConfig, setLoadingRoleConfig] = useState(false);

  // ── Initiate Multi-Step Form State (Restored from session if navigated away) ──
  const [activeFormTab, setActiveFormTab] = useState(() => {
    try {
      return resolveValidOnboardingTab(sessionStorage.getItem("hrms_onboarding_activeFormTab"));
    } catch {
      return "personal";
    }
  });
  const [submittingForm, setSubmittingForm] = useState(false);
  const [showDiscardConfirmModal, setShowDiscardConfirmModal] = useState(false);
  const [showReadinessDetails, setShowReadinessDetails] = useState(false);
  const [attemptedSections, setAttemptedSections] = useState({});
  const [loadingEditForm, setLoadingEditForm] = useState(false);
  const [submittedCandidateResult, setSubmittedCandidateResult] = useState(null);
  const initialEditSnapshotRef = useRef("");
  // P4-1c: track the manager loaded from the server (edit mode) and whether the
  // user has deliberately picked/cleared the field, so saves only send the
  // manager when it actually changed and never wipe a server default.
  const originalManagerIdRef = useRef("");
  const [managerTouched, setManagerTouched] = useState(false);
  const [branchHeadId, setBranchHeadId] = useState("");
  const [employmentTypes, setEmploymentTypes] = useState([
    { value: "FULL_TIME", label: "Full Time" },
    { value: "PART_TIME", label: "Part Time" },
    { value: "INTERN", label: "Intern" },
    { value: "CONTRACT", label: "Contract" },
    { value: "CONSULTANT", label: "Consultant" },
    { value: "APPRENTICE", label: "Apprentice" },
    { value: "VOLUNTEER", label: "Volunteer" },
  ]);

  // ── Fetch Employment Types from Backend API ──
  useEffect(() => {
    let isMounted = true;
    const loadTypes = async () => {
      try {
        const types = await fetchEmploymentTypes();
        if (isMounted && Array.isArray(types) && types.length > 0) {
          const normalized = types.map((t) => {
            if (typeof t === "string") {
              const label = t.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
              return { value: t, label };
            }
            const val = t.value || t.key || t.code || t.name || t.employmentType || t.type || "";
            const lab = t.label || t.name || t.title || t.displayName || (val ? val.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "Employment Type");
            return { value: val, label: lab };
          }).filter((t) => Boolean(t.value));
          if (normalized.length > 0) {
            setEmploymentTypes(normalized);
          }
        }
      } catch (e) {
        console.warn("Could not load backend employment types, using standard:", e.message);
      }
    };
    loadTypes();
    return () => { isMounted = false; };
  }, []);

  const [editingOnboardingId, setEditingOnboardingId] = useState(() => {
    try {
      return sessionStorage.getItem("hrms_onboarding_editingId") || null;
    } catch {
      return null;
    }
  });
  const [editingCandidateUser, setEditingCandidateUser] = useState(null);
  const [initialCandidateIdentity, setInitialCandidateIdentity] = useState(() => {
    try {
      const saved = sessionStorage.getItem("hrms_onboarding_initialIdentity");
      if (saved) return JSON.parse(saved);
    } catch { }
    return { email: "", mobileNo: "" };
  });

  useEffect(() => {
    try {
      if (editingOnboardingId) {
        sessionStorage.setItem("hrms_onboarding_editingId", editingOnboardingId);
      } else {
        sessionStorage.removeItem("hrms_onboarding_editingId");
      }
      if (editingOnboardingId && (initialCandidateIdentity.email || initialCandidateIdentity.mobileNo)) {
        sessionStorage.setItem("hrms_onboarding_initialIdentity", JSON.stringify(initialCandidateIdentity));
      } else if (!editingOnboardingId) {
        sessionStorage.removeItem("hrms_onboarding_initialIdentity");
      }
    } catch (e) { }
  }, [editingOnboardingId, initialCandidateIdentity]);

  const [formData, setFormData] = useState(() => {
    try {
      const saved = sessionStorage.getItem("hrms_onboarding_formData");
      if (saved) {
        const parsed = stripSensitiveOnboardingDraft(JSON.parse(saved));
        return { ...INITIAL_ONBOARDING_FORM_DATA, ...parsed };
      }
    } catch (e) {
      console.warn("Could not restore saved onboarding form data", e);
    }
    return INITIAL_ONBOARDING_FORM_DATA;
  });

  useEffect(() => {
    if (queryBranchId) {
      setViewTab("onboard");
      setFormData((prev) => ({
        ...prev,
        primaryBranchId: isOwnerUser ? queryBranchId : creatorBranchId || prev.primaryBranchId,
        branchIds: isOwnerUser
          ? [queryBranchId]
          : creatorBranchId
          ? [creatorBranchId]
          : prev.branchIds,
      }));
    } else if (creatorBranchId) {
      setFormData((prev) => {
        if (!isOwnerUser && prev.primaryBranchId !== creatorBranchId) {
          return { ...prev, primaryBranchId: creatorBranchId, branchIds: [creatorBranchId] };
        }
        if (isOwnerUser && !prev.primaryBranchId) {
          return { ...prev, primaryBranchId: creatorBranchId, branchIds: [creatorBranchId] };
        }
        return prev;
      });
    }
  }, [queryBranchId, isOwnerUser, creatorBranchId]);

  // ── Auto-save navigation & form progress to Session Storage ──
  useEffect(() => {
    try {
      if (viewTab === "onboard") {
        sessionStorage.setItem("hrms_onboarding_viewTab", viewTab);
      } else {
        sessionStorage.removeItem("hrms_onboarding_viewTab");
      }
    } catch (e) { }
  }, [viewTab]);

  useEffect(() => {
    if (viewTab === "onboard") {
      try {
        sessionStorage.setItem("hrms_onboarding_activeFormTab", activeFormTab);
      } catch (e) { }
    }

    const activeEl = document.querySelector(".onboarding-step-tabs-nav .onboarding-step-nav-link.active");
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [activeFormTab, viewTab]);

  useEffect(() => {
    if (viewTab !== "onboard") return;
    try {
      // Persist only serializable, non-sensitive draft fields (M8 privacy).
      const serializable = stripSensitiveOnboardingDraft(formData);
      sessionStorage.setItem("hrms_onboarding_formData", JSON.stringify(serializable));
    } catch (e) { }
  }, [formData, viewTab]);

  // ── Education Form Sections & File Handlers ──
  const [expandedEduSections, setExpandedEduSections] = useState({
    iti: false,
    diploma: false,
    pg: false,
    phd: false,
  });

  const addEduSection = (sec) => {
    setExpandedEduSections((prev) => ({ ...prev, [sec]: true }));
    setTimeout(() => {
      const el = document.getElementById(`edu-section-${sec}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 120);
  };

  const clearEduSection = (sec) => {
    if (sec === "iti") {
      setFormData((prev) => ({
        ...prev,
        itiinstituteName: "",
        iticourse: "",
        itiduration: "",
        itiyearOfPassing: "",
        itipercentage: "",
        itiDocumentFile: null,
        itiDocumentName: "",
        itiDocumentUrl: "",
      }));
    } else if (sec === "diploma") {
      setFormData((prev) => ({
        ...prev,
        diplomainstitution: "",
        diplomacourse: "",
        diplomaduration: "",
        diplomayearOfPassing: "",
        diplomapercentage: "",
        diplomaDocumentFile: null,
        diplomaDocumentName: "",
        diplomaDocumentUrl: "",
      }));
    } else if (sec === "pg") {
      setFormData((prev) => ({
        ...prev,
        pgInstituteName: "",
        pgUniversityName: "",
        pgDegree: "",
        pgDepartmentCourse: "",
        pgYearOfPassing: "",
        pgCgpa: "",
        pgDocumentFile: null,
        pgDocumentName: "",
        pgDocumentUrl: "",
      }));
    } else if (sec === "phd") {
      setFormData((prev) => ({
        ...prev,
        phdInstituteName: "",
        phdUniversityName: "",
        phdResearchArea: "",
        phdYearOfPassing: "",
        phdDocumentFile: null,
        phdDocumentName: "",
        phdDocumentUrl: "",
      }));
    }
  };

  const removeEduSection = (sec) => {
    clearEduSection(sec);
    setExpandedEduSections((prev) => ({ ...prev, [sec]: false }));
  };

  const handleEduFieldChange = (e, val) => {
    if (typeof e === "string") {
      setFormData((prev) => ({ ...prev, [e]: val }));
    } else if (e && e.target) {
      const { name, value } = e.target;
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleEduFileChange = (fieldKey, file) => {
    if (!file) return;
    // Revoke the previous blob preview for this field so replacing a file
    // does not leak the old object URL.
    const prevUrl = formData[`${fieldKey}Url`];
    if (prevUrl && typeof prevUrl === "string" && prevUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch (e) { }
    }
    const fileUrl = URL.createObjectURL(file);
    if (fieldKey === "sslcDocument") {
      setFormData((prev) => ({
        ...prev,
        sslcDocumentFile: file,
        sslcDocumentName: file.name,
        sslcDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "hscDocument") {
      setFormData((prev) => ({
        ...prev,
        hscDocumentFile: file,
        hscDocumentName: file.name,
        hscDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "itiDocument") {
      setFormData((prev) => ({
        ...prev,
        itiDocumentFile: file,
        itiDocumentName: file.name,
        itiDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "diplomaDocument") {
      setFormData((prev) => ({
        ...prev,
        diplomaDocumentFile: file,
        diplomaDocumentName: file.name,
        diplomaDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "ugDocument") {
      setFormData((prev) => ({
        ...prev,
        ugDocumentFile: file,
        ugDocumentName: file.name,
        ugDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "pgDocument") {
      setFormData((prev) => ({
        ...prev,
        pgDocumentFile: file,
        pgDocumentName: file.name,
        pgDocumentUrl: fileUrl,
      }));
    } else if (fieldKey === "phdDocument") {
      setFormData((prev) => ({
        ...prev,
        phdDocumentFile: file,
        phdDocumentName: file.name,
        phdDocumentUrl: fileUrl,
      }));
    }
  };

  const handleEduFileRemove = (fieldKey) => {
    // Revoke the blob preview before dropping the reference.
    const prevUrl = formData[`${fieldKey}Url`];
    if (prevUrl && typeof prevUrl === "string" && prevUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch (e) { }
    }
    if (fieldKey === "sslcDocument") {
      setFormData((prev) => ({ ...prev, sslcDocumentFile: null, sslcDocumentName: "", sslcDocumentUrl: "" }));
    } else if (fieldKey === "hscDocument") {
      setFormData((prev) => ({ ...prev, hscDocumentFile: null, hscDocumentName: "", hscDocumentUrl: "" }));
    } else if (fieldKey === "itiDocument") {
      setFormData((prev) => ({ ...prev, itiDocumentFile: null, itiDocumentName: "", itiDocumentUrl: "" }));
    } else if (fieldKey === "diplomaDocument") {
      setFormData((prev) => ({ ...prev, diplomaDocumentFile: null, diplomaDocumentName: "", diplomaDocumentUrl: "" }));
    } else if (fieldKey === "ugDocument") {
      setFormData((prev) => ({ ...prev, ugDocumentFile: null, ugDocumentName: "", ugDocumentUrl: "" }));
    } else if (fieldKey === "pgDocument") {
      setFormData((prev) => ({ ...prev, pgDocumentFile: null, pgDocumentName: "", pgDocumentUrl: "" }));
    } else if (fieldKey === "phdDocument") {
      setFormData((prev) => ({ ...prev, phdDocumentFile: null, phdDocumentName: "", phdDocumentUrl: "" }));
    }
  };

  // ── Feedback & Alerts ──
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [warningMsg, setWarningMsg] = useState("");

  // All transient onboarding feedback uses the global unified StateToast system.
  useEffect(() => {
    if (successMsg) toast.success("Success", successMsg);
  }, [successMsg]);

  useEffect(() => {
    if (errorMsg) toast.error("Action required", errorMsg);
  }, [errorMsg]);

  useEffect(() => {
    if (warningMsg) toast.warning("Partial save — action needed", warningMsg, { duration: 10000 });
  }, [warningMsg]);

  // ── Selected Candidate Context & Form Errors ──
  const [selectedOnboarding] = useState(null);
  const [, setDetailDocs] = useState([]);
  const [formErrors, setFormErrors] = useState({});

  // Surface a duplicate identity error on the exact PII field so the user can
  // fix it inline. The message is already privacy-safe from the backend.
  const showDuplicateIdentityError = (err) => {
    if (err?.code !== "DUPLICATE_IDENTITY" || !err.field) return false;
    const fieldMap = {
      panNo: "panNo",
      aadhaarNo: "aadhaarNo",
      accountNumber: "accountNo",
    };
    const field = fieldMap[err.field] || err.field;
    setFormErrors((prev) => ({ ...prev, [field]: err.message }));
    setActiveFormTab("documents");
    setErrorMsg(err.message);
    return true;
  };

  // ── Document Preview & In-App Viewer Modal State ──
  const [docPreview, setDocPreview] = useState({
    show: false,
    url: "",
    rawUrl: "",
    title: "",
    type: "",
    file: null,
    loading: false,
  });

  const handleOpenDocPreview = async (urlOrFile, title = "Document Preview", type = "file") => {
    let previewUrl = "";
    let fileObj = null;
    let finalTitle = title;
    let rawRemoteUrl = "";

    if (urlOrFile && typeof urlOrFile === "object" && !(urlOrFile instanceof File) && !(urlOrFile instanceof Blob)) {
      if (urlOrFile.file instanceof File || urlOrFile.file instanceof Blob) {
        fileObj = urlOrFile.file;
        previewUrl = URL.createObjectURL(urlOrFile.file);
      }
      if (!previewUrl && urlOrFile.url) {
        urlOrFile = urlOrFile.url;
      }
      if (urlOrFile.title && (!finalTitle || finalTitle === "Document Preview")) {
        finalTitle = urlOrFile.title;
      }
    }

    if (typeof urlOrFile === "string" && urlOrFile.trim()) {
      let u = urlOrFile.trim().replace(/\\/g, "/");
      if (u) {
        u = u.replace(/\/raw\/upload\/fl_inline\//g, "/raw/upload/");
        rawRemoteUrl = u;
        previewUrl = u.startsWith("blob:") || u.startsWith("data:") ? u : "";
      }
    } else if (urlOrFile instanceof File || urlOrFile instanceof Blob) {
      previewUrl = URL.createObjectURL(urlOrFile);
      fileObj = urlOrFile;
    }

    setDocPreview({
      show: true,
      url: previewUrl,
      rawUrl: rawRemoteUrl || previewUrl,
      title: finalTitle || (fileObj?.name ? fileObj.name : "Document Preview"),
      type,
      file: fileObj,
      loading: !!rawRemoteUrl && !previewUrl,
    });

    // Always stream remote/uploads files through the authenticated backend proxy
    if (rawRemoteUrl && !previewUrl) {
      try {
        const inlineBlobUrl = await fetchSecureDocumentBlobUrl(rawRemoteUrl, {
          title: finalTitle,
        });
        if (inlineBlobUrl) {
          setDocPreview((prev) => {
            if (prev?.url && prev.url.startsWith("blob:") && prev.url !== inlineBlobUrl) {
              try {
                URL.revokeObjectURL(prev.url);
              } catch (e) { }
            }
            return {
              ...prev,
              url: inlineBlobUrl,
              loading: false,
            };
          });
        } else {
          setDocPreview((prev) => ({ ...prev, loading: false }));
        }
      } catch (err) {
        setDocPreview((prev) => ({ ...prev, loading: false }));
      }
    }
  };

  const handleCloseDocPreview = () => {
    if (docPreview.url && docPreview.url.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(docPreview.url);
      } catch (e) { }
    }
    setDocPreview({ show: false, url: "", title: "", type: "", file: null });
  };

  // ── Upload Document for Candidate Workspace Modal ──
  const [showDocUploadModal, setShowDocUploadModal] = useState(false);
  const [uploadDocForm, setUploadDocForm] = useState({
    documentType: "OFFER_LETTER",
    file: null,
    fileName: "",
  });
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const handleUploadNewCandidateDoc = async () => {
    if (!selectedOnboarding?._id || !uploadDocForm.file) return;
    setUploadingDoc(true);
    setErrorMsg("");
    try {
      const fileObj = uploadDocForm.file;
      const fd = new FormData();
      fd.append("file", fileObj);
      fd.append("documentType", uploadDocForm.documentType);
      fd.append("title", uploadDocForm.fileName || uploadDocForm.documentType);

      const uploadedResult = await uploadOnboardingDocument(selectedOnboarding._id, fd);

      const newDocRecord = {
        ...(uploadedResult && typeof uploadedResult === "object" ? uploadedResult : {}),
        _id: uploadedResult?._id || uploadedResult?.id,
        documentType: uploadedResult?.documentType || uploadDocForm.documentType,
        originalFileName: uploadedResult?.originalFileName || fileObj.name,
        fileName: uploadedResult?.fileName || uploadedResult?.originalFileName || fileObj.name,
        title: uploadedResult?.title || uploadDocForm.fileName || uploadDocForm.documentType.replace(/_/g, " "),
        fileUrl: uploadedResult?.fileUrl || uploadedResult?.url || "",
        verificationStatus: uploadedResult?.verificationStatus || "PENDING_VERIFICATION",
        uploadedAt: uploadedResult?.uploadedAt || new Date().toISOString(),
      };

      const updatedDocs = await fetchOnboardingDocuments(selectedOnboarding._id).catch(() => null);
      if (updatedDocs && Array.isArray(updatedDocs) && updatedDocs.length > 0) {
        setDetailDocs(toArray(updatedDocs));
      } else {
        setDetailDocs((prev) => [newDocRecord, ...(prev || []).filter((d) => d.originalFileName !== fileObj.name)]);
      }

      setShowDocUploadModal(false);
      setUploadDocForm({ documentType: "OFFER_LETTER", file: null, fileName: "" });
      setSuccessMsg("Document uploaded and attached successfully!");
    } catch (e) {
      setErrorMsg(e.message || "Failed to upload document.");
    } finally {
      setUploadingDoc(false);
    }
  };

  // ── Multi-Step Section Form Validator ──
  const validateSection = (sectionId) => {
    const errors = {};

    if (sectionId === "personal") {
      if (!formData.firstName?.trim()) {
        errors.firstName = "First Name is required";
      } else if (formData.firstName.trim().length < 2) {
        errors.firstName = "First Name must be at least 2 characters";
      }

      if (!formData.lastName?.trim()) {
        errors.lastName = "Last Name is required";
      }

      if (!formData.email?.trim()) {
        errors.email = "Personal Email Address is required";
      } else if (!EMAIL_FORMAT_PATTERN.test(formData.email.trim())) {
        errors.email = "Please enter a valid email address (e.g. name@gmail.com)";
      } else if (!isPersonalEmail(formData.email)) {
        errors.email = PERSONAL_EMAIL_ERROR;
      }

      const rawMobile = (formData.mobileNo || "").trim();
      const cleanedMobile = rawMobile.replace(/\D/g, "");
      const isIndia = (formData.countryIso2 === "IN" || (!formData.countryIso2 && (formData.countryCode === "+91" || !formData.countryCode)));
      if (!rawMobile) {
        errors.mobileNo = isIndia ? "Mobile Number is required (10 digits)" : "Mobile Number is required";
      } else if (isIndia && cleanedMobile.length !== 10) {
        errors.mobileNo = `Mobile Number must be exactly 10 digits (currently ${cleanedMobile.length}/10)`;
      } else if (!isIndia && (cleanedMobile.length < 6 || cleanedMobile.length > 15)) {
        errors.mobileNo = `Please enter a valid mobile number (6–15 digits, currently ${cleanedMobile.length})`;
      }

      if (!formData.dob) {
        errors.dob = "Date of Birth is required";
      } else {
        const dobDate = new Date(formData.dob);
        const maximumAdultDob = getMaximumAdultDob();
        if (isNaN(dobDate.getTime())) {
          errors.dob = "Please enter a valid Date of Birth";
        } else if (formData.dob > maximumAdultDob) {
          errors.dob = "Employee must be at least 18 years old";
        }
      }

      if (!formData.gender) {
        errors.gender = "Gender is required";
      }

      if (!formData.marriageStatus) {
        errors.marriageStatus = "Marital Status is required";
      }

      if (!formData.bloodGroup) {
        errors.bloodGroup = "Blood Group is required";
      }
    }

    if (sectionId === "professional") {
      if (!formData.employmentType && !formData.professional?.[0]?.employmentType) {
        errors.employmentType = "Employment type is required";
      }
      if (!formData.compensationType && !formData.professional?.[0]?.compensationType) {
        errors.compensationType = "Compensation type is required";
      }
      if (
        orgPolicy.requireDepartmentOnOnboarding &&
        !formData.departmentId &&
        !formData.department?.trim()
      ) {
        errors.department = "Department is required by your organization policy";
      }
      if (
        orgPolicy.requireDesignationOnOnboarding &&
        !formData.designationId &&
        !formData.designation?.trim()
      ) {
        errors.designation = "Designation is required by your organization policy";
      }
      if (!formData.roleId) {
        errors.roleId = "Role is required";
      }
      if (!formData.joiningDate && !formData.professional?.[0]?.joiningDate) {
        errors.joiningDate = "Joining Date is required";
      }
    }

    if (sectionId === "education") {
      const eduValidation = validateEducationForm(formData, {
        isMandatory: isSectionMandatory("education"),
      });
      Object.assign(errors, eduValidation.fieldErrors);
      if (eduValidation.sectionError) {
        errors.education = eduValidation.sectionError;
      }
    }

    if (sectionId === "experience" && !formData.isFresher) {
      if (Array.isArray(formData.experience)) {
        formData.experience.forEach((exp, idx) => {
          const companyVal = (exp.companyName || exp.prevCompany || "").trim();
          if (companyVal || exp.designation?.trim() || exp.startDate || exp.endDate) {
            if (!companyVal) {
              errors[`exp_company_${idx}`] = `Experience #${idx + 1}: Company Name is required`;
            }
            if (!exp.designation?.trim()) {
              errors[`exp_designation_${idx}`] = `Experience #${idx + 1}: Designation is required`;
            }
            if (!exp.startDate) {
              errors[`exp_startDate_${idx}`] = `Experience #${idx + 1}: Start Date is required`;
            }
            if (exp.startDate && exp.endDate && new Date(exp.endDate) < new Date(exp.startDate)) {
              errors[`exp_dates_${idx}`] = `Experience #${idx + 1}: End date cannot be earlier than start date`;
            }
          }
        });
      }
    }

    if (sectionId === "address") {
      const addrMandatory = isSectionMandatory("address");
      if (!Array.isArray(formData.addresses) || formData.addresses.length === 0) {
        if (addrMandatory) {
          errors.addresses = "At least one residential address is required";
        }
      } else {
        formData.addresses.forEach((addr, idx) => {
          const hasAny = Boolean(
            addr.addressLine1?.trim() ||
            addr.address1?.trim() ||
            addr.city?.trim() ||
            addr.state?.trim() ||
            String(addr.pincode || "").trim()
          );
          if ((addrMandatory && idx === 0) || hasAny) {
            if (addrMandatory && !addr.addressLine1?.trim() && !addr.address1?.trim()) {
              errors[`addr_line1_${idx}`] = `Address #${idx + 1}: Address Line 1 is required`;
            }
            if (addrMandatory && !addr.city?.trim()) {
              errors[`addr_city_${idx}`] = `Address #${idx + 1}: City is required`;
            }
            if (addrMandatory && !addr.state?.trim()) {
              errors[`addr_state_${idx}`] = `Address #${idx + 1}: State is required`;
            }
            const pin = String(addr.pincode || "").replace(/\s/g, "");
            if (addrMandatory && !pin) {
              errors[`addr_pincode_${idx}`] = `Address #${idx + 1}: PIN / Postal Code is required`;
            } else if (pin && !/^\d{4,10}$/.test(pin)) {
              errors[`addr_pincode_${idx}`] = `Address #${idx + 1}: PIN / Postal Code must be 4 to 10 digits`;
            }
          }
        });
      }
    }

    if (sectionId === "compensation") {
      const salaryMandatory = isSectionMandatory("salary");
      const comp = formData.compensation || {};
      const cType = comp.compensationType || (formData.isUnpaid ? "UNPAID" : (formData.compensationType || "SALARY"));
      if (cType === "SALARY") {
        const ctc = comp.annualCtc !== undefined && comp.annualCtc !== "" ? comp.annualCtc : "";
        if (!ctc) {
          if (salaryMandatory) errors.annualCtc = "Annual CTC is required";
        } else {
          const ctcNum = parseFloat(String(ctc).replace(/[^0-9.]/g, ""));
          if (isNaN(ctcNum) || ctcNum <= 0) {
            errors.annualCtc = "Annual CTC must be a positive number";
          }
        }
      } else if (cType === "STIPEND") {
        const stipend = comp.stipendAmount !== undefined && comp.stipendAmount !== "" ? comp.stipendAmount : "";
        if (!stipend) {
          if (salaryMandatory) errors.stipendAmount = "Stipend amount is required";
        } else {
          const stipendNum = parseFloat(String(stipend).replace(/[^0-9.]/g, ""));
          if (isNaN(stipendNum) || stipendNum <= 0) {
            errors.stipendAmount = "Stipend amount must be a positive number";
          }
        }
      } else if (cType === "CONTRACT" || cType === "CONTRACT_PAYMENT") {
        const rate = comp.contractRate !== undefined && comp.contractRate !== "" ? comp.contractRate : "";
        if (!rate) {
          if (salaryMandatory) errors.contractRate = "Contract rate is required";
        } else {
          const rateNum = parseFloat(String(rate).replace(/[^0-9.]/g, ""));
          if (isNaN(rateNum) || rateNum <= 0) {
            errors.contractRate = "Contract rate must be a positive number";
          }
        }
      }
    }

    if (sectionId === "documents") {
      if (formData.piiMasked) {
        return { isValid: true, errors };
      }
      const bankStatMandatory = isSectionMandatory("bankStatutory");
      const isUnpaidCandidate = Boolean(
        formData.compensationType === "UNPAID" ||
        formData.compensation?.compensationType === "UNPAID" ||
        formData.isUnpaid ||
        formData.compensation?.isUnpaid ||
        (Array.isArray(formData.professional) && formData.professional.some((p) => p.compensationType === "UNPAID" || p.isUnpaid))
      );
      const pan = (formData.panNo || formData.statutoryDetails?.panNo || "").trim();
      if (!pan) {
        if (bankStatMandatory) errors.panNo = "PAN Number is required";
      } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(pan)) {
        errors.panNo = "PAN must be 10 characters (e.g. ABCDE1234F: 5 letters, 4 numbers, 1 letter)";
      }

      const aadhaar = String(formData.aadhaarNo || formData.statutoryDetails?.aadhaarNo || "").replace(/[\s-]/g, "");
      if (!aadhaar) {
        if (bankStatMandatory) errors.aadhaarNo = "Aadhaar Number is required";
      } else if (!/^\d{12}$/.test(aadhaar)) {
        errors.aadhaarNo = "Aadhaar number must be exactly 12 digits";
      }

      if (!isUnpaidCandidate) {
        const accNo = String(formData.accountNo || formData.bankDetails?.accountNumber || "").replace(/[\s-]/g, "");
        if (!accNo) {
          if (bankStatMandatory) errors.accountNo = "Bank Account Number is required";
        } else if (!/^\d{6,22}$/.test(accNo)) {
          errors.accountNo = "Account number must be numeric (6 to 22 digits)";
        }

        const ifsc = String(formData.ifsc || formData.bankDetails?.ifscCode || "").trim();
        if (!ifsc) {
          if (bankStatMandatory) errors.ifsc = "IFSC Code is required";
        } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc)) {
          errors.ifsc = "IFSC code must be 11 characters (e.g. HDFC0001234)";
        }
      }

      if (formData.passportNo && !/^[A-Z0-9]{6,12}$/i.test(String(formData.passportNo).trim())) {
        errors.passportNo = "Passport Number must be 6 to 12 alphanumeric characters";
      }
      if (formData.uanNo) {
        const cleanedUan = String(formData.uanNo).replace(/[\s-]/g, "");
        if (!/^\d{12}$/.test(cleanedUan)) {
          errors.uanNo = "UAN must be exactly 12 digits";
        }
      }
    }

    if (sectionId === "family") {
      const familyMandatory = isSectionMandatory("family");
      if (!Array.isArray(formData.familyContacts) || formData.familyContacts.length === 0) {
        if (familyMandatory) {
          errors.familyContacts = "At least one emergency contact is required";
        }
      } else {
        const primary = formData.familyContacts[0] || {};
        const hasPrimaryAny = Boolean(primary.name?.trim() || String(primary.phone || "").trim() || primary.email?.trim());
        if (familyMandatory || hasPrimaryAny) {
          if (familyMandatory && !primary.name?.trim()) {
            errors.family_name_0 = "Primary Contact Name is required";
          }
          if (familyMandatory && !primary.relationship?.trim()) {
            errors.family_rel_0 = "Relationship is required";
          }
          const cleanPhone = String(primary.phone || "").replace(/[^\d+]/g, "");
          if (familyMandatory && !cleanPhone) {
            errors.family_phone_0 = "Contact phone number is required";
          } else if (cleanPhone && (cleanPhone.length < 10 || cleanPhone.length > 15)) {
            errors.family_phone_0 = "Phone number must be 10 to 15 digits";
          }
          if (primary.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primary.email.trim())) {
            errors.family_email_0 = "Please enter a valid email address";
          }
        }

        formData.familyContacts.slice(1).forEach((contact, i) => {
          const idx = i + 1;
          if (contact.name?.trim() || contact.phone?.trim()) {
            if (!contact.name?.trim()) {
              errors[`family_name_${idx}`] = `Contact #${idx + 1}: Name is required`;
            }
            const p = String(contact.phone || "").replace(/[^\d+]/g, "");
            if (p && (p.length < 10 || p.length > 15)) {
              errors[`family_phone_${idx}`] = `Contact #${idx + 1}: Phone number must be 10 to 15 digits`;
            }
            if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) {
              errors[`family_email_${idx}`] = `Contact #${idx + 1}: Please enter a valid email address`;
            }
          }
        });
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    };
  };

  // ── Duplicate Identity Check (Personal Details) ──
  const checkDuplicateCandidateIdentity = async () => {
    const rawMobile = (formData.mobileNo || "").trim();
    const cleanedMobile = rawMobile.replace(/\D/g, "").slice(-10);
    const normalizedEmail = (formData.email || "").toLowerCase().trim();

    const origEmail = (
      initialCandidateIdentity.email ||
      editingCandidateUser?.email ||
      selectedOnboarding?.email ||
      selectedOnboarding?.employeeId?.email ||
      ""
    ).toLowerCase().trim();

    const origMobile = (
      initialCandidateIdentity.mobileNo ||
      editingCandidateUser?.mobileNo ||
      editingCandidateUser?.phone ||
      selectedOnboarding?.mobileNo ||
      selectedOnboarding?.employeeId?.mobileNo ||
      ""
    ).replace(/\D/g, "").slice(-10);

    const isEditMode = Boolean(editingOnboardingId);
    // In edit mode: ONLY check if the user actually modified the field from its original value!
    const emailChanged = !isEditMode || (normalizedEmail && normalizedEmail !== origEmail);
    const mobileChanged = !isEditMode || (cleanedMobile && cleanedMobile !== origMobile);

    // If neither field was changed in edit mode, pass immediately without showing error
    if (isEditMode && !emailChanged && !mobileChanged) {
      setFormErrors((prev) => {
        const next = { ...prev };
        if (next.email?.includes("already exists")) delete next.email;
        if (next.mobileNo?.includes("already exists")) delete next.mobileNo;
        return next;
      });
      return true;
    }

    const currentCandidateId = String(editingOnboardingId || selectedOnboarding?._id || selectedOnboarding?.id || "");
    const currentEmpId = String(editingCandidateUser?._id || selectedOnboarding?.employeeId?._id || selectedOnboarding?.userId || "");

    // 1. Pipeline records check (exclude current candidate being edited)
    const duplicateInPipeline = (onboardings || []).some((item) => {
      const itemId = String(item?._id || item?.id || "");
      const emp = item?.employeeId || {};
      const empId = String(emp?._id || emp?.id || "");

      // Exclude self in edit mode
      if (isEditMode && ((currentCandidateId && itemId === currentCandidateId) || (currentEmpId && empId === currentEmpId))) {
        return false;
      }

      const itemMobile = (emp.mobileNo || emp.phone || item.mobileNo || item.phone || "").replace(/\D/g, "").slice(-10);
      const itemEmail = (emp.email || item.email || "").toLowerCase().trim();

      const mobileMatch = mobileChanged && cleanedMobile && cleanedMobile.length >= 10 && itemMobile === cleanedMobile;
      const emailMatch = emailChanged && normalizedEmail && itemEmail === normalizedEmail;

      return mobileMatch || emailMatch;
    });

    if (duplicateInPipeline) {
      const msg = "An employee with this email or mobile number already exists in this organization.";
      setErrorMsg(msg);
      setFormErrors((prev) => ({
        ...prev,
        ...(mobileChanged ? { mobileNo: "An employee with this mobile number already exists in this organization." } : {}),
        ...(emailChanged ? { email: "An employee with this email already exists in this organization." } : {}),
      }));
      return false;
    }

    // 2. Database User & SaaSAccount existence check via backend endpoints
    try {
      if (mobileChanged && cleanedMobile && cleanedMobile.length === 10) {
        const phoneRes = await apiFetch("/user/check-phone", {
          method: "POST",
          body: JSON.stringify({ phone: cleanedMobile }),
        });
        if (phoneRes?.data?.exists || phoneRes?.exists) {
          const msg = "An employee with this mobile number already exists in this organization.";
          setErrorMsg(msg);
          setFormErrors((prev) => ({
            ...prev,
            mobileNo: msg,
          }));
          return false;
        }
      }

      if (emailChanged && normalizedEmail) {
        const emailRes = await apiFetch("/user/check-email", {
          method: "POST",
          body: JSON.stringify({ email: normalizedEmail }),
        });
        if (emailRes?.data?.exists || emailRes?.exists) {
          const msg = "An employee with this email already exists in this organization.";
          setErrorMsg(msg);
          setFormErrors((prev) => ({
            ...prev,
            email: msg,
          }));
          return false;
        }
      }
    } catch (err) {
      console.warn("Personal details duplicate check error:", err);
    }

    // Clean up duplicate errors if checks passed
    setFormErrors((prev) => {
      const next = { ...prev };
      if (next.email?.includes("already exists")) delete next.email;
      if (next.mobileNo?.includes("already exists")) delete next.mobileNo;
      return next;
    });

    return true;
  };

  const handleMobileBlur = async () => {
    const rawMobile = (formData.mobileNo || "").trim();
    const cleanedMobile = rawMobile.replace(/\D/g, "").slice(-10);
    if (!cleanedMobile || cleanedMobile.length !== 10) return;

    const isEditMode = Boolean(editingOnboardingId);
    const origMobile = (
      initialCandidateIdentity.mobileNo ||
      editingCandidateUser?.mobileNo ||
      editingCandidateUser?.phone ||
      selectedOnboarding?.mobileNo ||
      selectedOnboarding?.employeeId?.mobileNo ||
      ""
    ).replace(/\D/g, "").slice(-10);

    // If in edit mode and the phone number was not changed, skip duplicate check!
    if (isEditMode && origMobile && cleanedMobile === origMobile) {
      if (formErrors.mobileNo?.includes("already exists")) {
        setFormErrors((prev) => {
          const next = { ...prev };
          delete next.mobileNo;
          return next;
        });
      }
      return;
    }

    const currentCandidateId = String(editingOnboardingId || selectedOnboarding?._id || selectedOnboarding?.id || "");
    const currentEmpId = String(editingCandidateUser?._id || selectedOnboarding?.employeeId?._id || selectedOnboarding?.userId || "");

    const duplicateInPipeline = (onboardings || []).some((item) => {
      const itemId = String(item?._id || item?.id || "");
      const emp = item?.employeeId || {};
      const empId = String(emp?._id || emp?.id || "");
      if (isEditMode && ((currentCandidateId && itemId === currentCandidateId) || (currentEmpId && empId === currentEmpId))) {
        return false;
      }
      const itemMobile = (emp.mobileNo || emp.phone || item.mobileNo || item.phone || "").replace(/\D/g, "").slice(-10);
      return itemMobile === cleanedMobile;
    });

    if (duplicateInPipeline) {
      const msg = "An employee with this mobile number already exists in this organization.";
      setErrorMsg(msg);
      setFormErrors((prev) => ({
        ...prev,
        mobileNo: msg,
      }));
      return;
    }

    try {
      const phoneRes = await apiFetch("/user/check-phone", {
        method: "POST",
        body: JSON.stringify({ phone: cleanedMobile }),
      });
      if (phoneRes?.data?.exists || phoneRes?.exists) {
        const msg = "An employee with this mobile number already exists in this organization.";
        setErrorMsg(msg);
        setFormErrors((prev) => ({
          ...prev,
          mobileNo: msg,
        }));
      } else if (formErrors.mobileNo?.includes("already exists")) {
        setFormErrors((prev) => {
          const next = { ...prev };
          delete next.mobileNo;
          return next;
        });
      }
    } catch (err) {
      console.warn("Mobile blur check error:", err);
    }
  };

  const handleEmailBlur = async () => {
    const normalizedEmail = (formData.email || "").toLowerCase().trim();
    if (!normalizedEmail) {
      if (formErrors.email) {
        setFormErrors((prev) => ({ ...prev, email: "Personal Email Address is required" }));
      }
      return;
    }

    if (!EMAIL_FORMAT_PATTERN.test(normalizedEmail)) {
      setFormErrors((prev) => ({
        ...prev,
        email: "Please enter a valid email address (e.g. name@gmail.com)",
      }));
      return;
    }

    if (!isPersonalEmail(normalizedEmail)) {
      setFormErrors((prev) => ({
        ...prev,
        email: PERSONAL_EMAIL_ERROR,
      }));
      return;
    }

    if (formErrors.email) {
      setFormErrors((prev) => ({ ...prev, email: "" }));
    }

    const isEditMode = Boolean(editingOnboardingId);
    const origEmail = (
      initialCandidateIdentity.email ||
      editingCandidateUser?.email ||
      selectedOnboarding?.email ||
      selectedOnboarding?.employeeId?.email ||
      ""
    ).toLowerCase().trim();

    // If in edit mode and the email address was not changed, skip duplicate check!
    if (isEditMode && origEmail && normalizedEmail === origEmail) {
      return;
    }

    const currentCandidateId = String(editingOnboardingId || selectedOnboarding?._id || selectedOnboarding?.id || "");
    const currentEmpId = String(editingCandidateUser?._id || selectedOnboarding?.employeeId?._id || selectedOnboarding?.userId || "");

    const duplicateInPipeline = (onboardings || []).some((item) => {
      const itemId = String(item?._id || item?.id || "");
      const emp = item?.employeeId || {};
      const empId = String(emp?._id || emp?.id || "");
      if (isEditMode && ((currentCandidateId && itemId === currentCandidateId) || (currentEmpId && empId === currentEmpId))) {
        return false;
      }
      const itemEmail = (emp.email || item.email || "").toLowerCase().trim();
      return itemEmail === normalizedEmail;
    });

    if (duplicateInPipeline) {
      const msg = "An employee with this email already exists in this organization.";
      setErrorMsg(msg);
      setFormErrors((prev) => ({
        ...prev,
        email: msg,
      }));
      return;
    }

    try {
      const emailRes = await apiFetch("/user/check-email", {
        method: "POST",
        body: JSON.stringify({ email: normalizedEmail }),
      });
      if (emailRes?.data?.exists || emailRes?.exists) {
        const msg = "An employee with this email already exists in this organization.";
        setErrorMsg(msg);
        setFormErrors((prev) => ({
          ...prev,
          email: msg,
        }));
      }
    } catch (err) {
      console.warn("Email blur check error:", err);
    }
  };

  // ── Step Navigation Handlers with Per-Section Validation (ID-based) ──
  const handleTabClick = async (targetTabId) => {
    const resolvedTargetId = resolveValidOnboardingTab(targetTabId);
    const currentIdx = formTabs.findIndex((t) => t.id === activeFormTab);
    const targetIdx = formTabs.findIndex((t) => t.id === resolvedTargetId);

    if (!editingOnboardingId && targetIdx > currentIdx) {
      if (activeFormTab && activeFormTab !== "review") {
        const currentValidation = validateSection(activeFormTab);
        if (!currentValidation.isValid && (isWizardSectionRequired(activeFormTab) || hasSectionDataMap[activeFormTab])) {
          setAttemptedSections((prev) => ({ ...prev, [activeFormTab]: true }));
          setFormErrors(currentValidation.errors);
          const firstCurErr = Object.values(currentValidation.errors)[0];
          if (firstCurErr) setErrorMsg(firstCurErr);
          return;
        }
      }

      for (let i = 0; i < targetIdx; i += 1) {
        const tab = formTabs[i];
        const mustValidateTab = isWizardSectionRequired(tab.id) || Boolean(hasSectionDataMap[tab.id]);
        if (!mustValidateTab) continue;
        const { isValid, errors } = validateSection(tab.id);
        if (!isValid) {
          setAttemptedSections((prev) => ({ ...prev, [tab.id]: true }));
          setFormErrors(errors);
          setActiveFormTab(tab.id);
          const firstErr = Object.values(errors)[0];
          if (firstErr) setErrorMsg(firstErr);
          return;
        }
        if (tab.id === "personal") {
          const isUnique = await checkDuplicateCandidateIdentity();
          if (!isUnique) {
            setAttemptedSections((prev) => ({ ...prev, personal: true }));
            setActiveFormTab("personal");
            return;
          }
        }
      }
    }
    setErrorMsg("");
    setFormErrors({});
    setActiveFormTab(resolvedTargetId);
  };

  const handleNextStep = async () => {
    setAttemptedSections((prev) => ({ ...prev, [activeFormTab]: true }));
    const { isValid, errors } = validateSection(activeFormTab);
    if (!isValid) {
      setFormErrors(errors);
      const firstErr = Object.values(errors)[0];
      if (firstErr) setErrorMsg(firstErr);
      return;
    }

    if (activeFormTab === "personal") {
      const isUnique = await checkDuplicateCandidateIdentity();
      if (!isUnique) {
        return;
      }
    }

    setErrorMsg("");
    setFormErrors({});
    const nextTab = getNextTabById(activeFormTab);
    if (nextTab) {
      setActiveFormTab(nextTab.id);
    }
  };

  const handleSkipToReview = () => {
    handleTabClick("review");
  };

  const handlePrevStep = () => {
    setErrorMsg("");
    setFormErrors({});
    const prevTab = getPrevTabById(activeFormTab);
    if (prevTab) {
      setActiveFormTab(prevTab.id);
    }
  };

  // ── Provisioning & Management Modals ──
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [provisionTarget] = useState(null);
  const [provisionForm, setProvisionForm] = useState({
    roleId: "",
    password: "",
    isActive: true,
    showPass: false,
  });
  const [provisionLoading, setProvisionLoading] = useState(false);
  const [provisionModalError, setProvisionModalError] = useState("");

  const [showManageModal, setShowManageModal] = useState(false);
  const [manageTarget] = useState(null);
  const [manageForm, setManageForm] = useState({
    roleId: "",
    isActive: true,
    isBlocked: false,
    newPassword: "",
    showPass: false,
  });

  // ── Organization Master Data (Departments & Designations) ──
  const [orgDepartments, setOrgDepartments] = useState([]);
  const [orgDesignations, setOrgDesignations] = useState([]);
  const [branchDepartments, setBranchDepartments] = useState([]);
  const [branchDesignations, setBranchDesignations] = useState([]);
  const [branchShifts, setBranchShifts] = useState([]);
  const [branchWorkCalendars, setBranchWorkCalendars] = useState([]);
  const [branchHolidayCalendars, setBranchHolidayCalendars] = useState([]);
  const [loadingBranchMasters, setLoadingBranchMasters] = useState(false);
  const [loadedBranchMastersId, setLoadedBranchMastersId] = useState("");
  const [branchDeptMismatchWarning, setBranchDeptMismatchWarning] = useState("");

  const userAssignedBranchId =
    currentUser?.primaryBranchId?._id ||
    currentUser?.primaryBranchId ||
    currentUser?.branchId?._id ||
    currentUser?.branchId ||
    creatorBranchId ||
    "";

  const effectiveBranchId = useMemo(() => {
    if (isOwnerUser) {
      return String(
        formData.primaryBranchId ||
          formData.branchId ||
          queryBranchId ||
          creatorBranchId ||
          ""
      );
    }
    return String(
      formData.branchId ||
        formData.primaryBranchId ||
        userAssignedBranchId ||
        ""
    );
  }, [
    isOwnerUser,
    formData.primaryBranchId,
    formData.branchId,
    queryBranchId,
    creatorBranchId,
    userAssignedBranchId,
  ]);

  const activeOnboardingBranchId = effectiveBranchId;

  // P4-1c: resolve the selected branch's head so the wizard can show the same
  // default the backend applies on create. The branch dropdown does not carry
  // branchHeadId, so fall back to the branch API. The head is shown in the
  // select but is NOT written into the payload while untouched: the server's
  // own default resolver stays authoritative (including its eligibility checks).
  useEffect(() => {
    let cancelled = false;
    if (!effectiveBranchId) {
      setBranchHeadId("");
      return () => { cancelled = true; };
    }
    const contextBranch = (contextBranches || []).find(
      (b) => String(b._id || b.id) === String(effectiveBranchId)
    );
    const inlineHead = contextBranch?.branchHeadId;
    const inlineHeadId = inlineHead
      ? String(typeof inlineHead === "object" ? (inlineHead._id || inlineHead.id || "") : inlineHead)
      : "";
    if (inlineHeadId) {
      setBranchHeadId(inlineHeadId);
      return () => { cancelled = true; };
    }
    setBranchHeadId("");
    fetchBranchById(effectiveBranchId)
      .then((branch) => {
        if (cancelled) return;
        const head = branch?.branchHeadId;
        setBranchHeadId(
          head ? String(typeof head === "object" ? (head._id || head.id || "") : head) : ""
        );
      })
      .catch(() => { if (!cancelled) setBranchHeadId(""); });
    return () => { cancelled = true; };
  }, [effectiveBranchId, contextBranches]);

  const loadBranchReadiness = useCallback(async (branchId) => {
    if (!branchId) {
      setBranchReadiness(null);
      setReadinessState("idle");
      setReadinessError("");
      return;
    }
    setReadinessState("loading");
    setReadinessError("");
    try {
      const data = await fetchBranchReadiness(branchId);
      setBranchReadiness(data || null);
      if (data?.schedulingReady) setReadinessGateMissing([]);
      setReadinessState(data ? "ready" : "error");
      if (!data) {
        setReadinessError("The server returned no readiness data for this branch.");
      }
    } catch (err) {
      setBranchReadiness(null);
      setReadinessState("error");
      setReadinessError(err?.message || "Could not evaluate onboarding readiness for this branch.");
    }
  }, []);

  useEffect(() => {
    loadBranchReadiness(activeOnboardingBranchId);
  }, [activeOnboardingBranchId, loadBranchReadiness]);

  // Remember the last office verification mode so switching Field → Office
  // restores the user's choice (GPS/IP/INHERIT) instead of forcing INHERIT.
  useEffect(() => {
    const mode = String(formData.attendanceMode || "INHERIT").toUpperCase();
    if (mode !== "NONE") officeAttendanceModeRef.current = mode;
  }, [formData.attendanceMode]);

  const matchesTargetBranch = useCallback((resource, targetBranchId) => {
    if (!targetBranchId) return true;
    const targetStr = String(targetBranchId);
    const singleBranch = resource?.branchId?._id || resource?.branchId || "";
    const multiBranches = Array.isArray(resource?.branchIds)
      ? resource.branchIds.map((b) => String(b?._id || b)).filter(Boolean)
      : [];
    if (!singleBranch && multiBranches.length === 0) return true; // org-wide
    return (
      (singleBranch && String(singleBranch) === targetStr) ||
      multiBranches.includes(targetStr)
    );
  }, []);

  // Filter designations by selected department if applicable (works for both global and branch lists)
  const getFilteredDesignations = useCallback((selectedDeptName, deptSource = orgDepartments, desigSource = orgDesignations) => {
    if (!desigSource || desigSource.length === 0) return [];
    if (!selectedDeptName) return desigSource;

    const matchedDept = (deptSource || []).find(
      (d) => (d.departmentName || d.name) === selectedDeptName || String(d._id) === String(selectedDeptName)
    );
    if (!matchedDept) return desigSource;

    const matched = desigSource.filter((des) => {
      const deptId = des.departmentId?._id || des.departmentId;
      return !deptId || String(deptId) === String(matchedDept._id);
    });
    return matched;
  }, [orgDepartments, orgDesignations]);

  const getFilteredBranchDesignations = useCallback(
    (selectedDeptIdOrName) => getFilteredDesignations(selectedDeptIdOrName, branchDepartments, branchDesignations),
    [getFilteredDesignations, branchDepartments, branchDesignations]
  );

  const stepDepartments = useMemo(
    () => branchDepartments.filter((d) => matchesTargetBranch(d, effectiveBranchId)),
    [branchDepartments, matchesTargetBranch, effectiveBranchId]
  );

  useEffect(() => {
    if (!activeOnboardingBranchId) {
      setBranchDepartments([]);
      setBranchDesignations([]);
      setLoadedBranchMastersId("");
      return;
    }

    let isCurrent = true;
    const loadBranchScopedOrgMasters = async () => {
      setLoadingBranchMasters(true);
      try {
        const [deptRes, desigRes] = await Promise.all([
          fetchDepartmentsDropdown({ branchId: activeOnboardingBranchId }).catch(async () => {
            const d = await fetchDepartments({ branchId: activeOnboardingBranchId, status: "ACTIVE", limit: 100 }).catch(() => []);
            return d?.data || d || [];
          }),
          fetchDesignationsDropdown({ branchId: activeOnboardingBranchId }).catch(async () => {
            const dg = await fetchDesignations({ branchId: activeOnboardingBranchId, status: "ACTIVE", limit: 100 }).catch(() => []);
            return dg?.data || dg || [];
          }),
        ]);

        if (!isCurrent) return;

        const deptList = toArray(deptRes?.data || deptRes).filter(
          (d) => matchesTargetBranch(d, activeOnboardingBranchId) && d?.status !== "INACTIVE"
        );
        const desigList = toArray(desigRes?.data || desigRes).filter(
          (des) => matchesTargetBranch(des, activeOnboardingBranchId) && des?.status !== "INACTIVE"
        );

        setBranchDepartments(deptList);
        setBranchDesignations(desigList);
        setLoadedBranchMastersId(String(activeOnboardingBranchId));

        // Reconcile stale department/designation with loaded branch catalog
        setFormData((prev) => {
          const hasDeptSelection = Boolean(prev.departmentId || prev.department);
          const hasDesigSelection = Boolean(prev.designationId || prev.designation);
          if (!hasDeptSelection && !hasDesigSelection) return prev;

          const matchedDeptById = prev.departmentId
            ? deptList.find((d) => String(d._id) === String(prev.departmentId))
            : null;
          const prevDeptLower = String(prev.department || "").trim().toLowerCase();
          const matchedDept =
            matchedDeptById ||
            (prevDeptLower
              ? deptList.find((d) => String(d.departmentName || d.name || "").trim().toLowerCase() === prevDeptLower)
              : null);
          const nextDeptId = matchedDept?._id || "";
          const nextDeptName = matchedDept ? (matchedDept.departmentName || matchedDept.name || "") : "";

          if (prev.departmentId && !matchedDept) {
            setBranchDeptMismatchWarning("Please select a department available in this branch");
          } else if (matchedDept) {
            setBranchDeptMismatchWarning("");
          }

          const eligibleDesigs = matchedDept
            ? desigList.filter((des) => {
                const dId = des.departmentId?._id || des.departmentId;
                return !dId || String(dId) === String(matchedDept._id);
              })
            : desigList;

          const matchedDesig = eligibleDesigs.find(
            (des) =>
              (prev.designationId && String(des._id) === String(prev.designationId)) ||
              (prev.designation && (des.designationName || des.name) === prev.designation)
          );
          const nextDesigId = matchedDesig?._id || "";
          const nextDesigName = matchedDesig ? (matchedDesig.designationName || matchedDesig.name || "") : "";

          if (
            nextDeptId === (prev.departmentId || "") &&
            nextDeptName === (prev.department || "") &&
            nextDesigId === (prev.designationId || "") &&
            nextDesigName === (prev.designation || "")
          ) {
            return prev;
          }

          return {
            ...prev,
            departmentId: nextDeptId,
            department: nextDeptName,
            designationId: nextDesigId,
            designation: nextDesigName,
            professional: Array.isArray(prev.professional)
              ? prev.professional.map((p, idx) =>
                  idx === 0
                    ? {
                        ...p,
                        departmentId: nextDeptId,
                        department: nextDeptName,
                        designationId: nextDesigId,
                        designation: nextDesigName,
                      }
                    : p
                )
              : prev.professional,
          };
        });
      } catch (err) {
        if (isCurrent) {
          console.warn("Failed to load branch-scoped departments/designations:", err.message);
          setBranchDepartments([]);
          setBranchDesignations([]);
        }
      } finally {
        if (isCurrent) setLoadingBranchMasters(false);
      }
    };

    loadBranchScopedOrgMasters();
    return () => {
      isCurrent = false;
    };
  }, [activeOnboardingBranchId, editingOnboardingId, matchesTargetBranch]);

  useEffect(() => {
    let isCurrent = true;
    const loadScheduleOptions = async () => {
      try {
        const [shiftsRes, workCalRes, holidayCalRes] = await Promise.all([
          fetchShiftsDropdown().catch(async () => {
            const s = await fetchShifts({ status: "ACTIVE", limit: 100 }).catch(() => []);
            return s?.data || s || [];
          }),
          fetchWorkCalendarsDropdown().catch(async () => {
            const wc = await fetchWorkCalendars({ status: "ACTIVE", limit: 100 }).catch(() => []);
            return wc?.data || wc || [];
          }),
          fetchHolidayCalendarsDropdown().catch(async () => {
            const hc = await fetchHolidayCalendars({ status: "ACTIVE", limit: 100 }).catch(() => []);
            return hc?.data || hc || [];
          }),
        ]);

        if (!isCurrent) return;

        setBranchShifts(
          toArray(shiftsRes?.data || shiftsRes).filter(
            (s) => matchesTargetBranch(s, effectiveBranchId) && s?.status !== "INACTIVE"
          )
        );
        setBranchWorkCalendars(
          toArray(workCalRes?.data || workCalRes).filter(
            (wc) => matchesTargetBranch(wc, effectiveBranchId) && wc?.status !== "INACTIVE"
          )
        );
        setBranchHolidayCalendars(
          toArray(holidayCalRes?.data || holidayCalRes).filter(
            (hc) => matchesTargetBranch(hc, effectiveBranchId) && hc?.status !== "INACTIVE"
          )
        );
      } catch (err) {
        if (isCurrent) {
          console.warn("Failed to load schedule options:", err.message);
        }
      }
    };

    loadScheduleOptions();
    return () => {
      isCurrent = false;
    };
  }, [effectiveBranchId, matchesTargetBranch]);

  useEffect(() => {
    if (
      loadingBranchMasters ||
      !effectiveBranchId ||
      loadedBranchMastersId !== String(effectiveBranchId)
    ) {
      return;
    }
    if (!formData.departmentId && !formData.department) {
      return;
    }

    const byId = formData.departmentId
      ? stepDepartments.find((d) => String(d._id) === String(formData.departmentId))
      : null;

    if (byId) {
      setBranchDeptMismatchWarning("");
      return;
    }

    const deptNameLower = String(formData.department || "").trim().toLowerCase();
    const byName = deptNameLower
      ? stepDepartments.find(
          (d) => String(d.departmentName || d.name || "").trim().toLowerCase() === deptNameLower
        )
      : null;

    if (byName) {
      const resolvedId = byName._id || "";
      const resolvedName = byName.departmentName || byName.name || formData.department || "";
      setBranchDeptMismatchWarning("");
      setFormData((prev) => ({
        ...prev,
        departmentId: resolvedId,
        department: resolvedName,
        professional: Array.isArray(prev.professional)
          ? prev.professional.map((p, idx) =>
              idx === 0 ? { ...p, departmentId: resolvedId, department: resolvedName } : p
            )
          : prev.professional,
      }));
      return;
    }

    setBranchDeptMismatchWarning("Please select a department available in this branch");
    setFormData((prev) => ({
      ...prev,
      departmentId: "",
      department: "",
      designationId: "",
      designation: "",
      professional: Array.isArray(prev.professional)
        ? prev.professional.map((p, idx) =>
            idx === 0
              ? { ...p, departmentId: "", department: "", designationId: "", designation: "" }
              : p
          )
        : prev.professional,
    }));
  }, [
    loadingBranchMasters,
    effectiveBranchId,
    loadedBranchMastersId,
    stepDepartments,
    formData.departmentId,
    formData.department,
  ]);

  // ── Selected Candidate derived fields for clean modal header & actions ──
  const targetEmp = useMemo(() => {
    return (selectedOnboarding?.employeeId && typeof selectedOnboarding.employeeId === "object")
      ? selectedOnboarding.employeeId
      : EMPTY_TARGET_EMP;
  }, [selectedOnboarding?.employeeId]);

  // ── Load Pipeline Onboardings ──
  // Debounced search: typing filters instantly on the client via the effect
  // below, while the server fetch waits 350ms so a fast keystroke burst
  // issues one request instead of one per character. The list itself lives
  // in the onboarding slice (single guarded fetch); the request sequence
  // guard below plus the slice's request-identity check together drop stale
  // responses (a slow earlier response must not overwrite newer results)
  // without changing the loaded data contract. `force: true` bypasses the
  // slice TTL after pipeline-changing mutations.
  const pipelineRequestRef = useRef(0);
  const [debouncedPipelineSearch, setDebouncedPipelineSearch] = useState(pipelineSearch);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedPipelineSearch(pipelineSearch), 350);
    return () => clearTimeout(t);
  }, [pipelineSearch]);

  const loadPipelineData = useCallback(async (options = {}) => {
    const reqId = (pipelineRequestRef.current = (pipelineRequestRef.current || 0) + 1);
    setLoadingPipeline(true);
    try {
      await dispatch(
        fetchPipeline({
          status: "",
          search: debouncedPipelineSearch,
          ...(options.force ? { force: true } : {}),
        })
      ).unwrap();
    } catch (err) {
      if (pipelineRequestRef.current !== reqId) return;
      if (err?.name === "ConditionError" || err?.message?.includes("condition callback")) return;
      console.warn("Failed to load onboarding pipeline:", err?.message || err);
    } finally {
      if (pipelineRequestRef.current === reqId) setLoadingPipeline(false);
    }
  }, [dispatch, debouncedPipelineSearch]);

  // ── Load Directory & Master Data ──
  // The user roster comes from the guarded directory slice; `forceDirectory`
  // bypasses its TTL cache after mutations that change directory membership
  // (onboarding initiation, activation, provisioning, access changes).
  const loadMasterData = useCallback(async (options = {}) => {
    try {
      const [, , , deptsRes, desigsRes] = await Promise.all([
        dispatch(
          fetchDirectory(options.forceDirectory ? { force: true } : undefined)
        ).catch(() => null),
        // Shared RBAC masters (roles, permission catalog, menus) come from
        // the guarded access slice — one cached fetch, not one per page.
        dispatch(fetchAccessMasters()).catch(() => null),
        // Shared asset inventory comes from the guarded assets slice.
        dispatch(fetchInventory()).catch(() => null),
        fetchDepartmentsDropdown().catch(async () => {
          const d = await fetchDepartments({ limit: 100 }).catch(() => []);
          return d?.data || d || [];
        }),
        fetchDesignationsDropdown().catch(async () => {
          const dg = await fetchDesignations({ limit: 100 }).catch(() => []);
          return dg?.data || dg || [];
        }),
      ]);
      const deptList = toArray(deptsRes?.data || deptsRes);
      setOrgDepartments(deptList);

      const desigList = toArray(desigsRes?.data || desigsRes);
      setOrgDesignations(desigList);
    } catch (err) {
      console.warn("Failed to load master data:", err.message);
    }
  }, [dispatch]);

  useEffect(() => {
    loadPipelineData();
  }, [loadPipelineData]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  // ── Role Management & Granular Access Handlers ──
  const handleSelectRoleInAccess = async (selectedRoleId) => {
    setFormData((prev) => ({ ...prev, roleId: selectedRoleId }));
    if (!selectedRoleId) return;
    setLoadingRoleConfig(true);
    try {
      const config = await fetchRoleAccessConfig(selectedRoleId);
      if (config) {
        setFormData((prev) => ({
          ...prev,
          roleId: selectedRoleId,
          selectedMenuIds: config.menuIds || [],
          selectedPermissionCodes: config.permissionCodes || [],
        }));
      }
    } catch (err) {
      console.warn("Failed to load role access config:", err.message);
    } finally {
      setLoadingRoleConfig(false);
    }
  };

  const toggleMenuInAccess = (menuId) => {
    setFormData((prev) => {
      const current = prev.selectedMenuIds || [];
      const exists = current.includes(menuId);
      return {
        ...prev,
        selectedMenuIds: exists ? current.filter((id) => id !== menuId) : [...current, menuId],
      };
    });
  };

  const togglePermissionInAccess = (permCode) => {
    setFormData((prev) => {
      const current = prev.selectedPermissionCodes || [];
      const exists = current.includes(permCode);
      return {
        ...prev,
        selectedPermissionCodes: exists ? current.filter((code) => code !== permCode) : [...current, permCode],
      };
    });
  };

  const toggleModuleAllPermissions = (moduleName) => {
    const modulePerms = permissionCatalog[moduleName] || [];
    const moduleCodes = modulePerms.map((p) => p.permissionCode);
    setFormData((prev) => {
      const current = prev.selectedPermissionCodes || [];
      const allSelected = moduleCodes.every((code) => current.includes(code));
      return {
        ...prev,
        selectedPermissionCodes: allSelected
          ? current.filter((c) => !moduleCodes.includes(c))
          : Array.from(new Set([...current, ...moduleCodes])),
      };
    });
  };

  const handleOpenCreateRoleModal = () => {
    setNewRoleForm({
      roleName: "",
      description: "",
      priority: 3,
      isActive: true,
      selectedMenuIds: allMenus.map((m) => m._id),
      selectedPermissionCodes: [],
    });
    setShowCreateRoleModal(true);
  };

  const handleCreateCustomRoleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!newRoleForm.roleName.trim()) {
      setErrorMsg("Please enter a custom role name");
      return;
    }
    setCreatingCustomRole(true);
    try {
      const res = await createCustomRole({
        roleName: newRoleForm.roleName.trim(),
        description: newRoleForm.description.trim(),
        priority: Number(newRoleForm.priority) || 3,
        menuIds: newRoleForm.selectedMenuIds || [],
        permissionCodes: newRoleForm.selectedPermissionCodes || [],
      });
      const createdRole = res?.data || res;
      // The new role must appear in pickers immediately: force a masters
      // refresh (bypasses the TTL cache) instead of a local-only patch.
      await dispatch(fetchAccessMasters({ force: true })).catch(() => null);
      if (createdRole?._id) {
        setFormData((prev) => ({
          ...prev,
          roleId: createdRole._id,
          selectedMenuIds: newRoleForm.selectedMenuIds || [],
          selectedPermissionCodes: newRoleForm.selectedPermissionCodes || [],
        }));
      }
      setShowCreateRoleModal(false);
      setSuccessMsg(`Custom role '${newRoleForm.roleName}' created and assigned successfully!`);
    } catch (err) {
      setErrorMsg(err.message || "Failed to create custom role.");
    } finally {
      setCreatingCustomRole(false);
    }
  };

  // ── Open Candidate Lifecycle Workspace (Full Page Route) ──
  const handleOpenCandidateWorkspace = async (onboardingId) => {
    if (!onboardingId) {
      navigate("/hr-onboarding");
      return;
    }
    navigate(`/hr-onboarding/candidate/${encodeURIComponent(onboardingId)}`);
  };

  // ── Initiate Edit Mode for Candidate Onboarding in Multi-Step Wizard ──
  const handleStartEditOnboarding = async (targetOnboarding, existingProfile = null, initialTab = "personal") => {
    loadOrgPolicy({ silent: true }).catch(() => null);
    setSubmittedCandidateResult(null);
    setAttemptedSections({});
    const targetTabId = resolveValidOnboardingTab(initialTab);
    try {
      const onboardingId =
        typeof targetOnboarding === "string"
          ? targetOnboarding
          : (targetOnboarding?._id || targetOnboarding?.id || selectedOnboarding?._id || selectedOnboarding?.id);
      if (!onboardingId) return;

      let profile = existingProfile;
      let onbRecord = typeof targetOnboarding === "object" ? targetOnboarding : null;

      // If we don't have full profile details yet, fetch via onboarding ID or fallback by user ID
      if (!profile || !onbRecord) {
        setLoadingEditForm(true);
        setLoadingPipeline(true);
        setViewTab("onboard");
        try {
          let fetchedRes = await fetchOnboardingById(onboardingId).catch(() => null);
          if (!fetchedRes) {
            fetchedRes = await fetchOnboardingByEmployeeId(onboardingId).catch(() => null);
          }
          onbRecord = fetchedRes?.data?.data || fetchedRes?.data || fetchedRes || {};
          if (onbRecord?.profileDetails) {
            const empObj = onbRecord.employeeId || onbRecord.employee || onbRecord.user || {};
            const pd = onbRecord.profileDetails;
            profile = {
              personal: {
                firstName: empObj.firstName || onbRecord.firstName || "",
                middleName: empObj.middleName || onbRecord.middleName || "",
                lastName: empObj.lastName || onbRecord.lastName || "",
                email: empObj.email || onbRecord.email || "",
                mobileNo: empObj.mobileNo || onbRecord.mobileNo || "",
                dob: empObj.dob || onbRecord.dob || "",
                gender: empObj.gender || onbRecord.gender || "",
                marriageStatus: empObj.marriageStatus || onbRecord.marriageStatus || "",
                bloodGroup: empObj.bloodGroup || onbRecord.bloodGroup || "",
                department: empObj.department || onbRecord.department || "",
                designation: empObj.designation || onbRecord.designation || "",
                joiningDate: empObj.joiningDate || onbRecord.joiningDate || onbRecord.targetJoiningDate || "",
                avatar: empObj.avatar || empObj.avatarUrl || "",
              },
              professional: pd.professional || (pd.currentCompany ? [pd.currentCompany] : []),
              currentCompany: pd.currentCompany || {},
              educationRecord: pd.education && !Array.isArray(pd.education) ? pd.education : null,
              education: Array.isArray(pd.education) ? pd.education : [],
              experience: pd.experience || [],
              addresses: pd.addresses || [],
              family: pd.family?.familyMembers || pd.family || [],
              compensation: pd.compensation || onbRecord.compensation || {},
              bankDetails: empObj.bankDetails || onbRecord.bankDetails || {},
              statutoryDetails: empObj.statutoryDetails || onbRecord.statutoryDetails || {},
              emergencyContact: empObj.emergencyContact || onbRecord.emergencyContact || {},
            };
          } else {
            const empInfo = await fetchEmployeeInfo(onboardingId).catch(() => null);
            profile = empInfo;
          }
        } catch (e) {
          console.warn("fetchOnboardingById / fetchEmployeeInfo error:", e);
        } finally {
          setLoadingPipeline(false);
          setLoadingEditForm(false);
        }
      }

      // Resolve candidate user / employee object
      const emp = onbRecord?.employeeId || onbRecord?.employee || onbRecord?.user || profile?.personal || {};
      const candidateUserId = emp._id || onbRecord?.employeeId?._id || onbRecord?.userId || "";

      // Skip extra network probes when GET /api/onboarding/:id already included profileDetails.education
      const hasFetchedEducationFromProfile =
        Boolean(onbRecord?.profileDetails && Object.prototype.hasOwnProperty.call(onbRecord.profileDetails, "education")) ||
        Boolean(existingProfile && Object.prototype.hasOwnProperty.call(existingProfile, "education"));
      let dbEdu = profile?.educationRecord || null;
      if (!dbEdu && !hasFetchedEducationFromProfile && candidateUserId) {
        try {
          dbEdu = await getEducationByUserId(candidateUserId);
        } catch (e) { }
      }

      const rawMobile = profile?.personal?.mobileNo || emp.mobileNo || profile?.mobileNo || onbRecord?.mobileNo || "";
      const parsedPhone = parsePhoneNumber(rawMobile);

      const candidateComp = profile?.compensation || onbRecord?.compensation || {};
      const isCandidateUnpaid = Boolean(
        profile?.isUnpaid ||
        profile?.compensationType === "UNPAID" ||
        candidateComp.compensationType === "UNPAID" ||
        candidateComp.isUnpaid ||
        emp.compensationType === "UNPAID" ||
        emp.isUnpaid
      );

      const candidateJoiningDate = profile?.personal?.joiningDate || emp.joiningDate || profile?.joiningDate || onbRecord?.joiningDate || "";
      const pickReportId = (value) =>
        value && typeof value === "object" ? (value._id || value.id || "") : (value || "");
      const candidateManagerId =
        pickReportId(emp.reportingManagerId) ||
        pickReportId(emp.reportingManager) ||
        pickReportId(emp.tlCode) ||
        pickReportId(onbRecord?.reportingManagerId) ||
        pickReportId(onbRecord?.reportingManager) ||
        pickReportId(onbRecord?.tlCode) ||
        pickReportId(emp.reportedTo) ||
        pickReportId(onbRecord?.reportedTo) ||
        pickReportId(profile?.currentCompany?.reportedTo) ||
        pickReportId(profile?.professional?.[0]?.reportedTo) ||
        "";

      // Professional records
      const rawProf = (Array.isArray(profile?.professional) && profile.professional.length > 0)
        ? profile.professional
        : (profile?.currentCompany && Object.keys(profile.currentCompany).length > 0)
          ? [profile.currentCompany]
          : (Array.isArray(emp.professional) && emp.professional.length > 0)
            ? emp.professional
            : (Array.isArray(onbRecord?.professional) && onbRecord.professional.length > 0)
              ? onbRecord.professional
              : [];

      const mappedProf = rawProf.length > 0
        ? rawProf.map((p) => ({
            companyName: p.companyName || "",
            companyWebsite: p.companyWebsite || p.website || p.linkedin || "",
            department: p.department || profile?.personal?.department || emp.department || "",
            designation: p.designation || profile?.personal?.designation || emp.designation || "",
            role: p.role || "",
            salary: p.salary || p.compensationAmount || "",
            compensationType: p.compensationType || (isCandidateUnpaid ? "UNPAID" : "SALARY"),
            compensationAmount: p.compensationAmount || p.salary || "",
            employmentType: p.employmentType || emp.employmentType || "FULL_TIME",
            isUnpaid: Boolean(p.isUnpaid || isCandidateUnpaid),
            joiningDate: p.joiningDate ? new Date(p.joiningDate).toISOString().split("T")[0] : (candidateJoiningDate ? new Date(candidateJoiningDate).toISOString().split("T")[0] : ""),
            reportedTo: candidateManagerId || "",
            noticePeriod: p.noticePeriod || "",
            expectedLastWorkingDate: p.expectedLastWorkingDate ? new Date(p.expectedLastWorkingDate).toISOString().split("T")[0] : "",
            employmentStatus: p.employmentStatus || "CURRENTLY_EMPLOYED",
            isFresher: Boolean(p.isFresher || profile?.isFresher || emp.isFresher),
            location: p.location || "",
            isCurrent: p.isCurrent !== false,
            docType: p.docType || p.documentType || "OFFER_LETTER",
            docFile: null,
            docName: p.docName || p.documentName || "",
            docUrl: p.docUrl || p.documentUrl || "",
          }))
        : [
            {
              ...INITIAL_ONBOARDING_FORM_DATA.professional[0],
              department: profile?.personal?.department || emp.department || "",
              designation: profile?.personal?.designation || emp.designation || "",
              joiningDate: candidateJoiningDate ? new Date(candidateJoiningDate).toISOString().split("T")[0] : "",
              reportedTo: candidateManagerId || "",
            },
          ];

      // Experience records
      const rawExp = (Array.isArray(profile?.experience) && profile.experience.length > 0)
        ? profile.experience
        : (Array.isArray(emp.experience) && emp.experience.length > 0)
          ? emp.experience
          : [];

      const mappedExp = rawExp.length > 0
        ? rawExp.map((e) => ({
            _id: e._id || e.id || undefined,
            companyName: e.companyName || e.prevCompany || "",
            prevCompany: e.prevCompany || e.companyName || "",
            designation: e.designation || "",
            experience: e.experience || e.experienceYears || "",
            experienceYears: e.experienceYears || e.experience || "",
            description: e.description || e.roleDescription || "",
            roleDescription: e.roleDescription || e.description || "",
            salary: e.salary || "",
            startDate: e.startDate ? new Date(e.startDate).toISOString().split("T")[0] : "",
            endDate: e.endDate ? new Date(e.endDate).toISOString().split("T")[0] : "",
            isCurrentJob: Boolean(e.isCurrentJob),
            noticePeriod: e.noticePeriod || "",
            expectedLastWorkingDate: e.expectedLastWorkingDate ? new Date(e.expectedLastWorkingDate).toISOString().split("T")[0] : "",
            employmentStatus: e.employmentStatus || "RELIEVED",
            docType: e.docType || "EXPERIENCE_LETTER",
            experienceDocFile: null,
            experienceDocName: e.experienceDocName || (e.experienceDocUrl ? "Experience Letter" : ""),
            experienceDocUrl: e.experienceDocUrl || e.docUrl || "",
          }))
        : INITIAL_ONBOARDING_FORM_DATA.experience;

      // Address records
      const rawAddrs = (Array.isArray(profile?.addresses) && profile.addresses.length > 0)
        ? profile.addresses
        : (Array.isArray(emp.addresses) && emp.addresses.length > 0)
          ? emp.addresses
          : [];

      const mappedAddrs = rawAddrs.length > 0
        ? rawAddrs.map((a) => ({
            addressType: a.addressType || "Permanent",
            addressLine1: a.addressLine1 || a.address1 || "",
            addressLine2: a.addressLine2 || a.address2 || "",
            city: a.city || "",
            state: a.state || "",
            country: a.country || "India",
            pincode: a.pincode || a.postalCode || a.zipCode || "",
          }))
        : INITIAL_ONBOARDING_FORM_DATA.addresses;

      // Bank & Statutory
      const bank = profile?.bankDetails || emp.bankDetails || onbRecord?.bankDetails || {};
      const statutory = profile?.statutoryDetails || emp.statutoryDetails || onbRecord?.statutoryDetails || {};

      // Family
      const rawFamily = (Array.isArray(profile?.family) && profile.family.length > 0)
        ? profile.family
        : (Array.isArray(emp.family) && emp.family.length > 0)
          ? emp.family
          : profile?.emergencyContact && (profile.emergencyContact.name || profile.emergencyContact.phone)
            ? [profile.emergencyContact]
            : emp.emergencyContact && (emp.emergencyContact.name || emp.emergencyContact.phone)
              ? [emp.emergencyContact]
              : [];

      const mappedFamily = rawFamily.length > 0
        ? rawFamily.map((f) => ({
            name: f.name || f.fullName || "",
            relationship: f.relationship || f.relation || "Father",
            phone: f.phone || f.mobileNo || f.contactNo || "",
            email: f.email || "",
            occupation: f.occupation || "",
          }))
        : INITIAL_ONBOARDING_FORM_DATA.familyContacts;

      const docsList = [
        ...(Array.isArray(onbRecord?.documents) ? onbRecord.documents : []),
        ...(Array.isArray(profile?.documents) ? profile.documents : []),
      ];
      const profilePhotoDoc = docsList.find((d) =>
        ["PROFILE_PICTURE", "PROFILE_IMAGE", "AVATAR"].includes(
          String(d?.documentType || "").toUpperCase()
        )
      );
      const rawEditAvatar =
        profile?.personal?.avatarUrl ||
        profile?.personal?.avatar ||
        profile?.personal?.profilePhoto ||
        onbRecord?.employee?.profilePhoto ||
        onbRecord?.employee?.avatarUrl ||
        emp.avatarUrl ||
        emp.profilePicUrl ||
        emp.avatar ||
        profile?.avatar ||
        profilePhotoDoc?.fileUrl ||
        "";
      const resolvedEditAvatar = resolveBackendFileUrl(rawEditAvatar);

      const resolvedEditPrimaryBranchId =
        emp.branchId?._id ||
        emp.branchId ||
        emp.primaryBranchId?._id ||
        emp.primaryBranchId ||
        onbRecord?.branchId?._id ||
        onbRecord?.branchId ||
        creatorBranchId ||
        null;

      const rawEditDeptObj =
        (emp.departmentId && typeof emp.departmentId === "object" ? emp.departmentId : null) ||
        (onbRecord?.departmentId && typeof onbRecord.departmentId === "object" ? onbRecord.departmentId : null);
      const rawEditDeptId = rawEditDeptObj?._id || emp.departmentId || profile?.departmentId || onbRecord?.departmentId || "";
      const deptCatalogMatch = (orgDepartments || []).find((d) => String(d._id) === String(rawEditDeptId));
      const deptKnownBranchId =
        rawEditDeptObj?.branchId?._id ||
        rawEditDeptObj?.branchId ||
        deptCatalogMatch?.branchId?._id ||
        deptCatalogMatch?.branchId ||
        null;
      const isCrossBranchDept = Boolean(
        resolvedEditPrimaryBranchId &&
          deptKnownBranchId &&
          String(deptKnownBranchId) !== String(resolvedEditPrimaryBranchId)
      );

      const safeEditDeptId = isCrossBranchDept ? "" : rawEditDeptId;
      const safeEditDeptName = isCrossBranchDept
        ? ""
        : (profile?.personal?.department || emp.department || profile?.department || onbRecord?.department || "");

      const rawEditDesigObj =
        (emp.designationId && typeof emp.designationId === "object" ? emp.designationId : null) ||
        (onbRecord?.designationId && typeof onbRecord.designationId === "object" ? onbRecord.designationId : null);
      const rawEditDesigId = rawEditDesigObj?._id || emp.designationId || profile?.designationId || onbRecord?.designationId || "";
      const desigCatalogMatch = (orgDesignations || []).find((des) => String(des._id) === String(rawEditDesigId));
      const desigKnownBranchId =
        rawEditDesigObj?.branchId?._id ||
        rawEditDesigObj?.branchId ||
        desigCatalogMatch?.branchId?._id ||
        desigCatalogMatch?.branchId ||
        null;
      const isCrossBranchDesig = Boolean(
        isCrossBranchDept ||
          (resolvedEditPrimaryBranchId &&
            desigKnownBranchId &&
            String(desigKnownBranchId) !== String(resolvedEditPrimaryBranchId))
      );

      const safeEditDesigId = isCrossBranchDesig ? "" : rawEditDesigId;
      const safeEditDesigName = isCrossBranchDesig
        ? ""
        : (profile?.personal?.designation || emp.designation || profile?.designation || onbRecord?.designation || "");

      const safeMappedProf = mappedProf.map((p, pIdx) =>
        pIdx === 0
          ? {
              ...p,
              departmentId: safeEditDeptId || null,
              department: safeEditDeptName,
              designationId: safeEditDesigId || null,
              designation: safeEditDesigName,
            }
          : p
      );

      const mappedForm = {
        ...INITIAL_ONBOARDING_FORM_DATA,
        firstName: profile?.personal?.firstName || emp.firstName || profile?.firstName || onbRecord?.firstName || "",
        middleName: profile?.personal?.middleName || emp.middleName || profile?.middleName || onbRecord?.middleName || "",
        lastName: profile?.personal?.lastName || emp.lastName || profile?.lastName || onbRecord?.lastName || "",
        email: profile?.personal?.email || emp.email || profile?.email || onbRecord?.email || "",
        dob: (profile?.personal?.dob || emp.dob || profile?.dob || onbRecord?.dob)
          ? new Date(profile?.personal?.dob || emp.dob || profile?.dob || onbRecord?.dob).toISOString().split("T")[0]
          : "",
        gender: profile?.personal?.gender || emp.gender || profile?.gender || onbRecord?.gender || "",
        marriageStatus: profile?.personal?.marriageStatus || emp.marriageStatus || profile?.marriageStatus || onbRecord?.marriageStatus || "",
        mobileNo: parsedPhone?.nationalNumber || rawMobile,
        countryCode: parsedPhone?.country?.dialCode || "+91",
        countryIso2: parsedPhone?.country?.iso2 || "IN",
        bloodGroup: profile?.personal?.bloodGroup || emp.bloodGroup || profile?.bloodGroup || onbRecord?.bloodGroup || "",
        branchId: resolvedEditPrimaryBranchId,
        primaryBranchId: resolvedEditPrimaryBranchId,
        branchIds: Array.isArray(emp.assignedBranchIds) && emp.assignedBranchIds.length > 0
          ? emp.assignedBranchIds.map((b) => b?._id || b).filter(Boolean)
          : (emp.branchId?._id || emp.branchId || onbRecord?.branchId)
          ? [emp.branchId?._id || emp.branchId || onbRecord?.branchId]
          : [],
        departmentId: safeEditDeptId,
        designationId: safeEditDesigId,
        department: safeEditDeptName,
        designation: safeEditDesigName,
        joiningDate: candidateJoiningDate ? new Date(candidateJoiningDate).toISOString().split("T")[0] : "",
        probationMonths: emp.probationMonths ?? "",
        employmentType: emp.employmentType || profile?.employmentType || onbRecord?.employmentType || "FULL_TIME",
        compensationType: isCandidateUnpaid ? "UNPAID" : (candidateComp.compensationType || profile?.compensationType || emp.compensationType || "SALARY"),
        compensationAmount: isCandidateUnpaid ? "" : (candidateComp.annualCtc || candidateComp.stipendAmount || candidateComp.contractRate || profile?.compensationAmount || emp.compensationAmount || ""),
        roleId: emp.roleId?._id || emp.roleId || emp.role?._id || profile?.roleId || onbRecord?.roleId || "",
        reportingManager: candidateManagerId || "",
        employeeCode: emp.employeeCode || profile?.employeeCode || onbRecord?.employeeCode || "",
        hasLoginAccess: emp.hasLoginAccess !== undefined ? emp.hasLoginAccess : true,
        attendanceMode: emp.attendanceMode || onbRecord?.attendanceMode || "INHERIT",
        workMode: (() => {
          const raw = String(emp.workMode || onbRecord?.workMode || "OFFICE").toUpperCase();
          return raw === "FIELD" || raw === "FIELD_GPS" ? raw : "OFFICE";
        })(),
        shiftId:
          profile?.companyRole?.shiftId?._id ||
          profile?.companyRole?.shiftId ||
          emp.shiftId?._id ||
          emp.shiftId ||
          onbRecord?.shiftId?._id ||
          onbRecord?.shiftId ||
          "",
        workCalendarId:
          profile?.companyRole?.workCalendarId?._id ||
          profile?.companyRole?.workCalendarId ||
          emp.workCalendarId?._id ||
          emp.workCalendarId ||
          onbRecord?.workCalendarId?._id ||
          onbRecord?.workCalendarId ||
          "",
        holidayCalendarId:
          profile?.companyRole?.holidayCalendarId?._id ||
          profile?.companyRole?.holidayCalendarId ||
          emp.holidayCalendarId?._id ||
          emp.holidayCalendarId ||
          onbRecord?.holidayCalendarId?._id ||
          onbRecord?.holidayCalendarId ||
          "",
        skills: Array.isArray(emp.skills) ? emp.skills : [],
        isFresher: Boolean(profile?.isFresher || emp.isFresher || onbRecord?.isFresher),
        isUnpaid: isCandidateUnpaid,
        profilePicFile: null,
        profilePicPreview: resolvedEditAvatar,
        profilePicUrl: resolvedEditAvatar,
        existingDocuments: docsList,
        customProofFiles: {},

        // Compensation
        compensation: {
          ...INITIAL_ONBOARDING_FORM_DATA.compensation,
          ...candidateComp,
          compensationType: isCandidateUnpaid ? "UNPAID" : (candidateComp.compensationType || "SALARY"),
          annualCtc: isCandidateUnpaid ? "" : (candidateComp.annualCtc || profile?.compensationAmount || emp.salary || ""),
          monthlyGross: candidateComp.monthlyGross || "",
          basicSalary: candidateComp.basicSalary || "",
          hra: candidateComp.hra || "",
          netTakeHome: candidateComp.netTakeHome || "",
          effectiveDate: candidateComp.effectiveDate
            ? new Date(candidateComp.effectiveDate).toISOString().split("T")[0]
            : (candidateJoiningDate ? new Date(candidateJoiningDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]),
          isUnpaid: isCandidateUnpaid,
        },

        // Professional
        professional: safeMappedProf,

        // Education Qualifications (All Sections)
        sslcSchoolName: dbEdu?.sslcSchoolName || "",
        sslcBoard: dbEdu?.sslcBoard || "",
        sslcYearOfPassing: dbEdu?.sslcYearOfPassing ? String(dbEdu.sslcYearOfPassing) : "",
        sslcPercentage: dbEdu?.sslcPercentage ? String(dbEdu.sslcPercentage).replace(/[^0-9.]/g, "") : "",
        sslcDocumentUrl: dbEdu?.sslcDocumentUrl || dbEdu?.sslcDocument || "",
        sslcDocumentName: dbEdu?.sslcDocumentName || (dbEdu?.sslcDocumentUrl ? "SSLC Certificate" : ""),

        hscSchoolName: dbEdu?.hscSchoolName || "",
        hscBoard: dbEdu?.hscBoard || "",
        hscYearOfPassing: dbEdu?.hscYearOfPassing ? String(dbEdu.hscYearOfPassing) : "",
        hscPercentage: dbEdu?.hscPercentage ? String(dbEdu.hscPercentage).replace(/[^0-9.]/g, "") : "",
        hscDocumentUrl: dbEdu?.hscDocumentUrl || dbEdu?.hscDocument || "",
        hscDocumentName: dbEdu?.hscDocumentName || (dbEdu?.hscDocumentUrl ? "HSC Certificate" : ""),

        itiinstituteName: dbEdu?.itiinstituteName || "",
        iticourse: dbEdu?.iticourse || "",
        itiduration: dbEdu?.itiduration || "",
        itiyearOfPassing: dbEdu?.itiyearOfPassing ? String(dbEdu.itiyearOfPassing) : "",
        itipercentage: dbEdu?.itipercentage ? String(dbEdu.itipercentage).replace(/[^0-9.]/g, "") : "",
        itiDocumentUrl: dbEdu?.itiDocumentUrl || dbEdu?.itiDocument || "",
        itiDocumentName: dbEdu?.itiDocumentName || (dbEdu?.itiDocumentUrl ? "ITI Certificate" : ""),

        diplomainstitution: dbEdu?.diplomainstitution || "",
        diplomacourse: dbEdu?.diplomacourse || "",
        diplomaduration: dbEdu?.diplomaduration || "",
        diplomayearOfPassing: dbEdu?.diplomayearOfPassing ? String(dbEdu.diplomayearOfPassing) : "",
        diplomapercentage: dbEdu?.diplomapercentage ? String(dbEdu.diplomapercentage).replace(/[^0-9.]/g, "") : "",
        diplomaDocumentUrl: dbEdu?.diplomaDocumentUrl || dbEdu?.diplomaDocument || "",
        diplomaDocumentName: dbEdu?.diplomaDocumentName || (dbEdu?.diplomaDocumentUrl ? "Diploma Certificate" : ""),

        ugInstituteName: dbEdu?.ugInstituteName || dbEdu?.ugUniversityName || "",
        ugUniversityName: dbEdu?.ugUniversityName || dbEdu?.ugInstituteName || "",
        ugDegree: dbEdu?.ugDegree || "",
        ugDepartmentCourse: dbEdu?.ugDepartmentCourse || "",
        ugYearOfPassing: dbEdu?.ugYearOfPassing ? String(dbEdu.ugYearOfPassing) : "",
        ugCgpa: dbEdu?.ugCgpa ? String(dbEdu.ugCgpa) : (dbEdu?.ugPercentage ? String(dbEdu.ugPercentage) : ""),
        ugDocumentUrl: dbEdu?.ugDocumentUrl || dbEdu?.ugDocument || "",
        ugDocumentName: dbEdu?.ugDocumentName || (dbEdu?.ugDocumentUrl ? "UG Certificate" : ""),

        pgInstituteName: dbEdu?.pgInstituteName || dbEdu?.pgUniversityName || "",
        pgUniversityName: dbEdu?.pgUniversityName || dbEdu?.pgInstituteName || "",
        pgDegree: dbEdu?.pgDegree || "",
        pgDepartmentCourse: dbEdu?.pgDepartmentCourse || "",
        pgYearOfPassing: dbEdu?.pgYearOfPassing ? String(dbEdu.pgYearOfPassing) : "",
        pgCgpa: dbEdu?.pgCgpa ? String(dbEdu.pgCgpa) : "",
        pgDocumentUrl: dbEdu?.pgDocumentUrl || dbEdu?.pgDocument || "",
        pgDocumentName: dbEdu?.pgDocumentName || (dbEdu?.pgDocumentUrl ? "PG Certificate" : ""),

        phdInstituteName: dbEdu?.phdInstituteName || dbEdu?.phdUniversityName || "",
        phdUniversityName: dbEdu?.phdUniversityName || dbEdu?.phdInstituteName || "",
        phdResearchArea: dbEdu?.phdResearchArea || "",
        phdYearOfPassing: dbEdu?.phdYearOfPassing ? String(dbEdu.phdYearOfPassing) : "",
        phdDocumentUrl: dbEdu?.phdDocumentUrl || dbEdu?.phdDocument || "",
        phdDocumentName: dbEdu?.phdDocumentName || (dbEdu?.phdDocumentUrl ? "PhD Certificate" : ""),

        // Experience
        experience: mappedExp,

        // Addresses
        addresses: mappedAddrs,

        // Bank & Statutory
        bankName: bank.bankName || "",
        accountNo: bank.accountNumber || bank.accountNo || "",
        ifsc: bank.ifsc || bank.ifscCode || "",
        branchName: bank.branchName || "",
        panNo: statutory.panNo || "",
        aadhaarNo: statutory.aadhaarNo || "",
        passportNo: statutory.passportNo || "",
        uanNo: statutory.uanNo || statutory.pfUan || "",
        pfNo: statutory.pfNo || "",
        esiNo: statutory.esiNo || "",
        piiMasked: Boolean(
          onbRecord?.piiMasked ||
          profile?.bankStatutory?.piiMasked ||
          emp?.piiMasked
        ),
        passbookUrl: bank.passbookDoc || bank.passbookUrl || "",

        // Family Contacts
        familyContacts: mappedFamily,
      };

      // Fallback education from array if dbEdu was missing
      if (!dbEdu && Array.isArray(profile?.education) && profile.education.length > 0) {
        const eduArr = profile.education;
        const sslcItem = eduArr.find((e) => (e.degree || "").toLowerCase().includes("sslc") || (e.degree || "").toLowerCase().includes("10th"));
        if (sslcItem) {
          mappedForm.sslcSchoolName = sslcItem.university || "";
          mappedForm.sslcBoard = sslcItem.stream || "";
          mappedForm.sslcYearOfPassing = sslcItem.yearOfPassing ? String(sslcItem.yearOfPassing) : "";
          mappedForm.sslcPercentage = sslcItem.percentage ? String(sslcItem.percentage).replace(/[^0-9.]/g, "") : "";
          mappedForm.sslcDocumentUrl = sslcItem.certificateUrl || "";
        }
        const hscItem = eduArr.find((e) => (e.degree || "").toLowerCase().includes("hsc") || (e.degree || "").toLowerCase().includes("12th"));
        if (hscItem) {
          mappedForm.hscSchoolName = hscItem.university || "";
          mappedForm.hscBoard = hscItem.stream || "";
          mappedForm.hscYearOfPassing = hscItem.yearOfPassing ? String(hscItem.yearOfPassing) : "";
          mappedForm.hscPercentage = hscItem.percentage ? String(hscItem.percentage).replace(/[^0-9.]/g, "") : "";
          mappedForm.hscDocumentUrl = hscItem.certificateUrl || "";
        }
        const ugItem = eduArr.find((e) => {
          const d = (e.degree || "").toLowerCase();
          return !d.includes("sslc") && !d.includes("10th") && !d.includes("hsc") && !d.includes("12th") && !d.includes("pg") && !d.includes("master") && !d.includes("phd") && !d.includes("iti") && !d.includes("diploma");
        });
        if (ugItem) {
          mappedForm.ugInstituteName = ugItem.university || "";
          mappedForm.ugDegree = ugItem.degree || "";
          mappedForm.ugDepartmentCourse = ugItem.stream || "";
          mappedForm.ugYearOfPassing = ugItem.yearOfPassing ? String(ugItem.yearOfPassing) : "";
          mappedForm.ugCgpa = ugItem.percentage ? String(ugItem.percentage).replace(/[^0-9.]/g, "") : "";
          mappedForm.ugDocumentUrl = ugItem.certificateUrl || "";
        }
        const pgItem = eduArr.find((e) => (e.degree || "").toLowerCase().includes("pg") || (e.degree || "").toLowerCase().includes("master"));
        if (pgItem) {
          mappedForm.pgInstituteName = pgItem.university || "";
          mappedForm.pgDegree = pgItem.degree || "";
          mappedForm.pgDepartmentCourse = pgItem.stream || "";
          mappedForm.pgYearOfPassing = pgItem.yearOfPassing ? String(pgItem.yearOfPassing) : "";
          mappedForm.pgCgpa = pgItem.percentage ? String(pgItem.percentage).replace(/[^0-9.]/g, "") : "";
          mappedForm.pgDocumentUrl = pgItem.certificateUrl || "";
        }
      }

      setExpandedEduSections({
        iti: Boolean(mappedForm.itiinstituteName || mappedForm.iticourse),
        diploma: Boolean(mappedForm.diplomainstitution || mappedForm.diplomacourse),
        pg: Boolean(mappedForm.pgInstituteName || mappedForm.pgDegree),
        phd: Boolean(mappedForm.phdInstituteName || mappedForm.phdResearchArea),
      });

      const resolvedEditId = onbRecord?._id || candidateUserId || onboardingId;
      initialEditSnapshotRef.current = buildOnboardingDirtySnapshot(mappedForm);
      originalManagerIdRef.current = candidateManagerId || "";
      setManagerTouched(false);
      setFormData(mappedForm);
      setEditingOnboardingId(resolvedEditId);
      setEditingCandidateUser(emp);
      const candInitialEmail = (mappedForm.email || "").toLowerCase().trim();
      const candInitialMobile = (mappedForm.mobileNo || "").replace(/\D/g, "").slice(-10);
      setInitialCandidateIdentity({
        email: candInitialEmail,
        mobileNo: candInitialMobile,
      });
      try {
        sessionStorage.setItem(
          "hrms_onboarding_initialIdentity",
          JSON.stringify({ email: candInitialEmail, mobileNo: candInitialMobile })
        );
      } catch (e) { }
      setBranchDeptMismatchWarning("");
      setFormErrors({});
      setAttemptedSections({});
      setErrorMsg("");
      setActiveFormTab(targetTabId);
      setViewTab("onboard");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("handleStartEditOnboarding failed:", err);
      setLoadingEditForm(false);
      setErrorMsg("Failed to open candidate onboarding for editing.");
    }
  };

  useEffect(() => {
    if (queryEditId && handledEditIdRef.current !== queryEditId) {
      handledEditIdRef.current = queryEditId;
      handleStartEditOnboarding(queryEditId, null, resolveValidOnboardingTab(queryTab));
    } else if (!queryEditId) {
      handledEditIdRef.current = "";
    }
    if (!queryEditId && queryStart === "1" && !handledStartRef.current) {
      handledStartRef.current = true;
      handleInitiateNewOnboarding();
    } else if (queryStart !== "1") {
      handledStartRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryEditId, queryTab, queryStart]);

  // ── Helper: Add / Remove rows for multi-entry sections in Initiate Form ──
  const addProfessionalRow = () => {
    setFormData((prev) => ({
      ...prev,
      professional: [
        ...prev.professional,
        {
          companyName: "",
          companyWebsite: "",
          department: "",
          designation: "",
          role: "",
          salary: "",
          employmentType: prev.employmentType || "",
          compensationType: prev.compensationType || "SALARY",
          compensationAmount: "",
          isUnpaid: Boolean(prev.compensationType === "UNPAID" || prev.isUnpaid),
          joiningDate: "",
          reportedTo: "",
          noticePeriod: "",
          expectedLastWorkingDate: "",
          employmentStatus: "",
          isFresher: Boolean(prev.isFresher),
          location: "",
          isCurrent: false,
          docType: "",
          docFile: null,
          docName: "",
        },
      ],
    }));
  };
  const removeProfessionalRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      professional: prev.professional.filter((_, i) => i !== index),
    }));
  };

  const addExperienceRow = () => {
    setFormData((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        {
          companyName: "",
          prevCompany: "",
          designation: "",
          experience: "",
          experienceYears: "",
          description: "",
          roleDescription: "",
          salary: "",
          startDate: "",
          endDate: "",
          isCurrentJob: false,
          noticePeriod: "",
          expectedLastWorkingDate: "",
          employmentStatus: "RELIEVED",
          docType: "EXPERIENCE_LETTER",
          experienceDocFile: null,
          experienceDocName: "",
        },
      ],
    }));
  };
  const removeExperienceRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index),
    }));
  };

  const addAddressRow = () => {
    setFormData((prev) => ({
      ...prev,
      addresses: [
        ...prev.addresses,
        { addressType: "Current", addressLine1: "", addressLine2: "", city: "", state: "", country: "India", pincode: "" },
      ],
    }));
  };
  const removeAddressRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      addresses: prev.addresses.filter((_, i) => i !== index),
    }));
  };

  const addFamilyContactRow = () => {
    setFormData((prev) => ({
      ...prev,
      familyContacts: [
        ...prev.familyContacts,
        { name: "", relationship: "Mother", phone: "", email: "", occupation: "" },
      ],
    }));
  };
  const removeFamilyContactRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      familyContacts: prev.familyContacts.filter((_, i) => i !== index),
    }));
  };

  // ── Profile Photo Selection Handler ──
  const handleProfilePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg("Profile photo must be smaller than 5MB");
        return;
      }
      const prevUrl = formData.profilePicPreview;
      if (prevUrl && typeof prevUrl === "string" && prevUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(prevUrl);
        } catch (err) { }
      }
      const previewUrl = URL.createObjectURL(file);
      setFormData((prev) => ({
        ...prev,
        profilePicFile: file,
        profilePicPreview: previewUrl,
      }));
    }
  };

  const handleRemoveProfilePhoto = () => {
    const prevUrl = formData.profilePicPreview;
    if (prevUrl && typeof prevUrl === "string" && prevUrl.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(prevUrl);
      } catch (err) { }
    }
    setFormData((prev) => ({
      ...prev,
      profilePicFile: null,
      profilePicPreview: null,
    }));
  };

  // ── Mobile Number Input Handler (Country Aware) ──
  const handleMobileChange = (e) => {
    const isIndia = (formData.countryIso2 === "IN" || (!formData.countryIso2 && (formData.countryCode === "+91" || !formData.countryCode)));
    const maxLen = isIndia ? 10 : 15;
    const digits = e.target.value.replace(/\D/g, "").slice(0, maxLen);
    setFormData((prev) => ({ ...prev, mobileNo: digits }));
    if (formErrors.mobileNo && ((isIndia && digits.length === 10) || (!isIndia && digits.length >= 6))) {
      setFormErrors((prev) => ({ ...prev, mobileNo: "" }));
    }
  };

  // ── Shared follow-up step collector for honest partial-save reporting ──
  const runFollowUpSteps = async (steps = [], { parallel = false } = {}) => {
    const validSteps = steps.filter((item) => item && typeof item.run === "function");
    const failed = [];
    if (validSteps.length === 0) return { failed };

    if (parallel) {
      const settled = await Promise.allSettled(validSteps.map((item) => item.run()));
      settled.forEach((result, idx) => {
        if (result.status === "rejected") {
          failed.push({
            step: validSteps[idx].label,
            message: result.reason?.message || "Save failed",
          });
        }
      });
      return { failed };
    }

    for (const item of validSteps) {
      try {
        await item.run();
      } catch (err) {
        failed.push({
          step: item.label,
          message: err?.message || "Save failed",
        });
      }
    }
    return { failed };
  };

  const formatFollowUpWarning = (prefix, failed = []) => {
    const details = failed
      .map((f) => `${f.step} (${f.message || "Failed"})`)
      .join("; ");
    return `${prefix}, but ${failed.length} ${failed.length === 1 ? "item" : "items"} failed: ${details}. Please retry these.`;
  };

  // ── Handle Initial Onboarding Form Submit ──
  const handleOnboardSubmit = async (e, { saveAsDraft = false } = {}) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setWarningMsg("");

    if (saveAsDraft) {
      const personalCheck = validateSection("personal");
      if (!personalCheck.isValid) {
        setAttemptedSections((prev) => ({ ...prev, personal: true }));
        setFormErrors(personalCheck.errors);
        setActiveFormTab("personal");
        setErrorMsg('Please complete the required fields in "Personal Information" before saving a draft.');
        return;
      }
      const professionalCheck = validateSection("professional");
      if (!professionalCheck.isValid) {
        setAttemptedSections((prev) => ({ ...prev, professional: true }));
        setFormErrors(professionalCheck.errors);
        setActiveFormTab("professional");
        setErrorMsg('Please complete the required fields in "Company & Role" (such as Role, Employment Type, and Joining Date) to save this candidate draft.');
        toast.warning("Company & Role required", "Complete Role, Employment Type, and Joining Date to save this draft.");
        return;
      }
      for (const tab of formTabs) {
        if (tab.id === "review" || tab.id === "personal" || tab.id === "professional") continue;
        if (!hasSectionDataMap[tab.id]) continue;
        const { isValid, errors } = validateSection(tab.id);
        if (!isValid) {
          setAttemptedSections((prev) => ({ ...prev, [tab.id]: true }));
          setFormErrors(errors);
          setActiveFormTab(tab.id);
          setErrorMsg(`Please fix the validation errors in "${tab.label}" before saving the draft.`);
          return;
        }
      }
    } else {
      // Validate all required form sections before final onboarding submission
      for (const tab of formTabs) {
        if (tab.id === "review") continue;
        const { isValid, errors } = validateSection(tab.id);
        if (!isValid) {
          setAttemptedSections((prev) => ({ ...prev, [tab.id]: true }));
          setFormErrors(errors);
          setActiveFormTab(tab.id);
          setErrorMsg(`Please complete all required fields in the "${tab.label}" section before submitting.`);
          return;
        }
      }
    }
    setFormErrors({});

    // ── EDIT MODE SUBMIT: Update Existing Candidate Onboarding ──
    if (editingOnboardingId) {
      setSubmittingForm(true);
      try {
        const candidateUserId = editingCandidateUser?._id || selectedOnboarding?.employeeId?._id || selectedOnboarding?.userId;
        const candEmpType = formData.employmentType || formData.professional?.[0]?.employmentType || "FULL_TIME";
        const candCompType = formData.compensationType || formData.professional?.[0]?.compensationType || "SALARY";
        const isCandUnpaid = candCompType === "UNPAID" || formData.isUnpaid || formData.professional?.some((p) => p.compensationType === "UNPAID");
        const candCompAmount = isCandUnpaid ? "" : (formData.compensationAmount || formData.compensation?.annualCtc || formData.professional?.[0]?.compensationAmount || formData.professional?.[0]?.salary || "");

        const normalizedProf = (formData.professional || []).map((p, idx) => ({
          ...p,
          reportedTo: idx === 0 ? (formData.reportingManager ?? "") : (p.reportedTo || ""),
          employmentType: p.employmentType || candEmpType,
          compensationType: p.compensationType || candCompType,
          compensationAmount: (p.compensationType === "UNPAID" || isCandUnpaid) ? "" : (p.compensationAmount || p.salary || candCompAmount),
          salary: (p.compensationType === "UNPAID" || isCandUnpaid) ? "UNPAID" : (p.compensationAmount || p.salary || candCompAmount),
          isUnpaid: Boolean(p.compensationType === "UNPAID" || isCandUnpaid),
        }));

        const normalizedExpEdit = formData.isFresher
          ? []
          : (formData.experience || [])
              .filter((ex) => ex.prevCompany || ex.companyName || ex.designation)
              .map((ex) => ({
                ...ex,
                prevCompany: ex.prevCompany || ex.companyName || "",
                companyName: ex.companyName || ex.prevCompany || "",
                experienceYears: ex.experienceYears || ex.experience || "",
                roleDescription: ex.roleDescription || ex.description || "",
              }));

        const editEducationList = [];
        if (formData.sslcSchoolName || formData.sslcBoard || formData.sslcYearOfPassing || formData.sslcPercentage) {
          editEducationList.push({ degree: "SSLC / 10th", stream: formData.sslcBoard || "", university: formData.sslcSchoolName || "", percentage: formData.sslcPercentage || "", yearOfPassing: formData.sslcYearOfPassing || "" });
        }
        if (formData.hscSchoolName || formData.hscBoard || formData.hscYearOfPassing || formData.hscPercentage) {
          editEducationList.push({ degree: "HSC / 12th", stream: formData.hscBoard || "", university: formData.hscSchoolName || "", percentage: formData.hscPercentage || "", yearOfPassing: formData.hscYearOfPassing || "" });
        }
        if (formData.itiinstituteName || formData.iticourse || formData.itiyearOfPassing || formData.itipercentage) {
          editEducationList.push({ degree: "ITI", stream: formData.iticourse || "", university: formData.itiinstituteName || "", percentage: formData.itipercentage || "", yearOfPassing: formData.itiyearOfPassing || "" });
        }
        if (formData.diplomainstitution || formData.diplomacourse || formData.diplomayearOfPassing || formData.diplomapercentage) {
          editEducationList.push({ degree: "Diploma", stream: formData.diplomacourse || "", university: formData.diplomainstitution || "", percentage: formData.diplomapercentage || "", yearOfPassing: formData.diplomayearOfPassing || "" });
        }
        if (formData.ugInstituteName || formData.ugUniversityName || formData.ugDegree || formData.ugDepartmentCourse || formData.ugYearOfPassing || formData.ugCgpa) {
          editEducationList.push({ degree: formData.ugDegree || "UG / Bachelor's", stream: formData.ugDepartmentCourse || "", university: formData.ugInstituteName || formData.ugUniversityName || "", percentage: formData.ugCgpa || "", yearOfPassing: formData.ugYearOfPassing || "" });
        }
        if (formData.pgInstituteName || formData.pgUniversityName || formData.pgDegree || formData.pgDepartmentCourse || formData.pgYearOfPassing || formData.pgCgpa) {
          editEducationList.push({ degree: formData.pgDegree || "PG / Master's", stream: formData.pgDepartmentCourse || "", university: formData.pgInstituteName || formData.pgUniversityName || "", percentage: formData.pgCgpa || "", yearOfPassing: formData.pgYearOfPassing || "" });
        }
        if (formData.phdInstituteName || formData.phdUniversityName || formData.phdResearchArea || formData.phdYearOfPassing) {
          editEducationList.push({ degree: "PhD / Doctorate", stream: formData.phdResearchArea || "", university: formData.phdInstituteName || formData.phdUniversityName || "", percentage: "", yearOfPassing: formData.phdYearOfPassing || "" });
        }

        const editIfscValue = (formData.ifsc || "").trim().toUpperCase();
        const editBankName = (formData.bankName || "").trim() || deriveBankNameFromIfsc(editIfscValue) || (editIfscValue ? `${editIfscValue.slice(0, 4)} Bank` : "Primary Bank");
        const editAccountHolder = `${formData.firstName || ""} ${formData.lastName || ""}`.trim();
        const editBranchId = effectiveBranchId || null;

        // P4-1c: only send the manager when it actually changed from what the
        // server loaded. Clearing a previously-set manager sends an explicit
        // clear flag; an untouched field is omitted entirely.
        const currentManagerId = formData.reportingManager || "";
        const editManagerPayload =
          currentManagerId === (originalManagerIdRef.current || "")
            ? {}
            : currentManagerId
              ? { reportingManager: currentManagerId }
              : { reportingManager: "", clearReportingManager: true };

        // 1. Unified Update via PUT /api/onboarding/:id across all 9 steps (never duplicates User)
        const updatedRecord = await updateOnboarding(editingOnboardingId, {
          firstName: formData.firstName,
          middleName: formData.middleName,
          lastName: formData.lastName,
          email: formData.email,
          mobileNo: formData.mobileNo,
          dob: formData.dob,
          gender: formData.gender,
          marriageStatus: formData.marriageStatus,
          bloodGroup: formData.bloodGroup,
          department: formData.department,
          departmentId: formData.departmentId || null,
          designation: formData.designation,
          designationId: formData.designationId || null,
          joiningDate: formData.joiningDate,
          ...editManagerPayload,
          employmentType: candEmpType,
          compensationType: candCompType,
          compensationAmount: candCompAmount,
          isUnpaid: isCandUnpaid,
          salary: isCandUnpaid ? "UNPAID" : candCompAmount,
          compensation: formData.compensation || {},
          noticePeriodDays: formData.noticePeriodDays,
          probationMonths: resolveProbationMonths(formData),
          roleId: formData.roleId || undefined,
          accessLevel: editBranchId ? "BRANCH" : (isOwnerUser ? (formData.accessLevel || "ORGANIZATION") : "BRANCH"),
          primaryBranchId: editBranchId,
          branchId: editBranchId,
          branchIds: editBranchId ? [editBranchId] : [],
          attendanceMode: formData.attendanceMode || "INHERIT",
          workMode: formData.workMode || "OFFICE",
          shiftId: formData.shiftId || null,
          workCalendarId: formData.workCalendarId || null,
          holidayCalendarId: formData.holidayCalendarId || null,
          isFresher: Boolean(formData.isFresher),
          professional: normalizedProf,
          currentCompany: normalizedProf[0] || {},
          education: editEducationList.length > 0 ? editEducationList : (formData.education || []),
          educationDetails: editEducationList.length > 0 ? editEducationList : (formData.education || []),
          experience: normalizedExpEdit,
          experienceDetails: normalizedExpEdit,
          addresses: formData.addresses || [],
          address: formData.addresses || [],
          replaceAddresses: true,
          emergencyContact: formData.familyContacts?.[0] || {},
          familyContacts: formData.familyContacts || [],
          family: formData.familyContacts || [],
          replaceFamilyMembers: true,
          ...(!formData.piiMasked
            ? {
                bankDetails: isCandUnpaid
                  ? {}
                  : {
                      bankName: editBankName,
                      accountHolderName: editAccountHolder,
                      accountNumber: (formData.accountNo || "").trim(),
                      accountType: "SAVINGS",
                      ifsc: editIfscValue,
                      ifscCode: editIfscValue,
                      branchName: (formData.branchName || "").trim(),
                    },
                statutoryDetails: {
                  panNo: (formData.panNo || "").trim().toUpperCase(),
                  aadhaarNo: (formData.aadhaarNo || "").trim(),
                  uanNo: (formData.uanNo || "").trim(),
                  pfNo: (formData.pfNo || "").trim(),
                  esiNo: (formData.esiNo || "").trim(),
                },
              }
            : {}),
        });
        const savedResolvedOid = updatedRecord?.data?._id || updatedRecord?._id || editingOnboardingId;
        const resolvedCandidateUserId =
          candidateUserId || updatedRecord?.data?.employeeId?._id || updatedRecord?.data?.employeeId || updatedRecord?.employeeId?._id;

        const editFollowUpSteps = [];

        // 5. Sync Education qualifications via FormData (skip if no education field filled)
        if (resolvedCandidateUserId && hasAnyEducationInput(formData)) {
          const eduFormData = new FormData();
          eduFormData.append("userId", String(resolvedCandidateUserId));
          eduFormData.append("employeeId", String(resolvedCandidateUserId));
          eduFormData.append("highestQualification", formData.highestQualification || "UG");

          if (formData.sslcSchoolName) eduFormData.append("sslcSchoolName", formData.sslcSchoolName);
          if (formData.sslcBoard) eduFormData.append("sslcBoard", formData.sslcBoard);
          if (formData.sslcYearOfPassing) eduFormData.append("sslcYearOfPassing", String(formData.sslcYearOfPassing));
          if (formData.sslcPercentage) eduFormData.append("sslcPercentage", String(formData.sslcPercentage));
          if (formData.sslcDocumentFile instanceof File) eduFormData.append("sslcDocument", formData.sslcDocumentFile);

          if (formData.hscSchoolName) eduFormData.append("hscSchoolName", formData.hscSchoolName);
          if (formData.hscBoard) eduFormData.append("hscBoard", formData.hscBoard);
          if (formData.hscYearOfPassing) eduFormData.append("hscYearOfPassing", String(formData.hscYearOfPassing));
          if (formData.hscPercentage) eduFormData.append("hscPercentage", String(formData.hscPercentage));
          if (formData.hscDocumentFile instanceof File) eduFormData.append("hscDocument", formData.hscDocumentFile);

          if (formData.itiinstituteName) eduFormData.append("itiinstituteName", formData.itiinstituteName);
          if (formData.iticourse) eduFormData.append("iticourse", formData.iticourse);
          if (formData.itiyearOfPassing) eduFormData.append("itiyearOfPassing", String(formData.itiyearOfPassing));
          if (formData.itipercentage) eduFormData.append("itipercentage", String(formData.itipercentage));
          if (formData.itiDocumentFile instanceof File) eduFormData.append("itiDocument", formData.itiDocumentFile);

          if (formData.diplomainstitution) eduFormData.append("diplomainstitution", formData.diplomainstitution);
          if (formData.diplomacourse) eduFormData.append("diplomacourse", formData.diplomacourse);
          if (formData.diplomayearOfPassing) eduFormData.append("diplomayearOfPassing", String(formData.diplomayearOfPassing));
          if (formData.diplomapercentage) eduFormData.append("diplomapercentage", String(formData.diplomapercentage));
          if (formData.diplomaDocumentFile instanceof File) eduFormData.append("diplomaDocument", formData.diplomaDocumentFile);

          if (formData.ugInstituteName) eduFormData.append("ugInstituteName", formData.ugInstituteName);
          if (formData.ugUniversityName) eduFormData.append("ugUniversityName", formData.ugUniversityName);
          if (formData.ugDegree) eduFormData.append("ugDegree", formData.ugDegree);
          if (formData.ugDepartmentCourse) eduFormData.append("ugDepartmentCourse", formData.ugDepartmentCourse);
          if (formData.ugYearOfPassing) eduFormData.append("ugYearOfPassing", String(formData.ugYearOfPassing));
          if (formData.ugCgpa) eduFormData.append("ugCgpa", String(formData.ugCgpa));
          if (formData.ugDocumentFile instanceof File) eduFormData.append("ugDocument", formData.ugDocumentFile);

          if (formData.pgInstituteName) eduFormData.append("pgInstituteName", formData.pgInstituteName);
          if (formData.pgUniversityName) eduFormData.append("pgUniversityName", formData.pgUniversityName);
          if (formData.pgDegree) eduFormData.append("pgDegree", formData.pgDegree);
          if (formData.pgDepartmentCourse) eduFormData.append("pgDepartmentCourse", formData.pgDepartmentCourse);
          if (formData.pgYearOfPassing) eduFormData.append("pgYearOfPassing", String(formData.pgYearOfPassing));
          if (formData.pgCgpa) eduFormData.append("pgCgpa", String(formData.pgCgpa));
          if (formData.pgDocumentFile instanceof File) eduFormData.append("pgDocument", formData.pgDocumentFile);

          if (formData.phdInstituteName) eduFormData.append("phdInstituteName", formData.phdInstituteName);
          if (formData.phdUniversityName) eduFormData.append("phdUniversityName", formData.phdUniversityName);
          if (formData.phdResearchArea) eduFormData.append("phdResearchArea", formData.phdResearchArea);
          if (formData.phdYearOfPassing) eduFormData.append("phdYearOfPassing", String(formData.phdYearOfPassing));
          if (formData.phdDocumentFile instanceof File) eduFormData.append("phdDocument", formData.phdDocumentFile);

          editFollowUpSteps.push({
            label: "Education details & certificates",
            run: async () => {
              try {
                await updateEducation(resolvedCandidateUserId, eduFormData);
              } catch (eduErr) {
                if (eduErr?.status === 404) {
                  await createEducation(eduFormData);
                } else {
                  throw eduErr;
                }
              }
            },
          });
        }

        // 6. Sync Current Company & Professional records
        if (resolvedCandidateUserId && Array.isArray(formData.professional) && formData.professional.length > 0) {
          const primaryComp = formData.professional.find((p) => p.isCurrent) || formData.professional[0];
          if (primaryComp && (primaryComp.companyName || primaryComp.isFresher) && primaryComp.docFile instanceof File) {
            const compFormData = new FormData();
            compFormData.append("userId", String(resolvedCandidateUserId));
            compFormData.append("employeeId", String(resolvedCandidateUserId));
            compFormData.append("document", primaryComp.docFile);
            compFormData.append("documentType", primaryComp.docType || "OFFER_LETTER");
            compFormData.append("companyName", primaryComp.companyName || "");
            compFormData.append("companyWebsite", primaryComp.companyWebsite || "");
            compFormData.append("location", primaryComp.location || "");
            compFormData.append("department", primaryComp.department || formData.department || "");
            compFormData.append("designation", primaryComp.designation || formData.designation || "");
            compFormData.append("role", primaryComp.role || "");
            compFormData.append("salary", String(primaryComp.salary || ""));
            compFormData.append("joiningDate", primaryComp.joiningDate || formData.joiningDate || "");
            compFormData.append("reportedTo", formData.reportingManager ?? primaryComp.reportedTo ?? "");
            compFormData.append("noticePeriod", primaryComp.noticePeriod || "");
            compFormData.append("expectedLastWorkingDate", primaryComp.expectedLastWorkingDate || "");
            compFormData.append("employmentStatus", primaryComp.employmentStatus || "CURRENTLY_EMPLOYED");
            compFormData.append("isFresher", String(primaryComp.isFresher || false));

            const profDocLabel = (primaryComp.docType || "OFFER_LETTER").replace(/_/g, " ").toLowerCase();
            editFollowUpSteps.push({
              label: "Current company record",
              run: () => updateCurrentCompanyApi(String(resolvedCandidateUserId), compFormData),
            });
            editFollowUpSteps.push({
              label: `Professional ${profDocLabel} upload`,
              run: () =>
                uploadProfessionalDocument(
                  savedResolvedOid,
                  primaryComp.docFile,
                  primaryComp.companyName,
                  primaryComp.docType || "OFFER_LETTER"
                ),
            });
          }
        }

        // 7. Upload files if newly attached
        if (formData.passbookFile instanceof File) {
          editFollowUpSteps.push({
            label: "Bank passbook upload",
            run: () => uploadBankPassbook(savedResolvedOid, formData.passbookFile),
          });
        }
        if (formData.profilePicFile instanceof File) {
          editFollowUpSteps.push({
            label: "Profile photo upload",
            run: () => uploadCandidateProfilePic(savedResolvedOid, formData.profilePicFile),
          });
        }

        // Upload any newly selected custom required/optional proof files
        const editCustomProofEntries = Object.entries(formData.customProofFiles || {}).filter(
          ([, f]) => f instanceof File || f instanceof Blob
        );
        if (editCustomProofEntries.length > 0) {
          const allProofRules = orgPolicy?.documentRequirements || orgDocRequirements || [];
          editCustomProofEntries.forEach(([docTypeKey, proofFile]) => {
            const matchedRule = allProofRules.find(
              (r) => String(r?.documentType || "").toUpperCase().trim() === docTypeKey
            );
            const proofLabel = matchedRule?.title || docTypeKey;
            editFollowUpSteps.push({
              label: `${proofLabel} upload`,
              run: () =>
                uploadSystemDocument({
                  file: proofFile,
                  employeeId: resolvedCandidateUserId || savedResolvedOid,
                  entityId: savedResolvedOid,
                  module: "ONBOARDING",
                  entityType: "Onboarding",
                  documentType: docTypeKey,
                  title: proofLabel,
                }),
            });
          });
        }

        const { failed: editFailed } = await runFollowUpSteps(editFollowUpSteps);

        if (editFailed.length > 0) {
          setWarningMsg(formatFollowUpWarning("Main onboarding details were saved", editFailed));
          loadPipelineData({ force: true }).catch(() => null);
          loadMasterData({ forceDirectory: true }).catch(() => null);
          return;
        }

        const savedOid =
          (typeof savedResolvedOid === "string" ? savedResolvedOid : null) ||
          selectedOnboarding?._id ||
          selectedOnboarding?.id;
        setEditingOnboardingId(null);
        setEditingCandidateUser(null);
        setInitialCandidateIdentity({ email: "", mobileNo: "" });
        initialEditSnapshotRef.current = "";
        originalManagerIdRef.current = "";
        setManagerTouched(false);
        clearOnboardingSessionStorage();

        if (queryEditId) {
          navigate("/hr-onboarding", { replace: true });
        }
        setFormData(INITIAL_ONBOARDING_FORM_DATA);
        setActiveFormTab("personal");
        setViewTab("pipeline");
        if (saveAsDraft) {
          toast.success("Draft saved", `Draft saved for ${formData.firstName} ${formData.lastName}.`);
        } else {
          setSuccessMsg(`Candidate onboarding updated successfully for ${formData.firstName} ${formData.lastName}!`);
          if (savedOid) {
            handleOpenCandidateWorkspace(savedOid);
          }
        }

        // Background refresh pipeline & master records
        loadPipelineData({ force: true }).catch(() => null);
        loadMasterData({ forceDirectory: true }).catch(() => null);
      } catch (err) {
        if (!showDuplicateIdentityError(err)) {
          setErrorMsg(err.message || "Failed to update candidate onboarding");
        }
      } finally {
        setSubmittingForm(false);
      }
      return;
    }

    setSubmittingForm(true);
    try {
      const primaryFamily = formData.familyContacts[0] || {};
      const isFresher = Boolean(formData.isFresher || formData.professional?.some((p) => p.isFresher));

      // Aggregate all education qualifications
      const aggregatedEducation = [];
      if (formData.sslcSchoolName || formData.sslcBoard || formData.sslcYearOfPassing || formData.sslcPercentage) {
        aggregatedEducation.push({
          degree: "SSLC / 10th",
          stream: formData.sslcBoard || "",
          university: formData.sslcSchoolName || "",
          percentage: formData.sslcPercentage || "",
          yearOfPassing: formData.sslcYearOfPassing || "",
        });
      }
      if (formData.hscSchoolName || formData.hscBoard || formData.hscYearOfPassing || formData.hscPercentage) {
        aggregatedEducation.push({
          degree: "HSC / 12th",
          stream: formData.hscBoard || "",
          university: formData.hscSchoolName || "",
          percentage: formData.hscPercentage || "",
          yearOfPassing: formData.hscYearOfPassing || "",
        });
      }
      if (formData.itiinstituteName || formData.iticourse || formData.itiyearOfPassing || formData.itipercentage) {
        aggregatedEducation.push({
          degree: "ITI",
          stream: formData.iticourse || "",
          university: formData.itiinstituteName || "",
          percentage: formData.itipercentage || "",
          yearOfPassing: formData.itiyearOfPassing || "",
        });
      }
      if (formData.diplomainstitution || formData.diplomacourse || formData.diplomayearOfPassing || formData.diplomapercentage) {
        aggregatedEducation.push({
          degree: "Diploma",
          stream: formData.diplomacourse || "",
          university: formData.diplomainstitution || "",
          percentage: formData.diplomapercentage || "",
          yearOfPassing: formData.diplomayearOfPassing || "",
        });
      }
      if (formData.ugInstituteName || formData.ugUniversityName || formData.ugDegree || formData.ugDepartmentCourse || formData.ugYearOfPassing || formData.ugCgpa) {
        aggregatedEducation.push({
          degree: formData.ugDegree || "UG / Bachelor's",
          stream: formData.ugDepartmentCourse || "",
          university: formData.ugInstituteName || formData.ugUniversityName || "",
          percentage: formData.ugCgpa || "",
          yearOfPassing: formData.ugYearOfPassing || "",
        });
      }
      if (formData.pgInstituteName || formData.pgUniversityName || formData.pgDegree || formData.pgDepartmentCourse || formData.pgYearOfPassing || formData.pgCgpa) {
        aggregatedEducation.push({
          degree: formData.pgDegree || "PG / Master's",
          stream: formData.pgDepartmentCourse || "",
          university: formData.pgInstituteName || formData.pgUniversityName || "",
          percentage: formData.pgCgpa || "",
          yearOfPassing: formData.pgYearOfPassing || "",
        });
      }
      if (formData.phdInstituteName || formData.phdUniversityName || formData.phdResearchArea || formData.phdYearOfPassing) {
        aggregatedEducation.push({
          degree: "PhD / Doctorate",
          stream: formData.phdResearchArea || "",
          university: formData.phdInstituteName || formData.phdUniversityName || "",
          percentage: "",
          yearOfPassing: formData.phdYearOfPassing || "",
        });
      }
      if (aggregatedEducation.length === 0 && Array.isArray(formData.education)) {
        formData.education.forEach((ed) => {
          if (ed.degree || ed.stream || ed.university) {
            aggregatedEducation.push({
              degree: ed.degree || "",
              stream: ed.stream || "",
              university: ed.university || "",
              percentage: ed.percentage || "",
              yearOfPassing: ed.yearOfPassing || "",
            });
          }
        });
      }

      const candidateFirstName = formData.firstName.trim();
      const candidateLastName = formData.lastName.trim();
      const candidateEmail = formData.email.trim().toLowerCase();
      const candidateMobileNo = formData.mobileNo.trim();
      const candidateDob = formData.dob;
      const candidateDept = formData.department?.trim() || "";
      const candidateDeptId = formData.departmentId || null;
      const candidateDesig = formData.designation?.trim() || "";
      const candidateDesigId = formData.designationId || null;
      const candidateJoiningDate = formData.joiningDate || formData.professional?.[0]?.joiningDate;
      const candidateEmploymentType = formData.employmentType || formData.professional?.[0]?.employmentType;
      const candidateCompensationType = formData.compensationType || formData.professional?.[0]?.compensationType;
      const isUnpaidCandidate = candidateCompensationType === "UNPAID" || formData.isUnpaid || formData.professional?.some((p) => p.compensationType === "UNPAID" || p.isUnpaid);
      const compObj = formData.compensation || {};
      const hasCompAmountInput = Boolean(
        compObj.annualCtc ||
        compObj.monthlyGross ||
        compObj.basicSalary ||
        compObj.stipendAmount ||
        compObj.contractRate ||
        formData.compensationAmount ||
        formData.salary ||
        formData.professional?.[0]?.compensationAmount ||
        formData.professional?.[0]?.salary
      );
      const candidateCompensationAmount = isUnpaidCandidate ? "" : (formData.compensationAmount || formData.salary || formData.professional?.[0]?.compensationAmount || formData.professional?.[0]?.salary || "");

      const candidateGender = formData.gender || "";
      const candidateMarriageStatus = formData.marriageStatus || "";

      const selectedReportingManager = formData.reportingManager ?? "";
      // P4-1c: the branch head shown in the select is a visual default only.
      // Send the manager only when the user actually picked one. The key is
      // omitted while untouched so the server's own default applies; a field
      // the user deliberately cleared carries explicit clear intent instead.
      const createManagerPayload = selectedReportingManager
        ? { reportingManager: selectedReportingManager }
        : managerTouched
          ? { clearReportingManager: true }
          : {};
      const normalizedProfessional = formData.professional.map((p, idx) => ({
        companyName: p.companyName || "",
        companyWebsite: p.companyWebsite || p.website || "",
        department: candidateDept || p.department || "",
        departmentId: candidateDeptId || p.departmentId || null,
        designation: candidateDesig || p.designation || "",
        designationId: candidateDesigId || p.designationId || null,
        role: p.role || "",
        employmentType: p.employmentType || candidateEmploymentType,
        compensationType: p.compensationType || candidateCompensationType,
        compensationAmount: (p.compensationType === "UNPAID" || isUnpaidCandidate) ? "" : (p.compensationAmount || p.salary || candidateCompensationAmount),
        salary: (p.compensationType === "UNPAID" || isUnpaidCandidate) ? "UNPAID" : (p.compensationAmount || p.salary || candidateCompensationAmount),
        isUnpaid: Boolean(p.compensationType === "UNPAID" || isUnpaidCandidate),
        joiningDate: p.joiningDate || "",
        reportedTo: idx === 0 ? selectedReportingManager : (p.reportedTo || ""),
        noticePeriod: p.noticePeriod || "",
        expectedLastWorkingDate: p.expectedLastWorkingDate || null,
        employmentStatus: p.employmentStatus || "CURRENTLY_EMPLOYED",
        isFresher: Boolean(p.isFresher || isFresher),
        isCurrent: true,
        location: p.location || "",
        docType: p.docType || "",
      }));

      const normalizedExperience = isFresher ? [] : formData.experience
        .filter((ex) => ex.prevCompany || ex.companyName || ex.designation)
        .map((ex) => ({
          prevCompany: ex.prevCompany || ex.companyName || "",
          companyName: ex.companyName || ex.prevCompany || "",
          designation: ex.designation || "",
          experienceYears: ex.experienceYears || ex.experience || "",
          roleDescription: ex.roleDescription || ex.description || "",
          salary: ex.salary || "",
          startDate: ex.startDate || "",
          endDate: ex.endDate || "",
          docType: ex.docType || "EXPERIENCE_LETTER",
        }));

      const normalizedAddresses = formData.addresses.map((a) => ({
        addressType: a.addressType || "Permanent",
        addressLine1: a.addressLine1 || a.address1 || a.addressLine || a.address || "",
        address1: a.addressLine1 || a.address1 || a.addressLine || a.address || "",
        addressLine2: a.addressLine2 || a.address2 || "",
        address2: a.addressLine2 || a.address2 || "",
        city: a.city || "",
        state: a.state || "",
        country: a.country || "India",
        pincode: String(a.pincode || a.postalCode || "").trim(),
      }));

      const normalizedFamily = Array.isArray(formData.familyContacts)
        ? formData.familyContacts
          .filter((f) => f.name || f.phone)
          .map((f) => ({
            name: f.name || "",
            relationship: f.relationship || "",
            phone: f.phone || "",
            email: f.email || "",
            occupation: f.occupation || "",
          }))
        : [];

      // 1. Initiate candidate onboarding directly via /onboarding/initiate
      const assignedBranchId = effectiveBranchId || null;
      const res = await initiateOnboarding({
        firstName: candidateFirstName,
        middleName: formData.middleName?.trim() || null,
        lastName: candidateLastName,
        email: candidateEmail,
        mobileNo: candidateMobileNo,
        dob: candidateDob,
        gender: candidateGender,
        marriageStatus: candidateMarriageStatus,
        bloodGroup: formData.bloodGroup || "",
        department: candidateDept,
        departmentId: candidateDeptId,
        designation: candidateDesig,
        designationId: candidateDesigId,
        ...createManagerPayload,
        joiningDate: candidateJoiningDate,
        probationMonths: resolveProbationMonths(formData),
        employmentType: candidateEmploymentType,
        compensationType: hasCompAmountInput || isUnpaidCandidate ? candidateCompensationType : undefined,
        compensationAmount: candidateCompensationAmount,
        compensation: hasCompAmountInput || isUnpaidCandidate ? (formData.compensation || {}) : undefined,
        isUnpaid: isUnpaidCandidate,
        salary: isUnpaidCandidate ? "UNPAID" : candidateCompensationAmount,
        roleId: formData.roleId,
        organizationId: formData.organizationId || organization?._id || organization?.id || undefined,
        accessLevel: assignedBranchId ? "BRANCH" : (isOwnerUser ? (formData.accessLevel || "ORGANIZATION") : "BRANCH"),
        primaryBranchId: assignedBranchId,
        branchId: assignedBranchId,
        branchIds: assignedBranchId ? [assignedBranchId] : (Array.isArray(formData.branchIds) ? formData.branchIds : []),
        attendanceMode: formData.attendanceMode || "INHERIT",
        workMode: formData.workMode || "OFFICE",
        shiftId: formData.shiftId || null,
        workCalendarId: formData.workCalendarId || null,
        holidayCalendarId: formData.holidayCalendarId || null,
        isFresher: Boolean(isFresher),
        professional: normalizedProfessional,
        currentCompany: normalizedProfessional[0] || {},
        education: aggregatedEducation,
        educationDetails: aggregatedEducation,
        experience: normalizedExperience,
        experienceDetails: normalizedExperience,
        addresses: normalizedAddresses,
        address: normalizedAddresses,
        bankDetails: isUnpaidCandidate ? {} : {
          bankName: formData.bankName,
          accountNumber: formData.accountNo,
          ifsc: formData.ifsc,
          branchName: formData.branchName,
        },
        statutoryDetails: {
          panNo: formData.panNo,
          aadhaarNo: formData.aadhaarNo,
          uanNo: formData.uanNo,
        },
        emergencyContact: {
          name: primaryFamily.name,
          relationship: primaryFamily.relationship,
          phone: primaryFamily.phone,
          email: primaryFamily.email || "",
        },
        familyContacts: normalizedFamily,
        family: normalizedFamily,
      });

      const createdUser = res?.data?.user || res?.user;
      const createdOnboarding = res?.data?.onboarding || res?.onboarding;
      const onboardingId = createdOnboarding?._id || res?.data?._id || res?._id;

      // 2. Persist full profile domains, payroll details, and uploads
      let followUpFailed = [];
      if (onboardingId) {
        const domainSteps = [
          {
            label: "Profile domain details",
            run: () =>
              updateEmployeeInfo(onboardingId, {
                personal: {
                  firstName: candidateFirstName,
                  middleName: formData.middleName?.trim() || null,
                  lastName: candidateLastName,
                  email: candidateEmail,
                  mobileNo: candidateMobileNo,
                  dob: candidateDob,
                  gender: candidateGender,
                  marriageStatus: candidateMarriageStatus,
                  bloodGroup: formData.bloodGroup || "",
                  department: candidateDept,
                  departmentId: candidateDeptId,
                  designation: candidateDesig,
                  designationId: candidateDesigId,
                  joiningDate: candidateJoiningDate,
                  employmentType: candidateEmploymentType,
                  compensationType: candidateCompensationType,
                  compensationAmount: candidateCompensationAmount,
                  compensation: formData.compensation || {},
                  isUnpaid: isUnpaidCandidate,
                },
                ...createManagerPayload,
                employmentType: candidateEmploymentType,
                compensationType: candidateCompensationType,
                compensationAmount: candidateCompensationAmount,
                compensation: formData.compensation || {},
                isUnpaid: isUnpaidCandidate,
                salary: isUnpaidCandidate ? "UNPAID" : candidateCompensationAmount,
                professional: normalizedProfessional,
                currentCompany: normalizedProfessional[0] || {},
                education: aggregatedEducation,
                educationDetails: aggregatedEducation,
                experience: normalizedExperience,
                experienceDetails: normalizedExperience,
                addresses: normalizedAddresses,
                address: normalizedAddresses,
                emergencyContact: primaryFamily.name || primaryFamily.phone ? {
                  name: primaryFamily.name,
                  relationship: primaryFamily.relationship,
                  phone: primaryFamily.phone,
                  email: primaryFamily.email || "",
                } : undefined,
                family: normalizedFamily,
              }),
          },
        ];

        const hasBankOrStatutoryInput = Boolean(
          formData.bankName?.trim() ||
          formData.accountNo?.trim() ||
          formData.ifsc?.trim() ||
          formData.panNo?.trim() ||
          formData.aadhaarNo?.trim() ||
          formData.uanNo?.trim()
        );
        if (hasBankOrStatutoryInput || isSectionMandatory("bankStatutory")) {
          const payrollPayload = !isUnpaidCandidate
            ? {
                bankDetails: {
                  bankName: formData.bankName,
                  accountNumber: formData.accountNo,
                  ifsc: formData.ifsc,
                  branchName: formData.branchName,
                },
                statutoryDetails: {
                  panNo: formData.panNo,
                  aadhaarNo: formData.aadhaarNo,
                  uanNo: formData.uanNo,
                },
              }
            : {
                bankDetails: {},
                statutoryDetails: {
                  panNo: formData.panNo,
                  aadhaarNo: formData.aadhaarNo,
                  uanNo: formData.uanNo,
                },
              };
          domainSteps.push({
            label: "Bank & statutory details",
            run: () => updatePayroll(onboardingId, payrollPayload),
          });
        }

        if (formData.compensation && (hasCompAmountInput || isUnpaidCandidate || isSectionMandatory("salary"))) {
          domainSteps.push({
            label: "Compensation details",
            run: () => updateCandidateCompensation(onboardingId, formData.compensation),
          });
        }

        const domainResult = await runFollowUpSteps(domainSteps);
        followUpFailed.push(...domainResult.failed);

        const targetUserId = createdUser?._id || createdUser?.id || (typeof createdUser === "string" ? createdUser : null) || createdOnboarding?.employeeId?._id || createdOnboarding?.employeeId || createdOnboarding?.userId;

        // 3. Upload optional files concurrently if provided
        const uploadSteps = [];

        // Upload Profile Photo
        if (formData.profilePicFile) {
          uploadSteps.push({
            label: "Profile photo upload",
            run: () => uploadCandidateProfilePic(onboardingId, formData.profilePicFile),
          });
        }

        // Upload Professional Documents (Offer Letter / Relieving Letter / Payslip / Experience Letter)
        formData.professional.forEach((prof, idx) => {
          if (prof.docFile) {
            const profDocLabel = (prof.docType || "OFFER_LETTER").replace(/_/g, " ").toLowerCase();
            uploadSteps.push({
              label: `Professional ${profDocLabel} upload`,
              run: () => uploadProfessionalDocument(onboardingId, prof.docFile, prof.companyName, prof.docType || "OFFER_LETTER"),
            });

            if (idx === 0 && targetUserId) {
              const compFormData = new FormData();
              compFormData.append("userId", String(targetUserId));
              compFormData.append("employeeId", String(targetUserId));
              compFormData.append("document", prof.docFile);
              compFormData.append("documentType", prof.docType || "OFFER_LETTER");
              if (prof.companyName) compFormData.append("companyName", prof.companyName);
              if (prof.companyWebsite || prof.website) compFormData.append("companyWebsite", prof.companyWebsite || prof.website);
              if (prof.department) compFormData.append("department", prof.department);
              if (prof.designation) compFormData.append("designation", prof.designation);
              if (prof.role) compFormData.append("role", prof.role);
              if (prof.salary) compFormData.append("salary", String(prof.salary));
              uploadSteps.push({
                label: "Current company document upload",
                run: () => updateCurrentCompanyApi(String(targetUserId), compFormData),
              });
            }
          }
        });

        // Upload Education Certificates from structured sections & array
        if (formData.sslcDocumentFile) {
          uploadSteps.push({
            label: "SSLC certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.sslcDocumentFile, "SSLC / 10th"),
          });
        }
        if (formData.hscDocumentFile) {
          uploadSteps.push({
            label: "HSC certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.hscDocumentFile, "HSC / 12th"),
          });
        }
        if (formData.itiDocumentFile) {
          uploadSteps.push({
            label: "ITI certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.itiDocumentFile, "ITI"),
          });
        }
        if (formData.diplomaDocumentFile) {
          uploadSteps.push({
            label: "Diploma certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.diplomaDocumentFile, "Diploma"),
          });
        }
        if (formData.ugDocumentFile) {
          uploadSteps.push({
            label: "UG certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.ugDocumentFile, formData.ugDegree || "UG Degree"),
          });
        }
        if (formData.pgDocumentFile) {
          uploadSteps.push({
            label: "PG certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.pgDocumentFile, formData.pgDegree || "PG Degree"),
          });
        }
        if (formData.phdDocumentFile) {
          uploadSteps.push({
            label: "PhD certificate upload",
            run: () => uploadEducationCertificate(onboardingId, formData.phdDocumentFile, "PhD"),
          });
        }
        if (Array.isArray(formData.education)) {
          formData.education.forEach((edu) => {
            if (edu.certificateFile) {
              uploadSteps.push({
                label: `${edu.degree || "Education"} certificate upload`,
                run: () => uploadEducationCertificate(onboardingId, edu.certificateFile, edu.degree || "Degree Certificate"),
              });
            }
          });
        }

        // Upload Experience Documents (Letters / Payslips) (only if not fresher)
        if (!isFresher) {
          formData.experience.forEach((exp) => {
            if (exp.experienceDocFile) {
              const expDocLabel = (exp.docType || "EXPERIENCE_LETTER").replace(/_/g, " ").toLowerCase();
              uploadSteps.push({
                label: `Experience ${expDocLabel} upload`,
                run: () => uploadExperienceDocument(onboardingId, exp.experienceDocFile, exp.prevCompany, exp.docType || "EXPERIENCE_LETTER"),
              });
            }
          });
        }

        // Upload Bank Passbook / Cheque
        if (formData.passbookFile) {
          uploadSteps.push({
            label: "Bank passbook upload",
            run: () => uploadBankPassbook(onboardingId, formData.passbookFile),
          });
        }

        // Upload custom configured proof requirements selected during onboarding wizard
        const createCustomProofEntries = Object.entries(formData.customProofFiles || {}).filter(
          ([, f]) => f instanceof File || f instanceof Blob
        );
        if (createCustomProofEntries.length > 0) {
          const allProofRules = orgPolicy?.documentRequirements || orgDocRequirements || [];
          createCustomProofEntries.forEach(([docTypeKey, proofFile]) => {
            const matchedRule = allProofRules.find(
              (r) => String(r?.documentType || "").toUpperCase().trim() === docTypeKey
            );
            const proofLabel = matchedRule?.title || docTypeKey;
            uploadSteps.push({
              label: `${proofLabel} upload`,
              run: () =>
                uploadSystemDocument({
                  file: proofFile,
                  employeeId: targetUserId || onboardingId,
                  entityId: onboardingId,
                  module: "ONBOARDING",
                  entityType: "Onboarding",
                  documentType: docTypeKey,
                  title: proofLabel,
                }),
            });
          });
        }

        // 4. Persist full education record with files to Education schema (skip if no education field filled)
        if (targetUserId && hasAnyEducationInput(formData)) {
          const eduFormData = new FormData();
          eduFormData.append("userId", targetUserId);
          if (formData.sslcSchoolName) eduFormData.append("sslcSchoolName", formData.sslcSchoolName);
          if (formData.sslcBoard) eduFormData.append("sslcBoard", formData.sslcBoard);
          if (formData.sslcYearOfPassing) eduFormData.append("sslcYearOfPassing", String(formData.sslcYearOfPassing));
          if (formData.sslcPercentage) eduFormData.append("sslcPercentage", String(formData.sslcPercentage));

          if (formData.hscSchoolName) eduFormData.append("hscSchoolName", formData.hscSchoolName);
          if (formData.hscBoard) eduFormData.append("hscBoard", formData.hscBoard);
          if (formData.hscYearOfPassing) eduFormData.append("hscYearOfPassing", String(formData.hscYearOfPassing));
          if (formData.hscPercentage) eduFormData.append("hscPercentage", String(formData.hscPercentage));

          if (formData.itiinstituteName) eduFormData.append("itiinstituteName", formData.itiinstituteName);
          if (formData.iticourse) eduFormData.append("iticourse", formData.iticourse);
          if (formData.itiduration) eduFormData.append("itiduration", String(formData.itiduration));
          if (formData.itiyearOfPassing) eduFormData.append("itiyearOfPassing", String(formData.itiyearOfPassing));
          if (formData.itipercentage) eduFormData.append("itipercentage", String(formData.itipercentage));

          if (formData.diplomainstitution) eduFormData.append("diplomainstitution", formData.diplomainstitution);
          if (formData.diplomacourse) eduFormData.append("diplomacourse", formData.diplomacourse);
          if (formData.diplomaduration) eduFormData.append("diplomaduration", String(formData.diplomaduration));
          if (formData.diplomayearOfPassing) eduFormData.append("diplomayearOfPassing", String(formData.diplomayearOfPassing));
          if (formData.diplomapercentage) eduFormData.append("diplomapercentage", String(formData.diplomapercentage));

          if (formData.ugInstituteName) eduFormData.append("ugInstituteName", formData.ugInstituteName);
          if (formData.ugUniversityName) eduFormData.append("ugUniversityName", formData.ugUniversityName);
          if (formData.ugDegree) eduFormData.append("ugDegree", formData.ugDegree);
          if (formData.ugDepartmentCourse) eduFormData.append("ugDepartmentCourse", formData.ugDepartmentCourse);
          if (formData.ugYearOfPassing) eduFormData.append("ugYearOfPassing", String(formData.ugYearOfPassing));
          if (formData.ugCgpa) eduFormData.append("ugCgpa", String(formData.ugCgpa));

          if (formData.pgInstituteName) eduFormData.append("pgInstituteName", formData.pgInstituteName);
          if (formData.pgUniversityName) eduFormData.append("pgUniversityName", formData.pgUniversityName);
          if (formData.pgDegree) eduFormData.append("pgDegree", formData.pgDegree);
          if (formData.pgDepartmentCourse) eduFormData.append("pgDepartmentCourse", formData.pgDepartmentCourse);
          if (formData.pgYearOfPassing) eduFormData.append("pgYearOfPassing", String(formData.pgYearOfPassing));
          if (formData.pgCgpa) eduFormData.append("pgCgpa", String(formData.pgCgpa));

          if (formData.phdInstituteName) eduFormData.append("phdInstituteName", formData.phdInstituteName);
          if (formData.phdUniversityName) eduFormData.append("phdUniversityName", formData.phdUniversityName);
          if (formData.phdResearchArea) eduFormData.append("phdResearchArea", formData.phdResearchArea);
          if (formData.phdYearOfPassing) eduFormData.append("phdYearOfPassing", String(formData.phdYearOfPassing));
          eduFormData.append("highestQualification", formData.highestQualification || "UG");

          if (formData.sslcDocumentFile) eduFormData.append("sslcDocument", formData.sslcDocumentFile);
          if (formData.hscDocumentFile) eduFormData.append("hscDocument", formData.hscDocumentFile);
          if (formData.itiDocumentFile) eduFormData.append("itiDocument", formData.itiDocumentFile);
          if (formData.diplomaDocumentFile) eduFormData.append("diplomaDocument", formData.diplomaDocumentFile);
          if (formData.ugDocumentFile) eduFormData.append("ugDocument", formData.ugDocumentFile);
          if (formData.pgDocumentFile) eduFormData.append("pgDocument", formData.pgDocumentFile);
          if (formData.phdDocumentFile) eduFormData.append("phdDocument", formData.phdDocumentFile);

          uploadSteps.push({
            label: "Education details & certificates",
            run: () => createEducation(eduFormData),
          });
        }

        const uploadResult = await runFollowUpSteps(uploadSteps, { parallel: true });
        followUpFailed.push(...uploadResult.failed);
      }

      if (followUpFailed.length > 0) {
        if (onboardingId) {
          setEditingOnboardingId(onboardingId);
          setEditingCandidateUser(createdUser || null);
        }
        setWarningMsg(formatFollowUpWarning("Onboarding record was created", followUpFailed));
        loadPipelineData({ force: true }).catch(() => null);
        loadMasterData({ forceDirectory: true }).catch(() => null);
        return;
      }

      const savedName = `${createdUser?.firstName || formData.firstName} ${createdUser?.lastName || formData.lastName}`.trim();
      await loadPipelineData({ force: true });
      await loadMasterData({ forceDirectory: true });

      if (onboardingId || saveAsDraft) {
        clearOnboardingSessionStorage();
        setAttemptedSections({});
        setFormData(INITIAL_ONBOARDING_FORM_DATA);
        setActiveFormTab("personal");
        if (saveAsDraft) {
          setSubmittedCandidateResult(null);
          setViewTab("pipeline");
          toast.success("Draft saved", savedName ? `Draft saved for ${savedName}.` : "Draft saved");
        } else {
          setSuccessMsg(
            `Onboarding initiated for ${savedName} (${createdUser?.employeeCode || "New"})!`
          );
          setSubmittedCandidateResult({
            onboardingId,
            fullName: savedName || "Candidate",
            employeeCode: createdUser?.employeeCode || "",
            email: createdUser?.email || formData.email || "",
          });
        }
      } else {
        clearOnboardingSessionStorage();
        setAttemptedSections({});
        setSuccessMsg(
          `Onboarding initiated for ${savedName} (${createdUser?.employeeCode || "New"})!`
        );
        setSubmittedCandidateResult({
          onboardingId: null,
          fullName: savedName || "Candidate",
          employeeCode: createdUser?.employeeCode || "",
          email: createdUser?.email || formData.email || "",
        });
      }
    } catch (err) {
      if (!showDuplicateIdentityError(err)) {
        setErrorMsg(err.message || "Failed to onboard employee");
      }
    } finally {
      setSubmittingForm(false);
    }
  };

  // ── Submit Account Provisioning ──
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

  const getProvisionEligibility = (target) => {
    if (!target) {
      return { allowed: false, onboardingId: null, reason: "Complete and activate onboarding first." };
    }
    const targetEmpId = String(target._id || target.id || "");
    const matchedOnboarding =
      (selectedOnboarding &&
      (String(selectedOnboarding?.employeeId?._id || selectedOnboarding?.employeeId || "") === targetEmpId ||
        String(selectedOnboarding?._id || "") === targetEmpId)
        ? selectedOnboarding
        : null) ||
      onboardings.find((o) => {
        const empId = String(o.employeeId?._id || o.employeeId || o.employee || o.userId || "");
        return empId === targetEmpId || String(o._id || "") === targetEmpId;
      }) ||
      null;

    const onboardingStatus = String(
      matchedOnboarding?.status || target.onboardingStatus || ""
    ).toUpperCase();
    const lifecycleStatus = String(
      target.lifecycleStatus || matchedOnboarding?.employeeId?.lifecycleStatus || targetEmp?.lifecycleStatus || ""
    ).toUpperCase();
    const onboardingCompleted = matchedOnboarding
      ? onboardingStatus === "COMPLETED"
      : onboardingStatus
        ? onboardingStatus === "COMPLETED"
        : true;
    const empActive = lifecycleStatus === "ACTIVE";

    if (!onboardingCompleted || !empActive) {
      return {
        allowed: false,
        onboardingId: matchedOnboarding?._id || null,
        reason: "Complete and activate onboarding first.",
      };
    }

    return {
      allowed: true,
      onboardingId: matchedOnboarding?._id || null,
      reason: "",
    };
  };

  const provisionEligibility = getProvisionEligibility(provisionTarget);

  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    setProvisionModalError("");
    if (!provisionTarget || !provisionForm.roleId) return;
    if (!provisionEligibility.allowed) {
      setProvisionModalError(provisionEligibility.reason);
      return;
    }
    if (!isValidPassword(provisionForm.password)) {
      const msg =
        "Enter a password of at least 8 characters with at least one letter and one number before provisioning login access.";
      setProvisionModalError(msg);
      setErrorMsg(msg);
      return;
    }

    setProvisionLoading(true);
    setErrorMsg("");
    try {
      const targetEmpId = provisionTarget._id || provisionTarget.id;

      if (provisionEligibility.onboardingId) {
        await provisionOnboardingAccount(provisionEligibility.onboardingId, {
          roleId: provisionForm.roleId,
          password: provisionForm.password,
          isActive: provisionForm.isActive,
        });
      } else {
        await provisionUserAccount({
          employeeId: targetEmpId,
          roleId: provisionForm.roleId,
          password: provisionForm.password,
          isActive: provisionForm.isActive,
        });
      }

      setSuccessMsg(
        `Login credentials provisioned successfully for ${provisionTarget.firstName} ${provisionTarget.lastName}.`
      );
      setShowProvisionModal(false);
      await loadPipelineData({ force: true });
      await loadMasterData({ forceDirectory: true });
    } catch (err) {
      const missingForGate = Array.isArray(err?.missing) ? err.missing : [];
      if (missingForGate.length > 0) {
        setReadinessGateMissing(missingForGate);
        const msg = `Complete / Activate was blocked. Missing: ${missingForGate
          .map((item) => item.label || item.message || item)
          .join(", ")}. Open Company & Role to fix these.`;
        setProvisionModalError(msg);
        setErrorMsg(msg);
      } else {
        const msg = err.message || "Failed to provision login account";
        setProvisionModalError(msg);
        setErrorMsg(msg);
      }
    } finally {
      setProvisionLoading(false);
    }
  };

  // ── Submit Directory Manage Changes ──
  const handleManageSubmit = async (e) => {
    e.preventDefault();
    if (!manageTarget) return;

    const nextResetPassword =
      typeof manageForm.newPassword === "string" ? manageForm.newPassword.trim() : "";
    if (nextResetPassword && !isValidPassword(nextResetPassword)) {
      setErrorMsg(
        "Reset password must be at least 8 characters and include at least one letter and one number."
      );
      return;
    }

    setProvisionLoading(true);
    setErrorMsg("");
    try {
      const userId = manageTarget._id || manageTarget.id;
      const currentRoleId = manageTarget.role?._id || manageTarget.role;
      const foundingOwner = isFoundingOwner(manageTarget);
      if (!foundingOwner && manageForm.roleId && manageForm.roleId !== currentRoleId) {
        await assignUserRole(userId, manageForm.roleId);
      }
      await updateAccountStatus(userId, {
        isActive: foundingOwner ? true : manageForm.isActive,
        isBlocked: foundingOwner ? false : manageForm.isBlocked,
      });
      if (manageForm.newPassword && manageForm.newPassword.trim()) {
        await resetAccountCredentials(userId, manageForm.newPassword.trim());
      }

      setSuccessMsg(`Account updated for ${manageTarget.firstName} ${manageTarget.lastName}.`);
      setShowManageModal(false);
      await loadMasterData({ forceDirectory: true });
      await refreshAuthContext();
    } catch (err) {
      setErrorMsg(err.message || "Failed to update account");
    } finally {
      setProvisionLoading(false);
    }
  };

  const isFresher = Boolean(formData.isFresher || formData.professional?.some((p) => p.isFresher));
  const isCandidateUnpaidForm = Boolean(
    formData.compensationType === "UNPAID" ||
    formData.isUnpaid ||
    formData.professional?.some((p) => p.compensationType === "UNPAID" || p.isUnpaid)
  );

  const hasFilledExperience = Array.isArray(formData.experience) && formData.experience.some((exp) =>
    Boolean((exp.companyName || exp.prevCompany)?.trim() && exp.designation?.trim() && exp.startDate)
  );

  // ── Calculate Form Progress & Section Breakdown ──
  const hasSectionDataMap = {
    personal: validateSection("personal").isValid,
    address:
      Array.isArray(formData.addresses) &&
      formData.addresses.some((a) =>
        Boolean(a.addressLine1?.trim() || a.address1?.trim() || a.city?.trim() || a.state?.trim() || String(a.pincode || "").trim())
      ),
    family:
      Array.isArray(formData.familyContacts) &&
      formData.familyContacts.some((f) => Boolean(f.name?.trim() || String(f.phone || "").trim())),
    education: Boolean(
      formData.sslcSchoolName?.trim() ||
      formData.hscSchoolName?.trim() ||
      formData.ugInstituteName?.trim() ||
      formData.pgInstituteName?.trim() ||
      formData.itiinstituteName?.trim() ||
      formData.diplomainstitution?.trim() ||
      formData.phdInstituteName?.trim()
    ),
    experience: Boolean(isFresher || hasFilledExperience),
    professional: validateSection("professional").isValid,
    compensation: Boolean(
      formData.compensationType === "UNPAID" ||
      formData.isUnpaid ||
      formData.compensation?.compensationType === "UNPAID" ||
      formData.compensation?.isUnpaid ||
      formData.compensation?.annualCtc ||
      formData.compensation?.stipendAmount ||
      formData.compensation?.contractRate ||
      formData.compensationAmount
    ),
    documents: Boolean(
      formData.piiMasked ||
      formData.panNo?.trim() ||
      formData.aadhaarNo?.trim() ||
      formData.accountNo?.trim() ||
      formData.ifsc?.trim() ||
      formData.bankName?.trim() ||
      formData.passportNo?.trim() ||
      formData.uanNo?.trim() ||
      formData.pfNo?.trim() ||
      formData.esiNo?.trim()
    ),
  };

  const sectionStatus = {
    personal: validateSection("personal").isValid,
    professional: validateSection("professional").isValid,
    address: validateSection("address").isValid,
    compensation: validateSection("compensation").isValid,
    documents: validateSection("documents").isValid,
    family: validateSection("family").isValid,
    education: validateSection("education").isValid,
    experience: (isFresher || hasFilledExperience || !isSectionMandatory("experience")) && validateSection("experience").isValid,
  };

  const nonReviewSectionIds = ["personal", "address", "family", "education", "experience", "professional", "compensation", "documents"];
  const isWizardSectionRequired = (tabId) =>
    tabId === "personal" || tabId === "professional" || tabId === "review" || isSectionMandatory(tabId);
  const doneSectionsMap = {};
  nonReviewSectionIds.forEach((id) => {
    doneSectionsMap[id] = Boolean(hasSectionDataMap[id] && sectionStatus[id]);
  });
  doneSectionsMap.review = nonReviewSectionIds.every((id) =>
    isWizardSectionRequired(id) ? doneSectionsMap[id] : sectionStatus[id]
  );
  sectionStatus.review = doneSectionsMap.review;
  hasSectionDataMap.review = doneSectionsMap.review;

  const hasUnsavedOnboardingChanges = () => {
    if (viewTab !== "onboard") return false;
    if (hasBinaryFileAttached(formData)) return true;
    const currentSnapshot = buildOnboardingDirtySnapshot(formData);
    if (editingOnboardingId) {
      if (!initialEditSnapshotRef.current) return false;
      return currentSnapshot !== initialEditSnapshotRef.current;
    }
    const hasSensitiveEntries = Boolean(
      formData.aadhaarNo?.trim() ||
      formData.panNo?.trim() ||
      formData.passportNo?.trim() ||
      formData.accountNo?.trim() ||
      formData.uanNo?.trim() ||
      formData.pfNo?.trim() ||
      formData.esiNo?.trim()
    );
    if (hasSensitiveEntries) return true;
    return currentSnapshot !== buildOnboardingDirtySnapshot(INITIAL_ONBOARDING_FORM_DATA);
  };

  const handleBackFromOnboarding = () => {
    const fromWorkspace = searchParams.get("from") === "workspace";
    const candidateWorkspaceId = searchParams.get("candidateId") || "";
    const targetOid =
      candidateWorkspaceId ||
      (typeof editingOnboardingId === "string" ? editingOnboardingId : null) ||
      selectedOnboarding?._id ||
      selectedOnboarding?.id ||
      (() => {
        try {
          const stored = sessionStorage.getItem("hrms_onboarding_editingId");
          return typeof stored === "string" && stored !== "[object Object]" ? stored : null;
        } catch {
          return null;
        }
      })();

    setShowDiscardConfirmModal(false);
    setSubmittedCandidateResult(null);
    setAttemptedSections({});
    setEditingOnboardingId(null);
    setEditingCandidateUser(null);
    setInitialCandidateIdentity({ email: "", mobileNo: "" });
    initialEditSnapshotRef.current = "";
    originalManagerIdRef.current = "";
    setManagerTouched(false);
    setFormData(INITIAL_ONBOARDING_FORM_DATA);
    setFormErrors({});
    setActiveFormTab("personal");
    clearOnboardingSessionStorage();

    setViewTab("pipeline");
    if (fromWorkspace && targetOid) {
      navigate(`/hr-onboarding/candidate/${encodeURIComponent(targetOid)}`, { replace: true });
      return;
    }
    if (queryEditId) {
      navigate("/hr-onboarding", { replace: true });
    }
  };

  const handleRequestCancelOnboarding = () => {
    if (hasUnsavedOnboardingChanges()) {
      setShowDiscardConfirmModal(true);
      return;
    }
    handleBackFromOnboarding();
  };

  const handleInitiateNewOnboarding = () => {
    loadOrgPolicy({ silent: true }).catch(() => null);
    setSubmittedCandidateResult(null);
    setAttemptedSections({});
    setEditingOnboardingId(null);
    setEditingCandidateUser(null);
    setInitialCandidateIdentity({ email: "", mobileNo: "" });
    initialEditSnapshotRef.current = "";
    originalManagerIdRef.current = "";
    setManagerTouched(false);
    clearOnboardingSessionStorage();
    setFormData({
      firstName: "",
      middleName: "",
      lastName: "",
      email: "",
      dob: "",
      gender: "",
      marriageStatus: "",
      mobileNo: "",
      countryCode: "+91",
      countryIso2: "IN",
      department: "",
      departmentId: "",
      designation: "",
      designationId: "",
      joiningDate: "",
      employmentType: "",
      compensationType: "SALARY",
      compensationAmount: "",
      roleId: "",
      password: "",
      bloodGroup: "",
      employeeCode: "",
      hasLoginAccess: true,
      attendanceMode: "INHERIT",
      workMode: "OFFICE",
      skills: [],
      isFresher: false,
      isUnpaid: false,
      compensation: {
        compensationType: "SALARY",
        payFrequency: "MONTHLY",
        currency: "INR",
        annualCtc: "",
        monthlyGross: "",
        basicSalary: "",
        hra: "",
        conveyanceAllowance: "",
        medicalAllowance: "",
        specialAllowance: "",
        otherAllowances: "",
        variablePay: "",
        bonus: "",
        pfEmployer: "",
        pfEmployee: "",
        esiEmployer: "",
        esiEmployee: "",
        professionalTax: "",
        tdsMonthly: "",
        totalDeductions: "",
        netTakeHome: "",
        stipendAmount: "",
        stipendDurationMonths: "",
        contractRate: "",
        contractRateType: "MONTHLY",
        contractTdsPercentage: "10",
        effectiveDate: new Date().toISOString().split("T")[0],
        paymentMethod: "BANK_TRANSFER",
        remarks: "",
      },
      profilePicFile: null,
      profilePicPreview: "",
      professional: [
        {
          companyName: "",
          companyWebsite: "",
          department: "",
          designation: "",
          role: "",
          salary: "",
          employmentType: "",
          compensationType: "SALARY",
          compensationAmount: "",
          isUnpaid: false,
          joiningDate: "",
          reportedTo: "",
          noticePeriod: "",
          expectedLastWorkingDate: "",
          employmentStatus: "",
          isFresher: false,
          location: "",
          isCurrent: true,
          docType: "",
          docFile: null,
          docName: "",
        },
      ],
      education: [
        { degree: "", stream: "", university: "", percentage: "", yearOfPassing: "", certificateFile: null, certificateDocName: "" },
      ],
      sslcSchoolName: "",
      sslcBoard: "",
      sslcYearOfPassing: "",
      sslcPercentage: "",
      sslcDocumentFile: null,
      sslcDocumentName: "",
      sslcDocumentUrl: "",
      hscSchoolName: "",
      hscBoard: "",
      hscYearOfPassing: "",
      hscPercentage: "",
      hscDocumentFile: null,
      hscDocumentName: "",
      hscDocumentUrl: "",
      itiinstituteName: "",
      iticourse: "",
      itiduration: "",
      itiyearOfPassing: "",
      itipercentage: "",
      itiDocumentFile: null,
      itiDocumentName: "",
      itiDocumentUrl: "",
      diplomainstitution: "",
      diplomacourse: "",
      diplomaduration: "",
      diplomayearOfPassing: "",
      diplomapercentage: "",
      diplomaDocumentFile: null,
      diplomaDocumentName: "",
      diplomaDocumentUrl: "",
      ugInstituteName: "",
      ugUniversityName: "",
      ugDegree: "",
      ugDepartmentCourse: "",
      ugYearOfPassing: "",
      ugCgpa: "",
      ugDocumentFile: null,
      ugDocumentName: "",
      ugDocumentUrl: "",
      pgInstituteName: "",
      pgUniversityName: "",
      pgDegree: "",
      pgDepartmentCourse: "",
      pgYearOfPassing: "",
      pgCgpa: "",
      pgDocumentFile: null,
      pgDocumentName: "",
      pgDocumentUrl: "",
      phdInstituteName: "",
      phdUniversityName: "",
      phdResearchArea: "",
      phdYearOfPassing: "",
      phdDocumentFile: null,
      phdDocumentName: "",
      phdDocumentUrl: "",
      highestQualification: "UG",
      experience: [
        {
          companyName: "",
          prevCompany: "",
          designation: "",
          experience: "",
          experienceYears: "",
          description: "",
          roleDescription: "",
          salary: "",
          startDate: "",
          endDate: "",
          isCurrentJob: false,
          noticePeriod: "",
          expectedLastWorkingDate: "",
          employmentStatus: "RELIEVED",
          docType: "EXPERIENCE_LETTER",
          experienceDocFile: null,
          experienceDocName: "",
        },
      ],
      addresses: [
        { addressType: "Permanent", addressLine1: "", addressLine2: "", city: "", state: "", country: "India", pincode: "" },
      ],
      statutoryDetails: {
        panNo: "",
        aadhaarNo: "",
        uanNo: "",
        pfNo: "",
        esiNo: "",
      },
      bankDetails: {
        bankName: "",
        accountNumber: "",
        accountHolderName: "",
        accountType: "SAVINGS",
        ifscCode: "",
        branchName: "",
        passbookFile: null,
        passbookDocName: "",
      },
      emergencyContact: {
        name: "",
        relationship: "",
        mobileNo: "",
        email: "",
        address: "",
      },
      bankName: "",
      accountNo: "",
      ifsc: "",
      branchName: "",
      panNo: "",
      aadhaarNo: "",
      passportNo: "",
      uanNo: "",
      pfNo: "",
      esiNo: "",
      passbookFile: null,
      passbookFileName: "",
      customProofFiles: {},
      existingDocuments: [],
      familyContacts: [
        { name: "", relationship: "Father", phone: "", email: "", occupation: "" },
      ],
    });
    setFormErrors({});
    setErrorMsg("");
    setActiveFormTab("personal");
    setViewTab("onboard");
  };

  const attachedDocsCount = (() => {
    const seen = new Set();
    const markDoc = (val, key) => {
      if (!val) return;
      if (val instanceof File || val instanceof Blob) {
        seen.add(`file:${key}:${val.name}:${val.size}`);
        return;
      }
      if (typeof val === "string" && val.trim()) {
        seen.add(`url:${resolveBackendFileUrl(val) || val.trim()}`);
      }
    };

    markDoc(formData.profilePicFile || formData.profilePicPreview || formData.profilePicUrl, "profilePic");
    if (Array.isArray(formData.professional)) {
      formData.professional.forEach((p, idx) =>
        markDoc(p.docFile || p.docUrl || p.documentFile || p.documentUrl, `prof_${idx}`)
      );
    } else {
      markDoc(formData.professionalDocFile, "prof");
    }

    [
      ["sslc", formData.sslcDocumentFile || formData.sslcDocumentUrl || formData.sslcDocument],
      ["hsc", formData.hscDocumentFile || formData.hscDocumentUrl || formData.hscDocument],
      ["iti", formData.itiDocumentFile || formData.itiDocumentUrl || formData.itiDocument],
      ["diploma", formData.diplomaDocumentFile || formData.diplomaDocumentUrl || formData.diplomaDocument],
      ["ug", formData.ugDocumentFile || formData.ugDocumentUrl || formData.ugDocument],
      ["pg", formData.pgDocumentFile || formData.pgDocumentUrl || formData.pgDocument],
      ["phd", formData.phdDocumentFile || formData.phdDocumentUrl || formData.phdDocument],
      ["passbook", formData.passbookFile || formData.passbookUrl || formData.bankDetails?.passbookFile || formData.bankDetails?.passbookUrl],
      ["aadhar", formData.aadharDocFile || formData.aadharDocUrl || formData.statutoryDetails?.aadhaarDocFile],
      ["pan", formData.panDocFile || formData.panDocUrl || formData.statutoryDetails?.panDocFile],
      ["uan", formData.uanDocFile || formData.uanDocUrl || formData.statutoryDetails?.uanDocFile],
    ].forEach(([key, val]) => markDoc(val, key));

    if (Array.isArray(formData.education)) {
      formData.education.forEach((e, idx) =>
        markDoc(e.certificateFile || e.certificateUrl || e.certificateDoc || e.docFile, `edu_${idx}`)
      );
    }
    if (!isFresher && Array.isArray(formData.experience)) {
      formData.experience.forEach((e, idx) => {
        markDoc(e.experienceDocFile || e.experienceDocUrl || e.docFile || e.docUrl, `exp_${idx}`);
        markDoc(e.payslipFile || e.payslipDocUrl, `payslip_${idx}`);
        markDoc(e.relievingDocFile || e.relievingDocUrl, `rel_${idx}`);
      });
    }
    Object.entries(formData.customProofFiles || {}).forEach(([k, f]) => markDoc(f, `custom_${k}`));
    (Array.isArray(formData.existingDocuments) ? formData.existingDocuments : []).forEach((d, idx) =>
      markDoc(d?.fileUrl || d?.url || d?.path, `existing_${d?._id || d?.documentType || idx}`)
    );
    return seen.size;
  })();

  const formTabs = [
    { id: "personal", label: "Personal Information", sidebarLabel: "Personal", shortLabel: "Personal", icon: <FaUser /> },
    { id: "professional", label: "Company & Role", sidebarLabel: "Company & Role", shortLabel: "Company & Role", icon: <FaBuilding /> },
    { id: "compensation", label: "Salary Structure", sidebarLabel: "Salary", shortLabel: "Salary", icon: <FaMoneyBillWave /> },
    { id: "documents", label: "Bank & Statutory", sidebarLabel: "Bank & Statutory", shortLabel: "Bank & Statutory", icon: <FaUniversity /> },
    { id: "address", label: "Residential Address", sidebarLabel: "Address", shortLabel: "Address", icon: <FaHome /> },
    { id: "family", label: "Family & Emergency", sidebarLabel: "Family & Emergency", shortLabel: "Family & Emergency", icon: <FaUsers /> },
    { id: "education", label: "Education History", sidebarLabel: "Education", shortLabel: "Education", icon: <FaGraduationCap /> },
    { id: "experience", label: "Work Experience", sidebarLabel: "Experience", shortLabel: "Experience", icon: <FaBriefcase /> },
    { id: "review", label: "Review & Initialize", sidebarLabel: "Review", shortLabel: "Review", icon: <FaClipboardCheck /> },
  ];

  const getTabIndexById = (tabId) => {
    const idx = formTabs.findIndex((t) => t.id === tabId);
    return idx >= 0 ? idx : 0;
  };
  const getStepNumberById = (tabId) => getTabIndexById(tabId) + 1;
  const getNextTabById = (tabId) => {
    const idx = formTabs.findIndex((t) => t.id === tabId);
    return idx >= 0 && idx < formTabs.length - 1 ? formTabs[idx + 1] : null;
  };
  const getPrevTabById = (tabId) => {
    const idx = formTabs.findIndex((t) => t.id === tabId);
    return idx > 0 ? formTabs[idx - 1] : null;
  };

  const totalSections = formTabs.length;
  const completedSections = formTabs.filter((tab) => Boolean(doneSectionsMap[tab.id])).length;
  const requiredSidebarSteps = formTabs
    .map((sec, idx) => ({ sec, stepNum: idx + 1 }))
    .filter(({ sec }) => isWizardSectionRequired(sec.id));
  const optionalSidebarSteps = formTabs
    .map((sec, idx) => ({ sec, stepNum: idx + 1 }))
    .filter(({ sec }) => !isWizardSectionRequired(sec.id));
  const requiredTotalSections = requiredSidebarSteps.length;
  const requiredCompletedSections = requiredSidebarSteps.filter(({ sec }) => Boolean(doneSectionsMap[sec.id])).length;
  const formProgress = Math.round((completedSections / totalSections) * 100);

  // Monthly summary stats for header
  const monthlyPipelineStats = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    let started = 0;
    let completed = 0;
    onboardings.forEach((item) => {
      const startDt = item?.createdAt || item?.joiningDate || item?.targetJoiningDate;
      if (startDt) {
        const d = new Date(startDt);
        if (!Number.isNaN(d.getTime()) && d.getFullYear() === curYear && d.getMonth() === curMonth) {
          started += 1;
        }
      }
      const upperStatus = String(item?.status || "").toUpperCase();
      if (["COMPLETED", "ACTIVE"].includes(upperStatus)) {
        const doneDt = item?.completedDate || item?.updatedAt;
        if (doneDt) {
          const d = new Date(doneDt);
          if (!Number.isNaN(d.getTime()) && d.getFullYear() === curYear && d.getMonth() === curMonth) {
            completed += 1;
          }
        }
      }
    });
    return { started, completed };
  }, [onboardings]);

  const formatJoiningDateMeta = (val) => {
    if (!val) return { dateText: "—", relativeText: "" };
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return { dateText: "—", relativeText: "" };
    const dateText = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(d);
    target.setHours(0, 0, 0, 0);
    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    let relativeText = "today";
    if (diffDays === 1) relativeText = "tomorrow";
    else if (diffDays > 1) relativeText = `in ${diffDays} days`;
    else if (diffDays === -1) relativeText = "joined yesterday";
    else if (diffDays < -1) relativeText = `joined ${Math.abs(diffDays)} days ago`;
    return { dateText, relativeText };
  };

  return (
    <ReadOnlyButtonContext.Provider value={isReadOnlyViewer}>
    <PageShell className="onboarding-page-shell onb-v2">
      <Container fluid className="onboarding-container p-0">
      {/* ── 1. TOP PAGE HEADER ── */}
      {viewTab === "onboard" ? (
        <div className="d-flex align-items-center justify-content-between gap-3 mb-3 pb-2 border-bottom">
          <div className="d-flex align-items-center gap-3" style={{ gap: "16px" }}>
            <button
              type="button"
              className="onboarding-back-btn"
              onClick={handleRequestCancelOnboarding}
              title={editingOnboardingId ? "Back to Candidate Workspace" : "Back to Pipeline"}
            >
              <FaChevronLeft size={13} />
            </button>
            <div>
              <div className="d-flex align-items-center gap-2">
                <h5 className="mb-0 fw-bold text-dark">
                  {editingOnboardingId ? "Edit Onboarding" : "New Onboarding"}
                </h5>
                {editingOnboardingId && (
                  <Badge bg="warning-subtle" className="text-warning-emphasis border border-warning-subtle rounded-pill extra-small px-2.5 py-0.5">
                    Editing: {formData.firstName} {formData.lastName} ({formData.employeeCode || "Candidate"})
                  </Badge>
                )}
              </div>
              <small className="text-muted extra-small">
                {editingOnboardingId ? "Update Candidate Onboarding Profile & Records" : "New Candidate Profile Setup"}
              </small>
            </div>
          </div>
          {editingOnboardingId && (
            <Button
              allowReadOnly
              variant="outline-secondary"
              size="sm"
              className="rounded-pill px-3 extra-small fw-semibold"
              onClick={handleRequestCancelOnboarding}
            >
              Back to Workspace
            </Button>
          )}
        </div>
      ) : (
        <PageHeader
          title="Onboarding"
          subtitle="Track new joiners from offer to first login"
          icon={<LuUserPlus size={20} />}
          className="onb-page-header"
          meta={
            <div className="onb-header-metrics">
              <span className="onb-header-metric-pill">
                <span className="onb-metric-dot is-slate" aria-hidden="true" />
                <span>
                  <strong>{monthlyPipelineStats.started}</strong> started this month
                </span>
              </span>
              <span className="onb-header-metric-pill is-success">
                <span className="onb-metric-dot is-green" aria-hidden="true" />
                <span>
                  <strong>{monthlyPipelineStats.completed}</strong> completed
                </span>
              </span>
            </div>
          }
          actions={
            <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
              <Button
                allowReadOnly
                variant="outline"
                size="sm"
                className="onb-btn-outline"
                onClick={handleOpenPolicyModal}
              >
                <LuSlidersHorizontal size={14} aria-hidden="true" />
                <span>{canEditPolicy ? "Validation rules" : "View rules"}</span>
              </Button>
              <Button
                variant="primary"
                className="onb-btn-primary"
                onClick={handleInitiateNewOnboarding}
                title="Start onboarding for a new employee or candidate"
              >
                <LuPlus size={15} aria-hidden="true" />
                <span>Start onboarding</span>
              </Button>
            </div>
          }
        />
      )}

      {/* ── NON-BLOCKING CORE SETUP BANNER (Allows drafts/browse; Complete & Activate checks coreReady) ── */}
      {coreSetupBlocked && (
        <Alert variant="warning" className="mb-3 py-2.5 px-3">
          <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-2">
            <div>
              <div className="fw-bold small text-dark">
                Finish core setup to complete onboarding: {coreSetupState.completedCount} of {coreSetupState.totalCount} done
              </div>
              <div className="extra-small text-muted">
                You can browse and start onboarding drafts now. Complete &amp; Activate requires all {coreSetupState.totalCount} required settings.
              </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              {(coreSetupState.modules || [])
                .filter((m) => m?.required !== false && !m?.done)
                .map((m) => (
                  <Button
                    key={m.key}
                    allowReadOnly
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (m.key === "attendancePolicy") {
                        setShowAttendanceSetupModal(true);
                        return;
                      }
                      navigate(m.href);
                    }}
                  >
                    Set up {m.label} &rarr;
                  </Button>
                ))}
            </div>
          </div>
        </Alert>
      )}

      {/* ========================================================
          VIEW 1: ACTIVE ONBOARDING PIPELINE & CANDIDATE TABLE (DASHBOARD)
          ======================================================== */}
      {viewTab === "pipeline" && (
        <>
          {/* ── FIRST-TIME POLICY SETUP CALLOUT BANNER ── */}
          {policyLoaded && !orgPolicy.isConfigured && (
            coreSetupBlocked ? (
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 py-2 mb-3 rounded-3 border bg-light">
                <div className="d-flex align-items-center gap-2 extra-small text-muted">
                  <FaShieldAlt className="text-warning flex-shrink-0" />
                  <span>
                    <strong className="text-dark">Optional now:</strong> set validation &amp; proof rules
                  </span>
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  {canEditPolicy ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-pill px-2.5 py-0 extra-small text-nowrap"
                        onClick={handleOpenPolicyModal}
                        disabled={savingPolicy}
                      >
                        Configure Validation Rules
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-pill px-2.5 py-0 extra-small text-nowrap"
                        onClick={handleUseDefaultPolicy}
                        disabled={savingPolicy}
                      >
                        {savingPolicy ? "Saving..." : "Use Default Rules"}
                      </Button>
                    </>
                  ) : (
                    <Button
                      allowReadOnly
                      variant="outline"
                      size="sm"
                      className="rounded-pill px-2.5 py-0 extra-small text-nowrap"
                      onClick={handleOpenPolicyModal}
                    >
                      View Active Rules
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className={`onboarding-policy-callout mb-3 ${canEditPolicy ? "" : "is-info"}`}>
                <div className="d-flex align-items-start gap-3 min-w-0 flex-grow-1">
                  <div className="onboarding-policy-callout-icon">
                    <FaShieldAlt size={17} />
                  </div>
                  <div className="min-w-0">
                    {canEditPolicy ? (
                      <>
                        <div className="fw-bold small text-dark">
                          Step 1: Set Up Your Company&apos;s Onboarding Validation &amp; Proof Rules
                        </div>
                        <div className="extra-small text-muted">
                          Before onboarding new staff, define which profile sections and proof documents are Mandatory vs. Optional for your organization.
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="fw-bold small text-dark">
                          Default Company Onboarding Validation Rules Active
                        </div>
                        <div className="extra-small text-muted">
                          Company onboarding validation rules are using default settings. Ask your Organization Owner to customize mandatory proofs if needed.
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div className="d-flex align-items-center gap-2 flex-wrap flex-shrink-0">
                  {canEditPolicy ? (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        className="rounded-pill px-3 fw-semibold text-nowrap"
                        onClick={handleOpenPolicyModal}
                        disabled={savingPolicy}
                      >
                        Configure Validation Rules &rarr;
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-pill px-3 fw-semibold text-nowrap"
                        onClick={handleUseDefaultPolicy}
                        disabled={savingPolicy}
                      >
                        {savingPolicy ? "Saving..." : "Use Default Rules"}
                      </Button>
                    </>
                  ) : (
                    <Button
                      allowReadOnly
                      variant="outline"
                      size="sm"
                      className="rounded-pill px-3 fw-semibold text-nowrap"
                      onClick={handleOpenPolicyModal}
                    >
                      View Active Rules
                    </Button>
                  )}
                </div>
              </div>
            )
          )}

          {/* ── 4 CLICKABLE STAT TILES ── */}
          <div className="onb-stat-tiles" role="tablist" aria-label="Onboarding stage filters">
            {[
              {
                key: "ALL",
                label: "All in pipeline",
                count: pipelineTabCounts.ALL,
                helper: "Total in pipeline",
                Icon: LuUsers,
                iconBg: "#F1F5F9",
                iconColor: "#475569",
                valueColor: "#0F172A",
              },
              {
                key: "DETAILS_PENDING",
                label: "Details pending",
                count: pipelineTabCounts.DETAILS_PENDING,
                helper: "Profile or HR checks left",
                Icon: LuClock,
                iconBg: "rgba(217, 169, 40, 0.14)",
                iconColor: "#B45309",
                valueColor: "#B45309",
              },
              {
                key: "READY_FOR_ACTIVATE",
                label: "Ready to activate",
                count: pipelineTabCounts.READY_FOR_ACTIVATE,
                helper: "Ready for sign-off",
                Icon: LuCircleCheck,
                iconBg: "rgba(139, 92, 246, 0.12)",
                iconColor: "#6D28D9",
                valueColor: "#0F172A",
              },
              {
                key: "WAITING_FOR_LOGIN",
                label: "Waiting for login",
                count: pipelineTabCounts.WAITING_FOR_LOGIN,
                helper: "Active without portal login",
                Icon: LuKeyRound,
                iconBg: "rgba(114, 168, 59, 0.14)",
                iconColor: "#059669",
                valueColor: "#059669",
              },
            ].map((tile) => {
              const isActive = pipelineStatusFilter === tile.key;
              const TileIcon = tile.Icon;
              return (
                <button
                  key={tile.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  title={tile.helper}
                  className={`onb-stat-tile ${isActive ? "is-active" : ""}`}
                  onClick={() => handlePipelineStatusFilterChange(tile.key)}
                >
                  <span
                    className="onb-stat-icon-badge"
                    style={{ backgroundColor: tile.iconBg, color: tile.iconColor }}
                    aria-hidden="true"
                  >
                    <TileIcon size={17} />
                  </span>
                  <div className="onb-stat-body">
                    <div className="onb-stat-value" style={{ color: tile.valueColor }}>
                      {tile.count}
                    </div>
                    <div className="onb-stat-label">{tile.label}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* ── FULL-WIDTH CANDIDATE PIPELINE TABLE ── */}
          <div className="onboarding-dashboard-grid">
            <div className="onboarding-dashboard-main">
              <div className="onb-table-card">
                {/* Toolbar Row */}
                <div className="onb-toolbar-row">
                  <div className="onb-search-wrap">
                    <LuSearch size={15} className="onb-search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      className="onb-search-input"
                      placeholder="Search by name, email or code..."
                      value={pipelineSearch}
                      onChange={(e) => handlePipelineSearchChange(e.target.value)}
                      aria-label="Search candidates"
                    />
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      className={`onb-completed-toggle ${pipelineStatusFilter === "COMPLETED_30D" ? "is-active" : ""}`}
                      onClick={() =>
                        handlePipelineStatusFilterChange(
                          pipelineStatusFilter === "COMPLETED_30D" ? "ALL" : "COMPLETED_30D"
                        )
                      }
                      title="Show joiners completed in the last 30 days"
                    >
                      <LuArchive size={13} aria-hidden="true" />
                      <span>Completed (30d)</span>
                      <span className="onb-completed-count">{pipelineTabCounts.COMPLETED_30D}</span>
                    </button>

                    {Array.isArray(contextBranches) && contextBranches.length > 0 && (
                      <Form.Select
                        size="sm"
                        value={pipelineBranchFilter}
                        onChange={(e) => handlePipelineBranchFilterChange(e.target.value)}
                        className="onb-branch-select shadow-none"
                        aria-label="Filter by branch"
                      >
                        <option value="ALL">All branches</option>
                        {contextBranches.map((b) => (
                          <option key={b._id || b.id} value={b._id || b.id}>
                            {b.branchName || b.branchCode || "Branch"}
                          </option>
                        ))}
                      </Form.Select>
                    )}

                    <button
                      type="button"
                      className="onb-refresh-btn"
                      onClick={() => loadPipelineData({ force: true })}
                      disabled={loadingPipeline}
                      title="Refresh candidate table"
                      aria-label="Refresh candidate table"
                    >
                      <LuRefreshCw
                        size={15}
                        className={loadingPipeline ? "fa-spin" : ""}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Body Table / Error State / Empty State */}
                <div className="onboarding-table-container">
                  {loadingPipeline ? (
                    <div aria-busy="true" aria-label="Loading onboarding pipeline">
                      {[1, 2, 3, 4, 5].map((rowIdx) => (
                        <div key={rowIdx} className="onb-shimmer-row">
                          <div className="onb-shimmer rounded-circle" style={{ width: "36px", height: "36px", flexShrink: 0 }} />
                          <div className="onb-shimmer" style={{ width: "30%", height: "14px" }} />
                          <div className="onb-shimmer" style={{ width: "22%", height: "14px" }} />
                          <div className="onb-shimmer ms-auto" style={{ width: "90px", height: "28px" }} />
                        </div>
                      ))}
                    </div>
                  ) : pipelineError && onboardings.length === 0 ? (
                    <div className="p-4 text-center">
                      <Alert variant="danger" className="d-inline-block text-start mb-3" style={{ maxWidth: "460px" }}>
                        <div className="fw-semibold small mb-1">Could not load onboarding pipeline</div>
                        <div className="extra-small">{pipelineError}</div>
                      </Alert>
                      <div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => loadPipelineData({ force: true })}
                        >
                          <LuRefreshCw size={13} aria-hidden="true" /> Retry
                        </Button>
                      </div>
                    </div>
                  ) : onboardings.length === 0 ? (
                    <div className="text-center py-5 px-3 d-flex flex-column align-items-center justify-content-center">
                      <div className="onboarding-empty-state-icon mb-3">
                        <LuUsers size={22} aria-hidden="true" />
                      </div>
                      <h6 className="fw-semibold text-dark mb-1">No joiners in onboarding yet</h6>
                      <p className="extra-small text-muted mb-4" style={{ maxWidth: "420px" }}>
                        Start onboarding for your first new joiner. Here is how onboarding moves from offer to first login:
                      </p>
                      <div className="onboarding-how-grid mb-4">
                        {[
                          { num: 1, title: "Details & documents", desc: "Enter personal, role, salary and bank records." },
                          { num: 2, title: "HR verification", desc: "Verify submitted proofs and checklist items." },
                          { num: 3, title: "Activate", desc: "Complete onboarding and activate employee status." },
                          { num: 4, title: "Login access", desc: "Assign role and issue first-login credentials." },
                        ].map((step) => (
                          <div key={step.num} className="onboarding-how-step">
                            <div className="onboarding-how-num">{step.num}</div>
                            <div className="small fw-semibold text-dark">{step.title}</div>
                            <div className="extra-small text-muted">{step.desc}</div>
                          </div>
                        ))}
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        className="onb-btn-primary"
                        onClick={handleInitiateNewOnboarding}
                      >
                        <LuPlus size={14} aria-hidden="true" />
                        <span>Start onboarding</span>
                      </Button>
                    </div>
                  ) : filteredPipeline.length === 0 ? (
                    <div className="text-center py-5 px-3 d-flex flex-column align-items-center justify-content-center">
                      <div className="onboarding-empty-state-icon mb-2">
                        <LuSearch size={18} aria-hidden="true" />
                      </div>
                      <h6 className="fw-semibold text-dark mb-1">
                        {pipelineStatusFilter === "ALL" &&
                        !pipelineSearch &&
                        pipelineTabCounts.COMPLETED_30D > 0
                          ? "No open onboardings right now"
                          : "No candidates match this filter"}
                      </h6>
                      <p className="extra-small text-muted mb-3">
                        {pipelineStatusFilter === "ALL" &&
                        !pipelineSearch &&
                        pipelineTabCounts.COMPLETED_30D > 0
                          ? `${pipelineTabCounts.COMPLETED_30D} joiner${
                              pipelineTabCounts.COMPLETED_30D === 1 ? "" : "s"
                            } completed onboarding in the last 30 days.`
                          : "Try clearing your search or switching stage filters."}
                      </p>
                      {pipelineStatusFilter === "ALL" &&
                      !pipelineSearch &&
                      pipelineTabCounts.COMPLETED_30D > 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePipelineStatusFilterChange("COMPLETED_30D")}
                        >
                          View Completed (30d)
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" onClick={handleResetPipelineFilters}>
                          Reset filters
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Table hover align="middle" className="mb-0 modern-onboarding-table">
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Role &amp; branch</th>
                          <th>Joining date</th>
                          <th>Progress</th>
                          <th>Stage</th>
                          <th className="text-end">Next action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedPipeline.map((item, idx) => {
                          const emp = item?.employeeId && typeof item.employeeId === "object" ? item.employeeId : {};
                          const rawName = emp.firstName
                            ? `${emp.firstName} ${emp.lastName || ""}`.trim()
                            : item?.name || "Candidate";
                          const fullName = toTitleCase(rawName);
                          const nameParts = fullName.split(" ").filter(Boolean);
                          const initial =
                            nameParts.length > 1
                              ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
                              : (nameParts[0]?.[0] || "C").toUpperCase();
                          const avatarTint = getAvatarTint(fullName);
                          const branchObj =
                            (item?.branchId && typeof item.branchId === "object" ? item.branchId : null) ||
                            (emp?.branchId && typeof emp.branchId === "object" ? emp.branchId : null);
                          const branchLabel = branchObj
                            ? branchObj.branchName || branchObj.branchCode || "Head Office"
                            : "Head Office";
                          const roleLabel =
                            emp.designation ||
                            item.designation ||
                            emp.department ||
                            item.department ||
                            "Employee";
                          const empCode = emp.employeeCode || item.candidateCode || `EMP${String(idx + 1).padStart(4, "0")}`;
                          const joinDateVal = item.joiningDate || item.targetJoiningDate || emp.joiningDate || item.createdAt;
                          const { dateText, relativeText } = formatJoiningDateMeta(joinDateVal);

                          const reqTotal = item?.mandatoryTotalCount ?? 0;
                          const reqValid = item?.mandatoryValidCount ?? 0;
                          const totalSteps = item?.totalSteps || 9;
                          const optTotal = Math.max(0, totalSteps - reqTotal);
                          const optValid = Math.max(0, (item?.stepsCompleted ?? reqValid) - reqValid);
                          const docsUploaded = item?.docsUploadedCount ?? 0;
                          const docsRequired = item?.docsRequiredCount ?? 0;
                          const progressPct =
                            reqTotal > 0
                              ? Math.min(100, Math.round((reqValid / reqTotal) * 100))
                              : item?.completionPct ?? 0;

                          const stageInfo = getPipelineStageInfo(item);
                          const empProfileId = emp._id || item.userId || item._id;

                          return (
                            <tr
                              key={item._id}
                              className="cursor-pointer onboarding-candidate-row"
                              onClick={() => handleOpenCandidateWorkspace(item._id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  handleOpenCandidateWorkspace(item._id);
                                }
                              }}
                              tabIndex={0}
                              title={
                                stageInfo.isActivated
                                  ? `Open workspace for ${fullName}`
                                  : "Open workspace to verify and activate"
                              }
                              style={{ cursor: "pointer" }}
                            >
                              <td>
                                <div className="d-flex align-items-center" style={{ gap: "12px", minWidth: 0 }}>
                                  {emp.avatar ? (
                                    <Image
                                      src={emp.avatar}
                                      roundedCircle
                                      width={36}
                                      height={36}
                                      className="flex-shrink-0 object-fit-cover"
                                      alt={fullName}
                                    />
                                  ) : (
                                    <div
                                      className="candidate-avatar-circle"
                                      style={{
                                        backgroundColor: avatarTint.bg,
                                        color: avatarTint.text,
                                        border: `1px solid ${avatarTint.border}`,
                                        fontWeight: 600,
                                        fontSize: "13px",
                                      }}
                                    >
                                      {initial}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div
                                      className="text-truncate"
                                      style={{ fontSize: "14px", fontWeight: 600, color: "#0F172A", lineHeight: 1.3 }}
                                      title={fullName}
                                    >
                                      {fullName}
                                    </div>
                                    <div
                                      className="text-truncate"
                                      style={{ fontSize: "12.5px", color: "#64748B" }}
                                      title={`${emp.email || item.email || ""} · ${empCode}`}
                                    >
                                      {emp.email || item.email || "No email"} · {empCode}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td>
                                <div className="role-title text-truncate" style={{ fontSize: "13.5px", color: "#0F172A" }} title={roleLabel}>
                                  {roleLabel}
                                </div>
                                <div className="dept-sub text-truncate" style={{ fontSize: "12.5px", color: "#64748B" }} title={branchLabel}>
                                  {branchLabel}
                                </div>
                              </td>

                              <td>
                                <div className="joining-date-lbl" style={{ fontSize: "13px", color: "#0F172A", fontWeight: 500 }}>
                                  {dateText}
                                </div>
                                {relativeText && (
                                  <div style={{ fontSize: "12.5px", color: "#94A3B8" }}>{relativeText}</div>
                                )}
                              </td>

                              <td>
                                <div className="onb-progress-track">
                                  <div
                                    className={`onb-progress-fill ${progressPct === 100 ? "is-complete" : ""}`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                                <div style={{ fontSize: "12.5px", color: "#64748B" }}>
                                  Required {reqValid}/{reqTotal}
                                  {docsRequired > 0
                                    ? ` · Docs ${docsUploaded}/${docsRequired}`
                                    : ` · Optional ${optValid}/${optTotal}`}
                                </div>
                              </td>

                              <td>
                                <span className={`onb-stage-chip is-${stageInfo.tone}`}>
                                  <span className="onb-stage-dot" aria-hidden="true" />
                                  <span>{stageInfo.stageLabel}</span>
                                </span>
                              </td>

                              <td className="text-end" onClick={(e) => e.stopPropagation()}>
                                {stageInfo.isActivated ? (
                                  <Button
                                    allowReadOnly
                                    variant="outline"
                                    size="sm"
                                    className="onb-row-action-btn is-outline"
                                    onClick={() => navigate(`/people/${encodeURIComponent(empProfileId)}`)}
                                  >
                                    View profile
                                  </Button>
                                ) : (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="onb-row-action-btn is-outline d-inline-flex align-items-center gap-1"
                                    onClick={() => handleStartEditOnboarding(item)}
                                    title={`Edit ${fullName}`}
                                  >
                                    <LuPencil size={13} aria-hidden="true" />
                                    <span>Edit</span>
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </div>
                {renderPipelinePagination()}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ========================================================
          VIEW 2: INITIATE ONBOARDING (MULTI-STEP FORM)
          ======================================================== */}
      {viewTab === "onboard" && submittedCandidateResult && (
        <div className="onboarding-wizard-surface">
          <Card className="onboarding-wizard-card border bg-white rounded-3">
            <Card.Body className="p-4 p-md-5 text-center mx-auto" style={{ maxWidth: "560px" }}>
              <div
                className="mx-auto mb-3 rounded-circle d-flex align-items-center justify-content-center"
                style={{
                  width: "56px",
                  height: "56px",
                  background: "#ECFDF5",
                  color: "#059669",
                  border: "1px solid #A7F3D0",
                }}
              >
                <FaCheckCircle size={26} />
              </div>
              <h5 className="fw-semibold text-dark mb-1">
                {submittedCandidateResult.fullName} added to onboarding
              </h5>
              <p className="small text-muted mb-3">
                Candidate created{submittedCandidateResult.employeeCode ? ` (${submittedCandidateResult.employeeCode})` : ""} &middot; Next: verify documents / provision login.
              </p>
              <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
                {submittedCandidateResult.onboardingId && (
                  <button
                    type="button"
                    className="onboarding-nav-btn onboarding-next-btn"
                    onClick={() => {
                      const targetId = submittedCandidateResult.onboardingId;
                      setSubmittedCandidateResult(null);
                      setViewTab("pipeline");
                      handleOpenCandidateWorkspace(targetId);
                    }}
                  >
                    Verify documents &amp; provision login
                  </button>
                )}
                <button
                  type="button"
                  className="onboarding-nav-btn onboarding-prev-btn"
                  onClick={() => {
                    setSubmittedCandidateResult(null);
                    setViewTab("pipeline");
                  }}
                >
                  Back to onboarding list
                </button>
              </div>
            </Card.Body>
          </Card>
        </div>
      )}

      {viewTab === "onboard" && !submittedCandidateResult && (
        <div className="onboarding-layout onboarding-wizard-surface">
          {/* Left Sticky Guided Stepper Rail (Desktop lg+) */}
          <aside className="onboarding-sidebar d-none d-lg-block" aria-label="Onboarding Stepper">
            <div className="completion-card">
              <Card className="p-3 bg-white onboarding-sticky-progress-card onboarding-stepper-card">
                <div className="mb-2 pb-2 border-bottom">
                  <div className="d-flex justify-content-between align-items-baseline mb-1">
                    <span className="fw-semibold text-dark small">Progress</span>
                    <span className="onboarding-progress-percent">{formProgress}%</span>
                  </div>
                  <div className="extra-small text-muted mb-1">
                    Required {requiredCompletedSections} of {requiredTotalSections} &middot; {formProgress}% complete
                  </div>
                  <ProgressBar now={formProgress} className="rounded-pill onboarding-progress-bar-6" />
                </div>

                {/* Guided Interactive 9-Step Checklist */}
                <div className="mb-2">
                  <div className="onboarding-stepper-list">
                    <div className="onboarding-stepper-group-label">Required</div>
                    {requiredSidebarSteps.map(({ sec, stepNum }) => {
                      const isActive = activeFormTab === sec.id;
                      const isDone = Boolean(doneSectionsMap[sec.id]);
                      const showDoneCheck = isDone && !isActive;
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          title={sec.label}
                          onClick={() => handleTabClick(sec.id)}
                          aria-current={isActive ? "step" : undefined}
                          className={`onboarding-stepper-item ${isActive ? "active" : ""} ${showDoneCheck ? "completed" : ""}`}
                        >
                          <span className={`onboarding-stepper-num ${showDoneCheck ? "completed" : ""}`}>
                            {showDoneCheck ? <FaCheck size={9} /> : stepNum}
                          </span>
                          <span className="onboarding-stepper-label">{sec.sidebarLabel}</span>
                          {isDone ? (
                            <span className="onboarding-stepper-status-text done">Done</span>
                          ) : (
                            <span className="onboarding-stepper-status-text required">Required</span>
                          )}
                        </button>
                      );
                    })}

                    {optionalSidebarSteps.length > 0 && (
                      <>
                        <div className="onboarding-stepper-group-label">Optional (can be added later)</div>
                        {optionalSidebarSteps.map(({ sec, stepNum }) => {
                          const isActive = activeFormTab === sec.id;
                          const isDone = Boolean(doneSectionsMap[sec.id]);
                          const showDoneCheck = isDone && !isActive;
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              title={sec.label}
                              onClick={() => handleTabClick(sec.id)}
                              aria-current={isActive ? "step" : undefined}
                              className={`onboarding-stepper-item ${isActive ? "active" : ""} ${showDoneCheck ? "completed" : ""}`}
                            >
                              <span className={`onboarding-stepper-num ${showDoneCheck ? "completed" : ""}`}>
                                {showDoneCheck ? <FaCheck size={9} /> : stepNum}
                              </span>
                              <span className="onboarding-stepper-label">{sec.sidebarLabel}</span>
                              {isDone && (
                                <span className="onboarding-stepper-status-text done">Done</span>
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}
                  </div>
                </div>

                {/* Document Attachments Summary */}
                {attachedDocsCount > 0 && (
                  <div className="px-2 py-1.5 border rounded-2 bg-light mb-2 d-flex justify-content-between align-items-center">
                    <span className="extra-small text-muted fw-medium">
                      <FaPaperclip aria-hidden="true" size={12} className="me-1" />{attachedDocsCount} file{attachedDocsCount !== 1 ? "s" : ""} attached
                    </span>
                  </div>
                )}

                <p className="extra-small text-muted mb-0" style={{ lineHeight: 1.35 }}>
                  You can save now and add optional details later.
                </p>
              </Card>
            </div>
          </aside>

          <main className="onboarding-form">
            <Card className="onboarding-wizard-card border rounded-3 bg-white" style={{ overflow: "visible", borderColor: "var(--ink-border, #E2E8F0)" }}>
              <Card.Body className="onboarding-wizard-card-body">
                {loadingEditForm ? (
                  <div className="py-2" aria-busy="true" aria-label="Loading candidate details">
                    {[1, 2, 3, 4, 5, 6].map((idx) => (
                      <div key={idx} className="onboarding-skeleton-row">
                        <div className="onboarding-skeleton-line w-35" />
                        <div className="onboarding-skeleton-line w-50" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                {/* Mobile / Tablet Wrapped Stepper (< 992px only — zero horizontal clipping) */}
                <div className="onboarding-mobile-stepper d-lg-none">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="extra-small fw-semibold text-dark">
                      Step {getStepNumberById(activeFormTab)} of {formTabs.length}: {formTabs.find((tab) => tab.id === activeFormTab)?.sidebarLabel}
                    </span>
                    <span className="extra-small text-muted">{formProgress}% complete</span>
                  </div>
                  <ProgressBar now={formProgress} className="rounded-pill mb-2.5 onboarding-progress-bar-6" />
                  <div className="onboarding-mobile-stepper-grid">
                    {formTabs.map((tab, idx) => {
                      const isActive = activeFormTab === tab.id;
                      const isComplete = Boolean(doneSectionsMap[tab.id]);
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          title={tab.label}
                          onClick={() => handleTabClick(tab.id)}
                          aria-current={isActive ? "step" : undefined}
                          className={`onboarding-mobile-step-chip ${isActive ? "active" : ""} ${isComplete ? "completed" : ""}`}
                        >
                          <span>{idx + 1}. {tab.shortLabel || tab.label}</span>
                          {isComplete && !isActive && <FaCheck size={9} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tab 1: Personal Information & Profile Photo */}
                {activeFormTab === "personal" && (
                  <Form className="mb-1">
                    {/* ── Compact Single-Line Step Header & Profile Photo ── */}
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-3 min-w-0 flex-wrap">
                        <div className="position-relative flex-shrink-0">
                          <label
                            htmlFor="candidate-profile-pic-input"
                            className="onboarding-profile-pic-ring position-relative d-block rounded-circle cursor-pointer mb-0"
                            style={{
                              width: "44px",
                              height: "44px",
                              padding: "2px",
                              background: "#F8FAFC",
                            }}
                            title="Upload candidate photo"
                          >
                            {formData.profilePicPreview || formData.avatar ? (
                              <Image
                                src={formData.profilePicPreview || formData.avatar}
                                roundedCircle
                                alt="Candidate photo preview"
                                className="w-100 h-100 object-fit-cover rounded-circle"
                                onError={async (e) => {
                                  const imgEl = e.currentTarget;
                                  const origSrc = formData.profilePicPreview || formData.avatar || "";
                                  if (
                                    !imgEl.dataset.proxied &&
                                    /^https?:\/\/[^/]*(b-cdn\.net|storage\.bunnycdn\.com|cloudinary\.com)/i.test(origSrc) &&
                                    !origSrc.includes("/document/view-file")
                                  ) {
                                    imgEl.dataset.proxied = "1";
                                    try {
                                      const res = await fetch(
                                        `${API_BASE_URL || ""}/document/view-file?url=${encodeURIComponent(origSrc)}`,
                                        { headers: authHeaders("/document/view-file") }
                                      );
                                      if (res.ok) {
                                        const b = await res.blob();
                                        if (b && b.size > 0) {
                                          imgEl.src = URL.createObjectURL(b);
                                          return;
                                        }
                                      }
                                    } catch {
                                      // fall through
                                    }
                                  }
                                  imgEl.onerror = null;
                                  setFormData((prev) => ({ ...prev, profilePicPreview: "" }));
                                }}
                              />
                            ) : (
                              <div className="w-100 h-100 rounded-circle d-flex align-items-center justify-content-center" style={{ background: "#F1F5F9" }}>
                                <FaUser size={16} style={{ color: "#64748B" }} />
                              </div>
                            )}
                            <span
                              className="onboarding-camera-badge position-absolute bottom-0 end-0 rounded-circle d-flex align-items-center justify-content-center"
                              style={{ width: "18px", height: "18px", border: "1.5px solid #FFFFFF" }}
                            >
                              <FaCamera size={8} />
                            </span>
                          </label>
                          <input
                            id="candidate-profile-pic-input"
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp"
                            hidden
                            onChange={handleProfilePhotoChange}
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <h5 className="onboarding-step-title mb-0">Personal &amp; Basic Details</h5>
                            <label htmlFor="candidate-profile-pic-input" className="btn btn-outline-secondary btn-sm py-0 px-2 extra-small mb-0">
                              {formData.profilePicPreview || formData.avatar ? "Change photo" : "Upload photo"}
                            </label>
                            {(formData.profilePicPreview || formData.profilePicFile) && (
                              <button type="button" className="btn btn-link btn-sm text-danger p-0 extra-small text-decoration-none" onClick={handleRemoveProfilePhoto}>
                                Remove
                              </button>
                            )}
                          </div>
                          <div className="extra-small text-muted">
                            Candidate name, contact email, mobile and basic profile details
                          </div>
                        </div>
                      </div>
                      <span className="onboarding-step-plain-indicator">
                        Step {getStepNumberById("personal")} of {formTabs.length}
                      </span>
                    </div>

                    {/* Responsive 3-column grid: all 9 Personal fields cleanly fit on 1366x768 */}
                    <div className="onboarding-grid-3 mb-2">
                      <Form.Group controlId="onb-firstName">
                        <Form.Label>
                          First name <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          placeholder="Enter first name"
                          value={formData.firstName}
                          isInvalid={Boolean(formErrors.firstName)}
                          onChange={(e) => {
                            setFormData({ ...formData, firstName: capitalizeWords(e.target.value) });
                            if (formErrors.firstName) setFormErrors((p) => ({ ...p, firstName: "" }));
                          }}
                        />
                        {formErrors.firstName && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.firstName}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-middleName">
                        <Form.Label>Middle name</Form.Label>
                        <Form.Control
                          type="text"
                          placeholder="Enter middle name"
                          value={formData.middleName}
                          onChange={(e) => setFormData({ ...formData, middleName: capitalizeWords(e.target.value) })}
                        />
                      </Form.Group>

                      <Form.Group controlId="onb-lastName">
                        <Form.Label>
                          Last name <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="text"
                          placeholder="Enter last name"
                          value={formData.lastName}
                          isInvalid={Boolean(formErrors.lastName)}
                          onChange={(e) => {
                            setFormData({ ...formData, lastName: capitalizeWords(e.target.value) });
                            if (formErrors.lastName) setFormErrors((p) => ({ ...p, lastName: "" }));
                          }}
                        />
                        {formErrors.lastName && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.lastName}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-email">
                        <Form.Label>
                          Personal email <span className="text-danger">*</span>
                        </Form.Label>
                        <InputGroup hasValidation>
                          <InputGroup.Text className="bg-light text-muted">
                            <FaEnvelope size={13} />
                          </InputGroup.Text>
                          <Form.Control
                            type="email"
                            placeholder="name@gmail.com"
                            value={formData.email}
                            isInvalid={Boolean(formErrors.email)}
                            onChange={(e) => {
                              setFormData({ ...formData, email: e.target.value });
                              if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: "" }));
                            }}
                            onBlur={handleEmailBlur}
                          />
                        </InputGroup>
                        {formErrors.email && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.email}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-mobileNo">
                        <div className="d-flex justify-content-between align-items-center">
                          <Form.Label>
                            Mobile number <span className="text-danger">*</span>
                          </Form.Label>
                          <span className="extra-small text-muted mb-1">
                            {(formData.mobileNo || "").length}/{formData.countryIso2 === "IN" || !formData.countryIso2 ? "10" : "15"}
                          </span>
                        </div>
                        <InputGroup hasValidation>
                          <CountryCodeDropdown
                            value={formData.countryCode || "+91"}
                            iso2={formData.countryIso2 || "IN"}
                            onChange={(c) => {
                              setFormData({
                                ...formData,
                                countryCode: c.dialCode,
                                countryIso2: c.iso2,
                              });
                              if (formErrors.mobileNo) setFormErrors((prev) => ({ ...prev, mobileNo: "" }));
                            }}
                            id="onboardingCountryCodeDropdown"
                          />
                          <Form.Control
                            type="tel"
                            placeholder={formData.countryIso2 === "IN" || !formData.countryIso2 ? "10-digit mobile number" : "Mobile number"}
                            value={formData.mobileNo || ""}
                            maxLength={formData.countryIso2 === "IN" || !formData.countryIso2 ? 10 : 15}
                            isInvalid={Boolean(formErrors.mobileNo)}
                            onChange={handleMobileChange}
                            onBlur={handleMobileBlur}
                          />
                        </InputGroup>
                        {formErrors.mobileNo && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.mobileNo}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-dob">
                        <Form.Label>
                          Date of birth <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          type="date"
                          value={formData.dob}
                          max={getMaximumAdultDob()}
                          isInvalid={Boolean(formErrors.dob)}
                          onChange={(e) => {
                            setFormData({ ...formData, dob: e.target.value });
                            if (formErrors.dob) setFormErrors((prev) => ({ ...prev, dob: "" }));
                          }}
                        />
                        {formErrors.dob && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.dob}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-gender">
                        <Form.Label>
                          Gender <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          value={formData.gender || ""}
                          isInvalid={Boolean(formErrors.gender)}
                          onChange={(e) => {
                            setFormData({ ...formData, gender: e.target.value });
                            if (formErrors.gender) setFormErrors((prev) => ({ ...prev, gender: "" }));
                          }}
                        >
                          <option value="">Select gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Others">Others</option>
                        </Form.Select>
                        {formErrors.gender && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.gender}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-marriageStatus">
                        <Form.Label>
                          Marital status <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          value={formData.marriageStatus || ""}
                          isInvalid={Boolean(formErrors.marriageStatus)}
                          onChange={(e) => {
                            setFormData({ ...formData, marriageStatus: e.target.value });
                            if (formErrors.marriageStatus) setFormErrors((prev) => ({ ...prev, marriageStatus: "" }));
                          }}
                        >
                          <option value="">Select marital status</option>
                          <option value="Married">Married</option>
                          <option value="Unmarried">Unmarried</option>
                        </Form.Select>
                        {formErrors.marriageStatus && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.marriageStatus}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>

                      <Form.Group controlId="onb-bloodGroup">
                        <Form.Label>
                          Blood group <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Select
                          value={formData.bloodGroup || ""}
                          isInvalid={Boolean(formErrors.bloodGroup)}
                          onChange={(e) => {
                            setFormData({ ...formData, bloodGroup: e.target.value });
                            if (formErrors.bloodGroup) setFormErrors((prev) => ({ ...prev, bloodGroup: "" }));
                          }}
                        >
                          <option value="">Select blood group</option>
                          <option value="A+">A+</option>
                          <option value="A-">A-</option>
                          <option value="B+">B+</option>
                          <option value="B-">B-</option>
                          <option value="AB+">AB+</option>
                          <option value="AB-">AB-</option>
                          <option value="O+">O+</option>
                          <option value="O-">O-</option>
                        </Form.Select>
                        {formErrors.bloodGroup && (
                          <Form.Control.Feedback type="invalid" className="d-block extra-small">
                            {formErrors.bloodGroup}
                          </Form.Control.Feedback>
                        )}
                      </Form.Group>
                    </div>
                  </Form>
                )}

                {/* Tab 2: Company & Role */}
                {activeFormTab === "professional" && (
                  <div>
                    {/* ── Compact Step Header ── */}
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaBriefcase size={15} />
                        </span>
                        <div className="min-w-0">
                          <h5 className="onboarding-step-title mb-0">Company &amp; Role</h5>
                          <div className="extra-small text-muted">
                            Assign branch, role, schedule defaults and employment terms
                          </div>
                        </div>
                      </div>
                      <span className="onboarding-step-plain-indicator">
                        Step {getStepNumberById("professional")} of {formTabs.length}
                      </span>
                    </div>

                    {/* ── Branch Onboarding Readiness (Single-line when ready / Missing-only rows) ── */}
                    {activeOnboardingBranchId && (
                      <div className="onboarding-readiness-bar mb-3">
                        {readinessState === "loading" && !branchReadiness ? (
                          <div className="onboarding-skeleton-line w-50 my-1" />
                        ) : readinessState === "error" ? (
                          <div className="d-flex align-items-center justify-content-between gap-2 text-danger extra-small">
                            <span>{readinessError || "Could not load branch readiness."}</span>
                            <button
                              type="button"
                              className="btn btn-link btn-sm p-0 extra-small"
                              onClick={() => loadBranchReadiness(activeOnboardingBranchId)}
                            >
                              Retry
                            </button>
                          </div>
                        ) : readinessState === "ready" && branchReadiness ? (() => {
                          const readinessItems = [
                            {
                              key: "shift",
                              ...branchReadiness.checks.shift,
                              detail: branchReadiness.checks.shift.value || "No work shift configured",
                              blocking: true,
                            },
                            {
                              key: "workCalendar",
                              ...branchReadiness.checks.workCalendar,
                              detail: branchReadiness.checks.workCalendar.value || "No work calendar configured",
                              blocking: true,
                            },
                            {
                              key: "holidayCalendar",
                              ...branchReadiness.checks.holidayCalendar,
                              detail: branchReadiness.checks.holidayCalendar.value || "No holiday calendar configured",
                              blocking: true,
                            },
                            {
                              key: "leave",
                              ...branchReadiness.checks.leave,
                              detail: branchReadiness.checks.leave.message,
                              blocking: false,
                            },
                            {
                              key: "attendance",
                              ...branchReadiness.checks.attendance,
                              detail: branchReadiness.checks.attendance.message,
                              blocking: false,
                            },
                          ];
                          const missingItems = readinessItems.filter((item) => !item.ok);

                          return (
                            <>
                              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div className="d-flex align-items-center gap-2 extra-small min-w-0">
                                  {branchReadiness.schedulingReady ? (
                                    <>
                                      <FaCheckCircle className="text-success flex-shrink-0" size={13} />
                                      <span className="text-dark fw-medium text-truncate">
                                        Scheduling ready: {branchReadiness.checks.shift.value || "Default"} &middot;{" "}
                                        {branchReadiness.checks.workCalendar.value || "Default"} &middot;{" "}
                                        {branchReadiness.checks.holidayCalendar.value || "Default"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <FaExclamationTriangle className="text-warning flex-shrink-0" size={13} />
                                      <span className="text-dark fw-medium">
                                        Branch setup needed before Complete &amp; Activate
                                      </span>
                                    </>
                                  )}
                                </div>
                                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 extra-small text-muted text-decoration-none"
                                    onClick={() => loadBranchReadiness(activeOnboardingBranchId)}
                                    disabled={readinessState === "loading"}
                                    title="Refresh Readiness"
                                  >
                                    <FaSyncAlt size={10} className="me-1" /> Refresh
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm py-0 px-2 extra-small"
                                    onClick={() => setShowReadinessDetails((prev) => !prev)}
                                  >
                                    {showReadinessDetails ? "Hide details" : "Details"}
                                  </button>
                                </div>
                              </div>

                              {(!branchReadiness.schedulingReady || showReadinessDetails) && (
                                <div className="mt-2 pt-2 border-top d-flex flex-column gap-1.5">
                                  {readinessGateMissing.length > 0 && (
                                    <div className="extra-small text-danger mb-1">
                                      Complete / Activate is blocked until required setup items are added.
                                    </div>
                                  )}
                                  {(showReadinessDetails ? readinessItems : missingItems).map((item) => (
                                    <div
                                      key={item.key}
                                      className="d-flex align-items-center justify-content-between gap-2 px-2.5 py-1.5 rounded-2 border bg-white"
                                    >
                                      <div className="d-flex align-items-center gap-2 extra-small min-w-0">
                                        {item.ok ? (
                                          <FaCheckCircle className="text-success flex-shrink-0" size={12} />
                                        ) : (
                                          <FaExclamationTriangle className={item.blocking ? "text-danger flex-shrink-0" : "text-warning flex-shrink-0"} size={12} />
                                        )}
                                        <span className="fw-medium text-dark text-nowrap">{item.label}:</span>
                                        <span className="text-muted text-truncate">{item.detail}</span>
                                      </div>
                                      {item.href && (
                                        <button
                                          type="button"
                                          className="btn btn-link btn-sm p-0 extra-small text-decoration-none flex-shrink-0"
                                          onClick={() => navigate(item.href)}
                                        >
                                          {item.ok ? "View" : "Fix"}
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                  {showReadinessDetails && (
                                    <div className="extra-small text-muted mt-1">
                                      Complete / Activate requires shift, work calendar, and holiday calendar defaults. Leave and attendance are recommended checks.
                                      {branchReadiness.recommendation?.message ? ` ${branchReadiness.recommendation.message}` : ""}
                                    </div>
                                  )}
                                </div>
                              )}
                            </>
                          );
                        })() : null}
                      </div>
                    )}

                    {formData.professional.slice(0, 1).map((prof, idx) => {
                      const matchedDeptOption = stepDepartments.find(
                        (d) =>
                          (formData.departmentId && String(d._id) === String(formData.departmentId)) ||
                          (!formData.departmentId && formData.department && (d.departmentName || d.name) === formData.department)
                      );
                      const branchFilteredDesignations = getFilteredBranchDesignations(
                        matchedDeptOption?._id || formData.departmentId || formData.department
                      ).filter((des) => matchesTargetBranch(des, effectiveBranchId));
                      const matchedDesigOption = branchFilteredDesignations.find(
                        (des) =>
                          (formData.designationId && String(des._id) === String(formData.designationId)) ||
                          (!formData.designationId && formData.designation && (des.designationName || des.name) === formData.designation)
                      );
                      const branchReportingManagers = (employees || []).filter((emp) => {
                        if (emp?.isOwner) return true;
                        if (!activeOnboardingBranchId) return true;
                        const empBranch = emp?.primaryBranchId?._id || emp?.primaryBranchId || emp?.branchId?._id || emp?.branchId;
                        const assigned = Array.isArray(emp?.assignedBranchIds)
                          ? emp.assignedBranchIds.map((b) => String(b?._id || b))
                          : [];
                        return (
                          (empBranch && String(empBranch) === String(activeOnboardingBranchId)) ||
                          assigned.includes(String(activeOnboardingBranchId))
                        );
                      });

                      return (
                        <div key={idx} className="onboarding-section-block">
                          <div className="onboarding-grid-3 mb-3">
                            <Form.Group controlId="onb-branch">
                              <Form.Label>
                                {isOwnerUser ? "Branch" : "Assigned branch"} <span className="text-danger">*</span>
                              </Form.Label>
                              {isOwnerUser ? (
                                <Form.Select
                                  value={formData.primaryBranchId || creatorBranchId || ""}
                                  onChange={(e) => {
                                    const nextBranchId = e.target.value;
                                    setBranchDeptMismatchWarning("");
                                    setFormData((prev) => {
                                      const arr = [...(prev.professional || [])];
                                      if (arr[idx]) {
                                        arr[idx] = {
                                          ...arr[idx],
                                          department: "",
                                          departmentId: "",
                                          designation: "",
                                          designationId: "",
                                        };
                                      }
                                      return {
                                        ...prev,
                                        branchId: nextBranchId,
                                        primaryBranchId: nextBranchId,
                                        branchIds: nextBranchId ? [nextBranchId] : [],
                                        department: "",
                                        departmentId: "",
                                        designation: "",
                                        designationId: "",
                                        professional: arr,
                                      };
                                    });
                                    setFormErrors((prev) => ({
                                      ...prev,
                                      department: "",
                                      designation: "",
                                      [`prof_department_${idx}`]: "",
                                      [`prof_designation_${idx}`]: "",
                                    }));
                                  }}
                                >
                                  {(contextBranches || []).length === 0 ? (
                                    <option value="">No branches available</option>
                                  ) : (
                                    (contextBranches || []).map((b) => {
                                      const bId = b._id || b.id;
                                      const isHQ = b.branchType === "HEAD_OFFICE" || b.branchCode === "HQ" || b.isHeadOffice;
                                      return (
                                        <option key={bId} value={bId}>
                                          {isHQ
                                            ? `${b.branchName || "Head Office"} (${b.branchCode || "HQ"})`
                                            : `${b.branchName}${b.branchCode ? ` (${b.branchCode})` : ""}`}
                                        </option>
                                      );
                                    })
                                  )}
                                </Form.Select>
                              ) : (
                                <Form.Control
                                  type="text"
                                  readOnly
                                  disabled
                                  value={`${creatorBranch?.branchName || "Assigned Branch"}${creatorBranch?.branchCode ? ` · ${creatorBranch.branchCode}` : ""}`}
                                />
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-department">
                              <Form.Label>
                                Department {orgPolicy.requireDepartmentOnOnboarding && <span className="text-danger">*</span>}
                              </Form.Label>
                              <Form.Select
                                value={matchedDeptOption?._id || ""}
                                disabled={loadingBranchMasters || stepDepartments.length === 0}
                                isInvalid={Boolean(formErrors.department || formErrors[`prof_department_${idx}`])}
                                onChange={(e) => {
                                  const selectedId = e.target.value;
                                  setBranchDeptMismatchWarning("");
                                  const selectedDept = stepDepartments.find((d) => String(d._id) === String(selectedId));
                                  const deptName = selectedDept ? (selectedDept.departmentName || selectedDept.name || "") : "";
                                  const deptId = selectedDept?._id || "";
                                  setFormData((prev) => {
                                    const eligibleDesigs = (selectedId ? getFilteredBranchDesignations(selectedId) : branchDesignations)
                                      .filter((des) => matchesTargetBranch(des, effectiveBranchId));
                                    const keepDesig = eligibleDesigs.some(
                                      (des) =>
                                        (prev.designationId && String(des._id) === String(prev.designationId)) ||
                                        (!prev.designationId && prev.designation && (des.designationName || des.name) === prev.designation)
                                    );
                                    const nextDesigId = keepDesig ? prev.designationId : "";
                                    const nextDesigName = keepDesig ? prev.designation : "";
                                    const arr = [...(prev.professional || [])];
                                    if (arr[idx]) {
                                      arr[idx] = {
                                        ...arr[idx],
                                        department: deptName,
                                        departmentId: deptId,
                                        designation: nextDesigName,
                                        designationId: nextDesigId,
                                      };
                                    }
                                    return {
                                      ...prev,
                                      department: deptName,
                                      departmentId: deptId,
                                      designation: nextDesigName,
                                      designationId: nextDesigId,
                                      professional: arr,
                                    };
                                  });
                                  setFormErrors((prev) => ({
                                    ...prev,
                                    department: "",
                                    designation: "",
                                    [`prof_department_${idx}`]: "",
                                    [`prof_designation_${idx}`]: "",
                                  }));
                                }}
                              >
                                <option value="">
                                  {loadingBranchMasters
                                    ? "Loading departments..."
                                    : stepDepartments.length === 0
                                    ? "No departments"
                                    : "Select department"}
                                </option>
                                {stepDepartments.map((dept) => {
                                  const deptName = dept.departmentName || dept.name;
                                  return (
                                    <option key={dept._id} value={dept._id}>
                                      {deptName}
                                      {dept.departmentCode ? ` (${dept.departmentCode})` : ""}
                                    </option>
                                  );
                                })}
                              </Form.Select>
                              {!loadingBranchMasters && activeOnboardingBranchId && stepDepartments.length === 0 && (
                                <Form.Text className="text-muted d-block mt-1 extra-small">
                                  None yet &middot;{" "}
                                  <button type="button" className="btn btn-link btn-sm p-0 align-baseline extra-small" onClick={() => navigate("/organisation")}>
                                    Add in Organization
                                  </button>
                                </Form.Text>
                              )}
                              {branchDeptMismatchWarning && !formErrors.department && !formErrors[`prof_department_${idx}`] && (
                                <Form.Text className="text-warning d-block mt-1 fw-medium extra-small">
                                  {branchDeptMismatchWarning}
                                </Form.Text>
                              )}
                              {(formErrors.department || formErrors[`prof_department_${idx}`]) && (
                                <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                  {formErrors.department || formErrors[`prof_department_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-designation">
                              <Form.Label>
                                Designation {orgPolicy.requireDesignationOnOnboarding && <span className="text-danger">*</span>}
                              </Form.Label>
                              <Form.Select
                                value={matchedDesigOption?._id || ""}
                                disabled={loadingBranchMasters || branchFilteredDesignations.length === 0}
                                isInvalid={Boolean(formErrors.designation || formErrors[`prof_designation_${idx}`])}
                                onChange={(e) => {
                                  const selectedId = e.target.value;
                                  const selectedDesig = branchFilteredDesignations.find((d) => String(d._id) === String(selectedId));
                                  const desigName = selectedDesig ? (selectedDesig.designationName || selectedDesig.name || "") : "";
                                  const desigId = selectedDesig?._id || "";
                                  setFormData((prev) => {
                                    const arr = [...(prev.professional || [])];
                                    if (arr[idx]) {
                                      arr[idx] = {
                                        ...arr[idx],
                                        designation: desigName,
                                        designationId: desigId,
                                      };
                                    }
                                    return {
                                      ...prev,
                                      designation: desigName,
                                      designationId: desigId,
                                      professional: arr,
                                    };
                                  });
                                  setFormErrors((prev) => ({
                                    ...prev,
                                    designation: "",
                                    [`prof_designation_${idx}`]: "",
                                  }));
                                }}
                              >
                                <option value="">
                                  {loadingBranchMasters
                                    ? "Loading designations..."
                                    : branchFilteredDesignations.length === 0
                                    ? "No designations"
                                    : "Select designation"}
                                </option>
                                {branchFilteredDesignations.map((desig) => {
                                  const desigName = desig.designationName || desig.name;
                                  return (
                                    <option key={desig._id} value={desig._id}>
                                      {desigName}
                                      {desig.designationCode ? ` (${desig.designationCode})` : ""}
                                    </option>
                                  );
                                })}
                              </Form.Select>
                              {!loadingBranchMasters && activeOnboardingBranchId && branchFilteredDesignations.length === 0 && (
                                <Form.Text className="text-muted d-block mt-1 extra-small">
                                  None yet &middot;{" "}
                                  <button type="button" className="btn btn-link btn-sm p-0 align-baseline extra-small" onClick={() => navigate("/organisation")}>
                                    Add in Organization
                                  </button>
                                </Form.Text>
                              )}
                              {(formErrors.designation || formErrors[`prof_designation_${idx}`]) && (
                                <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                  {formErrors.designation || formErrors[`prof_designation_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-roleId">
                              <Form.Label>
                                Role <span className="text-danger">*</span>
                              </Form.Label>
                              <Form.Select
                                value={formData.roleId || ""}
                                isInvalid={Boolean(formErrors.roleId || formErrors[`prof_role_${idx}`])}
                                onChange={(e) => {
                                  setFormData({ ...formData, roleId: e.target.value });
                                  if (formErrors.roleId || formErrors[`prof_role_${idx}`]) {
                                    setFormErrors((p) => ({ ...p, roleId: "", [`prof_role_${idx}`]: "" }));
                                  }
                                }}
                              >
                                <option value="">Select role</option>
                                {assignableRoles.map((role) => (
                                  <option key={role._id} value={role._id}>{role.roleName}</option>
                                ))}
                              </Form.Select>
                              {(formErrors.roleId || formErrors[`prof_role_${idx}`]) && (
                                <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                  {formErrors.roleId || formErrors[`prof_role_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-employmentType">
                              <Form.Label>
                                Employment type <span className="text-danger">*</span>
                              </Form.Label>
                              <Form.Select
                                value={prof.employmentType || formData.employmentType || ""}
                                isInvalid={Boolean(formErrors.employmentType)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const arr = [...formData.professional];
                                  arr[idx].employmentType = val;
                                  // The employment type decides how the person is paid.
                                  const prevComp = formData.compensation || {};
                                  const fits = allowedPayTypes(val).includes(prevComp.compensationType);
                                  const nextPayType = fits ? prevComp.compensationType : defaultPayType(val);
                                  const nextComp = {
                                    ...prevComp,
                                    employmentType: val,
                                    compensationType: nextPayType,
                                    isUnpaid: nextPayType === "UNPAID",
                                    // A new employment type brings its own PF and TDS defaults; HR can still change them.
                                    pfApplicable: defaultPfApplicable(val),
                                    contractTdsPercentage: defaultContractTds(val),
                                    tdsRate: defaultContractTds(val),
                                  };
                                  if (nextPayType === "SALARY" && nextComp.salaryAutoCalc !== false && nextComp.annualCtc) {
                                    const calc = calculateSalaryFromCtc({
                                      annualCtc: nextComp.annualCtc,
                                      pfApplicable: nextComp.pfApplicable,
                                      professionalTax: nextComp.professionalTax ?? 0,
                                      tdsMonthly: nextComp.tdsMonthly,
                                    });
                                    if (calc) {
                                      const { monthlyCtc, esiApplies, ...fields } = calc;
                                      Object.assign(nextComp, fields);
                                    }
                                  }
                                  setFormData({
                                    ...formData,
                                    employmentType: val,
                                    professional: arr,
                                    compensation: nextComp,
                                    compensationType: nextPayType,
                                    isUnpaid: nextPayType === "UNPAID",
                                    // Probation follows the new employment type until HR picks one.
                                    probationMonths: "",
                                  });
                                  if (formErrors.employmentType) {
                                    setFormErrors((p) => ({ ...p, employmentType: "" }));
                                  }
                                }}
                              >
                                <option value="">Select employment type</option>
                                {employmentTypes.map((t) => (
                                  <option key={t.value} value={t.value}>
                                    {t.label}
                                  </option>
                                ))}
                              </Form.Select>
                              {formErrors.employmentType && (
                                <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                  {formErrors.employmentType}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-joiningDate">
                              <Form.Label>
                                Joining date <span className="text-danger">*</span>
                              </Form.Label>
                              <Form.Control
                                type="date"
                                value={prof.joiningDate ? new Date(prof.joiningDate).toISOString().split("T")[0] : (formData.joiningDate ? new Date(formData.joiningDate).toISOString().split("T")[0] : "")}
                                isInvalid={Boolean(formErrors.joiningDate || formErrors[`prof_joiningDate_${idx}`] || formErrors[`prof_dates_${idx}`])}
                                onChange={(e) => {
                                  const arr = [...formData.professional];
                                  arr[idx].joiningDate = e.target.value;
                                  setFormData({ ...formData, joiningDate: e.target.value, professional: arr });
                                  if (formErrors.joiningDate || formErrors[`prof_joiningDate_${idx}`] || formErrors[`prof_dates_${idx}`]) {
                                    setFormErrors((p) => ({ ...p, joiningDate: "", [`prof_joiningDate_${idx}`]: "", [`prof_dates_${idx}`]: "" }));
                                  }
                                }}
                              />
                              {(formErrors.joiningDate || formErrors[`prof_joiningDate_${idx}`] || formErrors[`prof_dates_${idx}`]) && (
                                <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                  {formErrors.joiningDate || formErrors[`prof_joiningDate_${idx}`] || formErrors[`prof_dates_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>

                            <Form.Group controlId="onb-probation">
                              <Form.Label>Probation</Form.Label>
                              <Form.Select
                                value={String(resolveProbationMonths(formData))}
                                onChange={(e) => setFormData({ ...formData, probationMonths: Number(e.target.value) })}
                              >
                                {PROBATION_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                              </Form.Select>
                              <Form.Text className="extra-small">
                                {probationEndText(formData.joiningDate || prof.joiningDate, resolveProbationMonths(formData))}
                              </Form.Text>
                            </Form.Group>

                            <Form.Group controlId="onb-workType">
                              <Form.Label>Work type</Form.Label>
                              <Form.Select
                                value={deriveWorkTypeFromMember(formData)}
                                onChange={(e) => {
                                  const nextFields = workTypeToStoredFields(e.target.value, formData);
                                  setFormData((prev) => ({
                                    ...prev,
                                    ...nextFields,
                                  }));
                                }}
                              >
                                {WORK_TYPE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                                {deriveWorkTypeFromMember(formData) === "LEGACY_GPS" && (
                                  <option value="LEGACY_GPS">Legacy: GPS Override</option>
                                )}
                                {deriveWorkTypeFromMember(formData) === "LEGACY_IP" && (
                                  <option value="LEGACY_IP">Legacy: IP Override</option>
                                )}
                              </Form.Select>
                              <Form.Text className="text-muted d-block mt-1 extra-small" title={WORK_TYPE_HELP_TEXT}>
                                {getWorkTypeDescription(deriveWorkTypeFromMember(formData))}
                              </Form.Text>
                            </Form.Group>

                            <Form.Group controlId="onb-shiftId">
                              <Form.Label>Shift</Form.Label>
                              <Form.Select
                                value={formData.shiftId || ""}
                                onChange={(e) => setFormData({ ...formData, shiftId: e.target.value })}
                              >
                                <option value="">Inherit branch default</option>
                                {branchShifts.map((s) => (
                                  <option key={s._id} value={s._id}>
                                    {s.shiftName}{s.startTime && s.endTime ? ` (${s.startTime}–${s.endTime})` : ""}
                                  </option>
                                ))}
                              </Form.Select>
                            </Form.Group>

                            <Form.Group controlId="onb-workCalendarId">
                              <Form.Label>Work calendar</Form.Label>
                              <Form.Select
                                value={formData.workCalendarId || ""}
                                onChange={(e) => setFormData({ ...formData, workCalendarId: e.target.value })}
                              >
                                <option value="">Inherit branch default</option>
                                {branchWorkCalendars.map((wc) => (
                                  <option key={wc._id} value={wc._id}>
                                    {wc.calendarName}{wc.calendarCode ? ` (${wc.calendarCode})` : ""}
                                  </option>
                                ))}
                              </Form.Select>
                            </Form.Group>

                            <Form.Group controlId="onb-holidayCalendarId">
                              <Form.Label>Holiday calendar</Form.Label>
                              <Form.Select
                                value={formData.holidayCalendarId || ""}
                                onChange={(e) => setFormData({ ...formData, holidayCalendarId: e.target.value })}
                              >
                                <option value="">Inherit branch default</option>
                                {branchHolidayCalendars.map((hc) => (
                                  <option key={hc._id} value={hc._id}>
                                    {hc.calendarName}{hc.year ? ` (${hc.year})` : ""}
                                  </option>
                                ))}
                              </Form.Select>
                            </Form.Group>

                            <Form.Group controlId="onb-reportingManager">
                              <Form.Label>Reporting manager</Form.Label>
                              <Form.Select
                                value={formData.reportingManager ?? branchHeadId ?? prof.reportedTo ?? ""}
                                onChange={(e) => {
                                  const arr = [...formData.professional];
                                  arr[idx].reportedTo = e.target.value;
                                  setManagerTouched(true);
                                  setFormData({ ...formData, reportingManager: e.target.value, professional: arr });
                                }}
                              >
                                <option value="">Select reporting manager</option>
                                {branchReportingManagers.map((emp) => (
                                  <option key={emp._id || emp.id} value={emp._id || emp.id}>
                                    {formatEmployeeOptionLabel(emp)}
                                  </option>
                                ))}
                              </Form.Select>
                              <Form.Text className="text-muted">
                                {branchHeadId
                                  ? "Default: branch head. Change if needed."
                                  : "No branch head set. Choose a manager or leave empty (approvals will go to HR / approvers)."}
                              </Form.Text>
                            </Form.Group>
                          </div>

                          <DocumentUploadBox
                            compact
                            label="Attach document (optional)"
                            docUrl={prof.docUrl || prof.documentUrl}
                            file={prof.docFile}
                            onFileChange={(file) => {
                              const arr = [...formData.professional];
                              arr[idx].docFile = file;
                              arr[idx].docName = file.name;
                              setFormData({ ...formData, professional: arr });
                              if (formErrors[`currentCompanyDoc_${idx}`]) {
                                setFormErrors((prev) => ({ ...prev, [`currentCompanyDoc_${idx}`]: "" }));
                              }
                            }}
                            onFileRemove={() => {
                              const arr = [...formData.professional];
                              arr[idx].docFile = null;
                              arr[idx].docName = "";
                              arr[idx].docUrl = "";
                              setFormData({ ...formData, professional: arr });
                            }}
                            fieldName={`currentCompanyDoc_${idx}`}
                            required={false}
                            error={formErrors[`currentCompanyDoc_${idx}`] || formErrors[`prof_doc_${idx}`]}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Step 4: Education History & Certificate Uploads */}
                {activeFormTab === "education" && (() => {
                  const hasSslcData = Boolean(
                    formData.sslcSchoolName?.trim() ||
                    formData.sslcBoard?.trim() ||
                    formData.sslcYearOfPassing ||
                    formData.sslcPercentage ||
                    formData.sslcDocumentFile ||
                    formData.sslcDocumentUrl ||
                    formData.sslcDocument
                  );
                  const hasHscData = Boolean(
                    formData.hscSchoolName?.trim() ||
                    formData.hscBoard?.trim() ||
                    formData.hscYearOfPassing ||
                    formData.hscPercentage ||
                    formData.hscDocumentFile ||
                    formData.hscDocumentUrl ||
                    formData.hscDocument
                  );
                  const hasUgData = Boolean(
                    formData.ugInstituteName?.trim() ||
                    formData.ugUniversityName?.trim() ||
                    formData.ugDegree?.trim() ||
                    formData.ugDepartmentCourse?.trim() ||
                    formData.ugYearOfPassing ||
                    formData.ugCgpa ||
                    formData.ugDocumentFile ||
                    formData.ugDocumentUrl ||
                    formData.ugDocument
                  );
                  const hasItiEduData = Boolean(
                    formData.itiinstituteName?.trim() ||
                    formData.iticourse?.trim() ||
                    formData.itiduration?.trim() ||
                    formData.itiyearOfPassing ||
                    formData.itipercentage ||
                    formData.itiDocumentFile ||
                    formData.itiDocumentUrl ||
                    formData.itiDocument
                  );
                  const hasDiplomaEduData = Boolean(
                    formData.diplomainstitution?.trim() ||
                    formData.diplomacourse?.trim() ||
                    formData.diplomaduration?.trim() ||
                    formData.diplomayearOfPassing ||
                    formData.diplomapercentage ||
                    formData.diplomaDocumentFile ||
                    formData.diplomaDocumentUrl ||
                    formData.diplomaDocument
                  );
                  const hasPgEduData = Boolean(
                    formData.pgInstituteName?.trim() ||
                    formData.pgUniversityName?.trim() ||
                    formData.pgDegree?.trim() ||
                    formData.pgDepartmentCourse?.trim() ||
                    formData.pgYearOfPassing ||
                    formData.pgCgpa ||
                    formData.pgDocumentFile ||
                    formData.pgDocumentUrl ||
                    formData.pgDocument
                  );
                  const hasPhdEduData = Boolean(
                    formData.phdInstituteName?.trim() ||
                    formData.phdUniversityName?.trim() ||
                    formData.phdResearchArea?.trim() ||
                    formData.phdYearOfPassing ||
                    formData.phdDocumentFile ||
                    formData.phdDocumentUrl ||
                    formData.phdDocument
                  );

                  const liveHighestQualification = hasPhdEduData
                    ? "PhD"
                    : hasPgEduData
                    ? "PG"
                    : hasUgData
                    ? "UG"
                    : hasDiplomaEduData
                    ? "Diploma"
                    : hasItiEduData
                    ? "ITI"
                    : hasHscData
                    ? "HSC"
                    : hasSslcData
                    ? "SSLC"
                    : "Not Specified";

                  const isItiActive = expandedEduSections.iti || hasItiEduData;
                  const isDiplomaActive = expandedEduSections.diploma || hasDiplomaEduData;
                  const isPgActive = expandedEduSections.pg || hasPgEduData;
                  const isPhdActive = expandedEduSections.phd || hasPhdEduData;
                  const eduSectionMandatory = isSectionMandatory("education");
                  const liveEduValidation = validateEducationForm(formData, {
                    isMandatory: eduSectionMandatory,
                  });
                  const visibleLiveEduErrors = {};
                  if (attemptedSections.education || hasSslcData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("sslc")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasHscData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("hsc")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasItiEduData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("iti")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasDiplomaEduData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("diploma")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasUgData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("ug")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasPgEduData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("pg")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  if (attemptedSections.education || hasPhdEduData) {
                    Object.entries(liveEduValidation.fieldErrors || {}).forEach(([k, v]) => {
                      if (k.startsWith("phd")) visibleLiveEduErrors[k] = v;
                    });
                  }
                  const effectiveEduErrors = { ...visibleLiveEduErrors, ...formErrors };

                  return (
                    <div>
                      <div className="onboarding-compact-step-header">
                        <div className="d-flex align-items-center gap-2.5 min-w-0">
                          <span className="onboarding-step-icon-dot">
                            <FaGraduationCap size={15} />
                          </span>
                          <div className="min-w-0">
                            <div className="d-flex align-items-center gap-2">
                              <h5 className="onboarding-step-title mb-0">Education History</h5>
                              {!eduSectionMandatory && (
                                <span className="onboarding-section-optional-tag">Optional</span>
                              )}
                            </div>
                            <div className="extra-small text-muted">
                              {eduSectionMandatory
                                ? "Add at least one complete qualification and optional certificates"
                                : "Add school, diploma or degree records if applicable"}
                            </div>
                          </div>
                        </div>
                        <span className="onboarding-step-plain-indicator">
                          Step {getStepNumberById("education")} of {formTabs.length}
                        </span>
                      </div>

                      {/* Education Summary Banner */}
                      <EducationSummary
                        highestQualification={liveHighestQualification}
                        isVerified={formData.isVerified === true}
                        remarks={formData.remarks || ""}
                        stats={{
                          totalQualifications: [
                            hasSslcData,
                            hasHscData,
                            hasItiEduData,
                            hasDiplomaEduData,
                            hasUgData,
                            hasPgEduData,
                            hasPhdEduData,
                          ].filter(Boolean).length,
                          attachedDocsCount: [
                            Boolean(formData.sslcDocumentFile || formData.sslcDocumentUrl || formData.sslcDocumentName),
                            Boolean(formData.hscDocumentFile || formData.hscDocumentUrl || formData.hscDocumentName),
                            Boolean(formData.itiDocumentFile || formData.itiDocumentUrl || formData.itiDocumentName),
                            Boolean(formData.diplomaDocumentFile || formData.diplomaDocumentUrl || formData.diplomaDocumentName),
                            Boolean(formData.ugDocumentFile || formData.ugDocumentUrl || formData.ugDocumentName),
                            Boolean(formData.pgDocumentFile || formData.pgDocumentUrl || formData.pgDocumentName),
                            Boolean(formData.phdDocumentFile || formData.phdDocumentUrl || formData.phdDocumentName),
                          ].filter(Boolean).length,
                        }}
                      />

                      {/* Academic Qualifications Section */}
                      <div className="mb-3">
                          {formErrors.education && (
                            <Alert variant="danger" className="extra-small py-2 px-3 rounded-3 mb-3">
                              {formErrors.education}
                            </Alert>
                          )}

                          {liveEduValidation.warnings.length > 0 && (
                            <Alert variant="warning" className="extra-small py-2 px-3 rounded-3 mb-3">
                              {liveEduValidation.warnings.map((w, idx) => (
                                <div key={idx}>{w}</div>
                              ))}
                            </Alert>
                          )}

                          {/* 1. SSLC Section */}
                          <SSLCSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={effectiveEduErrors}
                            file={formData.sslcDocumentFile}
                            docUrl={formData.sslcDocumentUrl || formData.sslcDocument}
                            onFileChange={(f) => handleEduFileChange("sslcDocument", f)}
                            onFileRemove={() => handleEduFileRemove("sslcDocument")}
                            isMandatory={false}
                          />

                          {/* 2. HSC Section */}
                          <HSCSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={effectiveEduErrors}
                            file={formData.hscDocumentFile}
                            docUrl={formData.hscDocumentUrl || formData.hscDocument}
                            onFileChange={(f) => handleEduFileChange("hscDocument", f)}
                            onFileRemove={() => handleEduFileRemove("hscDocument")}
                            isMandatory={false}
                          />

                          {/* 3. Undergraduate (UG) Section */}
                          <UGSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={effectiveEduErrors}
                            file={formData.ugDocumentFile}
                            docUrl={formData.ugDocumentUrl || formData.ugDocument}
                            onFileChange={(f) => handleEduFileChange("ugDocument", f)}
                            onFileRemove={() => handleEduFileRemove("ugDocument")}
                            isMandatory={false}
                          />

                          {/* Additional & Higher Qualifications (Shown when added or contains data) */}
                          {(isItiActive || isDiplomaActive || isPgActive || isPhdActive) && (
                            <div className="d-flex align-items-center gap-2 mb-3 mt-4 pt-2 border-top">
                              <h6 className="fw-bold mb-0 text-dark small text-uppercase tracking-wider">
                                Additional & Higher Qualifications
                              </h6>
                              <Badge bg="primary-subtle" className="text-primary border border-primary-subtle extra-small rounded-pill">
                                {[isItiActive, isDiplomaActive, isPgActive, isPhdActive].filter(Boolean).length} Added
                              </Badge>
                            </div>
                          )}

                          {/* ITI Section */}
                          {isItiActive && (
                            <div id="edu-section-iti">
                              <ITISection
                                data={formData}
                                onChange={handleEduFieldChange}
                                errors={effectiveEduErrors}
                                file={formData.itiDocumentFile}
                                docUrl={formData.itiDocumentUrl || formData.itiDocument}
                                onFileChange={(f) => handleEduFileChange("itiDocument", f)}
                                onFileRemove={() => handleEduFileRemove("itiDocument")}
                                isOpen={true}
                                onToggle={() => removeEduSection("iti")}
                                onClear={() => removeEduSection("iti")}
                              />
                            </div>
                          )}

                          {/* Diploma Section */}
                          {isDiplomaActive && (
                            <div id="edu-section-diploma">
                              <DiplomaSection
                                data={formData}
                                onChange={handleEduFieldChange}
                                errors={effectiveEduErrors}
                                file={formData.diplomaDocumentFile}
                                docUrl={formData.diplomaDocumentUrl || formData.diplomaDocument}
                                onFileChange={(f) => handleEduFileChange("diplomaDocument", f)}
                                onFileRemove={() => handleEduFileRemove("diplomaDocument")}
                                isOpen={true}
                                onToggle={() => removeEduSection("diploma")}
                                onClear={() => removeEduSection("diploma")}
                              />
                            </div>
                          )}

                          {/* Postgraduate (PG) Section */}
                          {isPgActive && (
                            <div id="edu-section-pg">
                              <PGSection
                                data={formData}
                                onChange={handleEduFieldChange}
                                errors={effectiveEduErrors}
                                file={formData.pgDocumentFile}
                                docUrl={formData.pgDocumentUrl || formData.pgDocument}
                                onFileChange={(f) => handleEduFileChange("pgDocument", f)}
                                onFileRemove={() => handleEduFileRemove("pgDocument")}
                                isOpen={true}
                                onToggle={() => removeEduSection("pg")}
                                onClear={() => removeEduSection("pg")}
                              />
                            </div>
                          )}

                          {/* Doctorate / PhD Section */}
                          {isPhdActive && (
                            <div id="edu-section-phd">
                              <PhDSection
                                data={formData}
                                onChange={handleEduFieldChange}
                                errors={effectiveEduErrors}
                                file={formData.phdDocumentFile}
                                docUrl={formData.phdDocumentUrl || formData.phdDocument}
                                onFileChange={(f) => handleEduFileChange("phdDocument", f)}
                                onFileRemove={() => handleEduFileRemove("phdDocument")}
                                isOpen={true}
                                onToggle={() => removeEduSection("phd")}
                                onClear={() => removeEduSection("phd")}
                              />
                            </div>
                          )}

                          {/* Bottom Add Other Qualification Action Row */}
                          <div className="edu-add-other-bar">
                            <span className="extra-small fw-medium text-muted">
                              Have a Postgraduate degree, Diploma, or Certification?
                            </span>
                            <Dropdown align="end" drop="up" className="edu-add-other-dropdown">
                              <Dropdown.Toggle
                                variant="light"
                                id="dropdown-add-other-edu"
                                size="sm"
                                className="d-inline-flex align-items-center gap-1.5 fw-bold rounded-pill px-3 py-1.5 border transition-all shadow-xs"
                                style={{
                                  background: "#FFFFFF",
                                  borderColor: "#CBD5E1",
                                  color: "#0F172A",
                                  fontSize: "12px",
                                }}
                              >
                                <FaPlus size={11} /> Add Other Qualification
                              </Dropdown.Toggle>
                              <Dropdown.Menu className="shadow-lg border-0 rounded-3 p-2 edu-add-other-menu" style={{ minWidth: "290px", zIndex: 1050 }}>
                                <Dropdown.Header className="extra-small text-uppercase fw-bold text-muted pb-1">
                                  Select Qualification to Add
                                </Dropdown.Header>

                                {/* ITI */}
                                <Dropdown.Item
                                  as="button"
                                  className="rounded-2 p-2 d-flex align-items-center justify-content-between mb-1"
                                  onClick={() => addEduSection("iti")}
                                >
                                  <div className="d-flex align-items-center gap-2">
                                    <div className="rounded-circle p-1.5 bg-warning bg-opacity-10 text-warning d-flex align-items-center justify-content-center" style={{ width: 28, height: 28 }}>
                                      <FaTools size={12} />
                                    </div>
                                    <div>
                                      <div className="fw-semibold small text-dark">ITI Certificate</div>
                                      <div className="extra-small text-muted">Industrial Training Institute</div>
                                    </div>
                                  </div>
                                  {isItiActive ? (
                                    <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small rounded-pill">
                                      <FaCheckCircle className="me-1" /> Added
                                    </Badge>
                                  ) : (
                                    <Badge bg="light" className="text-muted border extra-small rounded-pill">
                                      <FaPlus className="me-1" /> Add
                                    </Badge>
                                  )}
                                </Dropdown.Item>

                                {/* Diploma */}
                                <Dropdown.Item
                                  as="button"
                                  className="rounded-2 p-2 d-flex align-items-center justify-content-between mb-1"
                                  onClick={() => addEduSection("diploma")}
                                >
                                  <div className="d-flex align-items-center gap-2">
                                    <div className="rounded-circle p-1.5 bg-info bg-opacity-10 text-info d-flex align-items-center justify-content-center" style={{ width: 28, height: 28 }}>
                                      <FaCertificate size={12} />
                                    </div>
                                    <div>
                                      <div className="fw-semibold small text-dark">Diploma</div>
                                      <div className="extra-small text-muted">Polytechnic / 3-Year Diploma</div>
                                    </div>
                                  </div>
                                  {isDiplomaActive ? (
                                    <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small rounded-pill">
                                      <FaCheckCircle className="me-1" /> Added
                                    </Badge>
                                  ) : (
                                    <Badge bg="light" className="text-muted border extra-small rounded-pill">
                                      <FaPlus className="me-1" /> Add
                                    </Badge>
                                  )}
                                </Dropdown.Item>

                                {/* PG */}
                                <Dropdown.Item
                                  as="button"
                                  className="rounded-2 p-2 d-flex align-items-center justify-content-between mb-1"
                                  onClick={() => addEduSection("pg")}
                                >
                                  <div className="d-flex align-items-center gap-2">
                                    <div className="rounded-circle p-1.5 bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center" style={{ width: 28, height: 28 }}>
                                      <FaUserGraduate size={12} />
                                    </div>
                                    <div>
                                      <div className="fw-semibold small text-dark">Postgraduate (PG)</div>
                                      <div className="extra-small text-muted">Master's Degree (M.Tech, MBA, etc.)</div>
                                    </div>
                                  </div>
                                  {isPgActive ? (
                                    <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small rounded-pill">
                                      <FaCheckCircle className="me-1" /> Added
                                    </Badge>
                                  ) : (
                                    <Badge bg="light" className="text-muted border extra-small rounded-pill">
                                      <FaPlus className="me-1" /> Add
                                    </Badge>
                                  )}
                                </Dropdown.Item>

                                {/* PhD / Dr */}
                                <Dropdown.Item
                                  as="button"
                                  className="rounded-2 p-2 d-flex align-items-center justify-content-between"
                                  onClick={() => addEduSection("phd")}
                                >
                                  <div className="d-flex align-items-center gap-2">
                                    <div className="rounded-circle p-1.5 bg-success bg-opacity-10 text-success d-flex align-items-center justify-content-center" style={{ width: 28, height: 28 }}>
                                      <FaBook size={12} />
                                    </div>
                                    <div>
                                      <div className="fw-semibold small text-dark">Doctorate / PhD (Dr.)</div>
                                      <div className="extra-small text-muted">Doctor of Philosophy / Research</div>
                                    </div>
                                  </div>
                                  {isPhdActive ? (
                                    <Badge bg="success-subtle" className="text-success border border-success-subtle extra-small rounded-pill">
                                      <FaCheckCircle className="me-1" /> Added
                                    </Badge>
                                  ) : (
                                    <Badge bg="light" className="text-muted border extra-small rounded-pill">
                                      <FaPlus className="me-1" /> Add
                                    </Badge>
                                  )}
                                </Dropdown.Item>
                              </Dropdown.Menu>
                            </Dropdown>
                          </div>
                        </div>
                    </div>
                  );
                })()}

                {/* Work Experience & Document Uploads */}
                {activeFormTab === "experience" && (
                  <div>
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaBriefcase size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <h5 className="onboarding-step-title mb-0">Work Experience</h5>
                            {!isWizardSectionRequired("experience") && (
                              <span className="onboarding-section-optional-tag">Optional</span>
                            )}
                            {isFresher && (
                              <span className="onboarding-section-optional-tag text-success border-success-subtle bg-success-subtle">
                                Fresher
                              </span>
                            )}
                          </div>
                          <div className="extra-small text-muted">
                            Add prior employment history or mark as fresher
                          </div>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-3 flex-wrap">
                        <label
                          className={`fresher-toggle-container ${isFresher ? "active" : ""}`}
                          title="Toggle if candidate is a fresher with no prior experience"
                        >
                          <span className="fresher-toggle-switch">
                            <input
                              type="checkbox"
                              id="isFresher-experience-step"
                              checked={Boolean(isFresher)}
                              onChange={(e) => {
                                const isVal = e.target.checked;
                                const arr = (formData.professional || []).map((record) => ({
                                  ...record,
                                  isFresher: isVal,
                                }));
                                setFormData({ ...formData, isFresher: isVal, professional: arr });
                                if (isVal) {
                                  setFormErrors((prev) => {
                                    const next = { ...prev };
                                    Object.keys(next).forEach((k) => {
                                      if (k.startsWith("exp_")) delete next[k];
                                    });
                                    return next;
                                  });
                                }
                              }}
                            />
                            <span className="fresher-toggle-slider"></span>
                          </span>
                          <span className="fresher-toggle-label">
                            Fresher
                          </span>
                        </label>
                        <span className="onboarding-step-plain-indicator">
                          Step {getStepNumberById("experience")} of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {isFresher ? (
                      <div className="p-4 rounded-3 onboarding-fresher-mode-box text-center">
                        <div className="onboarding-fresher-mode-badge mb-2">Fresher Confirmed</div>
                        <div className="small fw-semibold text-dark">
                          Marked as Fresher — no prior employment history required
                        </div>
                        <div className="extra-small text-muted mt-1">
                          Turn off the Fresher toggle above if you want to add previous employers.
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                          <div>
                            <h6 className="fw-bold mb-0 text-dark">Past Work Experience</h6>
                            <span className="extra-small text-muted">
                              Enter prior employment records or toggle Fresher above if none apply.
                            </span>
                          </div>
                          <Button variant="outline-success" size="sm" className="rounded-pill px-3 extra-small" onClick={addExperienceRow}>
                            <FaPlus className="me-1" /> Add Another Experience
                          </Button>
                        </div>

                        {formData.experience.map((exp, idx) => (
                          <Card key={idx} className="p-3.5 bg-white border rounded-3 mb-3 shadow-xs">
                            <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom">
                              <div className="d-flex align-items-center gap-2">
                                <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle extra-small rounded-pill">
                                  Record #{idx + 1}
                                </span>
                                <span className="fw-bold small text-dark">
                                  {exp.companyName || exp.prevCompany ? `${exp.companyName || exp.prevCompany} ${exp.designation ? `— ${exp.designation}` : ""}` : `Experience Record #${idx + 1}`}
                                </span>
                              </div>
                              {formData.experience.length > 1 && (
                                <Button variant="outline-danger" size="sm" className="py-0 px-2 extra-small rounded-pill" onClick={() => removeExperienceRow(idx)}>
                                  <FaTrash className="me-1" /> Remove
                                </Button>
                              )}
                            </div>

                            {/* Row 1: Previous Company & Job Title */}
                            <Row className="g-2 mb-2">
                              <Col md={6} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">
                                    Previous Company / Employer Name <span className="text-danger">*</span>
                                  </Form.Label>
                                  <Form.Control
                                    size="sm"
                                    placeholder="Enter previous organization name"
                                    value={exp.companyName || exp.prevCompany || ""}
                                    isInvalid={Boolean(formErrors[`exp_company_${idx}`])}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].companyName = e.target.value;
                                      arr[idx].prevCompany = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                      if (formErrors[`exp_company_${idx}`]) {
                                        setFormErrors((p) => ({ ...p, [`exp_company_${idx}`]: "" }));
                                      }
                                    }}
                                  />
                                  {formErrors[`exp_company_${idx}`] && (
                                    <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                      {formErrors[`exp_company_${idx}`]}
                                    </Form.Control.Feedback>
                                  )}
                                </Form.Group>
                              </Col>
                              <Col md={6} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">
                                    Job Title / Designation <span className="text-danger">*</span>
                                  </Form.Label>
                                  <Form.Control
                                    size="sm"
                                    placeholder="Enter job title / role"
                                    value={exp.designation || ""}
                                    isInvalid={Boolean(formErrors[`exp_designation_${idx}`])}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].designation = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                      if (formErrors[`exp_designation_${idx}`]) {
                                        setFormErrors((p) => ({ ...p, [`exp_designation_${idx}`]: "" }));
                                      }
                                    }}
                                  />
                                  {formErrors[`exp_designation_${idx}`] && (
                                    <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                      {formErrors[`exp_designation_${idx}`]}
                                    </Form.Control.Feedback>
                                  )}
                                </Form.Group>
                              </Col>
                            </Row>

                            {/* Row 2: Duration, Salary & Status */}
                            <Row className="g-2 mb-2">
                              <Col md={4} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">Experience Duration</Form.Label>
                                  <Form.Control
                                    size="sm"
                                    placeholder="Enter total duration (e.g. 2 Years)"
                                    value={exp.experience || exp.experienceYears || ""}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].experience = e.target.value;
                                      arr[idx].experienceYears = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                    }}
                                  />
                                </Form.Group>
                              </Col>
                              <Col md={4} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">Salary / Last Drawn CTC</Form.Label>
                                  <Form.Control
                                    size="sm"
                                    placeholder="Enter last drawn compensation"
                                    value={exp.salary || ""}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].salary = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                    }}
                                  />
                                </Form.Group>
                              </Col>
                              <Col md={4} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">Employment Status</Form.Label>
                                  <Form.Select
                                    size="sm"
                                    value={exp.employmentStatus || (exp.isCurrentJob ? "CURRENTLY_EMPLOYED" : "RELIEVED")}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].employmentStatus = e.target.value;
                                      if (e.target.value === "CURRENTLY_EMPLOYED") {
                                        arr[idx].isCurrentJob = true;
                                      }
                                      setFormData({ ...formData, experience: arr });
                                    }}
                                  >
                                    <option value="RELIEVED">Relieved / Ex-Employee</option>
                                    <option value="CURRENTLY_EMPLOYED">Currently Employed</option>
                                    <option value="RESIGNED">Resigned / Serving Notice</option>
                                  </Form.Select>
                                </Form.Group>
                              </Col>
                            </Row>

                            {/* Row 3: Dates & Current Job Toggle */}
                            <Row className="g-2 mb-2">
                              <Col md={4} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">
                                    Start Date <span className="text-danger">*</span>
                                  </Form.Label>
                                  <Form.Control
                                    size="sm"
                                    type="date"
                                    value={exp.startDate ? String(exp.startDate).split("T")[0] : ""}
                                    isInvalid={Boolean(formErrors[`exp_startDate_${idx}`])}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].startDate = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                      if (formErrors[`exp_startDate_${idx}`] || formErrors[`exp_dates_${idx}`]) {
                                        setFormErrors((p) => ({ ...p, [`exp_startDate_${idx}`]: "", [`exp_dates_${idx}`]: "" }));
                                      }
                                    }}
                                  />
                                  {formErrors[`exp_startDate_${idx}`] && (
                                    <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                      {formErrors[`exp_startDate_${idx}`]}
                                    </Form.Control.Feedback>
                                  )}
                                </Form.Group>
                              </Col>
                              <Col md={4} xs={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">
                                    End Date {exp.isCurrentJob && "(Present)"}
                                  </Form.Label>
                                  <Form.Control
                                    size="sm"
                                    type="date"
                                    disabled={Boolean(exp.isCurrentJob)}
                                    value={!exp.isCurrentJob && exp.endDate ? String(exp.endDate).split("T")[0] : ""}
                                    isInvalid={Boolean(formErrors[`exp_dates_${idx}`])}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].endDate = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                      if (formErrors[`exp_dates_${idx}`]) {
                                        setFormErrors((p) => ({ ...p, [`exp_dates_${idx}`]: "" }));
                                      }
                                    }}
                                  />
                                  {formErrors[`exp_dates_${idx}`] && (
                                    <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                      {formErrors[`exp_dates_${idx}`]}
                                    </Form.Control.Feedback>
                                  )}
                                </Form.Group>
                              </Col>
                              <Col md={4} xs={12} className="d-flex align-items-end pb-1">
                                <Form.Check
                                  type="checkbox"
                                  id={`isCurrentJob-${idx}`}
                                  label="Is Current Employer"
                                  checked={Boolean(exp.isCurrentJob)}
                                  onChange={(e) => {
                                    const arr = [...formData.experience];
                                    arr[idx].isCurrentJob = e.target.checked;
                                    if (e.target.checked) {
                                      arr[idx].employmentStatus = "CURRENTLY_EMPLOYED";
                                      arr[idx].endDate = "";
                                    } else {
                                      arr[idx].employmentStatus = "RELIEVED";
                                    }
                                    setFormData({ ...formData, experience: arr });
                                  }}
                                  className="extra-small fw-semibold text-dark mb-1"
                                />
                              </Col>
                            </Row>

                            {/* Row 4: Notice Period & Expected LWD (if current job or serving notice) */}
                            {(exp.isCurrentJob || exp.employmentStatus === "RESIGNED") && (
                              <Row className="g-2 mb-2 p-2 bg-white rounded-2 border border-light-subtle">
                                <Col md={6} xs={12}>
                                  <Form.Group>
                                    <Form.Label className="extra-small fw-bold">Notice Period</Form.Label>
                                    <Form.Control
                                      size="sm"
                                      placeholder="Enter notice period (e.g. 30 Days)"
                                      value={exp.noticePeriod || ""}
                                      onChange={(e) => {
                                        const arr = [...formData.experience];
                                        arr[idx].noticePeriod = e.target.value;
                                        setFormData({ ...formData, experience: arr });
                                      }}
                                    />
                                  </Form.Group>
                                </Col>
                                <Col md={6} xs={12}>
                                  <Form.Group>
                                    <Form.Label className="extra-small fw-bold">Last Working Date</Form.Label>
                                    <Form.Control
                                      size="sm"
                                      type="date"
                                      value={exp.expectedLastWorkingDate ? String(exp.expectedLastWorkingDate).split("T")[0] : ""}
                                      onChange={(e) => {
                                        const arr = [...formData.experience];
                                        arr[idx].expectedLastWorkingDate = e.target.value;
                                        setFormData({ ...formData, experience: arr });
                                      }}
                                    />
                                  </Form.Group>
                                </Col>
                              </Row>
                            )}

                            {/* Row 5: Roles & Responsibilities */}
                            <Row className="g-2 mb-2">
                              <Col md={12}>
                                <Form.Group>
                                  <Form.Label className="extra-small fw-bold">Roles, Responsibilities &amp; Projects</Form.Label>
                                  <Form.Control
                                    as="textarea"
                                    rows={2}
                                    size="sm"
                                    placeholder="Brief overview of key accomplishments, tech stack, and responsibilities handled"
                                    value={exp.description || exp.roleDescription || ""}
                                    onChange={(e) => {
                                      const arr = [...formData.experience];
                                      arr[idx].description = e.target.value;
                                      arr[idx].roleDescription = e.target.value;
                                      setFormData({ ...formData, experience: arr });
                                    }}
                                  />
                                </Form.Group>
                              </Col>
                            </Row>

                            {/* Row 6: Compact Experience Document Upload with drag & drop */}
                            <div className="pt-2 border-top mt-2 d-flex flex-column gap-2">
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                <span className="extra-small text-muted fw-medium">Document type</span>
                                <Form.Select
                                  className="onboarding-col-w220-sm"
                                  value={exp.docType || "EXPERIENCE_LETTER"}
                                  onChange={(e) => {
                                    const arr = [...formData.experience];
                                    arr[idx].docType = e.target.value;
                                    setFormData({ ...formData, experience: arr });
                                  }}
                                >
                                  <option value="EXPERIENCE_LETTER">Experience Letter</option>
                                  <option value="PAYSLIP">Salary Slip / Payslip</option>
                                  <option value="RELIEVING_LETTER">Relieving Letter</option>
                                  <option value="APPOINTMENT_LETTER">Appointment Letter</option>
                                  <option value="OTHER">Other Credential</option>
                                </Form.Select>
                              </div>
                              <DocumentUploadBox
                                compact
                                label="Attach document (optional)"
                                docUrl={exp.experienceLetterUrl || exp.payslipUrl || exp.relievingLetterUrl || exp.documentUrl}
                                file={exp.experienceDocFile}
                                onFileChange={(file) => {
                                  const arr = [...formData.experience];
                                  arr[idx].experienceDocFile = file;
                                  arr[idx].experienceDocName = file.name;
                                  setFormData({ ...formData, experience: arr });
                                }}
                                onFileRemove={() => {
                                  const arr = [...formData.experience];
                                  arr[idx].experienceDocFile = null;
                                  arr[idx].experienceDocName = "";
                                  arr[idx].experienceLetterUrl = "";
                                  arr[idx].documentUrl = "";
                                  setFormData({ ...formData, experience: arr });
                                }}
                                fieldName={`experienceDoc_${idx}`}
                                required={false}
                              />
                            </div>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Residential Address */}
                {activeFormTab === "address" && (
                  <div>
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaHome size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2">
                            <h5 className="onboarding-step-title mb-0">Residential Address</h5>
                            {!isSectionMandatory("address") && (
                              <span className="onboarding-section-optional-tag">Optional</span>
                            )}
                          </div>
                          <div className="extra-small text-muted">Permanent and current correspondence addresses</div>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-3">
                        <Button variant="outline-secondary" size="sm" className="extra-small py-1 px-2.5" onClick={addAddressRow}>
                          <FaPlus size={10} className="me-1" /> Add address
                        </Button>
                        <span className="onboarding-step-plain-indicator">
                          Step {getStepNumberById("address")} of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {formData.addresses.map((addr, idx) => (
                      <Card key={idx} className="p-3.5 bg-white border rounded-3 mb-3 shadow-xs" style={{ overflow: "visible" }}>
                        <div className="d-flex justify-content-between align-items-center mb-2.5 pb-2 border-bottom flex-wrap gap-2">
                          <span className="fw-bold small text-dark">Address #{idx + 1}</span>
                          <div className="d-flex align-items-center gap-2">
                            {idx > 0 && formData.addresses[0] && (
                              <Button
                                variant="outline-secondary"
                                size="sm"
                                className="py-0 px-2.5 extra-small rounded-pill fw-semibold"
                                onClick={() => {
                                  const primaryAddr = formData.addresses[0];
                                  const arr = [...formData.addresses];
                                  arr[idx] = {
                                    ...arr[idx],
                                    addressLine1: primaryAddr.addressLine1 || primaryAddr.address1 || "",
                                    address1: primaryAddr.addressLine1 || primaryAddr.address1 || "",
                                    addressLine2: primaryAddr.addressLine2 || "",
                                    city: primaryAddr.city || "",
                                    state: primaryAddr.state || "",
                                    country: primaryAddr.country || "India",
                                    pincode: primaryAddr.pincode || "",
                                  };
                                  setFormData({ ...formData, addresses: arr });
                                }}
                              >
                                Same as Address #1
                              </Button>
                            )}
                            {formData.addresses.length > 1 && (
                              <Button variant="outline-danger" size="sm" className="py-0 px-2 extra-small rounded-pill" onClick={() => removeAddressRow(idx)}>
                                <FaTrash className="me-1" /> Remove
                              </Button>
                            )}
                          </div>
                        </div>
                        <Row className="g-2 mb-2">
                          <Col md={4} xs={12}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">Address Type</Form.Label>
                              <Form.Select
                                size="sm"
                                value={addr.addressType || "Permanent"}
                                onChange={(e) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].addressType = e.target.value;
                                  setFormData({ ...formData, addresses: arr });
                                }}
                              >
                                <option value="Permanent">Permanent</option>
                                <option value="Current">Current / Present</option>
                              </Form.Select>
                            </Form.Group>
                          </Col>
                          <Col md={8} xs={12}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                Address Line 1 {isSectionMandatory("address") && <span className="text-danger">*</span>}
                              </Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="House / Flat No, Street, Apartment"
                                value={addr.addressLine1 || addr.address1 || ""}
                                isInvalid={Boolean(formErrors[`addr_line1_${idx}`])}
                                onChange={(e) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].addressLine1 = e.target.value;
                                  arr[idx].address1 = e.target.value;
                                  setFormData({ ...formData, addresses: arr });
                                  if (formErrors[`addr_line1_${idx}`]) {
                                    setFormErrors((prev) => ({ ...prev, [`addr_line1_${idx}`]: "" }));
                                  }
                                }}
                              />
                              {formErrors[`addr_line1_${idx}`] && (
                                <Form.Control.Feedback type="invalid" className="extra-small">
                                  {formErrors[`addr_line1_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>
                          </Col>
                        </Row>
                        <Row className="g-2">
                          <Col md={3} xs={6}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                City {isSectionMandatory("address") && <span className="text-danger">*</span>}
                              </Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="City"
                                value={addr.city || ""}
                                isInvalid={Boolean(formErrors[`addr_city_${idx}`])}
                                onChange={(e) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].city = e.target.value;
                                  setFormData({ ...formData, addresses: arr });
                                  if (formErrors[`addr_city_${idx}`]) {
                                    setFormErrors((prev) => ({ ...prev, [`addr_city_${idx}`]: "" }));
                                  }
                                }}
                              />
                              {formErrors[`addr_city_${idx}`] && (
                                <Form.Control.Feedback type="invalid" className="extra-small">
                                  {formErrors[`addr_city_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>
                          </Col>
                          <Col md={3} xs={6}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                State {isSectionMandatory("address") && <span className="text-danger">*</span>}
                              </Form.Label>
                              <StateSearchDropdown
                                value={addr.state || ""}
                                placeholder="Select State"
                                onChange={(val) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].state = val;
                                  setFormData({ ...formData, addresses: arr });
                                  if (formErrors[`addr_state_${idx}`]) {
                                    setFormErrors((prev) => ({ ...prev, [`addr_state_${idx}`]: "" }));
                                  }
                                }}
                              />
                              {formErrors[`addr_state_${idx}`] && (
                                <div className="text-danger extra-small mt-1">
                                  {formErrors[`addr_state_${idx}`]}
                                </div>
                              )}
                            </Form.Group>
                          </Col>
                          <Col md={3} xs={6}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">Country</Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="India"
                                value={addr.country || "India"}
                                onChange={(e) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].country = e.target.value;
                                  setFormData({ ...formData, addresses: arr });
                                }}
                              />
                            </Form.Group>
                          </Col>
                          <Col md={3} xs={6}>
                            <Form.Group>
                              <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                PIN Code {isSectionMandatory("address") && <span className="text-danger">*</span>}
                              </Form.Label>
                              <Form.Control
                                size="sm"
                                placeholder="Pincode"
                                maxLength={6}
                                value={addr.pincode || ""}
                                isInvalid={Boolean(formErrors[`addr_pincode_${idx}`])}
                                onChange={(e) => {
                                  const arr = [...formData.addresses];
                                  arr[idx].pincode = e.target.value;
                                  setFormData({ ...formData, addresses: arr });
                                  if (formErrors[`addr_pincode_${idx}`]) {
                                    setFormErrors((prev) => ({ ...prev, [`addr_pincode_${idx}`]: "" }));
                                  }
                                }}
                              />
                              {formErrors[`addr_pincode_${idx}`] && (
                                <Form.Control.Feedback type="invalid" className="extra-small">
                                  {formErrors[`addr_pincode_${idx}`]}
                                </Form.Control.Feedback>
                              )}
                            </Form.Group>
                          </Col>
                        </Row>
                      </Card>
                    ))}
                  </div>
                )}

                {/* Tab: Compensation */}
                {activeFormTab === "compensation" && (
                  <div>
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaMoneyBillWave size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2">
                            <h5 className="onboarding-step-title mb-0">Salary Structure</h5>
                            {!isSectionMandatory("salary") && (
                              <span className="onboarding-section-optional-tag">Optional</span>
                            )}
                          </div>
                          <div className="extra-small text-muted">Annual CTC, allowances, stipend or engagement compensation</div>
                        </div>
                      </div>
                      <span className="onboarding-step-plain-indicator">
                        Step {getStepNumberById("compensation")} of {formTabs.length}
                      </span>
                    </div>
                    <CompensationCard
                      data={formData}
                      errors={formErrors}
                      isEditMode={true}
                      isMandatory={isSectionMandatory("salary")}
                      onChange={(field, val) => {
                        if (field === "compensation") {
                          setFormData((prev) => ({
                            ...prev,
                            compensation: val,
                            compensationType: val.compensationType || prev.compensationType,
                            compensationAmount: (val.compensationType === "UNPAID" || val.isUnpaid) ? "" : (val.annualCtc || val.stipendAmount || val.contractRate || prev.compensationAmount),
                            salary: (val.compensationType === "UNPAID" || val.isUnpaid) ? "UNPAID" : (val.annualCtc || val.stipendAmount || val.contractRate || prev.salary),
                            isUnpaid: Boolean(val.isUnpaid || val.compensationType === "UNPAID"),
                          }));
                          if (formErrors.annualCtc || formErrors.salary || formErrors.compensationAmount || formErrors.stipendAmount || formErrors.contractRate) {
                            setFormErrors((prev) => {
                              const cp = { ...prev };
                              delete cp.annualCtc;
                              delete cp.salary;
                              delete cp.compensationAmount;
                              delete cp.stipendAmount;
                              delete cp.contractRate;
                              return cp;
                            });
                          }
                        } else {
                          setFormData((prev) => ({ ...prev, [field]: val }));
                        }
                      }}
                    />
                  </div>
                )}

                {/* Bank, Statutory & Identity */}
                {activeFormTab === "documents" && (
                  <div>
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaUniversity size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2">
                            <h5 className="onboarding-step-title mb-0">Bank &amp; Statutory</h5>
                            {!isSectionMandatory("bankStatutory") && (
                              <span className="onboarding-section-optional-tag">Optional</span>
                            )}
                          </div>
                          <div className="extra-small text-muted">Identity proofs, bank disbursement details, UAN and ESI</div>
                        </div>
                      </div>
                      <span className="onboarding-step-plain-indicator">
                        Step {getStepNumberById("documents")} of {formTabs.length}
                      </span>
                    </div>
                    {formData.piiMasked && (
                      <Alert variant="secondary" className="extra-small py-2 px-3 rounded-3 mb-3 d-flex align-items-center gap-2">
                        <FaLock className="flex-shrink-0" />
                        <span>Hidden: you don&apos;t have permission to view. Masked values are read-only and will not be modified on save.</span>
                      </Alert>
                    )}
                    {/* Document Overview Summary Banner */}
                    <DocumentSummary docData={formData} piiMasked={Boolean(formData.piiMasked)} />

                    {/* 1. Identity & Government Documents */}
                    <IdentityDetailsCard
                      data={formData}
                      isEditMode={!formData.piiMasked}
                      piiMasked={Boolean(formData.piiMasked)}
                      errors={formErrors}
                      isMandatory={isSectionMandatory("bankStatutory")}
                      onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                    />

                    {/* 2. Bank Account Details & Passbook Proof */}
                    {(formData.compensationType === "UNPAID" || formData.isUnpaid || formData.professional?.some((p) => p.compensationType === "UNPAID" || p.isUnpaid)) ? (
                      <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white overflow-hidden">
                        <Card.Header className="bg-white border-bottom py-3 px-4 d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center" style={{ gap: "14px" }}>
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center me-3"
                              style={{
                                width: 38,
                                height: 38,
                                minWidth: 38,
                                marginRight: "14px",
                                background: "#F1F5F9",
                                color: "#475569",
                                fontSize: 18,
                                border: "1px solid var(--ink-border, #E2E8F0)",
                              }}
                            >
                              <FaUniversity />
                            </div>
                            <div>
                              <h6 className="fw-bold text-dark mb-0">Bank Account & Disbursement</h6>
                              <span className="extra-small text-muted">Primary banking and salary disbursement account details</span>
                            </div>
                          </div>
                          <Badge style={{ backgroundColor: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0" }} className="rounded-pill extra-small px-2.5 py-1">
                            <FaCheck className="me-1" /> Exempted (Unpaid)
                          </Badge>
                        </Card.Header>
                        <Card.Body className="p-4">
                          <div className="p-3 rounded-3 border extra-small d-flex align-items-center gap-3" style={{ background: "#ECFDF5", borderColor: "#A7F3D0", color: "var(--ink-primary, #0F172A)" }}>
                            <div
                              className="rounded-circle p-2 d-flex align-items-center justify-content-center flex-shrink-0"
                              style={{ background: "#D1FAE5", color: "#059669" }}
                            >
                              <FaCheckCircle size={18} />
                            </div>
                            <div>
                              <div className="fw-bold fs-7 mb-0.5">Bank Details & Salary Setup Exempted</div>
                              <span className="text-muted">
                                This candidate is registered under <strong>Unpaid Compensation</strong> (Volunteer / Unpaid Internship). Bank account information and statutory payroll records are exempted and will not be marked as pending.
                              </span>
                            </div>
                          </div>
                        </Card.Body>
                      </Card>
                    ) : (
                      <BankDetailsCard
                        data={formData}
                        isEditMode={!formData.piiMasked}
                        piiMasked={Boolean(formData.piiMasked)}
                        compactUpload={true}
                        errors={formErrors}
                        isMandatory={isSectionMandatory("bankStatutory")}
                        onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                        onPassbookChange={(file) => {
                          setFormData((prev) => ({
                            ...prev,
                            passbookFile: file,
                            passbookFileName: file?.name || "",
                          }));
                        }}
                        onPassbookRemove={() => {
                          setFormData((prev) => ({
                            ...prev,
                            passbookFile: null,
                            passbookFileName: "",
                            passbookUrl: "",
                          }));
                        }}
                        onPassbookPreview={handleOpenDocPreview}
                      />
                    )}

                    {/* 3. Statutory Compliance (EPF / ESI / UAN) */}
                    <StatutoryDetailsCard
                      data={formData}
                      isEditMode={!formData.piiMasked}
                      piiMasked={Boolean(formData.piiMasked)}
                      errors={formErrors}
                      onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                    />
                  </div>
                )}

                {/* Family & Emergency */}
                {activeFormTab === "family" && (
                  <div>
                    <div className="onboarding-compact-step-header">
                      <div className="d-flex align-items-center gap-2.5 min-w-0">
                        <span className="onboarding-step-icon-dot">
                          <FaUsers size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="d-flex align-items-center gap-2">
                            <h5 className="onboarding-step-title mb-0">Family &amp; Emergency Contacts</h5>
                            {!isSectionMandatory("family") && (
                              <span className="onboarding-section-optional-tag">Optional</span>
                            )}
                          </div>
                          <div className="extra-small text-muted">Primary emergency contact and family members</div>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-3">
                        <Button variant="outline-secondary" size="sm" className="extra-small py-1 px-2.5 d-flex align-items-center gap-1" onClick={addFamilyContactRow}>
                          <FaPlus size={10} /> Add contact
                        </Button>
                        <span className="onboarding-step-plain-indicator">
                          Step {getStepNumberById("family")} of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {formData.familyContacts.map((contact, idx) => (
                      <Card key={idx} className="border-0 shadow-sm rounded-4 mb-4 bg-white overflow-hidden">
                        <Card.Header className="bg-white border-bottom py-3 px-4 d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center" style={{ gap: "14px" }}>
                            <div
                              className={(idx === 0 ? "company-badge-primary rounded-circle" : "company-badge-secondary rounded-circle") + " me-3"}
                              style={{ marginRight: "14px", minWidth: 38 }}
                            >
                              <FaUsers />
                            </div>
                            <div>
                              <h6 className="fw-bold text-dark mb-0">
                                {idx === 0 ? "Primary Emergency Contact" : `Family Member #${idx + 1}`}
                              </h6>
                              <span className="extra-small text-muted">
                                {contact.name ? `${contact.name} (${contact.relationship || "Father"})` : "Contact Details"}
                              </span>
                            </div>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            {idx === 0 && (
                              <Badge bg="success-subtle" className="text-success border border-success-subtle rounded-pill extra-small px-2.5 py-1">
                                Primary
                              </Badge>
                            )}
                            {formData.familyContacts.length > 1 && (
                              <Button
                                variant="outline-danger"
                                size="sm"
                                className="py-1 px-2.5 extra-small rounded-pill d-flex align-items-center gap-1"
                                onClick={() => removeFamilyContactRow(idx)}
                              >
                                <FaTrash size={11} /> Remove
                              </Button>
                            )}
                          </div>
                        </Card.Header>
                        <Card.Body className="p-4">
                          <Row className="g-3 mb-3">
                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                  Full Name {idx === 0 && isSectionMandatory("family") && <span className="text-danger">*</span>}
                                </Form.Label>
                                <Form.Control
                                  size="sm"
                                  placeholder="Contact Person Name"
                                  value={contact.name || ""}
                                  isInvalid={Boolean(formErrors[`family_name_${idx}`])}
                                  onChange={(e) => {
                                    const arr = [...formData.familyContacts];
                                    arr[idx].name = e.target.value;
                                    setFormData({ ...formData, familyContacts: arr });
                                    if (formErrors[`family_name_${idx}`]) {
                                      setFormErrors((prev) => ({ ...prev, [`family_name_${idx}`]: "" }));
                                    }
                                  }}
                                />
                                {formErrors[`family_name_${idx}`] && (
                                  <Form.Control.Feedback type="invalid" className="extra-small">
                                    {formErrors[`family_name_${idx}`]}
                                  </Form.Control.Feedback>
                                )}
                              </Form.Group>
                            </Col>
                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                  Relationship {idx === 0 && isSectionMandatory("family") && <span className="text-danger">*</span>}
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={contact.relationship || "Father"}
                                  onChange={(e) => {
                                    const arr = [...formData.familyContacts];
                                    arr[idx].relationship = e.target.value;
                                    setFormData({ ...formData, familyContacts: arr });
                                  }}
                                >
                                  <option value="Father">Father</option>
                                  <option value="Mother">Mother</option>
                                  <option value="Spouse">Spouse</option>
                                  <option value="Brother">Brother</option>
                                  <option value="Sister">Sister</option>
                                  <option value="Son">Son</option>
                                  <option value="Daughter">Daughter</option>
                                  <option value="Guardian">Guardian</option>
                                  <option value="Friend">Friend / Colleague</option>
                                </Form.Select>
                              </Form.Group>
                            </Col>
                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-dark text-uppercase">
                                  Mobile Phone {idx === 0 && isSectionMandatory("family") && <span className="text-danger">*</span>}
                                </Form.Label>
                                <Form.Control
                                  size="sm"
                                  placeholder="10-digit Phone Number"
                                  maxLength={15}
                                  value={contact.phone || ""}
                                  isInvalid={Boolean(formErrors[`family_phone_${idx}`])}
                                  onChange={(e) => {
                                    const arr = [...formData.familyContacts];
                                    arr[idx].phone = e.target.value.replace(/[^\d+]/g, "").slice(0, 15);
                                    setFormData({ ...formData, familyContacts: arr });
                                    if (formErrors[`family_phone_${idx}`]) {
                                      setFormErrors((prev) => ({ ...prev, [`family_phone_${idx}`]: "" }));
                                    }
                                  }}
                                />
                                {formErrors[`family_phone_${idx}`] && (
                                  <Form.Control.Feedback type="invalid" className="extra-small">
                                    {formErrors[`family_phone_${idx}`]}
                                  </Form.Control.Feedback>
                                )}
                              </Form.Group>
                            </Col>
                          </Row>

                          <Row className="g-3">
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label>Email address</Form.Label>
                                <Form.Control
                                  size="sm"
                                  type="email"
                                  placeholder="Enter contact email address"
                                  value={contact.email || ""}
                                  onChange={(e) => {
                                    const arr = [...formData.familyContacts];
                                    arr[idx].email = e.target.value.trim();
                                    setFormData({ ...formData, familyContacts: arr });
                                  }}
                                />
                              </Form.Group>
                            </Col>
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label>Occupation</Form.Label>
                                <Form.Control
                                  size="sm"
                                  placeholder="Enter occupation / profession"
                                  value={contact.occupation || ""}
                                  onChange={(e) => {
                                    const arr = [...formData.familyContacts];
                                    arr[idx].occupation = e.target.value;
                                    setFormData({ ...formData, familyContacts: arr });
                                  }}
                                />
                              </Form.Group>
                            </Col>
                          </Row>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                )}

                {/* HR Onboarding Review */}
                {activeFormTab === "review" && (() => {
                  const missingReviewSteps = formTabs
                    .filter((t) => t.id !== "review")
                    .map((t) => {
                      const shouldCheck = isWizardSectionRequired(t.id) || Boolean(hasSectionDataMap[t.id]);
                      if (!shouldCheck) return null;
                      const check = validateSection(t.id);
                      if (check.isValid) return null;
                      return {
                        id: t.id,
                        stepNum: getStepNumberById(t.id),
                        label: t.sidebarLabel,
                        reason: Object.values(check.errors)[0] || "Required details missing",
                      };
                    })
                    .filter(Boolean);

                  const resolvedBranchName =
                    ((isOwnerUser
                      ? contextBranches?.find((b) => String(b._id || b.id) === String(formData.primaryBranchId || creatorBranchId))?.branchName
                      : creatorBranch?.branchName) ||
                      creatorBranch?.branchName ||
                      organization?.organizationName ||
                      "—");

                  const resolvedRoleName =
                    assignableRoles.find((r) => String(r._id) === String(formData.roleId))?.roleName || "—";

                  const resolvedManager = (() => {
                    const mgrId = formData.reportingManager ?? formData.professional?.[0]?.reportedTo;
                    if (!mgrId) return "Not assigned";
                    const foundMgr = employees.find((e) => (e._id || e.id) === mgrId);
                    return foundMgr ? `${foundMgr.firstName} ${foundMgr.lastName || ""}`.trim() : "Assigned";
                  })();

                  const eduCount = [
                    formData.sslcSchoolName,
                    formData.hscSchoolName,
                    formData.itiinstituteName,
                    formData.diplomainstitution,
                    formData.ugInstituteName || formData.ugDegree,
                    formData.pgInstituteName || formData.pgDegree,
                    formData.phdInstituteName || formData.phdResearchArea,
                  ].filter((v) => Boolean(v && String(v).trim())).length;

                  const filledAddresses = (formData.addresses || []).filter((a) =>
                    Boolean(a.addressLine1?.trim() || a.address1?.trim() || a.city?.trim() || a.state?.trim())
                  );
                  const primaryAddr = filledAddresses[0];

                  const filledContacts = (formData.familyContacts || []).filter((c) =>
                    Boolean(c.name?.trim() || c.phone?.trim())
                  );
                  const primaryContact = filledContacts[0];

                  const filledExps = (formData.experience || []).filter((ex) =>
                    Boolean(ex.companyName?.trim() || ex.prevCompany?.trim() || ex.designation?.trim())
                  );

                  const compObj = formData.compensation || {};
                  const compType = compObj.compensationType || formData.compensationType || (isCandidateUnpaidForm ? "UNPAID" : "SALARY");

                  const profDoc = formData.professional?.[0];
                  const reviewCards = [
                    {
                      id: "personal",
                      title: "Personal",
                      facts: [
                        `${formData.firstName || "—"} ${formData.lastName || ""}`.trim(),
                        formData.email || "No email",
                        `${formData.countryCode || "+91"} ${formData.mobileNo || "—"} · ${formData.gender || "—"}`,
                      ],
                    },
                    {
                      id: "professional",
                      title: "Company & Role",
                      facts: [
                        `${resolvedBranchName} · ${resolvedRoleName}`,
                        `${formData.department || "No dept"} · ${formData.designation || "No desig"}`,
                        `${formData.employmentType || "—"} · Join ${formData.joiningDate ? new Date(formData.joiningDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"} · Mgr: ${resolvedManager}`,
                      ],
                      preview: profDoc?.docFile || profDoc?.docUrl ? { fileOrUrl: profDoc.docFile || profDoc.docUrl, label: profDoc.docName || "Document" } : null,
                    },
                    {
                      id: "compensation",
                      title: "Salary",
                      facts: isCandidateUnpaidForm
                        ? ["Unpaid engagement", "Payroll deductions exempted", "—"]
                        : [
                            `Type: ${compType}`,
                            compType === "STIPEND"
                              ? `Stipend: ₹ ${Number(compObj.stipendAmount || 0).toLocaleString("en-IN")}/mo`
                              : compType === "CONTRACT_PAYMENT" || compType === "CONTRACT"
                              ? `Rate: ₹ ${Number(compObj.contractRate || 0).toLocaleString("en-IN")}`
                              : `Annual CTC: ₹ ${Number(compObj.annualCtc || formData.compensationAmount || 0).toLocaleString("en-IN")}`,
                            compType === "SALARY"
                              ? `Monthly gross: ₹ ${Number(compObj.monthlyGross || 0).toLocaleString("en-IN")}`
                              : `Effective: ${compObj.effectiveDate || "Joining date"}`,
                          ],
                    },
                    {
                      id: "documents",
                      title: "Bank & Statutory",
                      facts: formData.piiMasked
                        ? ["Hidden: you don't have permission to view", `Bank: ${formData.bankName || "—"}`, `Aadhaar/PAN masked`]
                        : [
                            `${formData.bankName || "Bank not added"} · A/C ${formData.accountNo || "—"}`,
                            `IFSC: ${formData.ifsc || "—"} · PAN: ${formData.panNo || "—"}`,
                            `Aadhaar: ${formData.aadhaarNo || "—"}${formData.uanNo ? ` · UAN: ${formData.uanNo}` : ""}`,
                          ],
                      preview: formData.passbookFile || formData.passbookUrl ? { fileOrUrl: formData.passbookFile || formData.passbookUrl, label: "Passbook" } : null,
                    },
                    {
                      id: "address",
                      title: "Address",
                      facts: primaryAddr
                        ? [
                            primaryAddr.addressLine1 || primaryAddr.address1 || "—",
                            `${primaryAddr.city || ""}${primaryAddr.state ? `, ${primaryAddr.state}` : ""} ${primaryAddr.pincode || ""}`.trim() || "—",
                            `${filledAddresses.length} address${filledAddresses.length !== 1 ? "es" : ""} added`,
                          ]
                        : ["Not added", "No residential address entered", "Optional"],
                    },
                    {
                      id: "family",
                      title: "Family & Emergency",
                      facts: primaryContact
                        ? [
                            `${primaryContact.name || "—"} (${primaryContact.relationship || "Contact"})`,
                            primaryContact.phone || "No phone",
                            `${filledContacts.length} contact${filledContacts.length !== 1 ? "s" : ""} registered`,
                          ]
                        : ["Not added", "No emergency contact entered", "Optional"],
                    },
                    {
                      id: "education",
                      title: "Education",
                      facts: eduCount > 0
                        ? [
                            `${eduCount} qualification${eduCount !== 1 ? "s" : ""} entered`,
                            formData.ugDegree ? `UG: ${formData.ugDegree}` : formData.hscSchoolName ? `HSC: ${formData.hscSchoolName}` : `SSLC: ${formData.sslcSchoolName || "—"}`,
                            formData.ugYearOfPassing || formData.hscYearOfPassing || formData.sslcYearOfPassing || "—",
                          ]
                        : ["Not added", "No qualifications entered", "Optional"],
                    },
                    {
                      id: "experience",
                      title: "Experience",
                      facts: isFresher
                        ? ["Fresher", "No prior experience", "Optional"]
                        : filledExps.length > 0
                        ? [
                            `${filledExps[0].companyName || filledExps[0].prevCompany || "Employer"}`,
                            filledExps[0].designation || "Role not specified",
                            `${filledExps.length} record${filledExps.length !== 1 ? "s" : ""} entered`,
                          ]
                        : ["Not added", "No prior experience entered", "Optional"],
                    },
                  ];

                  const configuredReqs = (
                    orgPolicy?.documentRequirements?.length
                      ? orgPolicy.documentRequirements
                      : orgDocRequirements
                  ) || [];
                  const existingDocs = Array.isArray(formData.existingDocuments) ? formData.existingDocuments : [];

                  return (
                    <div className="onboarding-review-container">
                      <div className="onboarding-compact-step-header">
                        <div className="d-flex align-items-center gap-2.5 min-w-0">
                          <span className="onboarding-step-icon-dot">
                            <FaClipboardCheck size={15} />
                          </span>
                          <div className="min-w-0">
                            <h5 className="onboarding-step-title mb-0">
                              {editingOnboardingId ? "Review & Save Changes" : "Review & Initialize"}
                            </h5>
                            <div className="extra-small text-muted">
                              Verify entered candidate details before {editingOnboardingId ? "saving changes" : "initializing onboarding"}
                            </div>
                          </div>
                        </div>
                        <span className="onboarding-step-plain-indicator">
                          Step {getStepNumberById("review")} of {formTabs.length}
                        </span>
                      </div>

                      {missingReviewSteps.length > 0 && (
                        <div className="onboarding-review-missing-box mb-3" role="alert">
                          <div className="d-flex align-items-center gap-2 fw-semibold small text-dark mb-1.5">
                            <FaExclamationTriangle className="text-warning flex-shrink-0" size={14} />
                            <span>Complete these required items before submitting:</span>
                          </div>
                          <div className="d-flex flex-column gap-1">
                            {missingReviewSteps.map((item) => (
                              <div key={item.id} className="d-flex align-items-center justify-content-between gap-2 extra-small">
                                <span className="text-dark">
                                  <strong>{item.stepNum}. {item.label}:</strong> {item.reason}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm p-0 extra-small fw-semibold text-decoration-none text-nowrap"
                                  onClick={() => setActiveFormTab(item.id)}
                                >
                                  Go to step &rarr;
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <Row className="g-3 mb-3">
                        {reviewCards.map((card) => {
                          const stepNum = getStepNumberById(card.id);
                          const isDone = Boolean(doneSectionsMap[card.id]);
                          const isReq = isWizardSectionRequired(card.id);
                          return (
                            <Col md={6} xs={12} key={card.id}>
                              <div className="onboarding-review-summary-card h-100">
                                <div className="d-flex justify-content-between align-items-center gap-2 pb-2 mb-2 border-bottom">
                                  <div className="d-flex align-items-center gap-2 min-w-0">
                                    <span className="fw-semibold small text-dark text-truncate">
                                      {stepNum}. {card.title}
                                    </span>
                                    {isDone ? (
                                      <span className="onboarding-review-status done">Done</span>
                                    ) : isReq ? (
                                      <span className="onboarding-review-status required">Required</span>
                                    ) : (
                                      <span className="onboarding-review-status optional">Optional</span>
                                    )}
                                  </div>
                                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                                    {card.preview && (
                                      <button
                                        type="button"
                                        className="btn btn-link btn-sm p-0 extra-small text-decoration-none"
                                        onClick={() => handleOpenDocPreview(card.preview.fileOrUrl, card.preview.label)}
                                      >
                                        View
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-link btn-sm p-0 extra-small fw-semibold text-decoration-none"
                                      onClick={() => setActiveFormTab(card.id)}
                                    >
                                      Edit
                                    </button>
                                  </div>
                                </div>
                                <div className="d-flex flex-column gap-1 extra-small">
                                  {card.facts.map((fact, idx) => (
                                    <div key={idx} className={idx === 0 ? "fw-medium text-dark text-truncate" : "text-muted text-truncate"} title={fact}>
                                      {fact}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </Col>
                          );
                        })}
                      </Row>

                      {configuredReqs.length > 0 && (
                        <div className="onboarding-review-summary-card mb-2">
                          <div className="d-flex justify-content-between align-items-center pb-2 mb-2 border-bottom">
                            <span className="fw-semibold small text-dark">Company proof checklist</span>
                            <span className="extra-small text-muted">{configuredReqs.length} configured</span>
                          </div>
                          <div className="d-flex flex-column gap-2">
                            {configuredReqs.map((reqDoc) => {
                              const docKey = String(reqDoc.documentType || "").toUpperCase().trim();
                              const pendingFile = formData.customProofFiles?.[docKey] || null;
                              const existingMatch = existingDocs.find((d) => {
                                const dType = String(d?.documentType || "").toUpperCase().trim();
                                return dType === docKey || dType.includes(docKey) || docKey.includes(dType);
                              });
                              const statusText = pendingFile
                                ? `Selected: ${pendingFile.name}`
                                : existingMatch
                                ? existingMatch.verificationStatus === "VERIFIED"
                                  ? "Verified"
                                  : existingMatch.verificationStatus === "REJECTED"
                                  ? "Rejected"
                                  : "Pending verification"
                                : "Not uploaded";

                              return (
                                <div key={reqDoc._id || docKey} className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-1 border-bottom last-border-none">
                                  <div className="extra-small min-w-0">
                                    <span className="fw-medium text-dark">{reqDoc.title || docKey}</span>
                                    <span className="text-muted ms-2">
                                      {reqDoc.isRequired ? "Required" : "Optional"} &middot; {statusText}
                                    </span>
                                  </div>
                                  <div className="d-flex align-items-center gap-2">
                                    {(pendingFile || existingMatch?.fileUrl) && (
                                      <button
                                        type="button"
                                        className="btn btn-link btn-sm p-0 extra-small text-decoration-none"
                                        onClick={() => handleOpenDocPreview(pendingFile || existingMatch.fileUrl, reqDoc.title || docKey)}
                                      >
                                        Preview
                                      </button>
                                    )}
                                    <label htmlFor={`custom-proof-upload-${docKey}`} className="btn btn-outline-secondary btn-sm py-0 px-2 extra-small mb-0 cursor-pointer">
                                      {pendingFile || existingMatch ? "Replace" : "Choose file"}
                                    </label>
                                    <input
                                      id={`custom-proof-upload-${docKey}`}
                                      type="file"
                                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                                      style={{ display: "none" }}
                                      onChange={(e) => {
                                        const picked = e.target.files?.[0];
                                        e.target.value = "";
                                        if (picked) {
                                          setFormData((prev) => ({
                                            ...prev,
                                            customProofFiles: {
                                              ...(prev.customProofFiles || {}),
                                              [docKey]: picked,
                                            },
                                          }));
                                        }
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {warningMsg && (
                  <Alert variant="warning" className="mt-3 mb-2 small" dismissible onClose={() => setWarningMsg("")}>
                    <strong>Some follow-up items need attention:</strong> {warningMsg}
                  </Alert>
                )}

                {/* Sticky Bottom Navigation Footer */}
                <div className="onboarding-form-footer mt-3 pt-2.5 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    {activeFormTab !== "personal" && (
                      <button
                        type="button"
                        className="onboarding-nav-btn onboarding-text-btn"
                        onClick={handlePrevStep}
                      >
                        <FaChevronLeft size={10} /> Previous
                      </button>
                    )}
                    <button
                      type="button"
                      className="onboarding-nav-btn onboarding-text-btn text-muted"
                      onClick={handleRequestCancelOnboarding}
                    >
                      {editingOnboardingId ? "Back to workspace" : "Cancel"}
                    </button>
                    {!editingOnboardingId && activeFormTab !== "personal" && doneSectionsMap.personal && (
                      <button
                        type="button"
                        className="onboarding-nav-btn onboarding-outline-btn"
                        disabled={submittingForm}
                        onClick={() => handleOnboardSubmit(null, { saveAsDraft: true })}
                      >
                        {submittingForm ? <LoadingSpinner variant="button" size="sm" /> : <FaSave size={11} />}
                        Save draft
                      </button>
                    )}
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-3 ms-auto">
                    {activeFormTab !== "personal" &&
                      activeFormTab !== "review" &&
                      doneSectionsMap.personal &&
                      doneSectionsMap.professional && (
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 extra-small fw-semibold text-decoration-none"
                          onClick={handleSkipToReview}
                        >
                          Skip to Review &rarr;
                        </button>
                      )}
                    {activeFormTab !== "review" ? (
                      <button
                        type="button"
                        className="onboarding-nav-btn onboarding-next-btn"
                        onClick={handleNextStep}
                      >
                        Continue: {getNextTabById(activeFormTab)?.sidebarLabel || "Next"} <FaChevronRight size={10} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="onboarding-nav-btn onboarding-submit-btn"
                        onClick={handleOnboardSubmit}
                        disabled={submittingForm}
                      >
                        {submittingForm ? (
                          <LoadingSpinner variant="button" size="sm" />
                        ) : editingOnboardingId ? (
                          <FaSave size={13} />
                        ) : (
                          <FaUserCheck size={13} />
                        )}{" "}
                        {editingOnboardingId ? "Save Onboarding Changes" : "Initialize Candidate Onboarding"}
                      </button>
                    )}
                  </div>
                </div>
                  </>
                )}
              </Card.Body>
            </Card>
          </main>
        </div>
      )}

      {/* ========================================================
          MODAL: CREATE LOGIN ACCOUNT (PROVISIONING)
          ======================================================== */}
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
            <FaUserPlus className="text-success" /> Provision Login Account
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleProvisionSubmit}>
          <Modal.Body className="p-4">
            {provisionTarget && !provisionEligibility.allowed && (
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
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="fw-bold mb-0 text-dark">
                    {provisionTarget?.firstName} {provisionTarget?.lastName}
                  </h6>
                  <span className="extra-small text-muted">{provisionTarget?.email}</span>
                </div>
                <Badge bg="dark"><code>{provisionTarget?.employeeCode}</code></Badge>
              </div>
              <div className="extra-small text-muted mt-2">
                Department: <strong>{provisionTarget?.department || "General"}</strong> | Designation: <strong>{provisionTarget?.designation || "Employee"}</strong>
              </div>
            </Card>

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Assign Allowed Role *</Form.Label>
              <Form.Select
                value={provisionForm.roleId}
                onChange={(e) => setProvisionForm({ ...provisionForm, roleId: e.target.value })}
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
              <Form.Label className="small fw-bold">Initial Temporary Password *</Form.Label>
              <InputGroup>
                <Form.Control
                  type={provisionForm.showPass ? "text" : "password"}
                  value={provisionForm.password}
                  onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                  placeholder="Min 8 chars, letter & number"
                  minLength={8}
                  required
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setProvisionForm((p) => ({ ...p, showPass: !p.showPass }))}
                >
                  {provisionForm.showPass ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
              <div className="d-flex flex-wrap gap-2 mt-2">
                <Button
                  type="button"
                  variant="outline-secondary"
                  size="sm"
                  onClick={handleGenerateProvisionPassword}
                >
                  <FaRandom className="me-1" /> Generate
                </Button>
                <Button
                  type="button"
                  variant="outline-secondary"
                  size="sm"
                  onClick={handleCopyProvisionPassword}
                  disabled={!provisionForm.password}
                >
                  <FaCopy className="me-1" /> Copy
                </Button>
              </div>
              <div className="extra-small text-muted mt-1">
                The employee must change this password at first login.
              </div>
            </Form.Group>

            <Form.Group className="mb-2">
              <Form.Check
                type="checkbox"
                id="hrProvisionActive"
                label="Activate account immediately"
                checked={provisionForm.isActive}
                onChange={(e) => setProvisionForm({ ...provisionForm, isActive: e.target.checked })}
                className="small fw-semibold"
              />
            </Form.Group>
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowProvisionModal(false);
                setProvisionModalError("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="success"
              size="sm"
              type="submit"
              disabled={provisionLoading || !provisionEligibility.allowed}
              title={!provisionEligibility.allowed ? "Complete and activate onboarding first." : undefined}
            >
              {provisionLoading ? "Provisioning..." : "Provision Login Account"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ========================================================
          MODAL: MANAGE ACCOUNT
          ======================================================== */}
      <Modal
        show={showManageModal}
        onHide={() => setShowManageModal(false)}
        centered
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2">
            <FaCog className="text-primary" /> Manage Employee Account
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleManageSubmit}>
          <Modal.Body className="p-4">
            <div className="mb-3 p-3 bg-light rounded-3">
              <h6 className="fw-bold mb-0 text-dark">
                {manageTarget?.firstName} {manageTarget?.lastName}
              </h6>
              <div className="extra-small text-muted">
                {manageTarget?.email} | <code>{manageTarget?.employeeCode}</code>
              </div>
            </div>

            <Form.Group className="mb-3">
              <Form.Label className="small fw-bold">Assigned Role</Form.Label>
              <Form.Select
                value={manageForm.roleId}
                onChange={(e) => setManageForm({ ...manageForm, roleId: e.target.value })}
                required
                disabled={isFoundingOwner(manageTarget)}
              >
                <option value="">-- Select Role --</option>
                {assignableRoles.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.roleName}
                  </option>
                ))}
              </Form.Select>
              {isFoundingOwner(manageTarget) && (
                <div className="text-muted extra-small mt-1">
                  The founding OWNER role is permanent and cannot be reassigned.
                </div>
              )}
            </Form.Group>

            <Row className="g-2 mb-3">
              <Col xs={6}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Account Status</Form.Label>
                  <Form.Select
                    value={manageForm.isActive ? "true" : "false"}
                    onChange={(e) => setManageForm({ ...manageForm, isActive: e.target.value === "true" })}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col xs={6}>
                <Form.Group>
                  <Form.Label className="small fw-bold">Access Lock</Form.Label>
                  <Form.Select
                    value={manageForm.isBlocked ? "true" : "false"}
                    onChange={(e) => setManageForm({ ...manageForm, isBlocked: e.target.value === "true" })}
                  >
                    <option value="false">Normal Access</option>
                    <option value="true">Blocked</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-2">
              <Form.Label className="small fw-bold">Reset Password (Optional)</Form.Label>
              <InputGroup>
                <Form.Control
                  type={manageForm.showPass ? "text" : "password"}
                  value={manageForm.newPassword}
                  onChange={(e) => setManageForm({ ...manageForm, newPassword: e.target.value })}
                  placeholder="Leave blank to keep existing"
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setManageForm((p) => ({ ...p, showPass: !p.showPass }))}
                >
                  {manageForm.showPass ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
              <div className="extra-small text-muted mt-1">
                Leave blank to keep the current password. If set, the employee must change it at next login.
              </div>
            </Form.Group>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowManageModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={provisionLoading}>
              {provisionLoading ? "Saving..." : "Save Changes"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ========================================================
          MODAL: VIEW / PREVIEW DOCUMENT MODAL
          ======================================================== */}
      <Modal show={docPreview.show} onHide={handleCloseDocPreview} size="xl" centered dialogClassName="modal-90w">
        <Modal.Header closeButton className="border-0 bg-light pb-2">
          <div className="d-flex justify-content-between align-items-center w-100 me-2 flex-wrap gap-2">
            <Modal.Title className="h6 fw-bold text-dark d-flex align-items-center gap-2 mb-0">
              <FaFileAlt className="text-primary" /> {docPreview.title || "Document Preview"}
            </Modal.Title>
            {(docPreview.rawUrl || docPreview.url) && (
              <div className="d-flex align-items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="py-1 px-3 extra-small rounded-pill fw-semibold shadow-xs d-inline-flex align-items-center gap-1.5"
                  onClick={() => openSecureDocument(docPreview.rawUrl || docPreview.url, { title: docPreview.title || "Document" })}
                >
                  <FaExternalLinkAlt size={11} /> Open in New Tab
                </Button>
                <button
                  type="button"
                  onClick={() => downloadSecureDocument(docPreview.rawUrl || docPreview.url, docPreview.title || "document")}
                  className="btn btn-outline-secondary btn-sm py-1 px-2.5 extra-small rounded-pill fw-semibold d-inline-flex align-items-center gap-1.5"
                >
                  <FaDownload size={11} /> Download
                </button>
              </div>
            )}
          </div>
        </Modal.Header>
        <Modal.Body className="p-2 text-center bg-white position-relative doc-preview-modal-body">
          {docPreview.loading && (
            <div className="doc-preview-loading-overlay">
              <div className="d-flex flex-column align-items-center gap-2">
                <LoadingSpinner variant="inline" size="sm" color="primary" />
                <span className="extra-small text-muted fw-semibold">Loading document preview...</span>
              </div>
            </div>
          )}
          {docPreview.url ? (
            (() => {
              const rawUrl = String(docPreview.url);
              const urlLower = rawUrl.toLowerCase();
              const titleLower = String(docPreview.title || "").toLowerCase();
              const fileNameLower = String(docPreview.file?.name || "").toLowerCase();

              const isImage =
                urlLower.includes(".png") ||
                urlLower.includes(".jpg") ||
                urlLower.includes(".jpeg") ||
                urlLower.includes(".webp") ||
                urlLower.includes(".svg") ||
                titleLower.endsWith(".png") ||
                titleLower.endsWith(".jpg") ||
                titleLower.endsWith(".jpeg") ||
                titleLower.endsWith(".webp") ||
                fileNameLower.endsWith(".png") ||
                fileNameLower.endsWith(".jpg") ||
                fileNameLower.endsWith(".jpeg") ||
                fileNameLower.endsWith(".webp") ||
                (docPreview.file && docPreview.file.type?.startsWith("image/"));

              if (isImage) {
                return (
                  <div className="d-flex justify-content-center align-items-center flex-column py-2">
                    <img
                      src={rawUrl}
                      alt={docPreview.title}
                      className="img-fluid rounded border shadow-sm doc-preview-img-inline"
                    />
                  </div>
                );
              }

              return (
                <div className="d-flex flex-column w-100 doc-preview-iframe-wrapper">
                  <iframe
                    src={rawUrl}
                    title={docPreview.title}
                    width="100%"
                    height="100%"
                    className="border rounded w-100 h-100 flex-grow-1"
                  />
                  <div className="pt-2 text-center extra-small text-muted d-flex justify-content-center align-items-center gap-2">
                    <span>Having trouble viewing inside this window?</span>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 extra-small fw-bold text-primary text-decoration-none"
                      onClick={() => openSecureDocument(docPreview.rawUrl || docPreview.url, { title: docPreview.title || "Document" })}
                    >
                      <FaExternalLinkAlt size={10} className="me-1" /> Click here to open in browser
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="py-5 text-muted extra-small">No preview available for this document.</div>
          )}
        </Modal.Body>
        <Modal.Footer className="border-0 bg-light pt-2 d-flex justify-content-between">
          <div>
            {(docPreview.rawUrl || docPreview.url) && (
              <Button
                variant="outline-primary"
                size="sm"
                className="rounded-pill extra-small px-3 d-inline-flex align-items-center gap-1.5"
                onClick={() => openSecureDocument(docPreview.rawUrl || docPreview.url, { title: docPreview.title || "Document" })}
              >
                <FaExternalLinkAlt size={11} /> Open in Browser
              </Button>
            )}
          </div>
          <Button variant="secondary" size="sm" className="rounded-pill extra-small px-3" onClick={handleCloseDocPreview}>
            Close Preview
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ========================================================
          MODAL: UPLOAD CANDIDATE DOCUMENT ATTACHMENT
          ======================================================== */}
      <Modal show={showDocUploadModal} onHide={() => setShowDocUploadModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold text-dark d-flex align-items-center gap-2">
            <FaFileUpload className="text-primary" /> Upload Candidate Document
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          <Form.Group className="mb-3">
            <Form.Label className="extra-small fw-bold">Document Type *</Form.Label>
            <Form.Select
              size="sm"
              value={uploadDocForm.documentType}
              onChange={(e) => setUploadDocForm({ ...uploadDocForm, documentType: e.target.value })}
            >
              <option value="OFFER_LETTER">Offer Letter</option>
              <option value="APPOINTMENT_LETTER">Appointment Letter</option>
              <option value="AADHAAR_CARD">Aadhaar Card Proof</option>
              <option value="PAN_CARD">PAN Card Proof</option>
              <option value="BANK_PASSBOOK">Bank Passbook / Cheque</option>
              <option value="DEGREE_CERTIFICATE">Degree Marksheet / Certificate</option>
              <option value="EXPERIENCE_LETTER">Experience Letter</option>
              <option value="PAYSLIP">Payslip / Salary Slip</option>
              <option value="RELIEVING_LETTER">Relieving Letter</option>
              <option value="RESUME">Resume / CV</option>
              <option value="OTHER">Other Verification Document</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="extra-small fw-bold">Select File (PDF, PNG, JPG) *</Form.Label>
            <Form.Control
              size="sm"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setUploadDocForm({
                    ...uploadDocForm,
                    file,
                    fileName: file.name,
                  });
                }
              }}
            />
          </Form.Group>

          {uploadDocForm.file && (
            <div className="p-2 bg-light border rounded-3 d-flex align-items-center justify-content-between">
              <span className="extra-small fw-semibold text-dark text-truncate onboarding-col-w220">
                {uploadDocForm.fileName}
              </span>
              <Button
                variant="outline-primary"
                size="sm"
                className="py-0 px-2 extra-small rounded-pill"
                onClick={() => handleOpenDocPreview(uploadDocForm.file, uploadDocForm.fileName)}
              >
                <FaEye className="me-1" /> Preview File
              </Button>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" className="rounded-pill extra-small px-3" onClick={() => setShowDocUploadModal(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="rounded-pill extra-small px-3 fw-bold"
            disabled={!uploadDocForm.file || uploadingDoc}
            onClick={handleUploadNewCandidateDoc}
          >
            {uploadingDoc ? <LoadingSpinner variant="button" size="sm" /> : <FaFileUpload className="me-1" />} Upload Document
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ========================================================
          MODAL: COMPANY VALIDATION & PROOF RULES
          ======================================================== */}
      <Modal
        show={showPolicyModal}
        onHide={handleDismissPolicyModal}
        centered
        scrollable
        size="lg"
      >
        <Modal.Header closeButton className="border-bottom py-3 px-4 bg-light">
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2 mb-0">
            <FaShieldAlt className="text-success" />
            {canEditPolicy
              ? "Company Onboarding Validation & Proof Rules"
              : "Company Policy (Read-Only)"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          {!policyLoaded || loadingPolicy ? (
            <div className="py-4" aria-busy="true">
              <div className="d-flex align-items-center gap-2 mb-3 text-muted small">
                <LoadingSpinner size="sm" color="success" />
                <span>Loading company validation rules...</span>
              </div>
              <div className="d-flex flex-column gap-2">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="placeholder-glow rounded-3 border bg-light p-3">
                    <span className="placeholder col-5 me-2"></span>
                    <span className="placeholder col-3"></span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              {/* 1. Section Requirements */}
              <div>
                <div className="fw-bold small text-dark mb-1">1. Section Compliance Rules</div>
                <div className="extra-small text-muted mb-2">
                  {canEditPolicy ? (
                    <>
                      Choose which 9-step onboarding sections are <strong>Mandatory</strong> blockers vs. <strong>Optional</strong> before employee activation.
                    </>
                  ) : (
                    <>
                      Overview of which 9-step sections are <strong>Mandatory</strong> vs. <strong>Optional</strong> for your organization.
                    </>
                  )}
                </div>
                <div className="d-flex flex-column gap-2">
                  {POLICY_SECTION_META.map((sec) => {
                    const currentVal = sec.locked ? "MANDATORY" : (policyForm.sectionRules[sec.key] || "OPTIONAL");
                    const isMandatory = currentVal === "MANDATORY";
                    return (
                      <div
                        key={sec.key}
                        className="d-flex align-items-center justify-content-between gap-3 px-3 py-2 rounded-3 border bg-light"
                      >
                        <div className="min-w-0">
                          <div className="fw-semibold small text-dark">{sec.label}</div>
                          <div className="extra-small text-muted">{sec.desc}</div>
                        </div>
                        {sec.locked ? (
                          <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle px-2.5 py-1 extra-small text-nowrap">
                            Core · Mandatory
                          </span>
                        ) : !canEditPolicy ? (
                          <span
                            className={`badge rounded-pill px-2.5 py-1 extra-small text-nowrap ${
                              isMandatory
                                ? "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
                                : "bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle"
                            }`}
                          >
                            {isMandatory ? "Mandatory" : "Optional"}
                          </span>
                        ) : (
                          <div className="btn-group btn-group-sm flex-shrink-0" role="group">
                            <button
                              type="button"
                              className={`btn ${isMandatory ? "btn-dark" : "btn-outline-secondary"} extra-small fw-semibold px-2.5`}
                              onClick={() =>
                                setPolicyForm((prev) => ({
                                  ...prev,
                                  sectionRules: { ...prev.sectionRules, [sec.key]: "MANDATORY" },
                                }))
                              }
                            >
                              Mandatory
                            </button>
                            <button
                              type="button"
                              className={`btn ${!isMandatory ? "btn-dark" : "btn-outline-secondary"} extra-small fw-semibold px-2.5`}
                              onClick={() =>
                                setPolicyForm((prev) => ({
                                  ...prev,
                                  sectionRules: { ...prev.sectionRules, [sec.key]: "OPTIONAL" },
                                }))
                              }
                            >
                              Optional
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Custom Proof / Document Requirements */}
              <div>
                <div className="fw-bold small text-dark mb-1">2. Custom Proof / Document Requirements</div>
                <div className="extra-small text-muted mb-2">
                  Define required or optional employee proofs (e.g., Government ID Proof, Signed Offer Letter, Bank Passbook).
                </div>
                {docRules.length === 0 ? (
                  <div className="p-3 rounded-3 border bg-light text-muted extra-small mb-2">
                    No custom proof rules added yet.{canEditPolicy ? " Add one below if specific documents must be collected before completion." : ""}
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-2 mb-2">
                    {docRules.map((rule) => (
                      <div
                        key={rule.documentType}
                        className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 rounded-3 border bg-white"
                      >
                        <div className="min-w-0">
                          <div className="fw-semibold small text-dark text-truncate">{rule.title}</div>
                          <div className="extra-small text-muted font-monospace">{rule.documentType}</div>
                        </div>
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                          {!canEditPolicy ? (
                            <span
                              className={`badge rounded-pill px-2.5 py-1 extra-small ${
                                rule.isRequired
                                  ? "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
                                  : "bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle"
                              }`}
                            >
                              {rule.isRequired ? "Mandatory" : "Optional"}
                            </span>
                          ) : (
                            <>
                              <div className="btn-group btn-group-sm" role="group">
                                <button
                                  type="button"
                                  className={`btn ${rule.isRequired ? "btn-dark" : "btn-outline-secondary"} extra-small px-2`}
                                  onClick={() =>
                                    setDocRules((prev) =>
                                      prev.map((r) =>
                                        r.documentType === rule.documentType ? { ...r, isRequired: true } : r
                                      )
                                    )
                                  }
                                >
                                  Mandatory
                                </button>
                                <button
                                  type="button"
                                  className={`btn ${!rule.isRequired ? "btn-dark" : "btn-outline-secondary"} extra-small px-2`}
                                  onClick={() =>
                                    setDocRules((prev) =>
                                      prev.map((r) =>
                                        r.documentType === rule.documentType ? { ...r, isRequired: false } : r
                                      )
                                    )
                                  }
                                >
                                  Optional
                                </button>
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger px-2"
                                onClick={() =>
                                  setDocRules((prev) => prev.filter((r) => r.documentType !== rule.documentType))
                                }
                                title="Remove proof rule"
                              >
                                <FaTrash size={11} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {canEditPolicy && (
                  <InputGroup size="sm">
                    <Form.Control
                      type="text"
                      placeholder="Add proof rule (e.g. Government ID Proof, Signed Offer Letter)"
                      value={newDocRuleTitle}
                      onChange={(e) => setNewDocRuleTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddDocRule();
                        }
                      }}
                    />
                    <Form.Select
                      style={{ maxWidth: "130px" }}
                      value={newDocRuleRequired ? "MANDATORY" : "OPTIONAL"}
                      onChange={(e) => setNewDocRuleRequired(e.target.value === "MANDATORY")}
                    >
                      <option value="MANDATORY">Mandatory</option>
                      <option value="OPTIONAL">Optional</option>
                    </Form.Select>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleAddDocRule}
                      disabled={!newDocRuleTitle.trim()}
                      className="text-nowrap"
                    >
                      <FaPlus size={11} /> Add Proof Rule
                    </Button>
                  </InputGroup>
                )}
              </div>

              {/* 3. HR Sign-Off & Document Verification Gates */}
              <div className="p-3 rounded-3 border bg-light d-flex flex-column gap-2">
                <div className="fw-bold small text-dark mb-1">3. HR Sign-Off &amp; Verification Gates</div>
                <Form.Check
                  type="switch"
                  id="policy-hr-checklist-gate"
                  label="Require HR verification checklist completion before activating an employee"
                  checked={Boolean(policyForm.requireHrChecklistBeforeComplete)}
                  disabled={!canEditPolicy}
                  onChange={(e) =>
                    setPolicyForm((prev) => ({
                      ...prev,
                      requireHrChecklistBeforeComplete: e.target.checked,
                    }))
                  }
                  className="small fw-semibold"
                />
                <Form.Check
                  type="switch"
                  id="policy-doc-verify-gate"
                  label="Require uploaded mandatory documents to be verified by HR before activation"
                  checked={Boolean(policyForm.requireDocumentVerification)}
                  disabled={!canEditPolicy}
                  onChange={(e) =>
                    setPolicyForm((prev) => ({
                      ...prev,
                      requireDocumentVerification: e.target.checked,
                    }))
                  }
                  className="small fw-semibold"
                />
              </div>

              {/* 4. Organization Master Requirements */}
              <div className="p-3 rounded-3 border bg-light d-flex flex-column gap-2">
                <div className="fw-bold small text-dark mb-1">4. Organization Master Requirements</div>
                <div className="extra-small text-muted">
                  Optional by default so you can onboard admins and staff right away. Turn these on if every employee must have a Department or Designation.
                </div>
                <Form.Check
                  type="switch"
                  id="policy-require-department"
                  label="Require Department when onboarding an employee"
                  checked={Boolean(policyForm.requireDepartmentOnOnboarding)}
                  disabled={!canEditPolicy}
                  onChange={(e) =>
                    setPolicyForm((prev) => ({
                      ...prev,
                      requireDepartmentOnOnboarding: e.target.checked,
                    }))
                  }
                  className="small fw-semibold"
                />
                <Form.Check
                  type="switch"
                  id="policy-require-designation"
                  label="Require Designation when onboarding an employee"
                  checked={Boolean(policyForm.requireDesignationOnOnboarding)}
                  disabled={!canEditPolicy}
                  onChange={(e) =>
                    setPolicyForm((prev) => ({
                      ...prev,
                      requireDesignationOnOnboarding: e.target.checked,
                    }))
                  }
                  className="small fw-semibold"
                />
              </div>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="border-top py-2 px-4 bg-light d-flex justify-content-between">
          {canEditPolicy ? (
            <>
              <Button variant="outline" size="sm" onClick={handleDismissPolicyModal}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSavePolicy}
                disabled={loadingPolicy || savingPolicy}
              >
                {savingPolicy ? "Saving..." : "Save Validation Rules"}
              </Button>
            </>
          ) : (
            <div className="w-100 d-flex justify-content-end">
              <Button allowReadOnly variant="outline" size="sm" onClick={handleDismissPolicyModal}>
                Close
              </Button>
            </div>
          )}
        </Modal.Footer>
      </Modal>

      {/* ========================================================
          MODAL: CREATE CUSTOM ROLE
          ======================================================== */}
      <Modal
        show={showCreateRoleModal}
        onHide={() => setShowCreateRoleModal(false)}
        centered
        size="lg"
      >
        <Modal.Header closeButton className="border-bottom py-3 px-4 bg-light">
          <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2 mb-0">
            <FaShieldAlt className="text-success" /> Create New Custom Role
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateCustomRoleSubmit}>
          <Modal.Body className="p-4">
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold">Role Name *</Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="e.g. Senior Project Lead, QA Specialist"
                    value={newRoleForm.roleName}
                    onChange={(e) => setNewRoleForm({ ...newRoleForm, roleName: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold">Priority Hierarchy</Form.Label>
                  <Form.Select
                    size="sm"
                    value={newRoleForm.priority}
                    onChange={(e) => setNewRoleForm({ ...newRoleForm, priority: Number(e.target.value) })}
                  >
                    <option value={3}>Level 3 (Staff / Custom)</option>
                    <option value={2}>Level 2 (Admin Level)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold">Status</Form.Label>
                  <Form.Select
                    size="sm"
                    value={newRoleForm.isActive ? "true" : "false"}
                    onChange={(e) => setNewRoleForm({ ...newRoleForm, isActive: e.target.value === "true" })}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group>
                  <Form.Label className="extra-small fw-bold">Role Description</Form.Label>
                  <Form.Control
                    size="sm"
                    placeholder="Summary of responsibilities and authorization scope"
                    value={newRoleForm.description}
                    onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>

            {/* Module Menus */}
            {allMenus.length > 0 && (
              <div className="mb-3 p-3 bg-light rounded-3 border">
                <span className="extra-small text-uppercase fw-bold text-muted d-block mb-2">
                  Authorized Sidebar Application Modules
                </span>
                <Row className="g-2">
                  {allMenus.map((menu) => {
                    const isChecked = (newRoleForm.selectedMenuIds || []).includes(menu._id);
                    return (
                      <Col xs={6} md={4} key={menu._id}>
                        <div
                          className={`p-2 rounded-2 border d-flex align-items-center gap-2 cursor-pointer extra-small ${isChecked ? "bg-white border-success text-success fw-bold shadow-xs" : "bg-white text-muted"
                            }`}
                          onClick={() => {
                            setNewRoleForm((prev) => {
                              const cur = prev.selectedMenuIds || [];
                              return {
                                ...prev,
                                selectedMenuIds: cur.includes(menu._id)
                                  ? cur.filter((id) => id !== menu._id)
                                  : [...cur, menu._id],
                              };
                            });
                          }}
                        >
                          <Form.Check
                            type="checkbox"
                            id={`modal-menu-${menu._id}`}
                            checked={isChecked}
                            onChange={() => { }}
                            className="pointer-events-none"
                          />
                          <span>{menu.menuName}</span>
                        </div>
                      </Col>
                    );
                  })}
                </Row>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer className="border-top py-2 px-4 bg-light d-flex justify-content-between">
            <Button variant="secondary" size="sm" className="rounded-pill px-3" onClick={() => setShowCreateRoleModal(false)}>
              Cancel
            </Button>
            <Button
              variant="success"
              size="sm"
              type="submit"
              className="rounded-pill px-4 fw-bold shadow-sm"
              disabled={creatingCustomRole || !newRoleForm.roleName.trim()}
            >
              {creatingCustomRole ? <LoadingSpinner variant="button" size="sm" className="me-1" /> : <FaPlus className="me-1" />}
              Create & Assign Role
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
      <AttendanceSetupModal
        show={showAttendanceSetupModal}
        onHide={() => setShowAttendanceSetupModal(false)}
        onSuccess={() => loadCoreSetupChecklist()}
      />

      <Modal
        show={showDiscardConfirmModal}
        onHide={() => setShowDiscardConfirmModal(false)}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold text-dark">
            Discard this candidate's details?
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-muted small">
          Any unsaved candidate details entered in this onboarding form will be discarded.
        </Modal.Body>
        <Modal.Footer>
          <Button
            allowReadOnly
            variant="outline-secondary"
            size="sm"
            onClick={() => setShowDiscardConfirmModal(false)}
          >
            Keep Editing
          </Button>
          <Button
            allowReadOnly
            variant="danger"
            size="sm"
            onClick={handleBackFromOnboarding}
          >
            Discard & Return
          </Button>
        </Modal.Footer>
      </Modal>
      </Container>
    </PageShell>
    </ReadOnlyButtonContext.Provider>
  );
}

export default HrOnboarding;
