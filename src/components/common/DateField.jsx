"use client";

// DateField — the date box of every entry form: a normal date input plus a
// "Today" button (same look as the Project Management PMDateInput), so dates
// work the same in every module.
//
//   <DateField {...register("grnDate")} disabled={disabled} className={getInputClass(err, disabled)} />
//
// • works with register() spread, Controller and plain value / onChange
// • Today uses the LOCAL date (not UTC — no "yesterday" before 5:30 AM in India)
//   and respects min / max
// • view mode (disabled): no button, the box reads like the other fields
// • width classes given in className (w-…, max-w-…, min-w-…) size the whole
//   field incl. the button, so layouts do not change
// • keys: T = today, + / − = next / previous day, F4 / Alt+↓ = calendar (FormKeyboard)

import { forwardRef, useCallback, useRef } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const pad = (n) => String(n).padStart(2, "0");
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const WIDTH = /^(?:[a-z0-9]+:)*(?:w|min-w|max-w|flex|basis|shrink|grow)(?:-|$)/;

const DateField = forwardRef(function DateField(
  { className = "", disabled = false, todayLabel = "Today", showToday = true, ...props },
  ref,
) {
  const inner = useRef(null);
  const setRefs = useCallback(
    (el) => {
      inner.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  // width classes belong to the whole field (box + button)
  const tokens = String(className).split(/\s+/).filter(Boolean);
  const outer = tokens.filter((t) => WIDTH.test(t)).join(" ");
  const own = tokens.filter((t) => !WIDTH.test(t)).join(" ");

  const today = () => {
    const el = inner.current;
    if (!el) return;
    let v = localToday();
    if (el.min && v < el.min) v = el.min;
    if (el.max && v > el.max) v = el.max;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (setter) setter.call(el, v);
    else el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.focus();
  };

  return (
    // never narrower than a readable date (+ the Today button): a small slot
    // cannot squash "dd/mm/yyyy" into the calendar icon
    <div
      className={cn("flex items-center gap-1.5", outer)}
      style={{ minWidth: showToday && !disabled && !props.readOnly ? 214 : 140 }}
    >
      <Input ref={setRefs} type="date" disabled={disabled} className={cn(own, "flex-1 min-w-[140px]")} {...props} />
      {showToday && !disabled && !props.readOnly && (
        <button
          type="button"
          tabIndex={-1}
          onClick={today}
          title="Today (T)"
          className="h-[30px] shrink-0 whitespace-nowrap rounded-[2px] border border-[#93b5cc] bg-[#dce9f3] px-2.5 text-[11px] font-medium text-[#1c3a5e] transition-colors hover:bg-[#c6daea]"
        >
          {todayLabel}
        </button>
      )}
    </div>
  );
});

export default DateField;
