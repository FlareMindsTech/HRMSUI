import React, { useEffect, useRef } from "react";
import { Alert, Form, InputGroup, Row, Col } from "react-bootstrap";
import {
  FaUserPlus,
  FaCog,
  FaEye,
  FaEyeSlash,
  FaRandom,
  FaCopy,
  FaKey,
  FaBuilding,
  FaShieldAlt,
  FaUserCheck,
  FaLock,
  FaSave,
} from "react-icons/fa";
import Button from "../Common/Button";
import { AppModal as Modal } from "../Common/AppModal";
import BranchAccessSelector from "../Common/BranchAccessSelector";
import LoadingSpinner from "../Common/LoadingSpinner";
import { isFoundingOwner } from "../../utils/roleModalAccess";
import { getInitials } from "../../utils/memberAuthority";
import {
  WORK_TYPE_OPTIONS,
  WORK_TYPE_HELP_TEXT,
  deriveWorkTypeFromMember,
  workTypeToStoredFields,
  getWorkTypeDescription,
} from "../../utils/attendanceWorkType";
import "../../Pages/Dashboard/UserManagement.css";

export function ProvisionAccountModal({
  show,
  onHide,
  provisioningUser,
  provisionForm,
  setProvisionForm,
  assignableByPriority = [],
  modalLoading = false,
  provisionError = "",
  provisionOnboardingId = null,
  onOpenOnboarding = null,
  onGeneratePassword,
  onCopyPassword,
  onSubmit,
}) {
  return (
    <Modal
      show={show}
      onHide={onHide}
      centered
      backdrop="static"
      contentClassName="user-mgmt-role-modal"
    >
      <Modal.Header closeButton className="rw-head border-0">
        <div className="rw-head-icon">
          <FaUserPlus />
        </div>
        <div className="min-w-0">
          <Modal.Title className="rw-head-title">Provision Employee Login Account</Modal.Title>
          <div className="rw-head-sub">Create credentials and assign an initial role</div>
        </div>
      </Modal.Header>
      <Form onSubmit={onSubmit}>
        <Modal.Body className="rw-body">
          {provisionError && (
            <Alert variant="warning" className="py-2 px-3 small mb-3">
              <div>{provisionError}</div>
              {provisionOnboardingId && onOpenOnboarding && (
                <div className="mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenOnboarding(provisionOnboardingId)}
                  >
                    Open onboarding
                  </Button>
                </div>
              )}
            </Alert>
          )}
          <div className="rw-user-card">
            <div className="rw-user-avatar">
              {getInitials(provisioningUser?.firstName, provisioningUser?.lastName)}
            </div>
            <div className="min-w-0 flex-grow-1">
              <div className="rw-user-name">
                {provisioningUser?.firstName} {provisioningUser?.lastName}
              </div>
              <div className="rw-user-meta">
                {provisioningUser?.email} · <code>{provisioningUser?.employeeCode || "N/A"}</code> ·{" "}
                {provisioningUser?.department || "General"}
              </div>
            </div>
          </div>

          <Form.Group className="mb-3">
            <Form.Label className="rw-label">Assign Initial Role *</Form.Label>
            <Form.Select
              value={provisionForm.roleId}
              onChange={(e) => setProvisionForm({ ...provisionForm, roleId: e.target.value })}
              required
              className="shadow-none rw-control"
            >
              <option value="">-- Select Permitted Role --</option>
              {assignableByPriority.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.roleName} (Level {r.priority})
                </option>
              ))}
            </Form.Select>
            <Form.Text className="extra-small text-muted">
              Available roles are filtered based on your security clearance.
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label className="rw-label">Initial Temporary Password *</Form.Label>
            <InputGroup>
              <Form.Control
                type={provisionForm.showPass ? "text" : "password"}
                value={provisionForm.password}
                onChange={(e) => setProvisionForm({ ...provisionForm, password: e.target.value })}
                placeholder="Min 8 chars, letter & number"
                minLength={8}
                required
                className="shadow-none rw-control"
              />
              <Button
                variant="outline"
                className="rw-eye-btn"
                onClick={() => setProvisionForm((p) => ({ ...p, showPass: !p.showPass }))}
              >
                {provisionForm.showPass ? <FaEyeSlash /> : <FaEye />}
              </Button>
            </InputGroup>
            <div className="d-flex flex-wrap gap-2 mt-2">
              <Button type="button" variant="outline" size="sm" onClick={onGeneratePassword}>
                <FaRandom className="me-1" /> Generate
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCopyPassword}
                disabled={!provisionForm.password}
              >
                <FaCopy className="me-1" /> Copy
              </Button>
            </div>
            <Form.Text className="extra-small text-muted">
              The employee must change this password at first login.
            </Form.Text>
          </Form.Group>

          <Form.Group className="mb-2">
            <Form.Check
              type="checkbox"
              id="provisionActiveCheck"
              label="Activate account immediately upon creation"
              checked={provisionForm.isActive}
              onChange={(e) => setProvisionForm({ ...provisionForm, isActive: e.target.checked })}
              className="small fw-semibold"
            />
          </Form.Group>
        </Modal.Body>

        <Modal.Footer className="user-mgmt-role-modal-foot rw-foot border-0">
          <div className="rw-foot-actions">
            <Button
              variant="secondary"
              className="user-mgmt-role-modal-cancel"
              size="sm"
              onClick={onHide}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="user-mgmt-role-modal-submit"
              size="sm"
              type="submit"
              disabled={modalLoading}
            >
              {modalLoading ? "Provisioning..." : "Create Login Account"}
            </Button>
          </div>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export function ManageAccountModal({
  show,
  onHide,
  managingUser,
  manageModalTab,
  setManageModalTab,
  focusSection = "",
  manageForm,
  setManageForm,
  manageAccessData,
  setManageAccessData,
  manageAccessValidation,
  setManageAccessValidation,
  loadingAccess = false,
  assignableByPriority = [],
  modalLoading = false,
  onSubmit,
}) {
  const roleRef = useRef(null);
  const statusRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (!show || manageModalTab !== "account") return;
    const timer = setTimeout(() => {
      if (focusSection === "role") roleRef.current?.focus();
      else if (focusSection === "status") statusRef.current?.focus();
      else if (focusSection === "password") passwordRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, [show, manageModalTab, focusSection]);

  return (
    <Modal
      show={show}
      onHide={onHide}
      size="lg"
      centered
      backdrop="static"
      scrollable
      contentClassName="user-mgmt-role-modal"
    >
      <Modal.Header closeButton className="rw-head border-0">
        <div className="rw-head-icon">
          <FaCog />
        </div>
        <div className="min-w-0">
          <Modal.Title className="rw-head-title">Manage Employee Account & Access</Modal.Title>
          <div className="rw-head-sub">
            {managingUser?.firstName} {managingUser?.lastName} ·{" "}
            {managingUser?.employeeCode || "N/A"}
          </div>
        </div>
      </Modal.Header>
      <Form onSubmit={onSubmit}>
        <Modal.Body className="rw-body">
          <div className="rw-user-card">
            <div className="rw-user-avatar">
              {getInitials(managingUser?.firstName, managingUser?.lastName)}
            </div>
            <div className="min-w-0 flex-grow-1">
              <div className="rw-user-name rw-user-name-lg">
                {managingUser?.firstName} {managingUser?.lastName}
              </div>
              <div className="rw-user-meta">
                {managingUser?.email} ·{" "}
                <code className="rw-user-code">{managingUser?.employeeCode || "N/A"}</code> ·{" "}
                {managingUser?.department || "General"}
              </div>
            </div>
            <span className="rw-role-chip">
              {managingUser?.role?.roleCode || managingUser?.role?.roleName || "Employee"}
            </span>
          </div>

          <div className="rw-tabbar" role="tablist" aria-label="Manage account sections">
            <button
              type="button"
              role="tab"
              aria-selected={manageModalTab === "account"}
              className={`rw-tab${manageModalTab === "account" ? " active" : ""}`}
              onClick={() => setManageModalTab("account")}
            >
              <FaKey className="me-2" /> Account & Credentials
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={manageModalTab === "access"}
              className={`rw-tab${manageModalTab === "access" ? " active" : ""}`}
              onClick={() => setManageModalTab("access")}
            >
              <FaBuilding className="me-2" /> Organization & Branch Access
            </button>
          </div>

          {manageModalTab === "account" && (
            <div>
              <Form.Group className="mb-3">
                <Form.Label className="rw-label">
                  <FaShieldAlt className="rw-label-icon" /> Assigned Security Role
                </Form.Label>
                <Form.Select
                  ref={roleRef}
                  value={manageForm.roleId}
                  onChange={(e) => setManageForm({ ...manageForm, roleId: e.target.value })}
                  required
                  disabled={isFoundingOwner(managingUser)}
                  className="shadow-none rw-control rw-field"
                >
                  <option value="">-- Choose Role --</option>
                  {assignableByPriority.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.roleName} (Level {r.priority})
                    </option>
                  ))}
                </Form.Select>
                {isFoundingOwner(managingUser) && (
                  <div className="text-muted extra-small mt-1">
                    The founding OWNER role is permanent and cannot be reassigned.
                  </div>
                )}
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label className="rw-label">
                  <FaCog className="rw-label-icon" /> Work type
                </Form.Label>
                <Form.Select
                  value={deriveWorkTypeFromMember(manageForm)}
                  onChange={(e) => {
                    const nextFields = workTypeToStoredFields(e.target.value, manageForm);
                    setManageForm({ ...manageForm, ...nextFields });
                  }}
                  className="shadow-none rw-control rw-field"
                >
                  {WORK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.description}
                    </option>
                  ))}
                  {deriveWorkTypeFromMember(manageForm) === "LEGACY_GPS" && (
                    <option value="LEGACY_GPS">Legacy: GPS Override</option>
                  )}
                  {deriveWorkTypeFromMember(manageForm) === "LEGACY_IP" && (
                    <option value="LEGACY_IP">Legacy: IP Override</option>
                  )}
                </Form.Select>
                <div className="text-muted extra-small mt-1">
                  {getWorkTypeDescription(deriveWorkTypeFromMember(manageForm))}.{" "}
                  {WORK_TYPE_HELP_TEXT}
                </div>
              </Form.Group>

              <Row className="g-3 mb-3">
                <Col xs={12} sm={6}>
                  <Form.Group>
                    <Form.Label className="rw-label">
                      <FaUserCheck className="rw-label-icon" /> Account Status
                    </Form.Label>
                    <div className="rw-dot-field">
                      <span
                        className={`rw-dot${manageForm.isActive ? " on" : ""}`}
                        aria-hidden="true"
                      />
                      <Form.Select
                        ref={statusRef}
                        value={manageForm.isActive ? "true" : "false"}
                        onChange={(e) =>
                          setManageForm({ ...manageForm, isActive: e.target.value === "true" })
                        }
                        className="shadow-none rw-control rw-field rw-has-dot"
                      >
                        <option value="true">Active</option>
                        <option value="false">Inactive / Suspended</option>
                      </Form.Select>
                    </div>
                  </Form.Group>
                </Col>
                <Col xs={12} sm={6}>
                  <Form.Group>
                    <Form.Label className="rw-label">
                      <FaLock className="rw-label-icon" /> Access Lock
                    </Form.Label>
                    <Form.Select
                      value={manageForm.isBlocked ? "true" : "false"}
                      onChange={(e) =>
                        setManageForm({ ...manageForm, isBlocked: e.target.value === "true" })
                      }
                      className="shadow-none rw-control rw-field"
                    >
                      <option value="false">Normal Access</option>
                      <option value="true">Blocked / Locked</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>

              <Form.Group className="mb-2">
                <Form.Label className="rw-label">
                  <FaKey className="rw-label-icon" /> Reset Password (Optional)
                </Form.Label>
                <InputGroup>
                  <Form.Control
                    ref={passwordRef}
                    type={manageForm.showPass ? "text" : "password"}
                    value={manageForm.newPassword}
                    onChange={(e) =>
                      setManageForm({ ...manageForm, newPassword: e.target.value })
                    }
                    placeholder="Leave blank to keep existing password"
                    className="shadow-none rw-control rw-field"
                  />
                  <Button
                    variant="outline"
                    className="rw-eye-btn"
                    onClick={() => setManageForm((p) => ({ ...p, showPass: !p.showPass }))}
                  >
                    {manageForm.showPass ? <FaEyeSlash /> : <FaEye />}
                  </Button>
                </InputGroup>
                <Form.Text className="extra-small text-muted">
                  Leave blank to keep the current password. If set, the employee must change it at
                  next login.
                </Form.Text>
              </Form.Group>
            </div>
          )}

          {manageModalTab === "access" && (
            <div>
              {loadingAccess ? (
                <div className="text-center py-4">
                  <LoadingSpinner color="success" size="sm" />
                  <div className="extra-small text-muted mt-2">
                    Loading user branch access settings...
                  </div>
                </div>
              ) : (
                <BranchAccessSelector
                  value={manageAccessData}
                  onChange={setManageAccessData}
                  onValidationChange={setManageAccessValidation}
                />
              )}
            </div>
          )}
        </Modal.Body>

        <Modal.Footer className="user-mgmt-role-modal-foot rw-foot rw-foot-split border-0">
          <Button
            variant="secondary"
            className="user-mgmt-role-modal-cancel"
            size="sm"
            onClick={onHide}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            className="user-mgmt-role-modal-submit"
            size="sm"
            type="submit"
            disabled={modalLoading || (manageModalTab === "access" && !manageAccessValidation.isValid)}
          >
            <FaSave className="me-2" /> {modalLoading ? "Saving..." : "Save Changes"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
