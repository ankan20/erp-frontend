"use client";

import { Paperclip, Eye } from "lucide-react";

// Form layout with a Documents side panel (app/erp-theme.css → .erp-form-host).
//   <FormWithDocuments documents={<DocumentsPanel>…</DocumentsPanel>} actions={<SaveButton …/>}>
//     …field panels…
//   </FormWithDocuments>
// • wide content area (≥ 1180 px): fields 860 px | Documents 300 px beside them,
//   the Documents panel stays in view while the fields scroll
// • narrower: Documents under the field panels, then the actions
export default function FormWithDocuments({ children, documents, actions, footer }) {
  return (
    <div className="erp-form-host p-3">
      <div className="erp-form-split">
        <div className="erp-form-main">{children}</div>
        {documents ? <aside className="erp-form-side">{documents}</aside> : null}
        {actions ? <div className="erp-form-actions">{actions}</div> : null}
        {footer ? <div className="erp-form-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

// The Documents panel: PM panel with a title and one row per document.
export function DocumentsPanel({ title = "Documents", children, note }) {
  return (
    <div className="erp-panel erp-docs">
      <span className="erp-panel-title">{title}</span>
      <div className="erp-docs-list">{children}</div>
      {note ? <p className="erp-docs-note">{note}</p> : null}
    </div>
  );
}

// One document: name | file state | attach button.
//   fileName = a file chosen now (not uploaded yet); fileUrl = the saved file
export function DocumentRow({ label, required = false, fileName, fileUrl, onPick, canPick = true, disabled = false, children }) {
  const state = fileName ? (
    <span className="erp-doc-file" title={fileName}>{fileName}</span>
  ) : fileUrl ? (
    <button type="button" className="erp-doc-view" onClick={() => window.open(fileUrl, "_blank", "noopener")}>
      <Eye size={12} /> View
    </button>
  ) : (
    <span className="erp-doc-empty">Not attached</span>
  );
  return (
    <div className={`erp-doc-row ${fileName || fileUrl ? "is-set" : ""}`}>
      <span className="erp-doc-name">
        {label}
        {required && <span className="erp-req">*</span>}
      </span>
      <div className="erp-doc-state">{state}</div>
      {canPick && onPick ? (
        <button
          type="button"
          className="erp-doc-pick"
          onClick={onPick}
          disabled={disabled}
          aria-label={`Attach ${label}`}
          title={`Attach ${label}`}
        >
          <Paperclip size={13} />
        </button>
      ) : null}
      {children}
    </div>
  );
}
