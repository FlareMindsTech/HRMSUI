import React from "react";
import AppModal from "./AppModal";
import Button from "./Button";

/**
 * ConfirmModal — shared delete/cancel confirmation dialog.
 *
 * Confirmation dialogs use the shared compact AppModal layout.
 */
function ConfirmModal({
  show,
  title,
  message,
  onConfirm,
  onClose,
  confirmLabel = "Yes, Delete",
  cancelLabel = "Cancel",
  confirmVariant = "danger-filled",
  cancelVariant = "secondary",
  loading = false,
  centered = true,
  backdrop = "static",
  keyboard = true,
  dialogClassName = "",
  titleClassName = "text-danger d-flex align-items-center gap-2",
}) {
  // Normalise confirmVariant: if caller passes "danger", use "danger-filled" for delete confirm dialog
  const resolvedConfirmVariant = confirmVariant === "danger" ? "danger-filled" : confirmVariant;

  return (
    <AppModal
      show={show}
      onHide={onClose}
      size="sm"
      centered={centered}
      backdrop={backdrop}
      keyboard={keyboard}
      dialogClassName={dialogClassName}
      title={<span className={titleClassName}>{title}</span>}
      footer={
        <>
          <Button
            variant={cancelVariant}
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={resolvedConfirmVariant}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message}
    </AppModal>
  );
}

export default ConfirmModal;
