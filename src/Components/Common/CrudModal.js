import React from "react";
import AppModal from "./AppModal";
import FeedbackAlert from "./FeedbackAlert";

/**
 * CrudModal — shared shell for the organisation CRUD (create/edit) modals.
 *
 * Organization CRUD dialogs use the shared AppModal structure and footer.
 */
function CrudModal({
  show,
  onClose,
  onHide,
  title,
  onSubmit,
  saving = false,
  loading = false,
  saveLabel = "Save",
  submitLabel,
  modalError,
  error,
  children,
  width = 640,
  dialogClassName = "",
}) {
  const handleClose = onClose || onHide;
  const isSaving = Boolean(saving || loading);
  const resolvedSaveLabel = saveLabel && saveLabel !== "Save" ? saveLabel : (submitLabel || saveLabel || "Save");
  const resolvedError = modalError || error;
  const modalSize = width <= 520 ? "sm" : width >= 900 ? "lg" : "md";

  return (
    <AppModal
      show={show}
      onHide={handleClose}
      size={modalSize}
      backdrop="static"
      dialogClassName={dialogClassName}
      title={title}
      onSubmit={onSubmit}
      submitLabel={resolvedSaveLabel}
      loading={isSaving}
    >
      {resolvedError && (
        <FeedbackAlert variant="danger" message={resolvedError} className="mb-3" />
      )}
      {children}
    </AppModal>
  );
}

export default CrudModal;
