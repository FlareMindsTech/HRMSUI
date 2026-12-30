import React, { useEffect, useRef, useState } from "react";
import { Container, Form } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useSearchParams } from "react-router-dom";
import { LuUser, LuShieldCheck, LuCamera, LuBell, LuFileText } from "react-icons/lu";
import MyLettersPanel from "../../Components/Letters/MyLettersPanel";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import { toastAlert } from "../../Components/Common/StateToast";
import {
  changePassword,
  fetchAuth,
  selectAuthMenus,
  selectAuthPermissions,
  selectAuthUser,
} from "../../redux/slices/authSlice";
import { buildAccessContext, isSelfServiceIdentity } from "../../config/accessRules";
import { isValidPassword } from "../../utils/passwordPolicy";
import { apiFetch } from "../../config/api";
import { getPopupAlertsEnabled, setPopupAlertsEnabled } from "../../utils/notificationPrefs";
import "../../Components/Organisation/OrganizationSettingsSection.css";
import "./MyAccount.css";
import Notifications from "../Dashboard/Notifications";

const pick = (...values) => values.find((v) => typeof v === "string" && v.trim()) || "";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

function ProfilePhoto({ user, name }) {
  const dispatch = useDispatch();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [alert, setAlert] = useState(null);
  useEffect(() => {
    if (alert) {
      toastAlert(alert);
      setAlert(null);
    }
  }, [alert]);
  const photo = pick(user?.avatarUrl, user?.profilePic, user?.profileImage, user?.avatar, user?.photoUrl);
  // A stored URL can still fail to load (e.g. a storage/CDN mismatch); fall back to initials.
  const [failedSrc, setFailedSrc] = useState(null);
  const showPhoto = Boolean(photo) && failedSrc !== photo;
  const initials = (name || "?").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setAlert({ variant: "warning", message: "Upload a JPG, PNG or WEBP image." });
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setAlert({ variant: "warning", message: "Image must be 2 MB or smaller." });
      return;
    }
    const formData = new FormData();
    formData.append("profilePic", file);
    setUploading(true);
    setAlert(null);
    try {
      const res = await apiFetch("/api/user/upload-profile-pic", { method: "POST", body: formData });
      if (!res.ok || res.data?.success === false) {
        setAlert({ variant: "danger", message: res.data?.message || "Failed to update photo." });
        return;
      }
      await dispatch(fetchAuth({ force: true }));
      setAlert({ variant: "success", message: "Photo updated." });
    } catch {
      setAlert({ variant: "danger", message: "Failed to update photo." });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="my-id-photo-wrap">
      <div className="my-account-photo my-id-photo" aria-hidden={!showPhoto}>
        {showPhoto ? (
          <img src={photo} alt="Your profile" onError={() => setFailedSrc(photo)} />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="d-none"
        onChange={handleFile}
      />
      <button
        type="button"
        className="my-id-photo-btn"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        title={photo ? "Change photo (JPG, PNG or WEBP, up to 2 MB)" : "Upload photo (JPG, PNG or WEBP, up to 2 MB)"}
        aria-label={photo ? "Change photo" : "Upload photo"}
      >
        <LuCamera size={14} aria-hidden="true" />
      </button>
      {uploading && <div className="my-id-photo-status">Uploading...</div>}
    </div>
  );
}

function ProfilePanel({ user }) {
  const fullName = pick(user?.fullName, [user?.firstName, user?.lastName].filter(Boolean).join(" "), user?.name);
  const role = pick(user?.roleName, user?.role?.roleName, user?.roleCode);
  const designation = pick(user?.designationName, user?.designation?.designationName, user?.designation?.name);
  const department = pick(user?.departmentName, user?.department?.departmentName, user?.department?.name);
  const branch = pick(user?.branchName, user?.branchId?.branchName, user?.branch?.branchName);
  const empCode = pick(user?.employeeCode, user?.empId);
  const email = pick(user?.email);
  const phone = pick(user?.mobileNo, user?.phoneNumber, user?.phone, user?.mobile);
  const joined = user?.joiningDate || user?.dateOfJoining;
  const joinedText = joined
    ? new Date(joined).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "";

  const work = [
    ["Employee ID", empCode],
    ["Role", role],
    ["Designation", designation],
    ["Department", department],
    ["Branch", branch],
    ["Joined on", joinedText],
  ].filter(([, v]) => v);
  const contact = [
    ["Email", email],
    ["Phone", phone],
  ].filter(([, v]) => v);

  return (
    <div className="my-panel-stack">
      <section className="my-card my-id-card">
        <ProfilePhoto user={user} name={fullName} />
        <div className="my-id-text">
          <h2 className="my-id-name">{fullName || "Your profile"}</h2>
          <div className="my-id-sub">{[designation || role, department].filter(Boolean).join(" · ")}</div>
          {empCode && <span className="my-id-chip">{empCode}</span>}
        </div>
      </section>

      <section className="my-card">
        <h3 className="my-card-title">Work details</h3>
        <dl className="my-field-grid">
          {work.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="my-card">
        <h3 className="my-card-title">Contact</h3>
        <dl className="my-field-grid">
          {contact.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="my-card-note">
          Need to correct something? Ask your HR team. You can change your photo yourself.
        </p>
      </section>
    </div>
  );
}

function SecurityPanel() {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);
  useEffect(() => {
    if (alert) {
      toastAlert(alert);
      setAlert(null);
    }
  }, [alert]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.current || !form.next) {
      setAlert({ variant: "warning", message: "Enter your current and new password." });
      return;
    }
    if (!isValidPassword(form.next) || form.next.length > 64) {
      setAlert({ variant: "warning", message: "Use 8-64 characters with at least one letter and one number." });
      return;
    }
    if (form.next !== form.confirm) {
      setAlert({ variant: "warning", message: "The new passwords do not match." });
      return;
    }
    setSaving(true);
    const result = await dispatch(changePassword({ currentPassword: form.current, newPassword: form.next }));
    setSaving(false);
    if (changePassword.fulfilled.match(result)) {
      // Reload the full profile + permissions after the token refresh.
      await dispatch(fetchAuth({ force: true }));
      setForm({ current: "", next: "", confirm: "" });
      setAlert({ variant: "success", message: "Password changed." });
    } else {
      setAlert({ variant: "danger", message: result.payload?.message || "Failed to change password." });
    }
  };

  return (
    <section className="my-card">
      <h3 className="my-card-title">Change password</h3>
      <p className="my-card-desc">Use 8-64 characters with at least one letter and one number.</p>
      <Form onSubmit={handleSubmit} style={{ maxWidth: 440 }}>
        <Form.Group className="mb-3">
          <Form.Label>Current password</Form.Label>
          <Form.Control
            type="password"
            autoComplete="current-password"
            value={form.current}
            onChange={(e) => setForm({ ...form, current: e.target.value })}
          />
        </Form.Group>
        <Form.Group className="mb-3">
          <Form.Label>New password</Form.Label>
          <Form.Control
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={64}
            value={form.next}
            onChange={(e) => setForm({ ...form, next: e.target.value })}
          />
        </Form.Group>
        <Form.Group className="mb-4">
          <Form.Label>Confirm new password</Form.Label>
          <Form.Control
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
        </Form.Group>
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Change password"}
        </Button>
      </Form>
    </section>
  );
}

function NotificationsPanel({ user }) {
  const userId = user?.id || user?._id;
  const [popups, setPopups] = useState(() => getPopupAlertsEnabled(userId));
  const toggle = (event) => {
    setPopups(event.target.checked);
    setPopupAlertsEnabled(userId, event.target.checked);
  };
  return (
    <>
    <Notifications embedded />
    <section className="my-card">
      <h3 className="my-card-title">Alert settings</h3>
      <p className="my-card-desc">Choose how new alerts reach you on this device.</p>
      <Form.Check
        type="switch"
        id="pref-popup-alerts"
        checked={popups}
        onChange={toggle}
        label={
          <span>
            <span className="fw-semibold d-block">Pop-up alerts</span>
            <span className="small text-muted">
              Show a pop-up when a new request or decision arrives (leave, resignation, approvals).
            </span>
          </span>
        }
      />
      <div className="small text-muted mt-4">
        The bell icon always keeps every notification, even when pop-ups are off.
      </div>
    </section>
    </>
  );
}

const SETTINGS_TABS = [
  { key: "profile", label: "Profile", icon: LuUser, hint: "Your details and photo" },
  { key: "security", label: "Security", icon: LuShieldCheck, hint: "Change password" },
  { key: "notifications", label: "Notifications", icon: LuBell, hint: "Your alerts and pop-ups" },
  { key: "letters", label: "My letters", icon: LuFileText, hint: "Offer, appointment and other letters" },
];

/**
 * My Settings: every role's own settings page (profile, password, alerts).
 * Same two-column layout as Organization Settings. Tabs: ?tab=profile|security|notifications|letters.
 */
export default function MyAccount() {
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const access = buildAccessContext(user, menus, permissions);
  const canResign = isSelfServiceIdentity(access);
  const [searchParams, setSearchParams] = useSearchParams();

  const requested = searchParams.get("tab");
  if (requested === "resignation" && canResign) {
    // Old links: resignation moved to Attendance > Resignation.
    return <Navigate to="/my-resignation" replace />;
  }
  const activeTab = SETTINGS_TABS.some((t) => t.key === requested) ? requested : "profile";

  return (
    <Container fluid className="py-3 my-settings-page">
      <PageHeader
        title="My Settings"
        subtitle="Your profile, password and notification preferences."
      />
      <div className="org-settings-layout my-settings-layout">
        <nav className="org-settings-sidebar" aria-label="My settings sections">
          {SETTINGS_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className={`org-settings-nav-item w-100 border-0 text-start d-flex align-items-center ${activeTab === key ? "active" : ""}`}
              aria-current={activeTab === key ? "page" : undefined}
              onClick={() => setSearchParams({ tab: key }, { replace: true })}
            >
              <Icon size={16} className="org-settings-nav-icon" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="org-settings-content">
          {activeTab === "profile" && <ProfilePanel user={user} />}
          {activeTab === "security" && <SecurityPanel />}
          {activeTab === "notifications" && <NotificationsPanel user={user} />}
          {activeTab === "letters" && <MyLettersPanel />}
        </div>
      </div>
    </Container>
  );
}
