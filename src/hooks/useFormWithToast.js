"use client";

import { useForm } from "react-hook-form";
import { toast } from "sonner";

const DATE_KEYWORDS = /date|Date/;

// Recursively collect {field, message} from nested RHF error objects / arrays
function flattenErrors(node, path = "") {
  const out = [];
  if (!node || typeof node !== "object") return out;

  if (Array.isArray(node)) {
    node.forEach((item, i) => {
      if (item) out.push(...flattenErrors(item, `${path}[${i}]`));
    });
    return out;
  }

  if (typeof node.message === "string") {
    out.push({ field: path, message: node.message });
    return out;
  }

  for (const [key, val] of Object.entries(node)) {
    out.push(...flattenErrors(val, path ? `${path}.${key}` : key));
  }
  return out;
}

// Put the cursor in the first field with an error (first on the screen), so it
// can be fixed straight from the keyboard. Covers registered inputs (by name),
// PM fields / searchable selects (aria-invalid) and cells styled by
// getInputClass() ("has-error"). Waits for a confirmation pop-up to close first,
// because it gives the focus back to its button when it closes.
const FIELD = "input:not([type=hidden]), select, textarea, [role='combobox'], .expandable-field";

function focusFirstError(errors) {
  const names = flattenErrors(errors).map((e) => e.field.replace(/\[(\d+)\]/g, ".$1"));
  let tries = 0;
  let settled = false;
  const run = () => {
    // a pop-up (also one still playing its closing animation) gives the focus back
    // to its button when it unmounts — wait until it is gone
    if (document.querySelector('[role="dialog"], [role="alertdialog"]') && tries++ < 40) {
      setTimeout(run, 50);
      return;
    }
    const found = [];
    names.forEach((n) => document.querySelectorAll(`[name="${CSS.escape(n)}"]`).forEach((el) => found.push(el)));
    document.querySelectorAll('[aria-invalid="true"], .has-error').forEach((el) => found.push(el));
    const fields = found
      .map((el) => (el.matches(FIELD) ? el : el.querySelector(FIELD)))
      .filter((el) => el && !el.disabled && el.getClientRects().length);
    fields.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const target = fields[0];
    if (!target) return;
    if (tries && !settled) {
      // one more tick after the pop-up unmounted, past its focus return
      settled = true;
      setTimeout(run, 30);
      return;
    }
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "center", inline: "nearest" });
  };
  // after React has painted the error styles and the pop-up has started closing
  setTimeout(run, 60);
}

export function useFormWithToast(options) {
  const form = useForm(options);

  const handleSubmit = (onValid, onInvalid) =>
    form.handleSubmit(onValid, (errors) => {
      const dateErrors    = [];
      const specificErrors = [];
      const missingFields  = [];

      for (const { field, message } of flattenErrors(errors)) {
        if (DATE_KEYWORDS.test(field)) {
          dateErrors.push(message);
        } else if (!message || message === "Required") {
          missingFields.push(field);
        } else {
          specificErrors.push(message);
        }
      }

      dateErrors.forEach((msg)    => toast.error(msg, { duration: 5000 }));
      specificErrors.forEach((msg) => toast.error(msg, { duration: 5000 }));
      if (missingFields.length) {
        toast.error(`Please fill required fields: ${missingFields.join(", ")}`);
      }

      onInvalid?.(errors);
      focusFirstError(errors);
    });

  return { ...form, handleSubmit };
}
