import React, { useState, useEffect, useCallback, useRef, useMemo, createContext, useContext } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageShell from "../../Components/Common/PageShell";
import BaseButton from "../../Components/Common/Button";
import {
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
import SearchInput from "../../Components/Common/SearchInput";
import PaginationBar from "../../Components/Common/PaginationBar";
import { apiFetch } from "../../config/api";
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
  FaTasks,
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
  FaClock,
  FaBuilding,
  FaMoneyCheckAlt,
  FaUniversity,
  FaEdit,
  FaSave,
  FaCamera,
  FaFileUpload,
  FaPhoneAlt,
  FaEnvelope,
  FaChevronDown,
  FaExternalLinkAlt,
  FaDownload,
  FaMoneyBillWave,
  FaClipboardCheck,
  FaExclamationTriangle,
} from "react-icons/fa";
import { createEducation, getEducationByUserId, updateEducation } from "../../Api/Education/educationApi";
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
  fetchSetupChecklist,
} from "../../services/organizationService";
import { isFoundingOwner } from "../../utils/roleModalAccess";
import {
  fetchInventory,
} from "../../redux/slices/assetsSlice";
import { useSelector, useDispatch } from 'react-redux';
import { selectAuthUser, useHasPermission, selectIsSystemAdmin, fetchAuth } from '../../redux/slices/authSlice';
import {
  fetchPipeline,
  selectPipelineList,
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
              >
                ✕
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
  passbookFile: null,
  passbookFileName: "",
  customProofFiles: {},
  existingDocuments: [],
  familyContacts: [
    { name: "", relationship: "Father", phone: "", email: "", occupation: "" },
  ],
};

const ATTENDANCE_MODE_OPTIONS = [
  { value: "INHERIT", label: "Inherit Branch Default" },
  { value: "IP", label: "Office Static IP" },
  { value: "GPS", label: "Office GPS Geofence" },
  { value: "NONE", label: "Field / Manual (No IP Lock)" },
];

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
  const handledEditIdRef = useRef("");
  const isOwnerUser =
    String(currentUser?.roleCode || "").toUpperCase() === "OWNER" ||
    currentUser?.isOwner === true ||
    currentUser?.priority === 1;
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
  const [loadingPipeline, setLoadingPipeline] = useState(false);
  const [pipelineSearch, setPipelineSearch] = useState("");
  const [pipelineStatusFilter, setPipelineStatusFilter] = useState("ALL");
  const [pipelinePage, setPipelinePage] = useState(1);
  const PIPELINE_PAGE_SIZE = 6;

  const handlePipelineSearchChange = (val) => {
    setPipelineSearch(val);
    setPipelinePage(1);
  };

  const handlePipelineStatusFilterChange = (val) => {
    setPipelineStatusFilter(val);
    setPipelinePage(1);
  };

  const handleResetPipelineFilters = () => {
    setPipelineSearch("");
    setPipelineStatusFilter("ALL");
    setPipelinePage(1);
  };

  const totalPipelineCandidates = onboardings.length;
  const totalPipelinePages = Math.ceil(totalPipelineCandidates / PIPELINE_PAGE_SIZE) || 1;
  const paginatedPipeline = useMemo(() => {
    const start = (pipelinePage - 1) * PIPELINE_PAGE_SIZE;
    return onboardings.slice(start, start + PIPELINE_PAGE_SIZE);
  }, [onboardings, pipelinePage]);

  const renderPipelinePagination = () => {
    if (totalPipelineCandidates === 0) return null;
    const startIdx = (pipelinePage - 1) * PIPELINE_PAGE_SIZE + 1;
    const endIdx = Math.min(pipelinePage * PIPELINE_PAGE_SIZE, totalPipelineCandidates);

    return (
      <PaginationBar
        size="sm"
        page={pipelinePage}
        totalPages={totalPipelinePages}
        onPageChange={(pg) => setPipelinePage(pg)}
        showEllipsis
        prevLabel="Previous"
        nextLabel="Next"
        info={
          <div className="text-muted extra-small">
            Showing <span className="fw-bold text-dark">{startIdx}–{endIdx}</span> of{" "}
            <span className="fw-bold text-dark">{totalPipelineCandidates}</span> candidates
          </div>
        }
        wrapperClassName="onboarding-pagination-bar d-flex justify-content-between align-items-center flex-wrap gap-2 px-3 px-md-4 py-2 bg-white border-top"
        paginationClassName="mb-0 onboarding-pagination"
      />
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

  // ── Pre-Onboarding 5-Item Core Setup Blocker Gate ──
  const [coreSetupState, setCoreSetupState] = useState({
    loaded: false,
    coreReady: false,
    isComplete: false,
    modules: [],
    completedCount: 0,
    totalCount: 5,
    error: "",
  });

  const loadCoreSetupChecklist = useCallback(async () => {
    try {
      const data = await fetchSetupChecklist();
      const modules = Array.isArray(data?.modules) ? data.modules : [];
      const coreReady =
        typeof data?.coreReady === "boolean"
          ? data.coreReady
          : Boolean(data?.isComplete);
      setCoreSetupState({
        loaded: true,
        coreReady,
        isComplete: Boolean(data?.isComplete),
        modules,
        completedCount:
          typeof data?.completedCount === "number"
            ? data.completedCount
            : modules.filter((m) => m?.done).length,
        totalCount:
          typeof data?.totalCount === "number" ? data.totalCount : modules.length || 5,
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
  }, [loadCoreSetupChecklist]);

  const isCoreSetupReady =
    coreSetupState.loaded && Boolean(coreSetupState.coreReady || coreSetupState.isComplete);
  const coreSetupBlocked = coreSetupState.loaded && !isCoreSetupReady;

  // ── Per-Organization Onboarding Validation & Proof Rules Modal ──
  const canEditPolicy = (isOwnerUser || isSystemAdmin || canUpdateOnboarding) && !isReadOnlyViewer;
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const autoOpenedPolicyGateRef = useRef(false);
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
      if (
        isCoreSetupReady &&
        !res?.fallbackUsed &&
        !loadedPolicy.isConfigured &&
        canEditPolicy &&
        !autoOpenedPolicyGateRef.current
      ) {
        autoOpenedPolicyGateRef.current = true;
        setShowPolicyModal(true);
      }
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
  }, [canEditPolicy, isCoreSetupReady]);

  useEffect(() => {
    loadOrgPolicy({ silent: true });
  }, [loadOrgPolicy]);

  const handleOpenPolicyModal = async () => {
    setShowPolicyModal(true);
    await loadOrgPolicy({ silent: false });
  };

  const handleDismissPolicyModal = useCallback(() => {
    setShowPolicyModal(false);
    if (canEditPolicy && policyLoaded && !hasConfiguredValidationRules) {
      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [canEditPolicy, policyLoaded, hasConfiguredValidationRules, navigate]);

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
      return sessionStorage.getItem("hrms_onboarding_activeFormTab") || "personal";
    } catch {
      return "personal";
    }
  });
  const [submittingForm, setSubmittingForm] = useState(false);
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
        const parsed = JSON.parse(saved);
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
      sessionStorage.setItem("hrms_onboarding_viewTab", viewTab);
    } catch (e) { }
  }, [viewTab]);

  useEffect(() => {
    try {
      sessionStorage.setItem("hrms_onboarding_activeFormTab", activeFormTab);
    } catch (e) { }

    const activeEl = document.querySelector(".onboarding-step-tabs-nav .onboarding-step-nav-link.active");
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [activeFormTab]);

  useEffect(() => {
    try {
      // Persist only serializable draft fields. File/Blob objects serialize
      // to "{}" (a truthy husk that breaks `if (field)` checks on restore),
      // and blob: preview URLs are dead after reload — both are dropped so a
      // restored draft falls back to the clean initial values instead.
      const serializable = {};
      for (const [key, value] of Object.entries(formData)) {
        if (key.toLowerCase().includes("password") || key.toLowerCase().includes("token")) continue;
        if (value instanceof File || value instanceof Blob) continue;
        if (typeof value === "string" && value.startsWith("blob:")) continue;
        serializable[key] = value;
      }
      sessionStorage.setItem("hrms_onboarding_formData", JSON.stringify(serializable));
    } catch (e) { }
  }, [formData]);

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

  // All transient onboarding feedback uses the global unified StateToast system.
  useEffect(() => {
    if (successMsg) toast.success("Success", successMsg);
  }, [successMsg]);

  useEffect(() => {
    if (errorMsg) toast.error("Action required", errorMsg);
  }, [errorMsg]);

  // ── Selected Candidate Context & Form Errors ──
  const [selectedOnboarding] = useState(null);
  const [, setDetailDocs] = useState([]);
  const [formErrors, setFormErrors] = useState({});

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
        u = resolveBackendFileUrl(u) || u;
        // Remove invalid fl_inline from Cloudinary raw/upload paths if present
        u = u.replace(/\/raw\/upload\/fl_inline\//g, "/raw/upload/");
        
        // If Cloudinary URL, route through secure streaming endpoint to prevent 401 ACL/delivery blocks
        if (u.includes("res.cloudinary.com") || u.includes("api.cloudinary.com")) {
          const streamUrl = `${API_BASE_URL}/document/view-file?url=${encodeURIComponent(u)}`;
          previewUrl = streamUrl;
          rawRemoteUrl = streamUrl;
        } else {
          previewUrl = u;
          rawRemoteUrl = u;
        }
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
      loading: !!rawRemoteUrl,
    });

    // Try converting remote URL to inline Blob (falling back to authenticated backend stream for Bunny/Cloudinary URLs)
    if (rawRemoteUrl && !previewUrl.startsWith("blob:")) {
      try {
        let response = await fetch(rawRemoteUrl, { mode: "cors" }).catch(() => null);
        if (
          (!response || !response.ok) &&
          /^https?:\/\/[^/]*(b-cdn\.net|storage\.bunnycdn\.com|cloudinary\.com)/i.test(rawRemoteUrl) &&
          !rawRemoteUrl.includes("/document/view-file")
        ) {
          const proxyUrl = `${API_BASE_URL || ""}/document/view-file?url=${encodeURIComponent(rawRemoteUrl)}`;
          response = await fetch(proxyUrl, {
            method: "GET",
            headers: authHeaders("/document/view-file"),
          }).catch(() => null);
        }
        if (response && response.ok) {
          const blobData = await response.blob();
          const lowerName = (finalTitle + " " + rawRemoteUrl).toLowerCase();
          const isImg = lowerName.includes(".png") || lowerName.includes(".jpg") || lowerName.includes(".jpeg") || lowerName.includes(".webp") || blobData.type?.startsWith("image/");
          const contentType = isImg ? (blobData.type && blobData.type !== "application/octet-stream" ? blobData.type : "image/jpeg") : "application/pdf";
          const inlineBlob = new Blob([blobData], { type: contentType });
          const inlineBlobUrl = URL.createObjectURL(inlineBlob);
          setDocPreview((prev) => {
            // The inline copy replaces the earlier preview URL — revoke the
            // old blob URL so each preview swap does not leak one.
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
      const fileBlobUrl = URL.createObjectURL(fileObj);
      const fd = new FormData();
      fd.append("file", fileObj);
      fd.append("documentType", uploadDocForm.documentType);
      fd.append("title", uploadDocForm.fileName || uploadDocForm.documentType);

      const uploadedResult = await uploadOnboardingDocument(selectedOnboarding._id, fd, {
        userId: targetEmp._id || selectedOnboarding?.userId || selectedOnboarding?.employeeId,
      });

      const newDocRecord = {
        _id: uploadedResult?._id || uploadedResult?.id || "doc_" + Date.now(),
        documentType: uploadDocForm.documentType,
        originalFileName: fileObj.name,
        fileName: fileObj.name,
        title: uploadDocForm.fileName || uploadDocForm.documentType.replace(/_/g, " "),
        fileUrl: uploadedResult?.fileUrl || uploadedResult?.url || fileBlobUrl,
        file: fileObj,
        verificationStatus: uploadedResult?.verificationStatus || "VERIFIED",
        uploadedAt: uploadedResult?.uploadedAt || new Date().toISOString(),
        isVerified: true,
      };

      try {
        const updatedDocs = await fetchOnboardingDocuments(selectedOnboarding._id).catch(() => null);
        if (updatedDocs && Array.isArray(updatedDocs) && updatedDocs.length > 0) {
          setDetailDocs(toArray(updatedDocs));
        } else {
          setDetailDocs((prev) => [newDocRecord, ...(prev || []).filter((d) => d.originalFileName !== fileObj.name)]);
        }
      } catch (fErr) {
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
      const eduMandatory = isSectionMandatory("education");
      const currentYear = new Date().getFullYear();
      const hasSslcInput = Boolean(
        formData.sslcSchoolName?.trim() ||
        formData.sslcBoard?.trim() ||
        formData.sslcYearOfPassing ||
        (formData.sslcPercentage !== undefined && formData.sslcPercentage !== null && String(formData.sslcPercentage).trim() !== "")
      );

      if (eduMandatory || hasSslcInput) {
        if (eduMandatory && !formData.sslcSchoolName?.trim()) {
          errors.sslcSchoolName = "SSLC School Name is required";
        }
        if (eduMandatory && !formData.sslcBoard?.trim()) {
          errors.sslcBoard = "SSLC Board / Examination Authority is required";
        }
        if (eduMandatory && !formData.sslcYearOfPassing) {
          errors.sslcYearOfPassing = "SSLC Year of Passing is required";
        } else if (
          formData.sslcYearOfPassing &&
          (Number(formData.sslcYearOfPassing) < 1950 || Number(formData.sslcYearOfPassing) > currentYear + 1)
        ) {
          errors.sslcYearOfPassing = `SSLC passing year must be between 1950 and ${currentYear + 1}`;
        }
        if (eduMandatory && !formData.sslcPercentage && formData.sslcPercentage !== 0) {
          errors.sslcPercentage = "SSLC Percentage is required";
        } else if (
          formData.sslcPercentage !== undefined &&
          formData.sslcPercentage !== null &&
          String(formData.sslcPercentage).trim() !== "" &&
          (Number(formData.sslcPercentage) < 0 || Number(formData.sslcPercentage) > 100)
        ) {
          errors.sslcPercentage = "SSLC Percentage must be between 0 and 100";
        }
      }

      if (formData.hscYearOfPassing && (Number(formData.hscYearOfPassing) < 1950 || Number(formData.hscYearOfPassing) > currentYear + 1)) {
        errors.hscYearOfPassing = `HSC passing year must be between 1950 and ${currentYear + 1}`;
      }
      if (formData.hscPercentage && (Number(formData.hscPercentage) < 0 || Number(formData.hscPercentage) > 100)) {
        errors.hscPercentage = "HSC Percentage must be between 0 and 100";
      }
      if (formData.ugYearOfPassing && (Number(formData.ugYearOfPassing) < 1950 || Number(formData.ugYearOfPassing) > currentYear + 5)) {
        errors.ugYearOfPassing = `UG passing year must be between 1950 and ${currentYear + 5}`;
      }
      if (formData.ugCgpa && (Number(formData.ugCgpa) < 0 || Number(formData.ugCgpa) > 100)) {
        errors.ugCgpa = "UG CGPA / Percentage must be between 0 and 100";
      }
      if (formData.pgYearOfPassing && (Number(formData.pgYearOfPassing) < 1950 || Number(formData.pgYearOfPassing) > currentYear + 5)) {
        errors.pgYearOfPassing = `PG passing year must be between 1950 and ${currentYear + 5}`;
      }
      if (formData.pgCgpa && (Number(formData.pgCgpa) < 0 || Number(formData.pgCgpa) > 100)) {
        errors.pgCgpa = "PG CGPA / Percentage must be between 0 and 100";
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

  // ── Step Navigation Handlers with Per-Section Validation ──
  const handleTabClick = async (targetTabId) => {
    const currentIdx = formTabs.findIndex((t) => t.id === activeFormTab);
    const targetIdx = formTabs.findIndex((t) => t.id === targetTabId);
    if (!editingOnboardingId && targetIdx > currentIdx) {
      for (let i = 0; i < targetIdx; i++) {
        const tab = formTabs[i];
        const { isValid, errors } = validateSection(tab.id);
        if (!isValid) {
          setFormErrors(errors);
          setActiveFormTab(tab.id);
          const firstErr = Object.values(errors)[0];
          if (firstErr) setErrorMsg(firstErr);
          return;
        }
        if (tab.id === "personal") {
          const isUnique = await checkDuplicateCandidateIdentity();
          if (!isUnique) {
            setActiveFormTab("personal");
            return;
          }
        }
      }
    }
    setErrorMsg("");
    setFormErrors({});
    setActiveFormTab(targetTabId);
  };

  const handleNextStep = async () => {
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
    const idx = formTabs.findIndex((t) => t.id === activeFormTab);
    if (idx < formTabs.length - 1) {
      setActiveFormTab(formTabs[idx + 1].id);
    }
  };

  const handlePrevStep = () => {
    setErrorMsg("");
    setFormErrors({});
    const idx = formTabs.findIndex((t) => t.id === activeFormTab);
    if (idx > 0) {
      setActiveFormTab(formTabs[idx - 1].id);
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
          status: pipelineStatusFilter === "ALL" ? "" : pipelineStatusFilter,
          search: debouncedPipelineSearch,
          ...(options.force ? { force: true } : {}),
        })
      ).catch(() => null);
    } catch (err) {
      if (pipelineRequestRef.current !== reqId) return;
      console.warn("Failed to load onboarding pipeline:", err.message);
    } finally {
      if (pipelineRequestRef.current === reqId) setLoadingPipeline(false);
    }
  }, [dispatch, pipelineStatusFilter, debouncedPipelineSearch]);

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
        setLoadingPipeline(true);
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
      const candidateManagerId = emp.reportingManager?._id || emp.reportingManager || onbRecord?.reportingManager?._id || onbRecord?.reportingManager || "";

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
            reportedTo: p.reportedTo?._id || p.reportedTo || candidateManagerId || "",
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
        employmentType: emp.employmentType || profile?.employmentType || onbRecord?.employmentType || "FULL_TIME",
        compensationType: isCandidateUnpaid ? "UNPAID" : (candidateComp.compensationType || profile?.compensationType || emp.compensationType || "SALARY"),
        compensationAmount: isCandidateUnpaid ? "" : (candidateComp.annualCtc || candidateComp.stipendAmount || candidateComp.contractRate || profile?.compensationAmount || emp.compensationAmount || ""),
        roleId: emp.roleId?._id || emp.roleId || emp.role?._id || profile?.roleId || onbRecord?.roleId || "",
        employeeCode: emp.employeeCode || profile?.employeeCode || onbRecord?.employeeCode || "",
        hasLoginAccess: emp.hasLoginAccess !== undefined ? emp.hasLoginAccess : true,
        attendanceMode: emp.attendanceMode || onbRecord?.attendanceMode || "INHERIT",
        workMode: String(emp.workMode || onbRecord?.workMode || "OFFICE").toUpperCase() === "FIELD" ? "FIELD" : "OFFICE",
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
        uanNo: statutory.uanNo || "",
        pfNo: statutory.pfNo || "",
        esiNo: statutory.esiNo || "",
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
      setErrorMsg("");
      setActiveFormTab(initialTab || "personal");
      setViewTab("onboard");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error("handleStartEditOnboarding failed:", err);
      setErrorMsg("Failed to open candidate onboarding for editing.");
    }
  };

  useEffect(() => {
    if (queryEditId && handledEditIdRef.current !== queryEditId) {
      handledEditIdRef.current = queryEditId;
      handleStartEditOnboarding(queryEditId);
    } else if (!queryEditId) {
      handledEditIdRef.current = "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryEditId]);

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

  // ── Handle Initial Onboarding Form Submit ──
  const handleOnboardSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    // Validate all required form sections before final onboarding submission
    for (const tab of formTabs) {
      if (tab.id === "review") continue;
      const { isValid, errors } = validateSection(tab.id);
      if (!isValid) {
        setFormErrors(errors);
        setActiveFormTab(tab.id);
        setErrorMsg(`Please complete all required fields in the "${tab.label}" section before submitting.`);
        return;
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

        const normalizedProf = (formData.professional || []).map((p) => ({
          ...p,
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
          reportingManager: formData.reportingManager || formData.professional?.[0]?.reportedTo || "",
          employmentType: candEmpType,
          compensationType: candCompType,
          compensationAmount: candCompAmount,
          isUnpaid: isCandUnpaid,
          salary: isCandUnpaid ? "UNPAID" : candCompAmount,
          compensation: formData.compensation || {},
          noticePeriodDays: formData.noticePeriodDays,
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
        });
        const savedResolvedOid = updatedRecord?.data?._id || updatedRecord?._id || editingOnboardingId;
        const resolvedCandidateUserId =
          candidateUserId || updatedRecord?.data?.employeeId?._id || updatedRecord?.data?.employeeId || updatedRecord?.employeeId?._id;

        // 5. Sync Education qualifications via FormData
        if (resolvedCandidateUserId) {
          try {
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

            await updateEducation(resolvedCandidateUserId, eduFormData).catch(async () => {
              await createEducation(eduFormData).catch((e) => console.warn("Education sync notice:", e.message));
            });
          } catch (eduSyncErr) {
            console.warn("Education update sync notice:", eduSyncErr.message);
          }
        }

        // 6. Sync Current Company & Professional records
        if (resolvedCandidateUserId && Array.isArray(formData.professional) && formData.professional.length > 0) {
          try {
            const primaryComp = formData.professional.find((p) => p.isCurrent) || formData.professional[0];
            if (primaryComp && (primaryComp.companyName || primaryComp.isFresher)) {
              if (primaryComp.docFile instanceof File) {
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
                compFormData.append("reportedTo", primaryComp.reportedTo || formData.reportingManager || "");
                compFormData.append("noticePeriod", primaryComp.noticePeriod || "");
                compFormData.append("expectedLastWorkingDate", primaryComp.expectedLastWorkingDate || "");
                compFormData.append("employmentStatus", primaryComp.employmentStatus || "CURRENTLY_EMPLOYED");
                compFormData.append("isFresher", String(primaryComp.isFresher || false));
                await updateCurrentCompanyApi(String(resolvedCandidateUserId), compFormData).catch((e) => console.warn("updateCurrentCompanyApi notice:", e.message));
                await uploadProfessionalDocument(savedResolvedOid, primaryComp.docFile, primaryComp.companyName, primaryComp.docType || "OFFER_LETTER").catch((e) => console.warn("uploadProfessionalDocument notice:", e.message));
              }
            }
          } catch (compSyncErr) {
            console.warn("Company sync notice:", compSyncErr.message);
          }
        }

        // 7. Upload files if newly attached
        if (formData.passbookFile instanceof File) {
          await uploadBankPassbook(savedResolvedOid, formData.passbookFile).catch((e) => console.warn("Bank passbook upload notice:", e.message));
        }
        if (formData.profilePicFile instanceof File) {
          await uploadCandidateProfilePic(savedResolvedOid, formData.profilePicFile).catch((e) => console.warn("Profile pic upload notice:", e.message));
        }

        // Upload any newly selected custom required/optional proof files
        const editCustomProofEntries = Object.entries(formData.customProofFiles || {}).filter(
          ([, f]) => f instanceof File || f instanceof Blob
        );
        if (editCustomProofEntries.length > 0) {
          const allProofRules = orgPolicy?.documentRequirements || orgDocRequirements || [];
          await Promise.all(
            editCustomProofEntries.map(([docTypeKey, proofFile]) => {
              const matchedRule = allProofRules.find(
                (r) => String(r?.documentType || "").toUpperCase().trim() === docTypeKey
              );
              return uploadSystemDocument({
                file: proofFile,
                employeeId: resolvedCandidateUserId || savedResolvedOid,
                entityId: savedResolvedOid,
                module: "ONBOARDING",
                entityType: "Onboarding",
                documentType: docTypeKey,
                title: matchedRule?.title || docTypeKey,
              }).catch((e) => console.warn(`Proof upload notice (${docTypeKey}):`, e.message));
            })
          );
        }

        setSuccessMsg(`Candidate onboarding updated successfully for ${formData.firstName} ${formData.lastName}!`);
        const savedOid =
          (typeof savedResolvedOid === "string" ? savedResolvedOid : null) ||
          selectedOnboarding?._id ||
          selectedOnboarding?.id;
        setEditingOnboardingId(null);
        setEditingCandidateUser(null);
        setInitialCandidateIdentity({ email: "", mobileNo: "" });
        try {
          sessionStorage.removeItem("hrms_onboarding_editingId");
          sessionStorage.removeItem("hrms_onboarding_formData");
          sessionStorage.removeItem("hrms_onboarding_activeFormTab");
          sessionStorage.removeItem("hrms_onboarding_initialIdentity");
        } catch (e) { }

        if (queryEditId) {
          navigate("/hr-onboarding", { replace: true });
        }
        // Immediately return to pipeline view and display candidate workspace modal
        setViewTab("pipeline");
        if (savedOid) {
          handleOpenCandidateWorkspace(savedOid);
        }

        // Background refresh pipeline & master records
        loadPipelineData({ force: true }).catch(() => null);
        loadMasterData({ forceDirectory: true }).catch(() => null);
      } catch (err) {
        setErrorMsg(err.message || "Failed to update candidate onboarding");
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

      const normalizedProfessional = formData.professional.map((p) => ({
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
        reportedTo: p.reportedTo || "",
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
        reportingManager: formData.reportingManager || normalizedProfessional[0]?.reportedTo || "",
        joiningDate: candidateJoiningDate,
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

      // 2. Persist full profile domains and payroll details to backend
      if (onboardingId) {
        try {
          await updateEmployeeInfo(onboardingId, {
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
              reportingManager: normalizedProfessional[0]?.reportedTo || "",
              employmentType: candidateEmploymentType,
              compensationType: candidateCompensationType,
              compensationAmount: candidateCompensationAmount,
              compensation: formData.compensation || {},
              isUnpaid: isUnpaidCandidate,
            },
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
          });
          const hasBankOrStatutoryInput = Boolean(
            formData.bankName?.trim() ||
            formData.accountNo?.trim() ||
            formData.ifsc?.trim() ||
            formData.panNo?.trim() ||
            formData.aadhaarNo?.trim() ||
            formData.uanNo?.trim()
          );
          if (hasBankOrStatutoryInput || isSectionMandatory("bankStatutory")) {
            if (!isUnpaidCandidate) {
              await updatePayroll(onboardingId, {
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
              });
            } else {
              await updatePayroll(onboardingId, {
                bankDetails: {},
                statutoryDetails: {
                  panNo: formData.panNo,
                  aadhaarNo: formData.aadhaarNo,
                  uanNo: formData.uanNo,
                },
              });
            }
          }

          if (formData.compensation && (hasCompAmountInput || isUnpaidCandidate || isSectionMandatory("salary"))) {
            try {
              await updateCandidateCompensation(onboardingId, formData.compensation);
            } catch (compSaveErr) {
              console.warn("Compensation persistence notice:", compSaveErr.message);
            }
          }

          // updateEmployeeInfo and updatePayroll persist all core domains (personal, professional, education, experience, address, bank, and statutory details) directly.
        } catch (subSaveErr) {
          console.warn("Background domain persistence notice:", subSaveErr.message);
        }

        const targetUserId = createdUser?._id || createdUser?.id || (typeof createdUser === "string" ? createdUser : null) || createdOnboarding?.employeeId?._id || createdOnboarding?.employeeId || createdOnboarding?.userId;

        // 3. Upload optional files concurrently if provided
        const uploadPromises = [];

        // Upload Profile Photo
        if (formData.profilePicFile) {
          uploadPromises.push(uploadCandidateProfilePic(onboardingId, formData.profilePicFile).catch((e) => console.warn("Profile pic upload:", e.message)));
        }

        // Upload Professional Documents (Offer Letter / Relieving Letter / Payslip / Experience Letter)
        formData.professional.forEach((prof, idx) => {
          if (prof.docFile) {
            uploadPromises.push(
              uploadProfessionalDocument(onboardingId, prof.docFile, prof.companyName, prof.docType || "OFFER_LETTER").catch((e) =>
                console.warn("Professional doc upload:", e.message)
              )
            );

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
              uploadPromises.push(
                updateCurrentCompanyApi(String(targetUserId), compFormData).catch((e) =>
                  console.warn("CurrentCompany upload notice:", e.message)
                )
              );
            }
          }
        });

        // Upload Education Certificates from structured sections & array
        if (formData.sslcDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.sslcDocumentFile, "SSLC / 10th").catch((e) => console.warn("SSLC doc upload:", e.message)));
        }
        if (formData.hscDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.hscDocumentFile, "HSC / 12th").catch((e) => console.warn("HSC doc upload:", e.message)));
        }
        if (formData.itiDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.itiDocumentFile, "ITI").catch((e) => console.warn("ITI doc upload:", e.message)));
        }
        if (formData.diplomaDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.diplomaDocumentFile, "Diploma").catch((e) => console.warn("Diploma doc upload:", e.message)));
        }
        if (formData.ugDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.ugDocumentFile, formData.ugDegree || "UG Degree").catch((e) => console.warn("UG doc upload:", e.message)));
        }
        if (formData.pgDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.pgDocumentFile, formData.pgDegree || "PG Degree").catch((e) => console.warn("PG doc upload:", e.message)));
        }
        if (formData.phdDocumentFile) {
          uploadPromises.push(uploadEducationCertificate(onboardingId, formData.phdDocumentFile, "PhD").catch((e) => console.warn("PhD doc upload:", e.message)));
        }
        if (Array.isArray(formData.education)) {
          formData.education.forEach((edu) => {
            if (edu.certificateFile) {
              uploadPromises.push(uploadEducationCertificate(onboardingId, edu.certificateFile, edu.degree || "Degree Certificate").catch((e) => console.warn("Education doc upload:", e.message)));
            }
          });
        }

        // Upload Experience Documents (Letters / Payslips) (only if not fresher)
        if (!isFresher) {
          formData.experience.forEach((exp) => {
            if (exp.experienceDocFile) {
              uploadPromises.push(uploadExperienceDocument(onboardingId, exp.experienceDocFile, exp.prevCompany, exp.docType || "EXPERIENCE_LETTER").catch((e) => console.warn("Experience doc upload:", e.message)));
            }
          });
        }

        // Upload Bank Passbook / Cheque
        if (formData.passbookFile) {
          uploadPromises.push(uploadBankPassbook(onboardingId, formData.passbookFile).catch((e) => console.warn("Bank passbook upload:", e.message)));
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
            uploadPromises.push(
              uploadSystemDocument({
                file: proofFile,
                employeeId: targetUserId || onboardingId,
                entityId: onboardingId,
                module: "ONBOARDING",
                entityType: "Onboarding",
                documentType: docTypeKey,
                title: matchedRule?.title || docTypeKey,
              }).catch((e) => console.warn(`Proof upload (${docTypeKey}):`, e.message))
            );
          });
        }

        // 4. Also persist full education record with files to Education schema
        if (targetUserId) {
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

          uploadPromises.push(
            createEducation(eduFormData).catch((e) => console.warn("Education schema create notice:", e.message))
          );
        }

        if (uploadPromises.length > 0) {
          await Promise.all(uploadPromises);
        }
      }

      setSuccessMsg(
        `Onboarding initiated for ${createdUser?.firstName || formData.firstName} ${createdUser?.lastName || formData.lastName} (${createdUser?.employeeCode || "New"})!`
      );

      await loadPipelineData({ force: true });
      await loadMasterData({ forceDirectory: true });

      if (onboardingId) {
        try {
          sessionStorage.removeItem("hrms_onboarding_formData");
          sessionStorage.removeItem("hrms_onboarding_activeFormTab");
        } catch (e) { }
        setViewTab("pipeline");
        handleOpenCandidateWorkspace(onboardingId);
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to onboard employee");
    } finally {
      setSubmittingForm(false);
    }
  };

  // ── Submit Account Provisioning ──
  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    if (!provisionTarget || !provisionForm.roleId) return;
    if (typeof provisionForm.password !== "string" || provisionForm.password.trim().length < 6) {
      setErrorMsg("Enter a password of at least 6 characters before provisioning login access.");
      return;
    }

    setProvisionLoading(true);
    setErrorMsg("");
    try {
      const targetEmpId = provisionTarget._id || provisionTarget.id;

      // Find matching onboarding record if available
      let onboardingId =
        selectedOnboarding?._id &&
          ((selectedOnboarding?.employeeId?._id || selectedOnboarding?.employeeId) === targetEmpId ||
            selectedOnboarding?._id === targetEmpId)
          ? selectedOnboarding._id
          : null;

      if (!onboardingId) {
        const found = onboardings.find((o) => {
          const empId = o.employeeId?._id || o.employeeId || o.employee || o.userId;
          return empId === targetEmpId || o._id === targetEmpId;
        });
        if (found?._id) {
          onboardingId = found._id;
        }
      }

      // If still not found and employee lifecycle is not active, try fetching onboarding pipeline to find matching record
      if (!onboardingId && provisionTarget.lifecycleStatus && provisionTarget.lifecycleStatus !== "ACTIVE") {
        try {
          const allOnboardings = await fetchOnboardings();
          const list = toArray(allOnboardings);
          const match = list.find((o) => {
            const empId = o.employeeId?._id || o.employeeId || o.employee || o.userId;
            return empId === targetEmpId || o._id === targetEmpId;
          });
          if (match?._id) {
            onboardingId = match._id;
          }
        } catch (fetchErr) {
          console.warn("Could not lookup onboarding record:", fetchErr);
        }
      }

      if (onboardingId) {
        // Auto-activate employee if not ACTIVE yet so provisioning succeeds
        if (provisionTarget.lifecycleStatus !== "ACTIVE" || targetEmp?.lifecycleStatus !== "ACTIVE") {
          try {
            await activateEmployee(onboardingId);
          } catch (actErr) {
            if (actErr?.status === 422 || (Array.isArray(actErr?.missing) && actErr.missing.length > 0)) {
              const missingList = Array.isArray(actErr?.missing) ? actErr.missing : [];
              setReadinessGateMissing(missingList);
              throw actErr;
            }
            console.warn("Auto-activation attempt 1:", actErr);
            try {
              await completeOnboarding(onboardingId);
              await activateEmployee(onboardingId);
            } catch (compErr) {
              if (compErr?.status === 422 || (Array.isArray(compErr?.missing) && compErr.missing.length > 0)) {
                const missingList = Array.isArray(compErr?.missing) ? compErr.missing : [];
                setReadinessGateMissing(missingList);
                throw compErr;
              }
              console.warn("Auto-completion prior to activation:", compErr);
            }
          }
        }

        await provisionOnboardingAccount(onboardingId, {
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
        setErrorMsg(
          `Complete / Activate was blocked. Missing: ${missingForGate
            .map((item) => item.label || item.message || item)
            .join(", ")}. Open Company & Role to fix these.`
        );
      } else {
        setErrorMsg(err.message || "Failed to provision login account");
      }
    } finally {
      setProvisionLoading(false);
    }
  };

  // ── Submit Directory Manage Changes ──
  const handleManageSubmit = async (e) => {
    e.preventDefault();
    if (!manageTarget) return;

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
      formData.compensation?.annualCtc ||
      formData.compensation?.stipendAmount ||
      formData.compensation?.contractRate ||
      formData.compensationAmount
    ),
    documents: Boolean(
      formData.panNo?.trim() ||
      formData.aadhaarNo?.trim() ||
      formData.accountNo?.trim() ||
      formData.ifsc?.trim() ||
      formData.passportNo?.trim() ||
      formData.uanNo?.trim()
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
  sectionStatus.review = Object.values(sectionStatus).every(Boolean);
  hasSectionDataMap.review = sectionStatus.review;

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

    setEditingOnboardingId(null);
    setEditingCandidateUser(null);
    setInitialCandidateIdentity({ email: "", mobileNo: "" });
    try {
      sessionStorage.removeItem("hrms_onboarding_editingId");
      sessionStorage.removeItem("hrms_onboarding_formData");
      sessionStorage.removeItem("hrms_onboarding_activeFormTab");
      sessionStorage.removeItem("hrms_onboarding_initialIdentity");
    } catch (e) { }

    setViewTab("pipeline");
    if (fromWorkspace && targetOid) {
      navigate(`/hr-onboarding/candidate/${encodeURIComponent(targetOid)}`, { replace: true });
      return;
    }
    if (queryEditId) {
      navigate("/hr-onboarding", { replace: true });
    }
  };

  const handleInitiateNewOnboarding = () => {
    loadOrgPolicy({ silent: true }).catch(() => null);
    setEditingOnboardingId(null);
    setEditingCandidateUser(null);
    setInitialCandidateIdentity({ email: "", mobileNo: "" });
    try {
      sessionStorage.removeItem("hrms_onboarding_editingId");
      sessionStorage.removeItem("hrms_onboarding_formData");
      sessionStorage.removeItem("hrms_onboarding_initialIdentity");
    } catch (e) { }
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

  const totalSections = Object.keys(sectionStatus).length;
  const completedSections = Object.values(sectionStatus).filter(Boolean).length;
  const formProgress = Math.round((completedSections / totalSections) * 100);

  const formTabs = [
    { id: "personal", label: "Personal Information", shortLabel: "Personal", icon: <FaUser /> },
    { id: "address", label: "Residential Address", shortLabel: "Address", icon: <FaHome /> },
    { id: "family", label: "Family & Emergency", shortLabel: "Family", icon: <FaUsers /> },
    { id: "education", label: "Education History", shortLabel: "Education", icon: <FaGraduationCap /> },
    { id: "experience", label: "Work Experience", shortLabel: "Experience", icon: <FaBriefcase /> },
    { id: "professional", label: "Company & Role", shortLabel: "Company", icon: <FaBuilding /> },
    { id: "compensation", label: "Salary Structure", shortLabel: "Salary", icon: <FaMoneyBillWave /> },
    { id: "documents", label: "Bank & Statutory", shortLabel: "Bank", icon: <FaUniversity /> },
    { id: "review", label: "Review & Initialize", shortLabel: "Review", icon: <FaClipboardCheck /> },
  ];

  // Pipeline Metric Stats
  const totalPipelineCount = onboardings.length;
  const completedCount = onboardings.filter((o) => ["COMPLETED", "ACTIVE"].includes(String(o?.status || "").toUpperCase())).length;
  const readyCount = onboardings.filter((o) => String(o?.status || "").toUpperCase() === "READY_FOR_COMPLETION").length;
  const validationPassedCount = onboardings.filter(
    (o) =>
      Boolean(o?.validationPassed) ||
      ["READY_FOR_COMPLETION", "COMPLETED", "ACTIVE"].includes(String(o?.status || "").toUpperCase())
  ).length;
  const inProgressCount = onboardings.filter((o) => {
    const st = String(o?.status || "").toUpperCase();
    return (
      ["ONBOARDING", "IN_PROGRESS", "PENDING", "PENDING_VALIDATION", "VALIDATION_FAILED"].includes(st) ||
      (o?.completionPct !== undefined && o.completionPct < 100 && !["COMPLETED", "ACTIVE", "READY_FOR_COMPLETION", "REJECTED", "CANCELLED"].includes(st))
    );
  }).length;
  const notStartedCount = onboardings.filter((o) => !o?.status || ["DRAFT", "NOT_STARTED"].includes(String(o?.status || "").toUpperCase())).length;

  const completedPct = totalPipelineCount > 0 ? Math.round((completedCount / totalPipelineCount) * 100) : 0;
  const inProgressPct = totalPipelineCount > 0 ? Math.round((inProgressCount / totalPipelineCount) * 100) : 0;
  const readyPct = totalPipelineCount > 0 ? Math.round((readyCount / totalPipelineCount) * 100) : 0;
  const notStartedPct = totalPipelineCount > 0 ? Math.max(0, 100 - completedPct - inProgressPct - readyPct) : 0;

  // Department-wise Onboarding Distribution (Real Data)
  const departmentBreakdown = useMemo(() => {
    if (!onboardings || onboardings.length === 0) {
      return [];
    }
    const counts = {};
    onboardings.forEach((item) => {
      const emp = item?.employeeId || {};
      const dept = (emp.department || item?.department || item?.dept || "General").trim();
      const finalDept = dept || "General";
      counts[finalDept] = (counts[finalDept] || 0) + 1;
    });

    const colorClasses = [
      "dept-bar-blue",
      "dept-bar-purple",
      "dept-bar-pink",
      "dept-bar-teal",
      "dept-bar-slate",
    ];

    const entries = Object.entries(counts).map(([name, count], index) => ({
      name,
      count,
      colorClass: colorClasses[index % colorClasses.length],
    }));

    entries.sort((a, b) => b.count - a.count);
    return entries;
  }, [onboardings]);

  return (
    <ReadOnlyButtonContext.Provider value={isReadOnlyViewer}>
    <PageShell className="onboarding-page-shell">
      <Container fluid className="onboarding-container p-0">
      {/* ── 1. TOP PAGE HEADER ── */}
      {viewTab === "onboard" ? (
        <div className="d-flex align-items-center justify-content-between gap-3 mb-3 pb-2 border-bottom">
          <div className="d-flex align-items-center gap-3" style={{ gap: "16px" }}>
            <button
              type="button"
              className="onboarding-back-btn"
              onClick={handleBackFromOnboarding}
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
              onClick={handleBackFromOnboarding}
            >
              Back to Workspace
            </Button>
          )}
        </div>
      ) : (
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-3">
          <div className="d-flex align-items-center gap-3">
            <div className="onboarding-header-icon">
              <FaUserPlus />
            </div>
            <div>
              <h4 className="mb-0 fw-bold onboarding-header-title">
                HR Onboarding &amp; Lifecycle Management
              </h4>
            </div>
          </div>

          {/* Top Header Primary Action */}
          {!coreSetupBlocked && coreSetupState.loaded && (
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <Button
                allowReadOnly
                variant="outline"
                size="sm"
                icon={FaShieldAlt}
                className="rounded-pill px-3 fw-semibold text-nowrap"
                onClick={handleOpenPolicyModal}
                title={canEditPolicy ? "Customize mandatory vs optional onboarding rules for your company" : "View active company onboarding validation rules"}
              >
                {canEditPolicy ? "Validation Rules" : "View Rules"}
              </Button>
              <Button
                allowReadOnly
                variant="outline"
                size="sm"
                className="rounded-pill px-3 fw-semibold text-nowrap"
                onClick={() => navigate("/people")}
                title="Open Members & Staff Directory"
              >
                View Staff Directory &rarr;
              </Button>
              <Button
                variant="primary"
                icon={FaPlus}
                className="onboarding-start-btn"
                onClick={handleInitiateNewOnboarding}
                title="Start onboarding for a new employee/candidate"
              >
                Start Onboarding
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ── CORE SETUP GATE: WAIT UNTIL 5-ITEM CHECKLIST RESOLVES ── */}
      {!coreSetupState.loaded && (
        <Card className="border-0 shadow-sm p-5 text-center my-4">
          <LoadingSpinner size="sm" color="success" />
          <div className="small text-muted mt-2">Checking core organization policies...</div>
        </Card>
      )}

      {/* ========================================================
          VIEW 1: ACTIVE ONBOARDING PIPELINE & CANDIDATE TABLE (DASHBOARD)
          ======================================================== */}
      {isCoreSetupReady && viewTab === "pipeline" && (
        <>
          {/* ── FIRST-TIME POLICY SETUP CALLOUT BANNER ── */}
          {policyLoaded && !orgPolicy.isConfigured && (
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
          )}

          {/* ── COMPACT 2-STEP FLOW INDICATOR STRIP ── */}
          <div className="onboarding-flow-strip mb-3">
            <div className="d-flex align-items-center flex-wrap gap-2">
              <button
                type="button"
                className="onboarding-flow-step-btn"
                onClick={handleOpenPolicyModal}
                title={canEditPolicy ? "Open Company Validation & Proof Rules" : "View Company Policy"}
              >
                <FaShieldAlt size={12} className={orgPolicy.isConfigured ? "text-success" : "text-warning"} />
                <span>1. Validation &amp; Proof Rules</span>
                {orgPolicy.isConfigured ? (
                  <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle" style={{ fontSize: "10px" }}>
                    Configured
                  </span>
                ) : (
                  <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle" style={{ fontSize: "10px" }}>
                    Setup Recommended
                  </span>
                )}
              </button>
              <span className="text-muted fw-bold small">&rarr;</span>
              <div className="onboarding-flow-chain">
                <span className="fw-bold text-dark">2. Onboard &amp; Verify Staff:</span>
                <span className="onboarding-flow-chip">+ Start Onboarding</span>
                <span className="text-muted">&rarr;</span>
                <span className="onboarding-flow-chip">HR Verification</span>
                <span className="text-muted">&rarr;</span>
                <span className="onboarding-flow-chip">Complete &amp; Activate</span>
                <span className="text-muted">&rarr;</span>
                <span className="onboarding-flow-chip">Provision Login</span>
              </div>
            </div>
          </div>

          {/* ── 4 METRIC KPI CARDS ── */}
          <Row className="g-3 mb-3">
            {/* Card 1: Total Pipeline */}
            <Col xs={12} sm={6} lg={3}>
              <div className="onboarding-metric-card metric-purple">
                <div className="d-flex align-items-center gap-2.5 mb-2">
                  <div className="metric-icon-wrap icon-purple">
                    <FaUsers />
                  </div>
                  <div className="metric-label mb-0 mt-0">Total Pipeline</div>
                </div>
                <div className="d-flex align-items-baseline justify-content-between mt-1">
                  <h2 className="metric-val">{totalPipelineCount}</h2>
                  <span className="metric-subtext">All records</span>
                </div>
              </div>
            </Col>

            {/* Card 2: In Progress */}
            <Col xs={12} sm={6} lg={3}>
              <div className="onboarding-metric-card metric-amber">
                <div className="d-flex align-items-center gap-2.5 mb-2">
                  <div className="metric-icon-wrap icon-amber">
                    <FaClock />
                  </div>
                  <div className="metric-label mb-0 mt-0">In Progress</div>
                </div>
                <div className="d-flex align-items-baseline justify-content-between mt-1">
                  <h2 className="metric-val">{inProgressCount}</h2>
                  <span className="metric-subtext">Needs completion</span>
                </div>
              </div>
            </Col>

            {/* Card 3: Validation Passed */}
            <Col xs={12} sm={6} lg={3}>
              <div className="onboarding-metric-card metric-blue">
                <div className="d-flex align-items-center gap-2.5 mb-2">
                  <div className="metric-icon-wrap icon-blue">
                    <FaShieldAlt />
                  </div>
                  <div className="metric-label mb-0 mt-0">Validation Passed</div>
                </div>
                <div className="d-flex align-items-baseline justify-content-between mt-1">
                  <h2 className="metric-val">{validationPassedCount}</h2>
                  <span className="metric-subtext">Verified profiles</span>
                </div>
              </div>
            </Col>

            {/* Card 4: Completed & Active */}
            <Col xs={12} sm={6} lg={3}>
              <div className="onboarding-metric-card metric-emerald">
                <div className="d-flex align-items-center gap-2.5 mb-2">
                  <div className="metric-icon-wrap icon-emerald">
                    <FaCheckCircle />
                  </div>
                  <div className="metric-label mb-0 mt-0">Completed &amp; Active</div>
                </div>
                <div className="d-flex align-items-baseline justify-content-between mt-1">
                  <h2 className="metric-val">{completedCount}</h2>
                  <span className="metric-subtext">Ready for work</span>
                </div>
              </div>
            </Col>
          </Row>

          {/* ── MAIN DASHBOARD GRID ── */}
          <div className="onboarding-dashboard-grid">
            {/* ── LEFT / CENTER COLUMN: Recent Candidates ── */}
            <div className="onboarding-dashboard-main">
              <Card className="onboarding-dash-card recent-candidates-card overflow-hidden mb-0">
                {/* Header Toolbar */}
                <div className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-2 bg-white">
                  <div className="d-flex align-items-center" style={{ gap: "12px" }}>
                    <div className="onboarding-section-icon-badge">
                      <FaUserPlus />
                    </div>
                    <div>
                      <h6 className="fw-bold text-dark mb-0">Recent Candidates</h6>
                      <span className="extra-small text-muted">Latest onboarding records</span>
                    </div>
                  </div>

                  {/* Filters & Search Controls */}
                  <div className="onboarding-table-toolbar d-flex align-items-center gap-2">
                    <SearchInput
                      size="sm"
                      iconSize={11}
                      inputGroupClassName="onboarding-search-control"
                      inputGroupStyle={{ minWidth: "170px", width: "175px" }}
                      inputGroupTextClassName="bg-light border-0 text-muted ps-3"
                      inputClassName="border-0 bg-light shadow-none extra-small"
                      placeholder="Search candidate..."
                      value={pipelineSearch}
                      onChange={(e) => handlePipelineSearchChange(e.target.value)}
                    />

                    <Form.Select
                      size="sm"
                      value={pipelineStatusFilter}
                      onChange={(e) => handlePipelineStatusFilterChange(e.target.value)}
                      className="onboarding-dash-select shadow-none extra-small rounded-pill"
                      style={{ minWidth: "110px", width: "auto" }}
                    >
                      <option value="ALL">View All</option>
                      <option value="ONBOARDING">Onboarding</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="PENDING_VALIDATION">Validation</option>
                      <option value="READY_FOR_COMPLETION">Ready</option>
                      <option value="COMPLETED">Completed</option>
                    </Form.Select>

                    <Button
                      variant="light"
                      size="sm"
                      className="onboarding-icon-btn rounded-circle extra-small fw-semibold d-flex align-items-center justify-content-center shadow-xs p-0 flex-shrink-0"
                      style={{ width: "32px", height: "32px" }}
                      onClick={() => loadPipelineData({ force: true })}
                      disabled={loadingPipeline}
                      title="Refresh candidate table"
                    >
                      <FaSyncAlt className={loadingPipeline ? "fa-spin text-success" : "text-muted"} size={11} />
                    </Button>
                  </div>
                </div>

                {/* Body Table / Empty State Container */}
                <div className="onboarding-table-container">
                  {loadingPipeline ? (
                    <div className="text-center py-5 my-auto">
                      <LoadingSpinner color="success" size="sm" />
                      <div className="extra-small text-muted mt-2">Loading candidates...</div>
                    </div>
                  ) : onboardings.length === 0 ? (
                    <div className="text-center py-5 px-3 my-auto d-flex flex-column align-items-center justify-content-center">
                      <div className="onboarding-empty-state-icon mb-3">
                        <FaTasks size={24} />
                      </div>
                      <h6 className="fw-bold text-dark mb-1">No candidates in pipeline</h6>
                      <p className="extra-small text-muted mb-3" style={{ maxWidth: "290px" }}>
                        There are currently no candidates undergoing onboarding. Click below to initiate a new candidate setup.
                      </p>
                      <Button
                        size="sm"
                        className="rounded-pill px-3.5 py-1.5 extra-small fw-bold shadow-xs onboarding-btn-mint d-inline-flex align-items-center gap-1.5"
                        onClick={handleInitiateNewOnboarding}
                      >
                        <FaUserPlus size={12} /> Add Candidate
                      </Button>
                    </div>
                  ) : (
                    <Table hover align="middle" className="mb-0 modern-onboarding-table">
                      <thead>
                        <tr>
                          <th>CANDIDATE</th>
                          <th>BRANCH &amp; DEPT</th>
                          <th>PROGRESS</th>
                          <th>JOINING DATE</th>
                          <th className="text-end">ACTION</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedPipeline.map((item, idx) => {
                          const emp = item?.employeeId && typeof item.employeeId === "object" ? item.employeeId : {};
                          const totalSteps = item?.totalSteps || 9;
                          const upperStatus = String(item?.status || "ONBOARDING").toUpperCase();
                          const isCompletedStatus = upperStatus === "COMPLETED" || upperStatus === "ACTIVE";
                          const completedSteps = item?.stepsCompleted !== undefined
                            ? item.stepsCompleted
                            : (isCompletedStatus ? totalSteps : upperStatus === "READY_FOR_COMPLETION" ? 8 : 3);
                          const stepPct = item?.completionPct !== undefined
                            ? item.completionPct
                            : Math.round((completedSteps / totalSteps) * 100);
                          const fullName = emp.firstName ? `${emp.firstName} ${emp.lastName || ""}`.trim() : item?.name || "Candidate";
                          const initial = emp.firstName ? emp.firstName[0].toUpperCase() : "C";
                          const avatarColors = ["#10B981", "#EC4899", "#3B82F6", "#8B5CF6", "#F59E0B"];
                          const avatarBg = avatarColors[idx % avatarColors.length];
                          const branchObj = (item?.branchId && typeof item.branchId === "object" ? item.branchId : null)
                            || (emp?.branchId && typeof emp.branchId === "object" ? emp.branchId : null);
                          const branchLabel = branchObj
                            ? `${branchObj.branchName || "Branch"}${branchObj.branchCode ? ` · ${branchObj.branchCode}` : ""}`
                            : "Head Office";
                          const deptDesig = [emp.department || item.department || "General", emp.designation || item.designation].filter(Boolean).join(" · ");
                          const joinDateVal = item.joiningDate || item.targetJoiningDate || emp.joiningDate || item.createdAt;

                          return (
                            <tr
                              key={item._id}
                              className="cursor-pointer onboarding-candidate-row"
                              onClick={() => handleOpenCandidateWorkspace(item._id)}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleOpenCandidateWorkspace(item._id); } }}
                              tabIndex={0}
                              title={`Click to inspect ${fullName}`}
                              style={{ cursor: "pointer" }}
                            >
                              <td>
                                <div className="d-flex align-items-center" style={{ gap: "10px", minWidth: 0 }}>
                                  {emp.avatar ? (
                                    <Image src={emp.avatar} roundedCircle width={34} height={34} className="flex-shrink-0 object-fit-cover" alt={fullName} />
                                  ) : (
                                    <div className="candidate-avatar-circle" style={{ backgroundColor: avatarBg }}>
                                      {initial}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="candidate-name text-truncate" title={fullName}>
                                      {fullName}
                                    </div>
                                    <div className="candidate-sub">
                                      <span className="flex-shrink-0">{emp.employeeCode || item.candidateCode || `EMP${String(idx + 1).padStart(4, "0")}`}</span>
                                      <span className="mx-1 flex-shrink-0">•</span>
                                      <span className="text-truncate" title={emp.email || item.email || ""}>
                                        {emp.email || item.email || "—"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td>
                                <div className="role-title text-truncate" title={branchLabel}>
                                  {branchLabel}
                                </div>
                                <div className="dept-sub text-truncate" title={deptDesig}>
                                  {deptDesig || "—"}
                                </div>
                              </td>

                              <td>
                                <div className="candidate-progress-box mb-1">
                                  <div className="progress candidate-progress-bar">
                                    <div
                                      className={`progress-bar ${stepPct === 100 ? "bg-success" : stepPct > 40 ? "bg-primary" : "bg-warning"}`}
                                      style={{ width: `${stepPct}%` }}
                                    ></div>
                                  </div>
                                  <span className="candidate-progress-lbl">
                                    {completedSteps}/{totalSteps} Steps
                                  </span>
                                </div>
                                {isCompletedStatus ? (
                                  <span className="status-pill status-pill-completed">
                                    <span className="status-dot"></span> Completed
                                  </span>
                                ) : upperStatus === "READY_FOR_COMPLETION" ? (
                                  <span className="status-pill status-pill-ready">
                                    <span className="status-dot"></span> Ready
                                  </span>
                                ) : upperStatus === "PENDING_VALIDATION" ? (
                                  <span className="status-pill status-pill-validation">
                                    <span className="status-dot"></span> Validation
                                  </span>
                                ) : (
                                  <span className="status-pill status-pill-inprogress">
                                    <span className="status-dot"></span> In Progress
                                  </span>
                                )}
                              </td>

                              <td>
                                <span className="joining-date-lbl">
                                  {joinDateVal
                                    ? new Date(joinDateVal).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                                    : "—"}
                                </span>
                              </td>

                              <td className="text-end" onClick={(e) => e.stopPropagation()}>
                                <div className="onboarding-table-actions-wrap">
                                  <Button
                                    allowReadOnly
                                    variant="outline"
                                    size="sm"
                                    className="onboarding-table-action-btn"
                                    onClick={() => handleOpenCandidateWorkspace(item._id)}
                                  >
                                    Review
                                  </Button>
                                  <Button
                                    allowReadOnly={false}
                                    variant="light"
                                    size="sm"
                                    className="onboarding-table-action-btn"
                                    onClick={() => handleStartEditOnboarding(item)}
                                  >
                                    <FaEdit size={11} />
                                    {isCompletedStatus ? "Edit" : "Continue"}
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </div>
                {renderPipelinePagination()}
              </Card>
            </div>

            {/* ── RIGHT COLUMN: Analytics & Overview (310px Desktop Rail) ── */}
            <div className="onboarding-dashboard-aside d-flex flex-column gap-3">
              {/* Card 1: Onboarding Overview Donut Chart */}
              <Card className="onboarding-dash-card p-3 p-md-4 mb-0">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h6 className="fw-bold text-dark mb-0">Onboarding Overview</h6>
                    <span className="extra-small text-muted">Pipeline status distribution</span>
                  </div>
                  <Form.Select size="sm" className="onboarding-dash-select shadow-none extra-small rounded-pill" style={{ minWidth: "136px", width: "auto" }}>
                    <option>This Month</option>
                    <option>This Quarter</option>
                    <option>All Time</option>
                  </Form.Select>
                </div>

                <div className="d-flex align-items-center justify-content-between gap-2">
                  {/* Circular Donut Graphic */}
                  <div className="position-relative d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: "106px", height: "106px" }}>
                    <svg viewBox="0 0 36 36" className="donut-chart-svg" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                      <circle cx="18" cy="18" r="14" fill="transparent" stroke="var(--ink-border, #E2E8F0)" strokeWidth="4.5" />
                      {totalPipelineCount > 0 && completedPct > 0 && (
                        <circle cx="18" cy="18" r="14" fill="transparent" stroke="#10B981" strokeWidth="4.5" strokeDasharray={`${completedPct} ${100 - completedPct}`} strokeDashoffset="0" />
                      )}
                      {totalPipelineCount > 0 && inProgressPct > 0 && (
                        <circle cx="18" cy="18" r="14" fill="transparent" stroke="#F59E0B" strokeWidth="4.5" strokeDasharray={`${inProgressPct} ${100 - inProgressPct}`} strokeDashoffset={`${-completedPct}`} />
                      )}
                      {totalPipelineCount > 0 && readyPct > 0 && (
                        <circle cx="18" cy="18" r="14" fill="transparent" stroke="#06B6D4" strokeWidth="4.5" strokeDasharray={`${readyPct} ${100 - readyPct}`} strokeDashoffset={`${-(completedPct + inProgressPct)}`} />
                      )}
                      {totalPipelineCount > 0 && notStartedPct > 0 && (
                        <circle cx="18" cy="18" r="14" fill="transparent" stroke="#94A3B8" strokeWidth="4.5" strokeDasharray={`${notStartedPct} ${100 - notStartedPct}`} strokeDashoffset={`${-(completedPct + inProgressPct + readyPct)}`} />
                      )}
                    </svg>
                    <div className="position-absolute text-center">
                      <div className="fw-bold text-dark fs-5 line-height-1">{totalPipelineCount}</div>
                      <span className="extra-small text-muted" style={{ fontSize: "9.5px" }}>Candidates</span>
                    </div>
                  </div>

                  {/* Legend List */}
                  <div className="d-flex flex-column gap-2 flex-grow-1">
                    <div className="onboarding-legend-item">
                      <div className="d-flex align-items-center gap-2">
                        <span className="legend-dot bg-success"></span>
                        <span className="extra-small text-secondary fw-semibold">Completed</span>
                      </div>
                      <span className="extra-small fw-bold text-dark">{completedCount} ({completedPct}%)</span>
                    </div>

                    <div className="onboarding-legend-item">
                      <div className="d-flex align-items-center gap-2">
                        <span className="legend-dot bg-warning"></span>
                        <span className="extra-small text-secondary fw-semibold">In Progress</span>
                      </div>
                      <span className="extra-small fw-bold text-dark">{inProgressCount} ({inProgressPct}%)</span>
                    </div>

                    <div className="onboarding-legend-item">
                      <div className="d-flex align-items-center gap-2">
                        <span className="legend-dot bg-info"></span>
                        <span className="extra-small text-secondary fw-semibold">Validation</span>
                      </div>
                      <span className="extra-small fw-bold text-dark">{readyCount} ({readyPct}%)</span>
                    </div>

                    <div className="onboarding-legend-item">
                      <div className="d-flex align-items-center gap-2">
                        <span className="legend-dot bg-secondary"></span>
                        <span className="extra-small text-secondary fw-semibold">Not Started</span>
                      </div>
                      <span className="extra-small fw-bold text-dark">{notStartedCount} ({notStartedPct}%)</span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Card 2: Department-wise Onboarding Progress */}
              <Card className="onboarding-dash-card p-3 p-md-4 mb-0">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h6 className="fw-bold text-dark onboarding-dept-card-title mb-0">Department-wise Onboarding</h6>
                    <span className="extra-small text-muted onboarding-dept-card-subtitle">Distribution across teams</span>
                  </div>
                  <Form.Select size="sm" className="onboarding-dash-select shadow-none extra-small rounded-pill" style={{ minWidth: "136px", width: "auto" }}>
                    <option>This Month</option>
                    <option>This Year</option>
                  </Form.Select>
                </div>

                <div className="d-flex flex-column gap-2">
                  {departmentBreakdown.length === 0 ? (
                    <div className="text-center py-4 px-2">
                      <div className="extra-small fw-bold text-dark mb-1">0 Active Candidates</div>
                      <span className="extra-small text-muted">
                        No candidates currently in onboarding pipeline. Candidates added will be categorized here by department.
                      </span>
                    </div>
                  ) : (
                    departmentBreakdown.map((dept) => {
                      const pct = totalPipelineCount > 0 ? Math.round((dept.count / totalPipelineCount) * 100) : 0;
                      return (
                        <div key={dept.name} className="onboarding-dept-row">
                          <div className="d-flex justify-content-between extra-small mb-1">
                            <span className="text-secondary fw-semibold">{dept.name}</span>
                            <span className="fw-bold text-dark">
                              {dept.count} {dept.count === 1 ? "Candidate" : "Candidates"} ({pct}%)
                            </span>
                          </div>
                          <ProgressBar now={pct} className={`rounded-pill ${dept.colorClass}`} style={{ height: "6px" }} />
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}

      {/* ========================================================
          VIEW 2: INITIATE ONBOARDING (MULTI-STEP FORM)
          ======================================================== */}
      {isCoreSetupReady && viewTab === "onboard" && (
        <div className="onboarding-layout">
          {/* Left Sticky Guided Stepper Rail (Desktop lg+) */}
          <aside className="onboarding-sidebar d-none d-lg-block" aria-label="Onboarding Stepper">
            <div className="completion-card">
              <Card className="p-3 bg-white onboarding-sticky-progress-card onboarding-stepper-card">
                <div className="mb-3 pb-3 border-bottom">
                  <div className="d-flex justify-content-between align-items-baseline mb-1">
                    <h6 className="fw-bold text-dark small mb-0">Onboarding Progress</h6>
                    <span className="onboarding-progress-percent">{formProgress}%</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center extra-small text-muted mb-2">
                    <span>{completedSections} of {totalSections} sections ready</span>
                    <span>Step {Math.max(1, formTabs.findIndex((t) => t.id === activeFormTab) + 1)}/{formTabs.length}</span>
                  </div>
                  <ProgressBar now={formProgress} className="rounded-pill onboarding-progress-bar-6" />
                </div>

                {/* Guided Interactive 9-Step Checklist */}
                <div className="mb-3">
                  <span className="extra-small text-uppercase fw-bold text-muted d-block mb-2 ps-1" style={{ letterSpacing: "0.05em" }}>
                    Sections Checklist
                  </span>
                  <div className="onboarding-stepper-list">
                    {formTabs.map((sec, idx) => {
                      const isActive = activeFormTab === sec.id;
                      const isComplete = Boolean(sectionStatus[sec.id]);
                      const isMandatorySec = isSectionMandatory(sec.id);
                      const isFilledSec = Boolean(hasSectionDataMap[sec.id]);
                      const showDoneCheck = isComplete && !isActive && (isMandatorySec || isFilledSec);
                      return (
                        <button
                          key={sec.id}
                          type="button"
                          onClick={() => handleTabClick(sec.id)}
                          aria-current={isActive ? "step" : undefined}
                          className={`onboarding-stepper-item ${isActive ? "active" : ""} ${showDoneCheck ? "completed" : ""}`}
                        >
                          <span className={`onboarding-stepper-num ${showDoneCheck ? "completed" : ""}`}>
                            {showDoneCheck ? <FaCheck size={10} /> : idx + 1}
                          </span>
                          <span className="onboarding-stepper-label">{sec.label}</span>
                          {isActive ? (
                            <span className="onboarding-stepper-status">Active</span>
                          ) : sec.id === "review" && isComplete ? (
                            <span className="onboarding-stepper-status filled">Ready</span>
                          ) : !isMandatorySec && !isFilledSec && isComplete ? (
                            <span className="onboarding-stepper-status skipped">Optional</span>
                          ) : isComplete ? (
                            <span className="onboarding-stepper-status filled">Done</span>
                          ) : (
                            <span className="onboarding-stepper-status">Pending</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Document Attachments Summary */}
                <div className="p-2.5 border rounded-3 bg-light mb-2.5 d-flex justify-content-between align-items-center">
                  <span className="extra-small text-muted fw-semibold d-flex align-items-center gap-1.5">
                    <FaFileUpload className="text-secondary" /> Attached Files:
                  </span>
                  <span className="onboarding-attached-badge">
                    {attachedDocsCount} File{attachedDocsCount !== 1 ? "s" : ""}
                  </span>
                </div>

                <p className="extra-small text-muted mb-0 text-center" style={{ lineHeight: 1.4 }}>
                  Initiating onboarding sets status to <strong>ONBOARDING</strong> and prepares candidate records.
                </p>
              </Card>
            </div>
          </aside>

          <main className="onboarding-form">
            <Card className="onboarding-wizard-card border shadow-sm rounded-4 bg-white" style={{ overflow: "visible", borderColor: "var(--ink-border, #E2E8F0)" }}>
              <Card.Body className="onboarding-wizard-card-body">
                {/* Mobile / Tablet Wrapped Stepper (< 992px only — zero horizontal clipping) */}
                <div className="onboarding-mobile-stepper d-lg-none">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="extra-small fw-bold text-dark">
                      Step {Math.max(1, formTabs.findIndex((tab) => tab.id === activeFormTab) + 1)} of {formTabs.length}: {formTabs.find((tab) => tab.id === activeFormTab)?.label}
                    </span>
                    <span className="extra-small fw-semibold text-muted">{formProgress}% complete</span>
                  </div>
                  <ProgressBar now={formProgress} className="rounded-pill mb-2.5 onboarding-progress-bar-6" />
                  <div className="onboarding-mobile-stepper-grid">
                    {formTabs.map((tab, idx) => {
                      const isActive = activeFormTab === tab.id;
                      const isComplete = Boolean(sectionStatus[tab.id]);
                      return (
                        <button
                          key={tab.id}
                          type="button"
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
                  <Form className="mb-2">
                    {/* ── Step Header & Profile Photo Upload ── */}
                    <div
                      className="onboarding-unified-step-header mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 rounded-3"
                      style={{
                        background: "var(--color-surface, #FFFFFF)",
                        border: "1px solid var(--ink-border, #E2E8F0)",
                      }}
                    >
                      <div className="d-flex align-items-center gap-3 flex-wrap">
                        {/* Profile Photo Avatar / Upload Trigger */}
                        <div className="position-relative">
                          <label
                            htmlFor="candidate-profile-pic-input"
                            className="onboarding-profile-pic-ring position-relative d-block rounded-circle cursor-pointer mb-0 shadow-xs"
                            style={{
                              width: "64px",
                              height: "64px",
                              padding: "2px",
                              background: "#F8FAFC",
                              transition: "all 0.2s ease",
                            }}
                            title="Click to upload candidate profile photo"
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
                                      // fall through to placeholder reset
                                    }
                                  }
                                  imgEl.onerror = null;
                                  setFormData((prev) => ({
                                    ...prev,
                                    profilePicPreview: "",
                                  }));
                                }}
                              />
                            ) : (
                              <div
                                className="w-100 h-100 rounded-circle d-flex align-items-center justify-content-center"
                                style={{
                                  background: "#F1F5F9",
                                }}
                              >
                                <FaUser size={24} style={{ color: "#64748B" }} />
                              </div>
                            )}

                            {/* Camera upload badge */}
                            <span
                              className="onboarding-camera-badge position-absolute bottom-0 end-0 rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                              style={{
                                width: "22px",
                                height: "22px",
                                border: "2px solid #FFFFFF",
                                transform: "translate(2px, 2px)",
                              }}
                            >
                              <FaCamera size={10} />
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

                        {/* Title & Explicit Upload / Remove Actions */}
                        <div>
                          <h5 className="fw-bold mb-1 text-dark" style={{ fontSize: "16px" }}>
                            Personal & Basic Details
                          </h5>
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <label
                              htmlFor="candidate-profile-pic-input"
                              className="onboarding-upload-photo-btn mb-0"
                            >
                              <FaCamera size={11} />
                              <span>{formData.profilePicPreview || formData.avatar ? "Change Photo" : "Upload Photo"}</span>
                            </label>
                            {(formData.profilePicPreview || formData.profilePicFile) && (
                              <button
                                type="button"
                                className="onboarding-remove-photo-btn"
                                onClick={handleRemoveProfilePhoto}
                              >
                                <FaTrash size={10} /> Remove
                              </button>
                            )}
                            <span className="extra-small text-muted">PNG, JPG or WebP up to 5MB</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Clean Neutral Step Indicator */}
                      <div className="d-flex align-items-center gap-2">
                        <span className="onboarding-step-badge">
                          Step 1 of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {/* Row 1: First Name, Middle Name, Last Name */}
                    <Row className="g-3 mb-3">
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            First Name <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Control
                            type="text"
                            placeholder="Enter first name"
                            value={formData.firstName}
                            isInvalid={!!formErrors.firstName}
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
                      </Col>
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Middle Name <span className="text-muted extra-small fw-normal">(Optional)</span>
                          </Form.Label>
                          <Form.Control
                            type="text"
                            placeholder="Enter middle name (optional)"
                            value={formData.middleName}
                            onChange={(e) => setFormData({ ...formData, middleName: capitalizeWords(e.target.value) })}
                          />
                        </Form.Group>
                      </Col>
                      <Col md={4}>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Last Name <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Control
                            type="text"
                            placeholder="Enter last name"
                            value={formData.lastName}
                            isInvalid={!!formErrors.lastName}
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
                      </Col>
                    </Row>

                    {/* Row 2: Personal Email & Mobile Number (Spacious 2-Column Layout) */}
                    <Row className="g-3 mb-3">
                      <Col md={6}>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Personal Email Address <span className="text-danger">*</span>
                          </Form.Label>
                          <InputGroup hasValidation>
                            <InputGroup.Text className="bg-light text-muted">
                              <FaEnvelope size={13} />
                            </InputGroup.Text>
                            <Form.Control
                              type="email"
                              placeholder="Enter personal email address"
                              value={formData.email}
                              isInvalid={!!formErrors.email}
                              onChange={(e) => {
                                setFormData({ ...formData, email: e.target.value });
                                if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: "" }));
                              }}
                              onBlur={handleEmailBlur}
                            />
                            {formErrors.email && (
                              <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                {formErrors.email}
                              </Form.Control.Feedback>
                            )}
                          </InputGroup>
                        </Form.Group>
                      </Col>
                      <Col md={6}>
                        <Form.Group>
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <Form.Label className="small fw-bold mb-0">
                              Mobile Number <span className="text-danger">*</span>
                            </Form.Label>
                            <span className={`extra-small font-monospace ${(formData.mobileNo || "").length >= (formData.countryIso2 === "IN" || !formData.countryIso2 ? 10 : 6) ? "text-success fw-bold" : "text-muted"}`}>
                              {(formData.mobileNo || "").length}/{formData.countryIso2 === "IN" || !formData.countryIso2 ? "10" : "15"} digits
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
                              isInvalid={!!formErrors.mobileNo}
                              onChange={handleMobileChange}
                              onBlur={handleMobileBlur}
                            />
                            {formErrors.mobileNo && (
                              <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                {formErrors.mobileNo}
                              </Form.Control.Feedback>
                            )}
                          </InputGroup>
                        </Form.Group>
                      </Col>
                    </Row>

                    {/* Row 3: Date of Birth, Gender, Marital Status, Blood Group (Clean 2x2 grid for roomy select dropdowns) */}
                    <div className="onboarding-personal-meta-grid mb-2">
                      <div>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Date of Birth <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Control
                            type="date"
                            value={formData.dob}
                            max={getMaximumAdultDob()}
                            isInvalid={!!formErrors.dob}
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
                      </div>
                      <div>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Gender <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Select
                            value={formData.gender || ""}
                            isInvalid={!!formErrors.gender}
                            onChange={(e) => {
                              setFormData({ ...formData, gender: e.target.value });
                              if (formErrors.gender) setFormErrors((prev) => ({ ...prev, gender: "" }));
                            }}
                          >
                            <option value="">Select Gender</option>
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
                      </div>
                      <div>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Marital Status <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Select
                            value={formData.marriageStatus || ""}
                            isInvalid={!!formErrors.marriageStatus}
                            onChange={(e) => {
                              setFormData({ ...formData, marriageStatus: e.target.value });
                              if (formErrors.marriageStatus) setFormErrors((prev) => ({ ...prev, marriageStatus: "" }));
                            }}
                          >
                            <option value="">Select Marital Status</option>
                            <option value="Married">Married</option>
                            <option value="Unmarried">Unmarried</option>
                          </Form.Select>
                          {formErrors.marriageStatus && (
                            <Form.Control.Feedback type="invalid" className="d-block extra-small">
                              {formErrors.marriageStatus}
                            </Form.Control.Feedback>
                          )}
                        </Form.Group>
                      </div>
                      <div>
                        <Form.Group>
                          <Form.Label className="small fw-bold">
                            Blood Group <span className="text-danger">*</span>
                          </Form.Label>
                          <Form.Select
                            value={formData.bloodGroup || ""}
                            isInvalid={!!formErrors.bloodGroup}
                            onChange={(e) => {
                              setFormData({ ...formData, bloodGroup: e.target.value });
                              if (formErrors.bloodGroup) setFormErrors((prev) => ({ ...prev, bloodGroup: "" }));
                            }}
                          >
                            <option value="">Select Blood Group</option>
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
                    </div>

                  </Form>
                )}

                {/* Tab 2: Company & Role */}
                {activeFormTab === "professional" && (
                  <div>
                    {/* ── Step 2 Header ── */}
                    <div
                      className="onboarding-unified-step-header mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 rounded-3"
                      style={{
                        background: "var(--color-surface, #FFFFFF)",
                        border: "1px solid var(--ink-border, #E2E8F0)",
                      }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{
                            width: "42px",
                            height: "42px",
                            background: "#F1F5F9",
                            color: "#475569",
                            border: "1px solid var(--ink-border, #E2E8F0)",
                          }}
                        >
                          <FaBriefcase size={18} />
                        </div>
                        <div>
                          <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: "16px" }}>
                            Company &amp; Role
                          </h5>
                          <span className="extra-small text-muted">
                            Assign branch, role and engagement terms — department and designation follow company policy
                          </span>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-3 flex-wrap">
                        <span className="onboarding-step-badge">
                          Step {Math.max(1, formTabs.findIndex((t) => t.id === "professional") + 1)} of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {/* ── Branch Onboarding Readiness ── */}
                    {activeOnboardingBranchId && (
                      <Card
                        className="p-3 mb-3 rounded-3 bg-white"
                        style={{ border: "1px solid var(--ink-border, #E2E8F0)" }}
                      >
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <FaClipboardCheck className="text-success" />
                            <span className="fw-bold small">Onboarding Readiness</span>
                            {readinessState === "ready" && branchReadiness && (
                              <span
                                className={`badge border ${
                                  branchReadiness.schedulingReady
                                    ? "bg-success-subtle text-success"
                                    : "bg-danger-subtle text-danger"
                                }`}
                              >
                                {branchReadiness.schedulingReady
                                  ? "Scheduling defaults ready"
                                  : "Scheduling defaults missing"}
                              </span>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            onClick={() => loadBranchReadiness(activeOnboardingBranchId)}
                            disabled={readinessState === "loading"}
                          >
                            <FaSyncAlt className="me-1" />
                            {readinessState === "loading" ? "Checking..." : "Refresh Readiness"}
                          </Button>
                        </div>

                        {readinessState === "loading" && !branchReadiness ? (
                          <div className="small text-muted d-flex align-items-center gap-2">
                            <LoadingSpinner size="sm" color="success" />
                            Checking branch defaults...
                          </div>
                        ) : readinessState === "error" ? (
                          <div className="alert alert-danger py-2 px-3 mb-0 small">
                            {readinessError || "Could not load branch readiness."}
                          </div>
                        ) : readinessState === "ready" && branchReadiness ? (
                          <>
                            {readinessGateMissing.length > 0 && (
                              <div className="alert alert-danger py-2 px-3 mb-2">
                                <div className="fw-semibold small mb-1">
                                  Complete / Activate was blocked. Set these up first:
                                </div>
                                <ul className="mb-0 ps-3 small">
                                  {readinessGateMissing.map((item, itemIdx) => (
                                    <li key={item.key || itemIdx} className="mb-1">
                                      <span className="fw-semibold">{item.label}:</span>{" "}
                                      {item.message || item}{" "}
                                      {item.href && (
                                        <button
                                          type="button"
                                          className="btn btn-link btn-sm p-0 align-baseline"
                                          onClick={() => navigate(item.href)}
                                        >
                                          Open page
                                        </button>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <Row className="g-2">
                              {[
                                {
                                  key: "shift",
                                  ...branchReadiness.checks.shift,
                                  detail:
                                    branchReadiness.checks.shift.value || "No work shift resolves for this branch.",
                                  blocking: true,
                                },
                                {
                                  key: "workCalendar",
                                  ...branchReadiness.checks.workCalendar,
                                  detail:
                                    branchReadiness.checks.workCalendar.value ||
                                    "No work calendar resolves for this branch.",
                                  blocking: true,
                                },
                                {
                                  key: "holidayCalendar",
                                  ...branchReadiness.checks.holidayCalendar,
                                  detail:
                                    branchReadiness.checks.holidayCalendar.value ||
                                    "No holiday calendar resolves for this branch.",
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
                              ].map((item) => (
                                <Col md={6} xs={12} key={item.key}>
                                  <div
                                    className="d-flex align-items-start justify-content-between gap-2 p-2 rounded-2 border h-100"
                                    style={{ background: item.ok ? "#F0FDF4" : "#FEF2F2" }}
                                  >
                                    <div className="d-flex align-items-start gap-2">
                                      {item.ok ? (
                                        <FaCheckCircle className="text-success mt-1 flex-shrink-0" />
                                      ) : (
                                        <FaExclamationTriangle className="text-danger mt-1 flex-shrink-0" />
                                      )}
                                      <div>
                                        <div className="small fw-semibold">
                                          {item.label}
                                          <span className="text-muted fw-normal">
                                            {" "}· {item.blocking ? "required" : "recommended"}
                                          </span>
                                        </div>
                                        <div className="extra-small text-muted">{item.detail}</div>
                                      </div>
                                    </div>
                                    {item.href && (
                                      <Button
                                        size="sm"
                                        variant={item.ok ? "outline-secondary" : "outline-danger"}
                                        className="text-nowrap"
                                        onClick={() => navigate(item.href)}
                                      >
                                        {item.ok ? "View" : "Fix"}
                                      </Button>
                                    )}
                                  </div>
                                </Col>
                              ))}
                            </Row>

                            <div className="extra-small text-muted mt-2">
                              Complete / Activate requires the three scheduling defaults (shift, work calendar,
                              holiday calendar). Leave and attendance are recommended checks.
                              {branchReadiness.recommendation?.message
                                ? ` ${branchReadiness.recommendation.message}`
                                : ""}
                            </div>
                          </>
                        ) : null}
                      </Card>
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
                        <Card
                          key={idx}
                          className="p-3 p-md-4 bg-white rounded-3 mb-3 shadow-xs onboarding-company-card"
                          style={{
                            border: "1px solid var(--ink-border, #E2E8F0)",
                            boxShadow: "var(--shadow-sm)",
                          }}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom flex-wrap gap-2">
                            <span className="fw-bold small" style={{ color: "var(--ink-primary, #0F172A)" }}>
                              Current Employment Assignment
                            </span>
                            {activeOnboardingBranchId && (
                              <span className="extra-small text-muted fw-medium">
                                {(() => {
                                  const activeB = (contextBranches || []).find(
                                    (b) => String(b._id || b.id) === String(activeOnboardingBranchId)
                                  ) || creatorBranch;
                                  return activeB ? `${activeB.branchName}${activeB.branchCode ? ` (${activeB.branchCode})` : ""}` : "";
                                })()}
                              </span>
                            )}
                          </div>

                          {/* Row 1 (3 equal cols): Assign Branch, Department, Designation */}
                          <Row className="g-3 mb-3">
                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  {isOwnerUser ? "Assign Branch" : "Assigned Branch"} <span className="text-danger">*</span>
                                </Form.Label>
                                {isOwnerUser ? (
                                  <Form.Select
                                    size="sm"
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
                                              ? `${b.branchName || "Head Office"} (${b.branchCode || "HQ"} — Org Level)`
                                              : `${b.branchName}${b.branchCode ? ` (${b.branchCode})` : ""}`}
                                          </option>
                                        );
                                      })
                                    )}
                                  </Form.Select>
                                ) : (
                                  <>
                                    <Form.Control
                                      size="sm"
                                      type="text"
                                      readOnly
                                      disabled
                                      value={`${creatorBranch?.branchName || "Assigned Branch"}${creatorBranch?.branchCode ? ` · ${creatorBranch.branchCode}` : ""}`}
                                    />
                                    <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                      Members onboarded by a Branch Admin are automatically assigned to your branch.
                                    </Form.Text>
                                  </>
                                )}
                              </Form.Group>
                            </Col>

                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Department{" "}
                                  {orgPolicy.requireDepartmentOnOnboarding ? (
                                    <span className="text-danger">*</span>
                                  ) : (
                                    <span className="text-muted fw-normal text-lowercase">(optional)</span>
                                  )}
                                </Form.Label>
                                <Form.Select
                                  size="sm"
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
                                      ? "No departments configured"
                                      : "Select Department"}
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
                                  <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                    No departments configured for this branch yet — add them under Organization -&gt; Departments
                                  </Form.Text>
                                )}
                                {branchDeptMismatchWarning && !formErrors.department && !formErrors[`prof_department_${idx}`] && (
                                  <Form.Text className="text-warning d-block mt-1 fw-medium" style={{ fontSize: "11px" }}>
                                    {branchDeptMismatchWarning}
                                  </Form.Text>
                                )}
                                {(formErrors.department || formErrors[`prof_department_${idx}`]) && (
                                  <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                    {formErrors.department || formErrors[`prof_department_${idx}`]}
                                  </Form.Control.Feedback>
                                )}
                              </Form.Group>
                            </Col>

                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Designation{" "}
                                  {orgPolicy.requireDesignationOnOnboarding ? (
                                    <span className="text-danger">*</span>
                                  ) : (
                                    <span className="text-muted fw-normal text-lowercase">(optional)</span>
                                  )}
                                </Form.Label>
                                <Form.Select
                                  size="sm"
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
                                      ? "No designations configured"
                                      : "Select Designation"}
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
                                {!loadingBranchMasters && activeOnboardingBranchId && branchDesignations.length === 0 && (
                                  <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                    No designations configured for this branch yet — add them under Organization -&gt; Designations
                                  </Form.Text>
                                )}
                                {!loadingBranchMasters && activeOnboardingBranchId && branchDesignations.length > 0 && branchFilteredDesignations.length === 0 && (
                                  <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                    No designations configured for this department yet — add them under Organization -&gt; Designations
                                  </Form.Text>
                                )}
                                {(formErrors.designation || formErrors[`prof_designation_${idx}`]) && (
                                  <Form.Control.Feedback type="invalid" className="d-block extra-small">
                                    {formErrors.designation || formErrors[`prof_designation_${idx}`]}
                                  </Form.Control.Feedback>
                                )}
                              </Form.Group>
                            </Col>
                          </Row>

                          {/* Row 2 (3 equal cols): Role / Position, Employment Type, Joining Date */}
                          <Row className="g-3 mb-3">
                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Role / Position <span className="text-danger">*</span>
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.roleId || ""}
                                  isInvalid={Boolean(formErrors.roleId || formErrors[`prof_role_${idx}`])}
                                  onChange={(e) => {
                                    setFormData({ ...formData, roleId: e.target.value });
                                    if (formErrors.roleId || formErrors[`prof_role_${idx}`]) {
                                      setFormErrors((p) => ({ ...p, roleId: "", [`prof_role_${idx}`]: "" }));
                                    }
                                  }}
                                >
                                  <option value="">Select Role</option>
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
                            </Col>

                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Employment Type <span className="text-danger">*</span>
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={prof.employmentType || formData.employmentType || ""}
                                  isInvalid={Boolean(formErrors.employmentType)}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const arr = [...formData.professional];
                                    arr[idx].employmentType = val;
                                    setFormData({ ...formData, employmentType: val, professional: arr });
                                    if (formErrors.employmentType) {
                                      setFormErrors((p) => ({ ...p, employmentType: "" }));
                                    }
                                  }}
                                >
                                  <option value="">Select Employment Type</option>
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
                            </Col>

                            <Col md={4} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Joining Date <span className="text-danger">*</span>
                                </Form.Label>
                                <Form.Control
                                  size="sm"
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
                            </Col>
                          </Row>

                          {/* Row 2b: Member-level attendance mode & schedule overrides */}
                          <Row className="g-3 mb-3">
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Work Mode
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.workMode || "OFFICE"}
                                  onChange={(e) => {
                                    const nextMode = e.target.value;
                                    setFormData((prev) => {
                                      if (nextMode === "FIELD") {
                                        // Legacy onboarding flows stored attendanceMode: "NONE"
                                        // here; Work Mode is now the source of truth and FIELD
                                        // staff attendance is marked by manager/HR.
                                        return { ...prev, workMode: "FIELD" };
                                      }
                                      return { ...prev, workMode: "OFFICE" };
                                    });
                                  }}
                                >
                                  <option value="OFFICE">Office — inherit branch attendance policy</option>
                                  <option value="FIELD">Field — no IP / geofence lock</option>
                                </Form.Select>
                                <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                  Office staff inherit the branch IP/geofence policy. Field employees are marked by their manager/HR.
                                </Form.Text>
                              </Form.Group>
                            </Col>
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Attendance Verification (advanced)
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.attendanceMode || "INHERIT"}
                                  onChange={(e) => {
                                    setFormData({ ...formData, attendanceMode: e.target.value });
                                  }}
                                >
                                  {ATTENDANCE_MODE_OPTIONS.map((mode) => (
                                    <option key={mode.value} value={mode.value}>
                                      {mode.label}
                                    </option>
                                  ))}
                                </Form.Select>
                                <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "11px" }}>
                                  Leave this on “Inherit Branch Default” unless this employee needs a specific GPS/IP override.
                                </Form.Text>
                              </Form.Group>
                            </Col>
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Shift
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.shiftId || ""}
                                  onChange={(e) => {
                                    setFormData({ ...formData, shiftId: e.target.value });
                                  }}
                                >
                                  <option value="">Inherit Branch / Org Default</option>
                                  {branchShifts.map((s) => (
                                    <option key={s._id} value={s._id}>
                                      {s.shiftName}{s.startTime && s.endTime ? ` (${s.startTime}–${s.endTime})` : ""}
                                    </option>
                                  ))}
                                </Form.Select>
                              </Form.Group>
                            </Col>
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Work Calendar
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.workCalendarId || ""}
                                  onChange={(e) => {
                                    setFormData({ ...formData, workCalendarId: e.target.value });
                                  }}
                                >
                                  <option value="">Inherit Branch / Org Default</option>
                                  {branchWorkCalendars.map((wc) => (
                                    <option key={wc._id} value={wc._id}>
                                      {wc.calendarName}{wc.calendarCode ? ` (${wc.calendarCode})` : ""}
                                    </option>
                                  ))}
                                </Form.Select>
                              </Form.Group>
                            </Col>
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Holiday Calendar
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={formData.holidayCalendarId || ""}
                                  onChange={(e) => {
                                    setFormData({ ...formData, holidayCalendarId: e.target.value });
                                  }}
                                >
                                  <option value="">Inherit Branch / Org Default</option>
                                  {branchHolidayCalendars.map((hc) => (
                                    <option key={hc._id} value={hc._id}>
                                      {hc.calendarName}{hc.year ? ` (${hc.year})` : ""}
                                    </option>
                                  ))}
                                </Form.Select>
                              </Form.Group>
                            </Col>
                          </Row>

                          {/* Row 3: Reporting Manager (Optional) */}
                          <Row className="g-3 mb-1">
                            <Col md={6} xs={12}>
                              <Form.Group>
                                <Form.Label className="extra-small fw-bold text-uppercase">
                                  Reporting Manager (Optional)
                                </Form.Label>
                                <Form.Select
                                  size="sm"
                                  value={prof.reportedTo || formData.reportingManager || ""}
                                  onChange={(e) => {
                                    const arr = [...formData.professional];
                                    arr[idx].reportedTo = e.target.value;
                                    setFormData({ ...formData, reportingManager: e.target.value, professional: arr });
                                  }}
                                >
                                  <option value="">Select Reporting Manager</option>
                                  {branchReportingManagers.map((emp) => {
                                    return (
                                      <option key={emp._id || emp.id} value={emp._id || emp.id}>
                                        {formatEmployeeOptionLabel(emp)}
                                      </option>
                                    );
                                  })}
                                </Form.Select>
                              </Form.Group>
                            </Col>
                          </Row>

                          {/* Document Upload Box (Matching Education / SSLC Style) */}
                          <div className="mt-3 pt-2 border-top">
                            <DocumentUploadBox
                              label={`UPLOAD ${(prof.docType ? prof.docType.replace(/_/g, " ") : "DOCUMENT")} (OPTIONAL)`}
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
                        </Card>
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

                  return (
                    <div>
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
                      <div className="mb-4">
                          <div className="mb-3">
                            <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                              <FaGraduationCap className="text-primary" /> Academic Qualifications
                            </h6>
                            <span className="extra-small text-muted">
                              Core formal schooling (SSLC, HSC, UG) and technical/advanced qualifications.
                            </span>
                          </div>

                          {/* 1. SSLC Section */}
                          <SSLCSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={formErrors}
                            file={formData.sslcDocumentFile}
                            docUrl={formData.sslcDocumentUrl || formData.sslcDocument}
                            onFileChange={(f) => handleEduFileChange("sslcDocument", f)}
                            onFileRemove={() => handleEduFileRemove("sslcDocument")}
                            isMandatory={isSectionMandatory("education")}
                          />

                          {/* 2. HSC Section */}
                          <HSCSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={formErrors}
                            file={formData.hscDocumentFile}
                            docUrl={formData.hscDocumentUrl || formData.hscDocument}
                            onFileChange={(f) => handleEduFileChange("hscDocument", f)}
                            onFileRemove={() => handleEduFileRemove("hscDocument")}
                            isMandatory={isSectionMandatory("education")}
                          />

                          {/* 3. Undergraduate (UG) Section */}
                          <UGSection
                            data={formData}
                            onChange={handleEduFieldChange}
                            errors={formErrors}
                            file={formData.ugDocumentFile}
                            docUrl={formData.ugDocumentUrl || formData.ugDocument}
                            onFileChange={(f) => handleEduFileChange("ugDocument", f)}
                            onFileRemove={() => handleEduFileRemove("ugDocument")}
                            isMandatory={isSectionMandatory("education")}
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
                                errors={formErrors}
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
                                errors={formErrors}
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
                                errors={formErrors}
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
                                errors={formErrors}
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

                {/* Tab 8: Work Experience & Document Uploads */}
                {activeFormTab === "experience" && (
                  <div>
                    {/* ── Step 8 Header & Fresher Toggle ── */}
                    <div
                      className="onboarding-unified-step-header mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3 p-3 rounded-3"
                      style={{
                        background: "var(--color-surface, #FFFFFF)",
                        border: "1px solid var(--ink-border, #E2E8F0)",
                      }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{
                            width: "42px",
                            height: "42px",
                            background: "#F1F5F9",
                            color: "#475569",
                            border: "1px solid var(--ink-border, #E2E8F0)",
                          }}
                        >
                          <FaBriefcase size={18} />
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: "16px" }}>
                              Work Experience
                            </h5>
                            {isFresher && (
                              <span className="onboarding-fresher-mode-badge">
                                Fresher
                              </span>
                            )}
                          </div>
                          <span className="extra-small text-muted">
                            Add prior employment history or mark as fresher if no prior experience
                          </span>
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
                            Fresher (No Prior Experience)
                          </span>
                        </label>
                        <span className="onboarding-step-badge">
                          Step {Math.max(1, formTabs.findIndex((t) => t.id === "experience") + 1)} of {formTabs.length}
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

                            {/* Row 6: Optional Experience Document / Payslip / Relieving Letter Upload */}
                            <div className="pt-2.5 border-top mt-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                              <div className="d-flex align-items-center gap-2">
                                <span className="extra-small text-muted fw-semibold">Attached Document:</span>
                                <Form.Select
                                  size="sm"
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
                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                {(exp.experienceLetterUrl || exp.payslipUrl || exp.relievingLetterUrl || exp.documentUrl) && (
                                  <a
                                    href={exp.experienceLetterUrl || exp.payslipUrl || exp.relievingLetterUrl || exp.documentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-outline-primary btn-sm py-1 px-3 extra-small rounded-pill fw-semibold d-inline-flex align-items-center gap-1"
                                  >
                                    <FaEye size={11} /> View Current
                                  </a>
                                )}
                                <label className={`onboarding-doc-upload-btn mb-0 ${exp.experienceDocName ? "uploaded" : ""}`}>
                                  <span className="onboarding-doc-upload-icon-wrap">
                                    {exp.experienceDocName ? <FaCheck size={10} /> : <FaFileUpload size={11} />}
                                  </span>
                                  <span>
                                    {exp.experienceDocName ? (
                                      <>
                                        <span className="fw-bold">{exp.experienceDocName}</span>
                                        <span className="extra-small text-muted ms-1">(Change)</span>
                                      </>
                                    ) : (
                                      "Choose Document File (Optional)"
                                    )}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".pdf,.png,.jpg,.jpeg"
                                    hidden
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        const arr = [...formData.experience];
                                        arr[idx].experienceDocFile = file;
                                        arr[idx].experienceDocName = file.name;
                                        setFormData({ ...formData, experience: arr });
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 5: Address */}
                {activeFormTab === "address" && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                      <div className="d-flex align-items-center gap-2">
                        <h6 className="fw-bold mb-0 text-dark">Residential & Correspondence Addresses</h6>
                        <Badge
                          bg={isSectionMandatory("address") ? "danger-subtle" : "secondary-subtle"}
                          className={`${isSectionMandatory("address") ? "text-danger border-danger-subtle" : "text-secondary border-secondary-subtle"} border extra-small rounded-pill`}
                        >
                          {isSectionMandatory("address") ? "Mandatory" : "Optional"}
                        </Badge>
                      </div>
                      <Button variant="outline-success" size="sm" className="rounded-pill px-3 extra-small" onClick={addAddressRow}>
                        <FaPlus className="me-1" /> Add Another Address
                      </Button>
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

                {/* Tab 6: Documents, Bank & Statutory UI */}
                {activeFormTab === "documents" && (
                  <div>
                    {/* Document Overview Summary Banner */}
                    <DocumentSummary docData={formData} />

                    {/* 1. Identity & Government Documents */}
                    <IdentityDetailsCard
                      data={formData}
                      isEditMode={true}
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
                        isEditMode={true}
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
                      isEditMode={true}
                      errors={formErrors}
                      onChange={(field, val) => setFormData((prev) => ({ ...prev, [field]: val }))}
                    />
                  </div>
                )}

                {/* Tab 7: Family & Emergency */}
                {activeFormTab === "family" && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
                      <div>
                        <div className="d-flex align-items-center gap-2">
                          <h6 className="fw-bold mb-0 text-dark">Family Members & Emergency Contacts</h6>
                          <Badge
                            bg={isSectionMandatory("family") ? "danger-subtle" : "secondary-subtle"}
                            className={`${isSectionMandatory("family") ? "text-danger border-danger-subtle" : "text-secondary border-secondary-subtle"} border extra-small rounded-pill`}
                          >
                            {isSectionMandatory("family") ? "Mandatory" : "Optional"}
                          </Badge>
                        </div>
                        <span className="extra-small text-muted">Register primary emergency contacts and family dependants.</span>
                      </div>
                      <Button variant="outline-success" size="sm" className="rounded-pill px-3 extra-small shadow-xs d-flex align-items-center gap-1" onClick={addFamilyContactRow}>
                        <FaPlus /> Add Contact
                      </Button>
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
                                <Form.Label className="extra-small fw-bold text-dark text-uppercase">Email Address (Optional)</Form.Label>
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
                                <Form.Label className="extra-small fw-bold text-dark text-uppercase">Occupation (Optional)</Form.Label>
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

                {/* Tab 8: HR Onboarding Details Review & Initialize */}
                {activeFormTab === "review" && (
                  <div className="onboarding-review-container">
                    {/* Top Review Header Banner */}
                    <div className="onboarding-unified-step-header mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3 p-3.5 rounded-3 bg-light border">
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 shadow-xs"
                          style={{
                            width: "50px",
                            height: "50px",
                            background: "#F1F5F9",
                            border: "1px solid #CBD5E1",
                            color: "#0F172A",
                          }}
                        >
                          <FaClipboardCheck size={22} />
                        </div>
                        <div>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <h5 className="fw-bold mb-0 text-dark">
                              {editingOnboardingId ? "HR Onboarding Summary & Update Review" : "HR Onboarding Summary & Verification Review"}
                            </h5>
                            <Badge bg="success-subtle" className="text-success border border-success-subtle rounded-pill extra-small px-2.5 py-1">
                              {editingOnboardingId ? "● Ready to Save Changes" : "● Ready for Initialization"}
                            </Badge>
                          </div>
                          <span className="extra-small text-muted d-block mt-0.5">
                            {editingOnboardingId
                              ? "Please review all updated candidate details, compensation, academic records, and emergency contacts before saving changes."
                              : "Please verify all candidate profile information, academic records, compensation, statutory IDs, and emergency contacts before initiating candidate onboarding."}
                          </span>
                        </div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="onboarding-step-badge">
                          Step {formTabs.length} of {formTabs.length}
                        </span>
                      </div>
                    </div>

                    {/* Section 1: Candidate Personal Information */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaUser className="text-secondary" />
                          <span className="fw-bold small text-dark">1. Personal & Basic Details</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("personal")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center gap-3 pb-3 border-bottom mb-3">
                          {formData.profilePicPreview ? (
                            <Image
                              src={formData.profilePicPreview}
                              roundedCircle
                              width={58}
                              height={58}
                              alt="Candidate photo preview"
                              className="object-fit-cover shadow-xs border"
                              style={{ width: "58px", height: "58px" }}
                            />
                          ) : (
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold shadow-xs flex-shrink-0"
                              style={{
                                width: "58px",
                                height: "58px",
                                background: "var(--theme-nav-bg, #1E293B)",
                                fontSize: "20px",
                              }}
                            >
                              {(formData.firstName?.[0] || "C").toUpperCase()}
                            </div>
                          )}
                          <div className="flex-grow-1">
                            <h6 className="fw-bold text-dark mb-0.5">
                              {formData.firstName || "—"} {formData.middleName || ""} {formData.lastName || ""}
                            </h6>
                            <div className="d-flex flex-wrap align-items-center gap-2 extra-small text-muted">
                              <span className="text-dark fw-semibold">{formData.email || "No email provided"}</span>
                              <span>•</span>
                              <span>+91 {formData.mobileNo || "—"}</span>
                              <span>•</span>
                              <Badge bg="secondary-subtle" className="text-secondary border rounded-pill">
                                {formData.gender || "Gender: —"}
                              </Badge>
                              <Badge bg="secondary-subtle" className="text-secondary border rounded-pill">
                                {formData.marriageStatus || "Status: —"}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        <Row className="g-2 extra-small">
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Date of Birth</span>
                              <span className="fw-bold text-dark">
                                {formData.dob ? new Date(formData.dob).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                              </span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Blood Group</span>
                              <span className="fw-bold text-dark">{formData.bloodGroup || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Assigned Department</span>
                              <span className="fw-bold text-dark">{formData.department || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Assigned Designation</span>
                              <span className="fw-bold text-dark">{formData.designation || "—"}</span>
                            </div>
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>

                    {/* Section 2: Professional & Company Details */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaBuilding className="text-secondary" />
                          <span className="fw-bold small text-dark">2. Professional & Organization Details</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("professional")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <Row className="g-2 extra-small mb-3">
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Employment Type</span>
                              <Badge bg="primary-subtle" className="text-primary border rounded-pill">
                                {formData.employmentType || "FULL_TIME"}
                              </Badge>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Date of Joining</span>
                              <span className="fw-bold text-dark">
                                {formData.joiningDate ? new Date(formData.joiningDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                              </span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Candidate Type</span>
                              <span className={`fw-bold ${isFresher ? "text-info" : "text-primary"}`}>
                                {isFresher ? "Fresher (No Prior Experience)" : "Experienced Professional"}
                              </span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Reporting Manager</span>
                              <span className="fw-bold text-dark">
                                {(() => {
                                  const mgrId = formData.professional?.[0]?.reportedTo;
                                  if (!mgrId) return "Not Assigned";
                                  const foundMgr = employees.find((e) => (e._id || e.id) === mgrId);
                                  const mgrDesig = foundMgr && typeof foundMgr.designation === "object" && foundMgr.designation !== null
                                    ? (foundMgr.designation.designationName || foundMgr.designation.title || foundMgr.designation.name || "Manager")
                                    : (foundMgr?.designation || "Manager");
                                  return foundMgr ? `${foundMgr.firstName} ${foundMgr.lastName || ""} (${mgrDesig})` : "Assigned";
                                })()}
                              </span>
                            </div>
                          </Col>
                        </Row>

                        {/* Company Records Summary */}
                        <div className="extra-small">
                          <span className="fw-bold text-dark d-block mb-1.5">Company & Role Records ({formData.professional?.length || 0}):</span>
                          {formData.professional?.map((prof, idx) => (
                            <div key={idx} className="p-2.5 rounded-2 bg-light border mb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                              <div>
                                <span className="fw-bold text-dark">{prof.companyName || "Organization"}</span>
                                <span className="text-muted mx-1.5">•</span>
                                <span className="text-secondary">{prof.designation || prof.role || formData.designation || "Employee"}</span>
                                {prof.location && <span className="text-muted ms-1.5">({prof.location})</span>}
                              </div>
                              <div className="d-flex align-items-center gap-2">
                                {prof.docFile || prof.docName ? (
                                  <Button
                                    variant="outline-primary"
                                    size="sm"
                                    className="py-0 px-2 extra-small rounded-pill"
                                    onClick={() => handleOpenDocPreview(prof.docFile || prof.docUrl, prof.docName || "Offer Letter")}
                                  >
                                    <FaEye size={10} /> View Document
                                  </Button>
                                ) : (
                                  <span className="text-muted extra-small">No document attached</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card.Body>
                    </Card>

                    {/* Section 3: Educational Qualifications */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaGraduationCap className="text-secondary" />
                          <span className="fw-bold small text-dark">3. Educational Qualifications & Certificates</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("education")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <div className="table-responsive">
                          <Table size="sm" bordered hover className="mb-0 extra-small align-middle">
                            <thead className="table-light">
                              <tr>
                                <th>QUALIFICATION</th>
                                <th>INSTITUTION / SCHOOL</th>
                                <th>BOARD / STREAM</th>
                                <th>YEAR</th>
                                <th>SCORE</th>
                                <th>CERTIFICATE</th>
                              </tr>
                            </thead>
                            <tbody>
                              {/* SSLC */}
                              <tr>
                                <td className="fw-bold">SSLC / 10th</td>
                                <td>{formData.sslcSchoolName || "—"}</td>
                                <td>{formData.sslcBoard || "State / CBSE / ICSE"}</td>
                                <td>{formData.sslcYearOfPassing || "—"}</td>
                                <td>{formData.sslcPercentage ? `${formData.sslcPercentage}%` : "—"}</td>
                                <td>
                                  {formData.sslcDocumentFile || formData.sslcDocumentUrl ? (
                                    <Button
                                      variant="outline-success"
                                      size="sm"
                                      className="py-0 px-2 extra-small rounded-pill"
                                      onClick={() => handleOpenDocPreview(formData.sslcDocumentFile || formData.sslcDocumentUrl, "SSLC Certificate")}
                                    >
                                      <FaEye size={10} /> View Cert
                                    </Button>
                                  ) : (
                                    <span className="text-muted">Not Attached</span>
                                  )}
                                </td>
                              </tr>

                              {/* HSC */}
                              <tr>
                                <td className="fw-bold">HSC / 12th</td>
                                <td>{formData.hscSchoolName || "—"}</td>
                                <td>{formData.hscBoard || "State / CBSE / ISC"}</td>
                                <td>{formData.hscYearOfPassing || "—"}</td>
                                <td>{formData.hscPercentage ? `${formData.hscPercentage}%` : "—"}</td>
                                <td>
                                  {formData.hscDocumentFile || formData.hscDocumentUrl ? (
                                    <Button
                                      variant="outline-success"
                                      size="sm"
                                      className="py-0 px-2 extra-small rounded-pill"
                                      onClick={() => handleOpenDocPreview(formData.hscDocumentFile || formData.hscDocumentUrl, "HSC Certificate")}
                                    >
                                      <FaEye size={10} /> View Cert
                                    </Button>
                                  ) : (
                                    <span className="text-muted">Not Attached</span>
                                  )}
                                </td>
                              </tr>

                              {/* ITI (if present) */}
                              {(formData.itiinstituteName || formData.iticourse) && (
                                <tr>
                                  <td className="fw-bold">ITI Certificate</td>
                                  <td>{formData.itiinstituteName || "—"}</td>
                                  <td>{formData.iticourse || "Technical"}</td>
                                  <td>{formData.itiyearOfPassing || "—"}</td>
                                  <td>{formData.itipercentage ? `${formData.itipercentage}%` : "—"}</td>
                                  <td>
                                    {formData.itiDocumentFile || formData.itiDocumentUrl ? (
                                      <Button
                                        variant="outline-success"
                                        size="sm"
                                        className="py-0 px-2 extra-small rounded-pill"
                                        onClick={() => handleOpenDocPreview(formData.itiDocumentFile || formData.itiDocumentUrl, "ITI Certificate")}
                                      >
                                        <FaEye size={10} /> View Cert
                                      </Button>
                                    ) : (
                                      <span className="text-muted">Not Attached</span>
                                    )}
                                  </td>
                                </tr>
                              )}

                              {/* Diploma (if present) */}
                              {(formData.diplomainstitution || formData.diplomacourse) && (
                                <tr>
                                  <td className="fw-bold">Diploma</td>
                                  <td>{formData.diplomainstitution || "—"}</td>
                                  <td>{formData.diplomacourse || "General"}</td>
                                  <td>{formData.diplomayearOfPassing || "—"}</td>
                                  <td>{formData.diplomapercentage ? `${formData.diplomapercentage}%` : "—"}</td>
                                  <td>
                                    {formData.diplomaDocumentFile || formData.diplomaDocumentUrl ? (
                                      <Button
                                        variant="outline-success"
                                        size="sm"
                                        className="py-0 px-2 extra-small rounded-pill"
                                        onClick={() => handleOpenDocPreview(formData.diplomaDocumentFile || formData.diplomaDocumentUrl, "Diploma Certificate")}
                                      >
                                        <FaEye size={10} /> View Cert
                                      </Button>
                                    ) : (
                                      <span className="text-muted">Not Attached</span>
                                    )}
                                  </td>
                                </tr>
                              )}

                              {/* UG */}
                              <tr>
                                <td className="fw-bold">Undergraduate (UG)</td>
                                <td>{formData.ugInstituteName || formData.ugUniversityName || "—"}</td>
                                <td>{formData.ugDegree || "Degree"} ({formData.ugDepartmentCourse || "General"})</td>
                                <td>{formData.ugYearOfPassing || "—"}</td>
                                <td>{formData.ugCgpa ? `${formData.ugCgpa} CGPA` : formData.ugPercentage ? `${formData.ugPercentage}%` : "—"}</td>
                                <td>
                                  {formData.ugDocumentFile || formData.ugDocumentUrl ? (
                                    <Button
                                      variant="outline-success"
                                      size="sm"
                                      className="py-0 px-2 extra-small rounded-pill"
                                      onClick={() => handleOpenDocPreview(formData.ugDocumentFile || formData.ugDocumentUrl, "UG Certificate")}
                                    >
                                      <FaEye size={10} /> View Cert
                                    </Button>
                                  ) : (
                                    <span className="text-muted">Not Attached</span>
                                  )}
                                </td>
                              </tr>

                              {/* PG (if present) */}
                              {(formData.pgInstituteName || formData.pgDegree) && (
                                <tr>
                                  <td className="fw-bold">Postgraduate (PG)</td>
                                  <td>{formData.pgInstituteName || formData.pgUniversityName || "—"}</td>
                                  <td>{formData.pgDegree || "Master's"} ({formData.pgDepartmentCourse || "General"})</td>
                                  <td>{formData.pgYearOfPassing || "—"}</td>
                                  <td>{formData.pgCgpa ? `${formData.pgCgpa} CGPA` : "—"}</td>
                                  <td>
                                    {formData.pgDocumentFile || formData.pgDocumentUrl ? (
                                      <Button
                                        variant="outline-success"
                                        size="sm"
                                        className="py-0 px-2 extra-small rounded-pill"
                                        onClick={() => handleOpenDocPreview(formData.pgDocumentFile || formData.pgDocumentUrl, "PG Certificate")}
                                      >
                                        <FaEye size={10} /> View Cert
                                      </Button>
                                    ) : (
                                      <span className="text-muted">Not Attached</span>
                                    )}
                                  </td>
                                </tr>
                              )}

                              {/* PhD (if present) */}
                              {(formData.phdInstituteName || formData.phdResearchArea) && (
                                <tr>
                                  <td className="fw-bold">Doctorate (PhD)</td>
                                  <td>{formData.phdInstituteName || formData.phdUniversityName || "—"}</td>
                                  <td>{formData.phdResearchArea || "Doctoral Research"}</td>
                                  <td>{formData.phdYearOfPassing || "—"}</td>
                                  <td>—</td>
                                  <td>
                                    {formData.phdDocumentFile || formData.phdDocumentUrl ? (
                                      <Button
                                        variant="outline-success"
                                        size="sm"
                                        className="py-0 px-2 extra-small rounded-pill"
                                        onClick={() => handleOpenDocPreview(formData.phdDocumentFile || formData.phdDocumentUrl, "PhD Certificate")}
                                      >
                                        <FaEye size={10} /> View Cert
                                      </Button>
                                    ) : (
                                      <span className="text-muted">Not Attached</span>
                                    )}
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </Table>
                        </div>
                      </Card.Body>
                    </Card>

                    {/* Section 4: Past Work Experience (if experienced) */}
                    {!isFresher && (
                      <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                        <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center gap-2">
                            <FaBriefcase className="text-secondary" />
                            <span className="fw-bold small text-dark">4. Previous Work Experience & Tenure</span>
                          </div>
                          <Button
                            variant="outline-secondary"
                            size="sm"
                            className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                            onClick={() => setActiveFormTab("experience")}
                          >
                            <FaEdit size={11} /> Edit Section
                          </Button>
                        </Card.Header>
                        <Card.Body className="p-3">
                          {formData.experience?.map((exp, idx) => (
                            <div key={idx} className="p-2.5 rounded bg-light border mb-2 extra-small">
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="fw-bold text-dark">
                                  {exp.companyName || exp.prevCompany || `Employer #${idx + 1}`} {exp.designation ? `— ${exp.designation}` : ""}
                                </span>
                                <Badge bg="secondary-subtle" className="text-secondary border rounded-pill">
                                  {exp.experienceYears || exp.experience || "Duration: N/A"}
                                </Badge>
                              </div>
                              <div className="text-muted">
                                {exp.startDate ? `From: ${new Date(exp.startDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : ""}
                                {exp.endDate ? ` To: ${new Date(exp.endDate).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : exp.isCurrentJob ? " To: Present" : ""}
                                {exp.salary ? ` • CTC: ₹ ${exp.salary}` : ""}
                              </div>
                            </div>
                          ))}
                        </Card.Body>
                      </Card>
                    )}

                    {/* Section 5: Residential Addresses */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaHome className="text-secondary" />
                          <span className="fw-bold small text-dark">5. Residential Address Details</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("address")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <Row className="g-2 extra-small">
                          {formData.addresses?.map((addr, idx) => (
                            <Col md={6} key={idx}>
                              <div className="p-2.5 rounded bg-light border h-100">
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                  <span className="fw-bold text-dark">{addr.addressType || "Address"}</span>
                                  <Badge bg="light" className="text-dark border">
                                    {addr.country || "India"}
                                  </Badge>
                                </div>
                                <div className="text-secondary">
                                  {addr.addressLine1 || addr.address1 || "—"}
                                  {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                                </div>
                                <div className="text-muted mt-1">
                                  {addr.city ? `${addr.city}, ` : ""}{addr.state ? `${addr.state} ` : ""}
                                  {addr.pincode ? `PIN: ${addr.pincode}` : ""}
                                </div>
                              </div>
                            </Col>
                          ))}
                        </Row>
                      </Card.Body>
                    </Card>

                    {/* Section 6: Organization & Creator's Branch Assignment */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaBuilding className="text-secondary" />
                          <span className="fw-bold small text-dark">6. Organization & Branch Assignment</span>
                        </div>
                        <Badge bg="success-subtle" className="text-success border border-success-subtle rounded-pill extra-small px-2.5 py-1">
                          ● {isOwnerUser ? "Assigned Branch Selected" : "Auto-Assigned to Creator's Branch"}
                        </Badge>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <Row className="g-2 extra-small">
                          <Col sm={6} md={4}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Organization</span>
                              <span className="fw-bold text-dark">
                                {organization?.organizationName || "Organization HQ"}
                              </span>
                            </div>
                          </Col>
                          <Col sm={6} md={4}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Assigned Branch</span>
                              <span className="fw-bold text-success">
                                {(isOwnerUser
                                  ? contextBranches?.find((b) => String(b._id || b.id) === String(formData.primaryBranchId || creatorBranchId))?.branchName
                                  : creatorBranch?.branchName) ||
                                  creatorBranch?.branchName ||
                                  organization?.organizationName ||
                                  "HQ / Primary Branch"}
                              </span>
                            </div>
                          </Col>
                          <Col sm={6} md={4}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Branch Code</span>
                              <span className="fw-bold text-dark">
                                {(isOwnerUser
                                  ? contextBranches?.find((b) => String(b._id || b.id) === String(formData.primaryBranchId || creatorBranchId))?.branchCode
                                  : creatorBranch?.branchCode) ||
                                  creatorBranch?.branchCode ||
                                  "—"}
                              </span>
                            </div>
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>

                    {/* Section 7: Salary & Remuneration Structure */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaMoneyBillWave className="text-secondary" />
                          <span className="fw-bold small text-dark">7. Salary & Remuneration Structure</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("compensation")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        {isCandidateUnpaidForm ? (
                          <div className="p-2.5 rounded bg-light border extra-small text-muted d-flex align-items-center gap-2">
                            <FaCheckCircle className="text-success" />
                            <span>This candidate is registered under <strong>Unpaid (Intern / Trainee) Engagement</strong>. Payroll and salary deductions are exempted.</span>
                          </div>
                        ) : (
                          <Row className="g-2 extra-small">
                            <Col sm={6} md={3}>
                              <div className="p-2.5 rounded bg-light border">
                                <span className="text-muted d-block mb-0.5">Annual CTC</span>
                                <span className="fw-bold text-dark fs-6">
                                  ₹ {Number(formData.compensation?.annualCtc || formData.compensationAmount || 0).toLocaleString("en-IN")}
                                </span>
                              </div>
                            </Col>
                            <Col sm={6} md={3}>
                              <div className="p-2.5 rounded bg-light border">
                                <span className="text-muted d-block mb-0.5">Monthly Gross</span>
                                <span className="fw-bold text-primary fs-6">
                                  ₹ {Number(formData.compensation?.monthlyGross || 0).toLocaleString("en-IN")}
                                </span>
                              </div>
                            </Col>
                            <Col sm={6} md={3}>
                              <div className="p-2.5 rounded bg-light border">
                                <span className="text-muted d-block mb-0.5">Basic Salary</span>
                                <span className="fw-bold text-dark">
                                  ₹ {Number(formData.compensation?.basicSalary || 0).toLocaleString("en-IN")}
                                </span>
                              </div>
                            </Col>
                            <Col sm={6} md={3}>
                              <div className="p-2.5 rounded bg-light border">
                                <span className="text-muted d-block mb-0.5">Net Take-Home Pay</span>
                                <span className="fw-bold text-success fs-6">
                                  ₹ {Number(formData.compensation?.netTakeHome || 0).toLocaleString("en-IN")}
                                </span>
                              </div>
                            </Col>
                          </Row>
                        )}
                      </Card.Body>
                    </Card>

                    {/* Section 8: Bank & Statutory Details */}
                    <Card className="border shadow-xs rounded-3 mb-3.5 bg-white overflow-hidden">
                      <Card.Header className="bg-light py-2.5 px-3 border-bottom d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <FaMoneyCheckAlt className="text-secondary" />
                          <span className="fw-bold small text-dark">8. Bank & Statutory Compliance</span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-0.5 px-2 extra-small rounded-pill d-flex align-items-center gap-1"
                          onClick={() => setActiveFormTab("documents")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3">
                        <Row className="g-2 extra-small">
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Bank Name</span>
                              <span className="fw-bold text-dark">{formData.bankName || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Account Number</span>
                              <span className="fw-bold text-dark">{formData.accountNo || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">IFSC Code</span>
                              <span className="fw-bold text-dark">{formData.ifsc || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">PAN Card</span>
                              <span className="fw-bold text-dark">{formData.panNo || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">Aadhaar Number</span>
                              <span className="fw-bold text-dark">{formData.aadhaarNo || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={3}>
                            <div className="p-2 rounded bg-light border">
                              <span className="text-muted d-block mb-0.5">UAN / PF Number</span>
                              <span className="fw-bold text-dark">{formData.uanNo || formData.pfNo || "—"}</span>
                            </div>
                          </Col>
                          <Col sm={6} md={6}>
                            <div className="p-2 rounded bg-light border d-flex justify-content-between align-items-center">
                              <div>
                                <span className="text-muted d-block mb-0.5">Bank Passbook / Cheque</span>
                                <span className="fw-semibold text-dark">
                                  {formData.passbookFile?.name || formData.passbookFileName || "Not Attached"}
                                </span>
                              </div>
                              {(formData.passbookFile || formData.passbookUrl) && (
                                <Button
                                  variant="outline-primary"
                                  size="sm"
                                  className="py-0 px-2 extra-small rounded-pill"
                                  onClick={() => handleOpenDocPreview(formData.passbookFile || formData.passbookUrl, "Bank Passbook")}
                                >
                                  <FaEye size={10} /> View Passbook
                                </Button>
                              )}
                            </div>
                          </Col>
                        </Row>
                      </Card.Body>
                    </Card>

                    {/* Section 9: Family & Emergency Contacts */}
                    <Card className="border shadow-xs rounded-4 mb-4 bg-white overflow-hidden" style={{ borderColor: "var(--ink-border, #E2E8F0)" }}>
                      <Card.Header className="bg-light py-2.5 px-3.5 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center"
                            style={{ width: "26px", height: "26px", background: "#E2E8F0", color: "#475569" }}
                          >
                            <FaUsers size={12} />
                          </div>
                          <span className="fw-bold small text-dark">9. Family Members & Emergency Contacts</span>
                          <span
                            className="badge rounded-pill fw-semibold ms-1"
                            style={{ background: "#F1F5F9", color: "#0F172A", border: "1px solid #CBD5E1", fontSize: "11px", padding: "3px 9px" }}
                          >
                            {(formData.familyContacts || []).length} {(formData.familyContacts || []).length === 1 ? "Contact Registered" : "Contacts Registered"}
                          </span>
                        </div>
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="py-1 px-3 extra-small rounded-pill d-flex align-items-center gap-1.5 shadow-none fw-semibold"
                          onClick={() => setActiveFormTab("family")}
                        >
                          <FaEdit size={11} /> Edit Section
                        </Button>
                      </Card.Header>
                      <Card.Body className="p-3.5 p-md-4">
                        {formData.familyContacts && formData.familyContacts.length > 0 ? (
                          (() => {
                            const singleContact = formData.familyContacts.length === 1;
                            return (
                              <Row className="g-3">
                                {formData.familyContacts.map((contact, idx) => {
                                  const initial = (contact.name || "C").trim().charAt(0).toUpperCase();
                                  const isPrimary = idx === 0;
                                  return (
                                    <Col xs={12} md={singleContact ? 12 : 6} key={idx}>
                                      <div
                                        className="p-3.5 p-md-4 rounded-3 border h-100 position-relative transition-all"
                                        style={{
                                          background: isPrimary ? "#F8FAFC" : "#FFFFFF",
                                          borderColor: isPrimary ? "#94A3B8" : "#E2E8F0",
                                          boxShadow: isPrimary
                                            ? "var(--shadow-sm)"
                                            : "0 2px 8px rgba(0, 0, 0, 0.02)",
                                          borderRadius: "14px",
                                        }}
                                      >
                                        {isPrimary && (
                                          <div
                                            style={{
                                              position: "absolute",
                                              top: 0,
                                              left: "18px",
                                              right: "18px",
                                              height: "3px",
                                              background: "var(--theme-nav-bg, #1E293B)",
                                              borderRadius: "3px 3px 0 0",
                                            }}
                                          />
                                        )}

                                        {/* Header Row: Avatar, Name, Relationship, and Emergency Badge */}
                                        <div
                                          className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 pb-3 border-bottom"
                                          style={{ borderColor: "#E2E8F0" }}
                                        >
                                          <div className="d-flex align-items-center min-w-0" style={{ gap: "16px" }}>
                                            <div
                                              className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0 me-3"
                                              style={{
                                                width: "48px",
                                                height: "48px",
                                                minWidth: "48px",
                                                marginRight: "14px",
                                                background: isPrimary
                                                  ? "var(--theme-nav-bg, #1E293B)"
                                                  : "#E2E8F0",
                                                color: isPrimary ? "#FFFFFF" : "#334155",
                                                fontSize: "18px",
                                                boxShadow: isPrimary
                                                  ? "var(--shadow-sm)"
                                                  : "0 1px 4px rgba(0, 0, 0, 0.06)",
                                                border: "2px solid #FFFFFF",
                                              }}
                                            >
                                              {initial}
                                            </div>
                                            <div className="min-w-0">
                                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                                <span
                                                  className="fw-bold text-dark text-truncate"
                                                  style={{ fontSize: "15px", letterSpacing: "-0.01em" }}
                                                >
                                                  {contact.name || `Contact #${idx + 1}`}
                                                </span>
                                                <span
                                                  className="badge rounded-pill fw-semibold"
                                                  style={{
                                                    background: "#F1F5F9",
                                                    color: "#334155",
                                                    border: "1px solid #CBD5E1",
                                                    fontSize: "11px",
                                                    padding: "3px 10px",
                                                  }}
                                                >
                                                  {contact.relationship || "Family Member"}
                                                </span>
                                              </div>
                                              <div className="extra-small text-muted mt-0.5">
                                                {isPrimary ? "Designated Primary Emergency Contact" : "Secondary Contact Person"}
                                              </div>
                                            </div>
                                          </div>

                                          <div>
                                            {isPrimary ? (
                                              <span
                                                className="badge rounded-pill d-inline-flex align-items-center gap-1.5 fw-bold"
                                                style={{
                                                  background: "#ECFDF5",
                                                  color: "#047857",
                                                  border: "1px solid #A7F3D0",
                                                  fontSize: "11px",
                                                  padding: "5px 12px",
                                                  letterSpacing: "0.3px",
                                                }}
                                              >
                                                <FaShieldAlt size={11} color="#059669" /> PRIMARY EMERGENCY
                                              </span>
                                            ) : (
                                              <span
                                                className="badge rounded-pill fw-semibold text-secondary"
                                                style={{
                                                  background: "#F1F5F9",
                                                  border: "1px solid #E2E8F0",
                                                  fontSize: "11px",
                                                  padding: "5px 11px",
                                                }}
                                              >
                                                SECONDARY CONTACT
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        {/* Contact Details Information Grid */}
                                        <Row className="g-3">
                                          {/* Phone Number */}
                                          <Col xs={12} sm={singleContact ? 4 : 12}>
                                            <div
                                              className="p-3 rounded-3 d-flex align-items-center h-100"
                                              style={{
                                                gap: "16px",
                                                background: "#FFFFFF",
                                                border: "1px solid var(--ink-border, #E2E8F0)",
                                                boxShadow: "0 1px 4px rgba(0, 0, 0, 0.02)",
                                              }}
                                            >
                                              <div
                                                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 me-3"
                                                style={{
                                                  width: "42px",
                                                  height: "42px",
                                                  minWidth: "42px",
                                                  marginRight: "16px",
                                                  background: "#ECFDF5",
                                                  color: "#059669",
                                                  border: "1px solid #A7F3D0",
                                                }}
                                              >
                                                <FaPhoneAlt size={14} />
                                              </div>
                                              <div className="min-w-0 flex-grow-1">
                                                <div
                                                  className="text-uppercase fw-bold text-muted mb-1"
                                                  style={{ fontSize: "10px", letterSpacing: "0.5px" }}
                                                >
                                                  Phone Number
                                                </div>
                                                <div className="fw-bold text-dark font-monospace" style={{ fontSize: "13.5px" }}>
                                                  {contact.phone
                                                    ? (contact.phone.startsWith("+") ? contact.phone : `+91 ${contact.phone}`)
                                                    : "—"}
                                                </div>
                                              </div>
                                            </div>
                                          </Col>

                                          {/* Email Address */}
                                          <Col xs={12} sm={singleContact ? 4 : 12}>
                                            <div
                                              className="p-3 rounded-3 d-flex align-items-center h-100"
                                              style={{
                                                gap: "16px",
                                                background: "#FFFFFF",
                                                border: "1px solid rgba(37, 99, 235, 0.18)",
                                                boxShadow: "0 1px 4px rgba(0, 0, 0, 0.02)",
                                              }}
                                            >
                                              <div
                                                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 me-3"
                                                style={{
                                                  width: "42px",
                                                  height: "42px",
                                                  minWidth: "42px",
                                                  marginRight: "16px",
                                                  background: "rgba(37, 99, 235, 0.1)",
                                                  color: "#2563EB",
                                                  border: "1px solid rgba(37, 99, 235, 0.28)",
                                                }}
                                              >
                                                <FaEnvelope size={14} />
                                              </div>
                                              <div className="min-w-0 flex-grow-1">
                                                <div
                                                  className="text-uppercase fw-bold text-muted mb-1"
                                                  style={{ fontSize: "10px", letterSpacing: "0.5px" }}
                                                >
                                                  Email Address
                                                </div>
                                                <div
                                                  className="fw-bold text-dark text-truncate"
                                                  style={{ fontSize: "13px" }}
                                                  title={contact.email || "Not Provided"}
                                                >
                                                  {contact.email || "Not Provided"}
                                                </div>
                                              </div>
                                            </div>
                                          </Col>

                                          {/* Occupation */}
                                          <Col xs={12} sm={singleContact ? 4 : 12}>
                                            <div
                                              className="p-3 rounded-3 d-flex align-items-center h-100"
                                              style={{
                                                gap: "16px",
                                                background: "#FFFFFF",
                                                border: "1px solid rgba(139, 92, 246, 0.18)",
                                                boxShadow: "0 1px 4px rgba(0, 0, 0, 0.02)",
                                              }}
                                            >
                                              <div
                                                className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 me-3"
                                                style={{
                                                  width: "42px",
                                                  height: "42px",
                                                  minWidth: "42px",
                                                  marginRight: "16px",
                                                  background: "rgba(139, 92, 246, 0.1)",
                                                  color: "#7C3AED",
                                                  border: "1px solid rgba(139, 92, 246, 0.28)",
                                                }}
                                              >
                                                <FaBriefcase size={14} />
                                              </div>
                                              <div className="min-w-0 flex-grow-1">
                                                <div
                                                  className="text-uppercase fw-bold text-muted mb-1"
                                                  style={{ fontSize: "10px", letterSpacing: "0.5px" }}
                                                >
                                                  Occupation
                                                </div>
                                                <div className="fw-semibold text-dark text-truncate" style={{ fontSize: "13px" }}>
                                                  {contact.occupation || "Not Specified"}
                                                </div>
                                              </div>
                                            </div>
                                          </Col>
                                        </Row>
                                      </div>
                                    </Col>
                                  );
                                })}
                              </Row>
                            );
                          })()
                        ) : (
                          <div className="text-center py-4 text-muted extra-small">
                            <FaUsers size={24} className="mb-2 opacity-50" />
                            <div>No family members or emergency contacts recorded.</div>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              className="mt-2 py-0.5 px-3 extra-small rounded-pill"
                              onClick={() => setActiveFormTab("family")}
                            >
                              <FaPlus size={10} className="me-1" /> Add Family Contact
                            </Button>
                          </div>
                        )}
                      </Card.Body>
                    </Card>

                    {/* Section 10: Company Required & Optional Proofs */}
                    {(() => {
                      const configuredReqs = (
                        orgPolicy?.documentRequirements?.length
                          ? orgPolicy.documentRequirements
                          : orgDocRequirements
                      ) || [];
                      const existingDocs = Array.isArray(formData.existingDocuments)
                        ? formData.existingDocuments
                        : [];

                      return (
                        <Card className="border shadow-xs rounded-4 mb-4 bg-white overflow-hidden" style={{ borderColor: "var(--ink-border, #E2E8F0)" }}>
                          <Card.Header className="bg-light py-2.5 px-3.5 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
                            <div className="d-flex align-items-center gap-2">
                              <FaFileAlt className="text-secondary" />
                              <span className="fw-bold small text-dark">Company Required &amp; Optional Proofs</span>
                              <Badge bg="light" text="dark" className="border rounded-pill extra-small">
                                {configuredReqs.length} Configured Rule{configuredReqs.length !== 1 ? "s" : ""}
                              </Badge>
                            </div>
                            <span className="extra-small text-muted">
                              Upload custom proof documents required by company onboarding policy
                            </span>
                          </Card.Header>
                          <Card.Body className="p-3">
                            {configuredReqs.length === 0 ? (
                              <div className="text-center py-3 bg-light rounded-3 border extra-small text-muted">
                                No custom proof rules configured under Company Onboarding Validation &amp; Proof Rules.
                              </div>
                            ) : (
                              <div className="d-flex flex-column gap-2.5">
                                {configuredReqs.map((reqDoc) => {
                                  const docKey = String(reqDoc.documentType || "").toUpperCase().trim();
                                  const pendingFile = formData.customProofFiles?.[docKey] || null;
                                  const existingMatch = existingDocs.find((d) => {
                                    const dType = String(d?.documentType || "").toUpperCase().trim();
                                    return dType === docKey || dType.includes(docKey) || docKey.includes(dType);
                                  });
                                  const statusBadge = pendingFile
                                    ? { label: `Selected: ${pendingFile.name}`, bg: "info-subtle", cls: "text-info border-info-subtle" }
                                    : existingMatch
                                      ? existingMatch.verificationStatus === "VERIFIED"
                                        ? { label: "Verified", bg: "success-subtle", cls: "text-success border-success-subtle" }
                                        : existingMatch.verificationStatus === "REJECTED"
                                          ? { label: "Rejected", bg: "danger-subtle", cls: "text-danger border-danger-subtle" }
                                          : { label: "Uploaded (Pending Verification)", bg: "warning-subtle", cls: "text-warning-emphasis border-warning-subtle" }
                                      : { label: "Not Uploaded", bg: "secondary-subtle", cls: "text-secondary border-secondary-subtle" };

                                  return (
                                    <div
                                      key={reqDoc._id || docKey}
                                      className="p-2.5 rounded-3 border bg-light d-flex flex-wrap align-items-center justify-content-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <div className="d-flex align-items-center gap-2 flex-wrap">
                                          <span className="fw-bold small text-dark">{reqDoc.title || docKey}</span>
                                          <Badge
                                            bg={reqDoc.isRequired ? "danger-subtle" : "secondary-subtle"}
                                            className={`${reqDoc.isRequired ? "text-danger border-danger-subtle" : "text-secondary border-secondary-subtle"} border extra-small rounded-pill`}
                                          >
                                            {reqDoc.isRequired ? "Mandatory" : "Optional"}
                                          </Badge>
                                          <Badge bg={statusBadge.bg} className={`${statusBadge.cls} border extra-small rounded-pill`}>
                                            {statusBadge.label}
                                          </Badge>
                                        </div>
                                        {existingMatch && !pendingFile && (
                                          <div className="extra-small text-muted mt-0.5 text-truncate">
                                            Existing file: {existingMatch.originalFileName || existingMatch.fileName || docKey}
                                          </div>
                                        )}
                                      </div>

                                      <div className="d-flex align-items-center gap-2 flex-wrap">
                                        {(pendingFile || existingMatch?.fileUrl) && (
                                          <Button
                                            variant="outline-secondary"
                                            size="sm"
                                            className="py-1 px-2.5 extra-small rounded-pill"
                                            onClick={() =>
                                              handleOpenDocPreview(
                                                pendingFile || existingMatch.fileUrl,
                                                reqDoc.title || docKey
                                              )
                                            }
                                          >
                                            <FaEye size={10} className="me-1" /> Preview
                                          </Button>
                                        )}
                                        <label
                                          htmlFor={`custom-proof-upload-${docKey}`}
                                          className="btn btn-sm btn-outline-primary rounded-pill extra-small px-3 py-1 mb-0 cursor-pointer"
                                        >
                                          <FaFileUpload size={10} className="me-1" />
                                          {pendingFile || existingMatch ? "Replace File" : "Upload File"}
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
                            )}
                          </Card.Body>
                        </Card>
                      );
                    })()}
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="onboarding-form-footer mt-2 pt-2 border-top d-flex justify-content-between align-items-center">
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      className="onboarding-nav-btn onboarding-prev-btn"
                      onClick={() => {
                        if (activeFormTab === formTabs[0].id) {
                          handleBackFromOnboarding();
                        } else {
                          handlePrevStep();
                        }
                      }}
                    >
                      <FaChevronLeft size={10} /> {activeFormTab === formTabs[0].id ? (editingOnboardingId ? "Back to Workspace" : "Cancel & Return") : "Previous"}
                    </button>
                    {editingOnboardingId && activeFormTab !== formTabs[0].id && (
                      <Button
                        allowReadOnly
                        variant="outline-secondary"
                        size="sm"
                        className="rounded-pill px-3 extra-small fw-semibold"
                        onClick={handleBackFromOnboarding}
                      >
                        Back to Workspace
                      </Button>
                    )}
                  </div>

                  {activeFormTab !== formTabs[formTabs.length - 1].id ? (
                    <button
                      type="button"
                      className="onboarding-nav-btn onboarding-next-btn"
                      onClick={handleNextStep}
                    >
                      Continue: {formTabs[formTabs.findIndex((t) => t.id === activeFormTab) + 1]?.label || "Next"} <FaChevronRight size={10} />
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
        onHide={() => setShowProvisionModal(false)}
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
                  placeholder="Enter temporary password"
                  required
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setProvisionForm((p) => ({ ...p, showPass: !p.showPass }))}
                >
                  {provisionForm.showPass ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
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
            <Button variant="secondary" size="sm" onClick={() => setShowProvisionModal(false)}>
              Cancel
            </Button>
            <Button variant="success" size="sm" type="submit" disabled={provisionLoading}>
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
            {docPreview.url && (
              <div className="d-flex align-items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="py-1 px-3 extra-small rounded-pill fw-semibold shadow-xs d-inline-flex align-items-center gap-1.5"
                  onClick={() => {
                    if (docPreview.url && docPreview.url.startsWith("blob:")) {
                      window.open(docPreview.url, "_blank");
                    } else {
                      const targetUrl = docPreview.rawUrl || docPreview.url;
                      if (targetUrl.includes("cloudinary.com") || targetUrl.startsWith("http")) {
                        window.open(`https://docs.google.com/viewer?url=${encodeURIComponent(targetUrl)}`, "_blank");
                      } else {
                        window.open(targetUrl, "_blank");
                      }
                    }
                  }}
                >
                  <FaExternalLinkAlt size={11} /> Open in New Tab
                </Button>
                <a
                  href={docPreview.rawUrl || docPreview.url}
                  download={docPreview.title || "document"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline-secondary btn-sm py-1 px-2.5 extra-small rounded-pill fw-semibold d-inline-flex align-items-center gap-1.5"
                >
                  <FaDownload size={11} /> Download
                </a>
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

              // Determine iframe source: for external HTTP/HTTPS (like Cloudinary raw URLs), use Google Docs Viewer to avoid blank iframe blocking
              const isRemoteHttp = rawUrl.startsWith("http://") || rawUrl.startsWith("https://");
              const isCloudinary = rawUrl.includes("cloudinary.com");
              const cleanUrl = rawUrl.replace(/\/raw\/upload\/fl_inline\//g, "/raw/upload/");
              const iframeSrc = (isRemoteHttp || isCloudinary)
                ? `https://docs.google.com/viewer?url=${encodeURIComponent(cleanUrl)}&embedded=true`
                : cleanUrl;

              return (
                <div className="d-flex flex-column w-100 doc-preview-iframe-wrapper">
                  <iframe
                    src={iframeSrc}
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
                      onClick={() => {
                        const targetUrl = (docPreview.rawUrl || rawUrl).replace(/\/raw\/upload\/fl_inline\//g, "/raw/upload/");
                        if (targetUrl.includes("cloudinary.com") || targetUrl.startsWith("http")) {
                          window.open(`https://docs.google.com/viewer?url=${encodeURIComponent(targetUrl)}`, "_blank");
                        } else {
                          window.open(targetUrl, "_blank");
                        }
                      }}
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
            {docPreview.url && (
              <Button
                variant="outline-primary"
                size="sm"
                className="rounded-pill extra-small px-3 d-inline-flex align-items-center gap-1.5"
                onClick={() => {
                  if (docPreview.url && docPreview.url.startsWith("blob:")) {
                    window.open(docPreview.url, "_blank");
                  } else {
                    const targetUrl = (docPreview.rawUrl || docPreview.url).replace(/\/raw\/upload\/fl_inline\//g, "/raw/upload/");
                    if (targetUrl.includes("cloudinary.com") || targetUrl.startsWith("http")) {
                      window.open(`https://docs.google.com/viewer?url=${encodeURIComponent(targetUrl)}`, "_blank");
                    } else {
                      window.open(targetUrl, "_blank");
                    }
                  }
                }}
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
          MODAL: COMPLETE CORE SETUP FIRST (5-ITEM BLOCKER GATE)
          ======================================================== */}
      <Modal
        show={coreSetupBlocked}
        onHide={() => navigate("/dashboard")}
        centered
        size="lg"
      >
        <Modal.Header closeButton className="border-bottom py-3 px-4 bg-light">
          <div className="min-w-0">
            <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2 mb-1">
              <FaClipboardCheck className="text-warning" />
              Complete Core Setup First
            </Modal.Title>
            <div className="extra-small text-muted">
              Configure all 5 essential attendance &amp; leave policies before adding or onboarding employees ({coreSetupState.completedCount}/{coreSetupState.totalCount} complete).
            </div>
          </div>
        </Modal.Header>
        <Modal.Body className="p-4" style={{ maxHeight: "72vh", overflowY: "auto" }}>
          {coreSetupState.modules.length > 0 ? (
            <div className="d-flex flex-column gap-2">
              {coreSetupState.modules.map((mod) => {
                const canOpenOrgSettings =
                  hasPermission("orgSettings.view") || hasPermission("organizationSettings.view");
                const targetHref =
                  mod.key === "attendancePolicy" && !canOpenOrgSettings
                    ? "/settings/branches?tab=attendance"
                    : mod.href;
                return (
                  <div
                    key={mod.key}
                    className={`d-flex align-items-center justify-content-between gap-3 px-3 py-2.5 rounded-3 border ${
                      mod.done ? "bg-light" : "bg-white border-warning-subtle"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="fw-semibold small text-dark">{mod.label}</div>
                      <div className="extra-small text-muted">{mod.description}</div>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-shrink-0">
                      <span
                        className={`badge rounded-pill px-2.5 py-1 extra-small text-nowrap ${
                          mod.done
                            ? "bg-success-subtle text-success-emphasis border border-success-subtle"
                            : "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
                        }`}
                      >
                        {mod.done ? "Configured" : "Not Set Up"}
                      </span>
                      <Button
                        allowReadOnly
                        variant={mod.done ? "outline" : "primary"}
                        size="sm"
                        className="text-nowrap"
                        onClick={() => navigate(targetHref)}
                      >
                        {mod.done ? "Manage" : "Set up"} &rarr;
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-3 rounded-3 border bg-light text-muted small">
              Your Organization Owner or Admin must finish configuring Shifts, Work Calendars, Holiday Calendars, Leave Types, and Attendance Policy before HR Onboarding is unlocked.
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="border-top py-2 px-4 bg-light d-flex justify-content-between">
          <Button
            allowReadOnly
            variant="outline"
            size="sm"
            onClick={() => navigate("/dashboard")}
          >
            Back to Dashboard
          </Button>
          <Button
            allowReadOnly
            variant="primary"
            size="sm"
            onClick={loadCoreSetupChecklist}
          >
            <FaSyncAlt className="me-1" /> Re-check Status
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ========================================================
          MODAL: COMPANY VALIDATION & PROOF RULES
          ======================================================== */}
      <Modal
        show={isCoreSetupReady && showPolicyModal}
        onHide={handleDismissPolicyModal}
        centered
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
        <Modal.Body className="p-4" style={{ maxHeight: "72vh", overflowY: "auto" }}>
          {loadingPolicy ? (
            <div className="text-center py-5">
              <LoadingSpinner size="sm" color="success" />
              <div className="extra-small text-muted mt-2">Loading company validation rules...</div>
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
      </Container>
    </PageShell>
    </ReadOnlyButtonContext.Provider>
  );
}

export default HrOnboarding;
