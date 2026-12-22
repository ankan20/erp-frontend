"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, GridTable, Section } from "@/components/hr/common/HrKit";
import { misTaskApi, TASKS_CHANGED, fmtDate } from "@/lib/misTasks";

/** My repeating tasks: rule, next date, edit, stop / start again. Nothing is shown until there is one. */
export default function RepeatingTasks({ onEdit }) {
  const [rows, setRows] = useState([]);
  const [ended, setEnded] = useState(false);
  const load = useCallback(() => { misTaskApi.series().then((r) => setRows(r?.data || [])).catch(() => {}); }, []);
  useEffect(() => {
    load();
    window.addEventListener(TASKS_CHANGED, load);
    return () => window.removeEventListener(TASKS_CHANGED, load);
  }, [load]);
  if (!rows.length) return null;

  const toggle = async (s) => {
    if (s.isActive && !window.confirm(`Stop repeating "${s.title}"?\n\nTasks already created stay.`)) return;
    try {
      const r = await misTaskApi.updateSeries(s.id, { isActive: !s.isActive });
      toast.success(r?.message || "Saved");
    } catch (e) { toast.error(e?.message || "Could not save"); }
  };
  const shown = rows.filter((s) => ended || s.isActive);
  const stopped = rows.filter((s) => !s.isActive).length;
  return (
    <Section title="Repeating tasks" bodyClass="" right={stopped > 0 && (
      <button type="button" className="text-[12px] text-blue-700 hover:underline" onClick={() => setEnded(!ended)}>{ended ? "Hide" : "Show"} stopped ({stopped})</button>
    )}>
      <GridTable empty="No repeating task is running" rows={shown.map((s) => ({ ...s, _rowClass: s.isActive ? "" : "text-gray-500" }))} columns={[
        { key: "title", header: "Task" },
        { key: "projectCode", header: "Site Code", render: (s) => s.projectCode || "Company" },
        { key: "text", header: "Repeats" },
        { key: "time", header: "Time", render: (s) => [s.startTime, s.dueTime].filter(Boolean).join(" to ") || "-" },
        { key: "nextDate", header: "Next", render: (s) => (s.isActive ? fmtDate(s.nextDate) : "Stopped") },
        { key: "made", header: "Created", align: "right" },
        { key: "act", header: "", width: 140, render: (s) => (
          <span className="flex gap-1">
            <Btn size="sm" kind="plain" onClick={() => onEdit(s)}>Change</Btn>
            <Btn size="sm" kind="plain" onClick={() => toggle(s)}>{s.isActive ? "Stop" : "Restart"}</Btn>
          </span>) },
      ]} />
    </Section>
  );
}
