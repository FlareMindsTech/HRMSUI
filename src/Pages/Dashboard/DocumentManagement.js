import React, { useState, useEffect, useCallback } from "react";
import Button from "../../Components/Common/Button";
import { Container, Row, Col } from "react-bootstrap";
import { AppModal as Modal } from "../../Components/Common/AppModal";
import { FaExclamationTriangle, FaTrash, FaPlus, FaCheckCircle } from "react-icons/fa";
import { useSelector, useDispatch } from 'react-redux';
import { selectAuthUser, selectIsSystemAdmin, selectAuthRole } from '../../redux/slices/authSlice';
import { fetchDirectory, selectAllEmployees } from '../../redux/slices/directorySlice';
import {
  getDocumentByUserId,
  createDocumentApi,
  updateDocumentApi,
  deleteDocumentApi,
  uploadDocumentFile,
} from "../../Api/Document/documentApi";

// Modular Components
import DocumentHeader from "../../Components/Document/DocumentHeader";
import DocumentSummary from "../../Components/Document/DocumentSummary";
import BankDetailsCard from "../../Components/Document/BankDetailsCard";
import IdentityDetailsCard from "../../Components/Document/IdentityDetailsCard";
import StatutoryDetailsCard from "../../Components/Document/StatutoryDetailsCard";
import EmployeeAttachments from "../../Components/Document/EmployeeAttachments";
import FeedbackAlert from "../../Components/Common/FeedbackAlert";
import LoadingSpinner from "../../Components/Common/LoadingSpinner";
import UploadDocumentModal from "../../Components/Document/UploadDocumentModal";
import DocumentVerificationModal from "../../Components/Document/DocumentVerificationModal";

const EMPTY_DOCUMENT = {
  bankName: "",
  branchName: "",
  accountNo: "",
  ifsc: "",
  aadhaarNo: "",
  panNo: "",
  passportNo: "",
  uanNo: "",
  pfNo: "",
  esiNo: "",
  piiMasked: false,
  attachments: [],
};

const DocumentManagement = () => {
  const currentUser = useSelector(selectAuthUser);
  const isSystemAdmin = useSelector(selectIsSystemAdmin);
  const role = useSelector(selectAuthRole);
  const isHrOrAdmin = isSystemAdmin || role === "HR" || role === "ADMIN" || role === "HR_MANAGER";

  // Employees & Selection
  // The employee picker roster comes from the shared directory slice;
  // selection and document states stay local.
  const dispatch = useDispatch();
  const employees = useSelector(selectAllEmployees);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedEmployeeName, setSelectedEmployeeName] = useState("");

  // Document State
  const [docData, setDocData] = useState(EMPTY_DOCUMENT);
  const [hasRecord, setHasRecord] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [identityErrors, setIdentityErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState("");

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [selectedAttachment, setSelectedAttachment] = useState(null);
  const [selectedAttachmentIndex, setSelectedAttachmentIndex] = useState(-1);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // 1. Load Employee Directory (shared slice; default selection below
  // reacts to the roster arriving so a cached directory still selects).
  const loadEmployees = useCallback(async () => {
    try {
      await dispatch(fetchDirectory()).catch(() => null);
    } catch (e) {
      console.warn("loadEmployees notice:", e.message);
    }
  }, [dispatch]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  // Default selection: first visit (or empty roster + current user fallbacks).
  // Guarded by `selectedUserId` so later directory refreshes never clobber a
  // manual selection.
  useEffect(() => {
    if (selectedUserId) return;
    if (Array.isArray(employees) && employees.length > 0) {
      const defaultId = currentUser?._id || currentUser?.id || employees[0]._id || employees[0].id;
      setSelectedUserId(defaultId);
    } else if (currentUser?._id || currentUser?.id) {
      setSelectedUserId(currentUser._id || currentUser.id);
    }
  }, [employees, currentUser, selectedUserId]);

  // Update selected employee name
  useEffect(() => {
    if (selectedUserId && employees.length > 0) {
      const emp = employees.find((e) => (e._id || e.id) === selectedUserId);
      if (emp) {
        setSelectedEmployeeName(`${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.email);
      }
    } else if (currentUser) {
      setSelectedEmployeeName(`${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() || currentUser.email);
    }
  }, [selectedUserId, employees, currentUser]);

  // 2. Fetch Document by Selected User ID
  const loadDocumentData = useCallback(async (userId) => {
    if (!userId) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await getDocumentByUserId(userId);
      if (res && (res._id || res.id || res.accountNo || res.aadhaarNo || res.panNo)) {
        setDocData({
          bankName: res.bankName || "",
          branchName: res.branchName || "",
          accountNo: res.accountNo || "",
          ifsc: res.ifsc || "",
          aadhaarNo: res.aadhaarNo || "",
          panNo: res.panNo || "",
          passportNo: res.passportNo || "",
          uanNo: res.uanNo || "",
          pfNo: res.pfNo || "",
          esiNo: res.esiNo || "",
          piiMasked: Boolean(res.piiMasked),
          attachments: Array.isArray(res.attachments) ? res.attachments : [],
        });
        setHasRecord(true);
        setIsEditMode(false);
      } else {
        setDocData(EMPTY_DOCUMENT);
        setHasRecord(false);
        setIsEditMode(true);
      }
    } catch (err) {
      if (err.status === 404 || err.message?.toLowerCase().includes("not found")) {
        setDocData(EMPTY_DOCUMENT);
        setHasRecord(false);
        setIsEditMode(true);
      } else {
        setErrorMsg(err.message || "Failed to load employee document record.");
        setHasRecord(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedUserId) {
      loadDocumentData(selectedUserId);
    }
  }, [selectedUserId, loadDocumentData]);

  // Field change handler
  const handleFieldChange = (field, value) => {
    setDocData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // 3. Save / Update Full Document Record
  const handleSaveDocument = async () => {
    if (!selectedUserId) {
      setErrorMsg("User ID is required to save document information.");
      return;
    }
    if (docData?.piiMasked) {
      setErrorMsg("Hidden: you don't have permission to view or edit bank and identity PII fields.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const payload = {
        userId: selectedUserId,
        bankName: docData.bankName?.trim() || undefined,
        branchName: docData.branchName?.trim() || undefined,
        accountNo: String(docData.accountNo || "").trim(),
        ifsc: String(docData.ifsc || "").trim().toUpperCase(),
        aadhaarNo: String(docData.aadhaarNo || "").trim(),
        panNo: String(docData.panNo || "").trim().toUpperCase(),
        passportNo: docData.passportNo?.trim() ? docData.passportNo.trim().toUpperCase() : undefined,
        uanNo: docData.uanNo?.trim() ? docData.uanNo.trim() : undefined,
        pfNo: docData.pfNo?.trim() ? docData.pfNo.trim() : undefined,
        esiNo: docData.esiNo?.trim() ? docData.esiNo.trim() : undefined,
        attachments: docData.attachments || [],
      };

      if (!hasRecord) {
        // Create new record via POST /api/document/create
        await createDocumentApi(payload);
        setSuccessMsg("Document & Bank record created successfully!");
      } else {
        // Update existing record via PUT /api/document/update/:userId
        await updateDocumentApi(selectedUserId, payload);
        setSuccessMsg("Document & Bank record updated successfully!");
      }

      await loadDocumentData(selectedUserId);
    } catch (err) {
      if (err?.code === "DUPLICATE_IDENTITY" && err.field) {
        const fieldMap = { panNo: "panNo", aadhaarNo: "aadhaarNo", accountNumber: "accountNo" };
        const field = fieldMap[err.field] || err.field;
        setIdentityErrors((prev) => ({ ...prev, [field]: err.message }));
      }
      setErrorMsg(err.message || "Failed to save document information.");
    } finally {
      setSaving(false);
    }
  };

  // 4. Delete Record Handler
  const handleDeleteDocument = async () => {
    if (!selectedUserId) return;
    setSaving(true);
    setErrorMsg("");
    try {
      await deleteDocumentApi(selectedUserId);
      setSuccessMsg("Document record deleted successfully.");
      setShowDeleteModal(false);
      await loadDocumentData(selectedUserId);
    } catch (err) {
      setErrorMsg(err.message || "Failed to delete document record.");
    } finally {
      setSaving(false);
    }
  };

    // 5. Attachment Upload Handler (uploads file to Cloudinary backend)
    const handleUploadAttachment = async (newAttachment) => {
      setShowUploadModal(false);
      setSaving(true);
      setErrorMsg("");

      try {
        let finalAttachment = { ...newAttachment };

        if (newAttachment.file) {
          const uploadRes = await uploadDocumentFile({
            file: newAttachment.file,
            entityId: selectedUserId,
            documentType: newAttachment.category || "OTHER",
            category: newAttachment.category || "GENERAL",
            title: newAttachment.title,
          });
          if (uploadRes?.fileUrl) {
            finalAttachment.fileUrl = uploadRes.fileUrl;
            finalAttachment.storageKey = uploadRes.storageKey || uploadRes.publicId;
          }
        }

        const updatedAttachments = [...(docData.attachments || []), finalAttachment];
        setDocData((prev) => ({
          ...prev,
          attachments: updatedAttachments,
        }));

        if (hasRecord) {
          await updateDocumentApi(selectedUserId, { attachments: updatedAttachments });
          setSuccessMsg(`Document "${newAttachment.title}" uploaded to Cloudinary and saved.`);
          await loadDocumentData(selectedUserId);
        } else {
          setSuccessMsg(`Document "${newAttachment.title}" uploaded to Cloudinary. Click save to persist.`);
        }
      } catch (e) {
        setErrorMsg(e.message || "Failed to upload document.");
      } finally {
        setSaving(false);
      }
    };

  // 6. Attachment Verification Handler
  const handleSaveVerification = async (verifiedAttachment) => {
    if (selectedAttachmentIndex === -1) return;
    const updatedAttachments = [...(docData.attachments || [])];
    updatedAttachments[selectedAttachmentIndex] = {
      ...verifiedAttachment,
      verifiedBy: currentUser?._id || currentUser?.id || null,
    };

    setDocData((prev) => ({
      ...prev,
      attachments: updatedAttachments,
    }));
    setShowVerifyModal(false);

    if (hasRecord) {
      try {
        setSaving(true);
        await updateDocumentApi(selectedUserId, { attachments: updatedAttachments });
        setSuccessMsg(`Verification status updated for "${verifiedAttachment.title}".`);
        await loadDocumentData(selectedUserId);
      } catch (e) {
        setErrorMsg(e.message || "Failed to save verification status.");
      } finally {
        setSaving(false);
      }
    }
  };

  // 7. Delete Attachment Handler
  const handleDeleteAttachment = async (index) => {
    const updatedAttachments = (docData.attachments || []).filter((_, idx) => idx !== index);
    setDocData((prev) => ({
      ...prev,
      attachments: updatedAttachments,
    }));

    if (hasRecord) {
      try {
        setSaving(true);
        await updateDocumentApi(selectedUserId, { attachments: updatedAttachments });
        setSuccessMsg("Document attachment removed.");
        await loadDocumentData(selectedUserId);
      } catch (e) {
        setErrorMsg(e.message || "Failed to remove attachment.");
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="py-4 px-3 px-md-4 bg-light min-vh-100">
      <Container fluid="xl">
        {/* Header */}
        <DocumentHeader
          employees={employees}
          selectedUserId={selectedUserId}
          onSelectUser={(id) => setSelectedUserId(id)}
          isHrOrAdmin={isHrOrAdmin}
          loading={loading}
          hasRecord={hasRecord}
          isEditMode={isEditMode}
          setIsEditMode={setIsEditMode}
          onRefresh={() => loadDocumentData(selectedUserId)}
          onCreateNew={() => {
            setDocData(EMPTY_DOCUMENT);
            setHasRecord(false);
            setIsEditMode(true);
          }}
          onDeleteRecord={() => setShowDeleteModal(true)}
          selectedEmployeeName={selectedEmployeeName}
        />

        {/* Global Notifications */}
        {errorMsg && (
          <FeedbackAlert
            variant="danger"
            dismissible
            onClose={() => setErrorMsg("")}
            className="rounded-4 border-0 shadow-sm d-flex align-items-center gap-2 mb-4"
            message={<><FaExclamationTriangle className="text-danger flex-shrink-0" /><div className="small fw-semibold">{errorMsg}</div></>}
          />
        )}

        {successMsg && (
          <FeedbackAlert
            variant="success"
            dismissible
            onClose={() => setSuccessMsg("")}
            className="rounded-4 border-0 shadow-sm d-flex align-items-center gap-2 mb-4"
            message={<><FaCheckCircle className="text-success flex-shrink-0" /><div className="small fw-semibold">{successMsg}</div></>}
          />
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div className="text-center py-5">
            <LoadingSpinner color="success" className="mb-2" />
            <div className="text-muted small fw-semibold">Loading employee documents & details...</div>
          </div>
        ) : (
          <div>
            {(() => {
              const selectedEmp = employees.find((e) => (e._id || e.id) === selectedUserId);
              const isUnpaid = Boolean(
                selectedEmp?.isUnpaid ||
                selectedEmp?.compensationType === "UNPAID" ||
                selectedEmp?.salary === "UNPAID" ||
                docData?.isUnpaid
              );

              return (
                <>
                  {/* Overview Summary */}
                  <DocumentSummary docData={docData} isUnpaid={isUnpaid} piiMasked={Boolean(docData?.piiMasked)} />

                  {/* If no record and not edit mode */}
                  {!hasRecord && !isEditMode ? (
                    <div className="p-5 text-center bg-white rounded-4 shadow-sm my-4 border">
                      <h5 className="fw-bold text-dark mb-1">No Document Record Found</h5>
                      <p className="text-muted small mb-3">
                        No banking, identity, or statutory information is recorded for{" "}
                        <strong>{selectedEmployeeName || "this employee"}</strong>.
                      </p>
                      <Button
                        variant="success"
                        className="rounded-pill px-4 extra-small shadow-xs text-white"
                        onClick={() => setIsEditMode(true)}
                      >
                        <FaPlus className="me-1" /> Add Document Information
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Row className="g-4">
                        {/* Left Column: Bank & Statutory */}
                        <Col lg={6} xs={12}>
                          <BankDetailsCard
                            data={docData}
                            isEditMode={isEditMode}
                            isUnpaid={isUnpaid}
                            piiMasked={Boolean(docData?.piiMasked)}
                            onChange={handleFieldChange}
                            onSave={handleSaveDocument}
                            saving={saving}
                            errors={identityErrors}
                          />

                          <StatutoryDetailsCard
                            data={docData}
                            isEditMode={isEditMode}
                            piiMasked={Boolean(docData?.piiMasked)}
                            onChange={handleFieldChange}
                      onSave={handleSaveDocument}
                      saving={saving}
                      errors={identityErrors}
                    />
                  </Col>

                  {/* Right Column: Identity & Attachments */}
                  <Col lg={6} xs={12}>
                    <IdentityDetailsCard
                      data={docData}
                      isEditMode={isEditMode}
                      piiMasked={Boolean(docData?.piiMasked)}
                      onChange={handleFieldChange}
                      onSave={handleSaveDocument}
                      saving={saving}
                      errors={identityErrors}
                    />

                    <EmployeeAttachments
                      attachments={docData?.attachments || []}
                      isHrOrAdmin={isHrOrAdmin}
                      onOpenUpload={() => setShowUploadModal(true)}
                      onOpenVerify={(att, idx) => {
                        setSelectedAttachment(att);
                        setSelectedAttachmentIndex(idx);
                        setShowVerifyModal(true);
                      }}
                      onDeleteAttachment={handleDeleteAttachment}
                    />
                  </Col>
                </Row>
              </div>
            )}
          </>
        );
      })()}
    </div>
  )}

        {/* Upload Document Modal */}
        <UploadDocumentModal
          show={showUploadModal}
          onHide={() => setShowUploadModal(false)}
          onUpload={handleUploadAttachment}
          uploading={saving}
        />

        {/* Verification Modal for HR/Admin */}
        <DocumentVerificationModal
          show={showVerifyModal}
          onHide={() => {
            setShowVerifyModal(false);
            setSelectedAttachment(null);
            setSelectedAttachmentIndex(-1);
          }}
          attachment={selectedAttachment}
          onSaveVerification={handleSaveVerification}
          saving={saving}
        />

        {/* Delete Confirmation Modal */}
        <Modal show={showDeleteModal} onHide={() => setShowDeleteModal(false)} centered className="rounded-4">
          <Modal.Header closeButton className="border-bottom py-3 px-4">
            <Modal.Title className="h6 fw-bold text-danger mb-0 d-flex align-items-center gap-2">
              <FaTrash /> Delete Document Record
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="p-4">
            <p className="text-dark small mb-2">
              Are you sure you want to delete all document and banking information for{" "}
              <strong>{selectedEmployeeName}</strong>?
            </p>
            <p className="text-danger extra-small mb-0">
              This action cannot be undone. Bank, Identity, Statutory details, and all {docData.attachments?.length || 0} attached documents will be permanently removed.
            </p>
          </Modal.Body>
          <Modal.Footer className="border-top py-2.5 px-4 d-flex justify-content-end gap-2">
            <Button variant="outline-secondary" size="sm" className="rounded-pill px-3 extra-small" onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" className="rounded-pill px-4 extra-small" onClick={handleDeleteDocument} disabled={saving}>
              {saving ? "Deleting..." : "Confirm Delete"}
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
};

export default DocumentManagement;

