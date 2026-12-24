"use client";

import { FilePlus2, Home, Pencil, Printer, Trash2 } from "lucide-react";

const MENU = [
  ["Resources Management", "bg-[var(--menu-0-on,#5f8f3a)] text-[var(--menu-0-on-ink,inherit)]", 10],
  ["Procurement", "bg-[var(--menu-1,#4f86b9)]", 22],
  ["Indent", "bg-[var(--menu-on,var(--color-yellow-400))] text-[var(--menu-on-ink,inherit)]", 34],
  ["Order", "bg-[var(--menu-2,#a9bdd1)]", 34],
  ["Project Management", "bg-[var(--menu-0,#9fbc83)]", 10],
  ["Logistics", "bg-[var(--menu-0,#9fbc83)]", 10],
];
const ROWS = ["Cement, OPC 53", "River sand", "TMT bar 12 mm", "Bricks, first class", "Binding wire", "Shuttering ply", "Wash basin pipe", "Cover blocks", "Curing compound", "GI wire", "Safety net", "Tile adhesive"];
const plain = "inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#8ea3bf] bg-white px-3 text-[13px] text-[#1f3864]";
const icon = "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] bg-white text-[#144664]";

/** A small made-up screen, to see at once what a day does to the menu, buttons, forms and lists. Nothing in it works. */
export default function ThemeSample() {
  return (
    <section>
      <h2 className="text-[15px] font-bold text-[#1c3a5e]">On the pages</h2>
      <p className="mb-2 text-[13px] text-gray-600">Menu, buttons, a form and a list, as they look right now. Scroll inside it: the drawings move with the page. The buttons do nothing.</p>
      <div className="flex h-[340px] max-w-[980px] overflow-hidden border border-[#8ea3bf]">
        <div data-keep-colors="sample" className="hidden w-[190px] shrink-0 bg-[var(--menu-rail,#dcdcdc)] text-[var(--menu-ink,inherit)] sm:block" aria-hidden>
          {MENU.map(([name, look, indent]) => <div key={name} style={{ paddingLeft: indent }} className={`border-b-2 border-[var(--menu-line,var(--border))] py-1.5 text-[13px] font-medium ${look}`}>{name}</div>)}
        </div>
        <div data-frost-keep data-frost-page="scroll corners" tabIndex={0} role="region" aria-label="Example page" className="min-w-0 flex-1 overflow-y-auto bg-[#f5f5f5] p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {[["Home", Home], ["Edit", Pencil], ["Print", Printer]].map(([label, Icon]) => <button key={label} type="button" title={label} aria-label={label} className={icon}><Icon size={16} /></button>)}
            <button type="button" className={plain}><FilePlus2 size={14} /> New indent</button>
          </div>
          <div className="mt-4 max-w-[420px] border border-[#b7c6da] bg-white p-3">
            {[["Priority", "High"], ["Indent placed by", "Site office"]].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[130px_1fr] items-center py-1 text-[13px]"><span>{k}</span><span className="border border-[#8fa8c9] bg-[#f3f8fd] px-2 py-1">{v}</span></div>
            ))}
            <div className="mt-3 flex flex-wrap gap-2.5">
              <button type="button" className="h-8 cursor-pointer bg-[#1f3864] px-4 text-[13px] font-medium text-white">Submit</button>
              <button type="button" className={plain}>Save draft</button>
              <button type="button" className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-[#c0392b] px-3 text-[13px] text-white"><Trash2 size={14} /> Delete</button>
            </div>
          </div>
          <div className="mt-10 border border-[#9e9e9e]">
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-[#144664] text-left text-white"><tr>{["Sl. no", "Item", "Quantity"].map((h) => <th key={h} className="border border-[#9e9e9e] px-2 py-1.5 font-semibold">{h}</th>)}</tr></thead>
              <tbody>{ROWS.map((name, i) => <tr key={name} className={i % 2 ? "bg-[#eef4fa]" : "bg-white"}>{[i + 1, name, `${(i + 2) * 5}.000`].map((v, k) => <td key={k} className="border border-[#c4d1df] px-2 py-1.5">{v}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="h-40" />
        </div>
      </div>
    </section>
  );
}
