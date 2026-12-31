"use client";

// Small shared pieces of the Document Register screens.
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const btn = "inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded text-[13px] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
export const BTN_PRIMARY = `${btn} bg-[#4f86b9] text-white hover:bg-[#3f76a9]`;
export const BTN_PLAIN = `${btn} border border-gray-300 bg-white hover:bg-gray-50`;
export const BTN_SMALL = "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-gray-300 bg-white text-[12px] hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
export const INPUT = "w-full border border-gray-300 rounded px-2 py-1.5 text-[13px] bg-white disabled:bg-gray-100";
export const TH = "border border-[#c4d1df] bg-[#e8eef5] px-2 py-1.5 text-left font-semibold whitespace-nowrap";
export const TD = "border border-[#d5dde6] px-2 py-1 align-top";

export function Window({ title, onClose, children, className = "sm:max-w-xl" }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose?.(); }}>
      <DialogContent className={`${className} max-h-[90vh] overflow-y-auto`}>
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Field({ label, wide, children }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="block text-[12px] font-semibold text-gray-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

export function TickAll({ docs, ticked, setTicked }) {
  const on = docs.filter((d) => ticked.has(d.id)).length;
  return (
    <input
      type="checkbox"
      aria-label="Tick all"
      className="h-4 w-4 cursor-pointer"
      disabled={!docs.length}
      ref={(el) => { if (el) el.indeterminate = on > 0 && on < docs.length; }}
      checked={docs.length > 0 && on === docs.length}
      onChange={(e) => {
        const next = new Set(ticked);
        docs.forEach((d) => (e.target.checked ? next.add(d.id) : next.delete(d.id)));
        setTicked(next);
      }}
    />
  );
}

export function toggle(set, id) {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}
