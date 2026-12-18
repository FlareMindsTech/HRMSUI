import React, { useEffect, useState } from "react";
import { Form, InputGroup, Modal, Alert } from "react-bootstrap";
import { FaCopy, FaEye, FaEyeSlash, FaRandom, FaUserShield, FaCheckCircle } from "react-icons/fa";
import Button from "../Common/Button";
import { toast } from "../Common/StateToast";
import { fastTrackAdmin } from "../../Api/Hr/hr";
import { useBranch } from "../../context/BranchContext";
import { generateTemporaryPassword, isValidPassword } from "../../utils/passwordPolicy";

const todayIsoDate = () => new Date().toISOString().split("T")[0];

const copyTextToClipboard = async (value) => {
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

export default function FastTrackAdminModal({ show, onHide, onSuccess }) {
  const { branches, activeBranchId } = useBranch();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    mobile: "",
    roleCode: "ADMIN",
    joiningDate: todayIsoDate(),
    branchId: "",
    temporaryPassword: "",
    showPass: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdResult, setCreatedResult] = useState(null);

  useEffect(() => {
    if (!show) return;
    const defaultBranch =
      activeBranchId ||
      (Array.isArray(branches) && branches.length > 0 ? branches[0]._id || branches[0].id || "" : "");
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      mobile: "",
      roleCode: "ADMIN",
      joiningDate: todayIsoDate(),
      branchId: defaultBranch ? String(defaultBranch) : "",
      temporaryPassword: "",
      showPass: false,
    });
    setError("");
    setCreatedResult(null);
    setSubmitting(false);
  }, [show, activeBranchId, branches]);

  const handleGenerate = () => {
    const pw = generateTemporaryPassword();
    setForm((prev) => ({ ...prev, temporaryPassword: pw, showPass: true }));
    setError("");
  };

  const handleCopyPassword = async (pw) => {
    const ok = await copyTextToClipboard(pw);
    if (ok) {
      toast.success("Temporary password copied to clipboard.");
    } else {
      toast.error("Could not copy automatically. Please copy it manually.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const firstName = String(form.firstName || "").trim();
    const lastName = String(form.lastName || "").trim();
    const email = String(form.email || "").trim().toLowerCase();
    const mobile = String(form.mobile || "").trim();
    const password = String(form.temporaryPassword || "").trim();

    if (!firstName || !lastName) {
      setError("First name and last name are required.");
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!mobile || mobile.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid mobile number.");
      return;
    }
    if (!isValidPassword(password)) {
      setError("Temporary password must be at least 8 characters and include at least one letter and one digit.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fastTrackAdmin({
        firstName,
        lastName,
        email,
        mobile,
        roleCode: form.roleCode,
        joiningDate: form.joiningDate || todayIsoDate(),
        branchId: form.branchId || undefined,
        temporaryPassword: password,
      });

      const createdPayload = {
        user: response?.data?.user || null,
        onboarding: response?.data?.onboarding || null,
        temporaryPassword: password,
        fullName: `${firstName} ${lastName}`.trim(),
        email,
        roleCode: form.roleCode,
      };
      setCreatedResult(createdPayload);
      toast.success(response?.message || `${form.roleCode} account created.`);
      onSuccess?.(createdPayload);
    } catch (err) {
      setError(err?.message || "Failed to create Admin / HR account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    onHide?.();
  };

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      scrollable
      size="lg"
      dialogClassName="fast-track-admin-modal-dialog"
    >
      <style>{`
        .fast-track-admin-modal-dialog {
          max-width: 700px;
          margin: 1.5rem auto;
        }
      `}</style>
      <Modal.Header closeButton className="border-bottom px-4 py-3 bg-light">
        <Modal.Title className="h6 fw-bold d-flex align-items-center gap-2 mb-0">
          <FaUserShield className="text-primary" />
          Add Admin / HR (Fast-Track)
        </Modal.Title>
      </Modal.Header>

      {createdResult ? (
        <>
          <Modal.Body className="px-4 py-4">
            <div className="d-flex align-items-center gap-2 text-success fw-semibold mb-2">
              <FaCheckCircle />
              <span>Account created and activated</span>
            </div>
            <p className="small text-muted mb-3">
              <strong>{createdResult.fullName}</strong> ({createdResult.roleCode}) has been added with immediate login access and a <strong>Details pending</strong> badge until remaining profile sections are completed.
            </p>

            <div className="row g-3 mb-3">
              <div className="col-12 col-md-6">
                <div className="p-2.5 rounded-3 border bg-light-subtle h-100">
                  <div className="text-muted" style={{ fontSize: "11px" }}>Email</div>
                  <div className="small fw-semibold text-dark text-break">{createdResult.email}</div>
                </div>
              </div>
              <div className="col-12 col-md-6">
                <div className="p-2.5 rounded-3 border bg-light-subtle h-100">
                  <div className="text-muted" style={{ fontSize: "11px" }}>Role</div>
                  <div className="small fw-semibold text-dark">{createdResult.roleCode}</div>
                </div>
              </div>
            </div>

            <Alert variant="warning" className="mb-0 py-2.5 px-3">
              <div className="fw-semibold small mb-1">Temporary Password (shown once)</div>
              <div className="d-flex align-items-center gap-2 mb-2 flex-wrap flex-sm-nowrap">
                <Form.Control
                  type="text"
                  readOnly
                  value={createdResult.temporaryPassword}
                  className="font-monospace fw-semibold bg-white"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-shrink-0"
                  onClick={() => handleCopyPassword(createdResult.temporaryPassword)}
                >
                  <FaCopy className="me-1" /> Copy
                </Button>
              </div>
              <div className="small fw-semibold mb-0">
                Share this privately. They must change it at first login.
              </div>
            </Alert>
          </Modal.Body>
          <Modal.Footer className="border-top px-4 py-2 bg-light">
            <Button variant="primary" size="sm" onClick={handleClose}>
              Done
            </Button>
          </Modal.Footer>
        </>
      ) : (
        <>
          <Modal.Body className="px-4 py-3">
            <Form id="fast-track-admin-form" onSubmit={handleSubmit}>
              <p className="small text-muted mb-3">
                Quickly onboard an Admin or HR lead without completing core attendance setup or the 9-step form first. They can log in right away and complete full employee details later.
              </p>

              {error && (
                <Alert variant="danger" className="py-2 px-3 small mb-3">
                  {error}
                </Alert>
              )}

              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">First Name *</Form.Label>
                  <Form.Control
                    type="text"
                    value={form.firstName}
                    onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
                    placeholder="Aarav"
                    required
                  />
                </div>
                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">Last Name *</Form.Label>
                  <Form.Control
                    type="text"
                    value={form.lastName}
                    onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
                    placeholder="Sharma"
                    required
                  />
                </div>

                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">Work Email *</Form.Label>
                  <Form.Control
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="admin@company.com"
                    required
                  />
                </div>
                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">Mobile *</Form.Label>
                  <Form.Control
                    type="tel"
                    value={form.mobile}
                    onChange={(e) => setForm((p) => ({ ...p, mobile: e.target.value }))}
                    placeholder="9876543210"
                    required
                  />
                </div>

                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">Role *</Form.Label>
                  <Form.Select
                    value={form.roleCode}
                    onChange={(e) => setForm((p) => ({ ...p, roleCode: e.target.value }))}
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="HR">HR</option>
                  </Form.Select>
                </div>
                <div className="col-12 col-md-6">
                  <Form.Label className="small fw-semibold">Joining Date</Form.Label>
                  <Form.Control
                    type="date"
                    value={form.joiningDate}
                    onChange={(e) => setForm((p) => ({ ...p, joiningDate: e.target.value }))}
                  />
                </div>

                {Array.isArray(branches) && branches.length > 0 && (
                  <div className="col-12 col-md-6">
                    <Form.Label className="small fw-semibold">Branch</Form.Label>
                    <Form.Select
                      value={form.branchId}
                      onChange={(e) => setForm((p) => ({ ...p, branchId: e.target.value }))}
                    >
                      {branches.map((b) => (
                        <option key={b._id || b.id} value={b._id || b.id}>
                          {b.branchName || b.name} {b.isHeadOffice ? "(Head Office)" : ""}
                        </option>
                      ))}
                    </Form.Select>
                  </div>
                )}

                <div className={Array.isArray(branches) && branches.length > 0 ? "col-12 col-md-6" : "col-12"}>
                  <Form.Label className="small fw-semibold">Temporary Password *</Form.Label>
                  <InputGroup>
                    <Form.Control
                      type={form.showPass ? "text" : "password"}
                      value={form.temporaryPassword}
                      onChange={(e) => setForm((p) => ({ ...p, temporaryPassword: e.target.value }))}
                      placeholder="Min 8 chars, letter & number"
                      minLength={8}
                      required
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setForm((p) => ({ ...p, showPass: !p.showPass }))}
                    >
                      {form.showPass ? <FaEyeSlash /> : <FaEye />}
                    </Button>
                  </InputGroup>
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleGenerate}
                    >
                      <FaRandom className="me-1" /> Generate
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyPassword(form.temporaryPassword)}
                      disabled={!form.temporaryPassword}
                    >
                      <FaCopy className="me-1" /> Copy
                    </Button>
                  </div>
                  <Form.Text className="text-muted d-block mt-1" style={{ fontSize: "12px" }}>
                    At least 8 chars with a letter and digit. Must change on first login.
                  </Form.Text>
                </div>
              </div>
            </Form>
          </Modal.Body>

          <Modal.Footer className="border-top px-4 py-2 bg-light d-flex justify-content-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="fast-track-admin-form"
              variant="primary"
              size="sm"
              disabled={submitting}
            >
              {submitting ? "Creating..." : "Create Admin / HR"}
            </Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
