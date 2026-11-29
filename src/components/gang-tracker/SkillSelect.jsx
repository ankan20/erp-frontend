"use client";

import { useState } from "react";
import { OTHER_SKILL } from "@/lib/gangMobilization";

/**
 * Skill picker: a fixed list (`choices`, from skillChoices()). Only "Others" lets you type a skill,
 * and a typed value that is not in the list shows as Others + the text.
 */
export default function SkillSelect({ value = "", onChange, choices = [], placeholder = "Select skill", className = "", allowBlank = true }) {
  const inList = !value || choices.some((c) => c.toLowerCase() === value.toLowerCase());
  const [other, setOther] = useState(!inList);
  const showOther = other || !inList;
  const base = "w-full h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent";

  return (
    <div className={`flex gap-1.5 ${className}`}>
      <select className={`${base} ${showOther ? "max-w-[45%]" : ""}`} value={showOther ? OTHER_SKILL : value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === OTHER_SKILL) { setOther(true); onChange(""); } else { setOther(false); onChange(v); }
        }}>
        {allowBlank && <option value="">{placeholder}</option>}
        {choices.map((c) => <option key={c} value={c}>{c}</option>)}
        <option value={OTHER_SKILL}>{OTHER_SKILL}…</option>
      </select>
      {showOther && (
        <input autoFocus className={base} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type the skill" />
      )}
    </div>
  );
}
