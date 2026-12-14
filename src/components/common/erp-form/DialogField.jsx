"use client";

import { useState } from "react";

// One row of a dialog form (use inside <DialogContent className="erp-dialog …">).
//   <DialogField label="Name" invalid={!form.name}>…field…</DialogField>
// • label column with "Label :" (app/erp-theme.css → .erp-dlg-row)
// • a field that is required shows "*"; pass `invalid` (true when empty/wrong)
//   or `required` alone
// • red only after you have been in the field and left it — never the moment
//   the dialog opens
export default function DialogField({ label, children, invalid, required, alignTop = false, hint }) {
  const [touched, setTouched] = useState(false);
  const req = required ?? invalid !== undefined;
  return (
    <div
      className={`erp-dlg-row ${alignTop ? "erp-dlg-row-top" : ""} ${touched && invalid ? "erp-invalid" : ""}`}
      onBlurCapture={() => setTouched(true)}
    >
      <div className="erp-label">
        <span>
          {label}
          {req && <span className="erp-req">*</span>}
        </span>
      </div>
      <div className="erp-dlg-field">
        {children}
        {hint ? <div className="erp-dlg-hint">{hint}</div> : null}
      </div>
    </div>
  );
}
