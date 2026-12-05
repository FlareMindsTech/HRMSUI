import React from "react";
import { Modal, Form } from "react-bootstrap";
import FeedbackAlert from "./FeedbackAlert";
import Button from "./Button";

/**
 * CrudModal — shared shell for the organisation CRUD (create/edit) modals.
 *
 * Rules:
 * - Width: 640px form default (.modal-ui-form), support 480 confirm (.modal-ui-confirm) or 960 wide (.modal-ui-wide)
 * - Header (title + close), body scrolls, header/footer fixed
 * - Footer with [Cancel secondary] on left of [Primary action] on the right
 * - Tokens only (no hex, no !important)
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
  const widthClass =
    width === 480
      ? "modal-ui-confirm"
      : width === 960
        ? "modal-ui-wide"
        : "modal-ui-form";

  const modalDialogClassName = [widthClass, dialogClassName].filter(Boolean).join(" ");

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      backdrop="static"
      dialogClassName={modalDialogClassName}
    >
      <Form onSubmit={onSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="d-flex align-items-center gap-2">
            {title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {resolvedError && (
            <FeedbackAlert variant="danger" message={resolvedError} className="mb-3" />
          )}
          {children}
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            loading={isSaving}
          >
            {resolvedSaveLabel}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default CrudModal;
