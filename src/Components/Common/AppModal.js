import React from "react";
import BootstrapModal from "react-bootstrap/Modal";
import "./AppModal.css";

const resolveSize = (size) => {
  if (size === "sm") return "sm";
  if (size === "lg" || size === "xl") return "lg";
  return "md";
};

const AppModal = React.forwardRef(function AppModal(
  {
    show,
    onClose,
    onHide,
    title,
    subtitle,
    icon,
    size = "md",
    formId,
    onSubmit,
    submitLabel,
    cancelLabel = "Cancel",
    submitDisabled = false,
    loading = false,
    footer,
    children,
    centered = true,
    dialogClassName = "",
    contentClassName = "",
    ...modalProps
  },
  ref
) {
  const handleClose = onClose || onHide;
  const resolvedSize = resolveSize(size);
  const resolvedDialogClassName = [
    dialogClassName,
    "fm-modal-dialog",
    `fm-modal-${resolvedSize}`,
  ]
    .filter(Boolean)
    .join(" ");
  const resolvedContentClassName = ["fm-modal-content", contentClassName]
    .filter(Boolean)
    .join(" ");
  const hasStandardLayout =
    title !== undefined ||
    subtitle !== undefined ||
    icon !== undefined ||
    formId !== undefined ||
    onSubmit !== undefined ||
    submitLabel !== undefined ||
    footer !== undefined;

  const inlineCloseButton = handleClose ? (
    <button
      type="button"
      className="fm-modal-close fm-modal-close-inline"
      aria-label="Close"
      onClick={handleClose}
    >
      <span aria-hidden="true">×</span>
    </button>
  ) : null;

  const fallbackCloseButton = handleClose ? (
    <button
      type="button"
      className="fm-modal-close"
      aria-label="Close"
      onClick={handleClose}
    >
      <span aria-hidden="true">×</span>
    </button>
  ) : null;

  const modalShellProps = {
    ...modalProps,
    ref,
    show,
    onHide: handleClose,
    centered,
    scrollable: false,
    dialogClassName: resolvedDialogClassName,
    contentClassName: resolvedContentClassName,
  };

  if (!hasStandardLayout) {
    let headerHasInlineClose = false;
    const injectCloseIntoHeader = (nodes, depth = 0) => {
      if (!inlineCloseButton || depth > 2) return nodes;
      return React.Children.map(nodes, (child) => {
        if (!React.isValidElement(child)) return child;
        if (child.type === BootstrapModal.Header || child.type === AppModal.Header) {
          headerHasInlineClose = true;
          const nextProps = { ...child.props };
          if ("closeButton" in nextProps) {
            nextProps.closeButton = false;
          }
          return React.cloneElement(
            child,
            nextProps,
            child.props.children,
            React.cloneElement(inlineCloseButton, { key: "fm-inline-close" })
          );
        }
        if (child.props?.children) {
          const updatedNested = injectCloseIntoHeader(child.props.children, depth + 1);
          if (updatedNested !== child.props.children) {
            return React.cloneElement(child, undefined, updatedNested);
          }
        }
        return child;
      });
    };

    const normalizedChildren = injectCloseIntoHeader(children);

    return (
      <BootstrapModal {...modalShellProps}>
        {normalizedChildren}
        {!headerHasInlineClose ? fallbackCloseButton : null}
      </BootstrapModal>
    );
  }

  const header = (
    <BootstrapModal.Header className="fm-modal-header">
      <div className="fm-modal-header-main">
        {icon && <div className="fm-modal-icon">{icon}</div>}
        <div className="fm-modal-heading">
          {title !== undefined && <div className="fm-modal-title">{title}</div>}
          {subtitle !== undefined && (
            <div className="fm-modal-subtitle">{subtitle}</div>
          )}
        </div>
      </div>
      {inlineCloseButton}
    </BootstrapModal.Header>
  );

  const bodyContent = formId !== undefined ? (
    <form id={formId} onSubmit={onSubmit} className="fm-modal-body-form">
      {children}
    </form>
  ) : (
    children
  );
  const body = (
    <BootstrapModal.Body className="fm-modal-body">
      {bodyContent}
    </BootstrapModal.Body>
  );

  const resolvedFooter =
    footer !== undefined
      ? footer
      : submitLabel !== undefined && (
          <>
            <button
              type="button"
              className="fm-modal-btn-cancel"
              onClick={handleClose}
              disabled={loading}
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              className="fm-modal-btn-submit"
              form={formId}
              disabled={submitDisabled || loading}
            >
              {loading ? "Saving..." : submitLabel}
            </button>
          </>
        );
  const modalFooter =
    resolvedFooter !== null && resolvedFooter !== undefined ? (
      <BootstrapModal.Footer className="fm-modal-footer">
        {resolvedFooter}
      </BootstrapModal.Footer>
    ) : null;

  if (
    (onSubmit !== undefined || submitLabel !== undefined) &&
    formId === undefined
  ) {
    return (
      <BootstrapModal {...modalShellProps}>
        <form onSubmit={onSubmit} className="fm-modal-form">
          {header}
          {body}
          {modalFooter}
        </form>
      </BootstrapModal>
    );
  }

  return (
    <BootstrapModal {...modalShellProps}>
      {header}
      {body}
      {modalFooter}
    </BootstrapModal>
  );
});

AppModal.Header = BootstrapModal.Header;
AppModal.Title = BootstrapModal.Title;
AppModal.Body = BootstrapModal.Body;
AppModal.Footer = BootstrapModal.Footer;

export { AppModal };
export default AppModal;
