import React, { useMemo, useState } from "react";
import { Card, Col, Container, Form, Nav, Row } from "react-bootstrap";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useSearchParams } from "react-router-dom";
import { LuUserCog, LuUser, LuShieldCheck } from "react-icons/lu";
import PageHeader from "../../Components/Common/PageHeader";
import Button from "../../Components/Common/Button";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import {
  changePassword,
  fetchAuth,
  selectAuthMenus,
  selectAuthPermissions,
  selectAuthUser,
} from "../../redux/slices/authSlice";
import { buildAccessContext, isSelfServiceIdentity } from "../../config/accessRules";
import { isValidPassword } from "../../utils/passwordPolicy";
import "./MyAccount.css";

const pick = (...values) => values.find((v) => typeof v === "string" && v.trim()) || "";

function ProfilePanel({ user }) {
  const rows = [
    ["Full name", pick(user?.fullName, [user?.firstName, user?.lastName].filter(Boolean).join(" "), user?.name)],
    ["Employee ID", pick(user?.employeeCode, user?.empId)],
    ["Email", pick(user?.email)],
    ["Phone", pick(user?.mobileNo, user?.phoneNumber, user?.phone, user?.mobile)],
    ["Role", pick(user?.roleName, user?.role?.roleName, user?.roleCode)],
    ["Department", pick(user?.departmentName, user?.department?.departmentName, user?.department?.name)],
    ["Designation", pick(user?.designationName, user?.designation?.designationName, user?.designation?.name)],
  ].filter(([, value]) => value);

  return (
    <Card className="border-0 shadow-sm rounded-4 p-4">
      <Row className="g-3">
        {rows.map(([label, value]) => (
          <Col md={6} key={label}>
            <div className="text-muted small mb-1">{label}</div>
            <div className="fw-semibold">{value}</div>
          </Col>
        ))}
      </Row>
      <div className="small text-muted mt-4">
        To correct any of these details, contact your HR team.
      </div>
    </Card>
  );
}

function SecurityPanel() {
  const dispatch = useDispatch();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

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
    <Card className="border-0 shadow-sm rounded-4 p-4">
      {alert && (
        <FeedbackAlert
          variant={alert.variant}
          message={alert.message}
          dismissible
          onClose={() => setAlert(null)}
          className="mb-3"
        />
      )}
      <Form onSubmit={handleSubmit} style={{ maxWidth: 480 }}>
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
          <Form.Text className="text-muted">8-64 characters, at least one letter and one number.</Form.Text>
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
    </Card>
  );
}

/**
 * My Account: every role's own settings page (profile, password).
 * Tabs are addressable with ?tab=profile|security.
 */
export default function MyAccount() {
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const access = buildAccessContext(user, menus, permissions);
  const canResign = isSelfServiceIdentity(access);
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs = useMemo(() => [
    { key: "profile", label: "Profile", icon: LuUser },
    { key: "security", label: "Security", icon: LuShieldCheck },
  ], []);

  const requested = searchParams.get("tab");
  if (requested === "resignation" && canResign) {
    // Old links: resignation moved to Attendance > Resignation.
    return <Navigate to="/my-resignation" replace />;
  }
  const activeTab = tabs.some((t) => t.key === requested) ? requested : "profile";

  return (
    <Container fluid className="py-3">
      <PageHeader
        title="My Account"
        subtitle="Your profile and password."
        icon={<LuUserCog size={20} />}
      />
      <Nav
        variant="tabs"
        className="my-account-tabs mb-3"
        activeKey={activeTab}
        onSelect={(key) => setSearchParams({ tab: key }, { replace: true })}
      >
        {tabs.map(({ key, label, icon: Icon }) => (
          <Nav.Item key={key}>
            <Nav.Link eventKey={key} className="d-flex align-items-center gap-2">
              <Icon size={15} aria-hidden="true" /> {label}
            </Nav.Link>
          </Nav.Item>
        ))}
      </Nav>
      {activeTab === "profile" && <ProfilePanel user={user} />}
      {activeTab === "security" && <SecurityPanel />}
    </Container>
  );
}
