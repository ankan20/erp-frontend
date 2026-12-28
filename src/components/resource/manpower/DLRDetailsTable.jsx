"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileUp, Loader2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useColumnResize } from "@/hooks/useColumnResize";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

// ── Helpers ──────────────────────────────────────────────────────────────────

function calcWorkingHour(startTime, finishTime, lunchHour) {
  if (!startTime || !finishTime) return 0;
  const [sh, sm] = startTime.split(":").map(Number);
  const [fh, fm] = finishTime.split(":").map(Number);
  const diffMin  = fh * 60 + fm - (sh * 60 + sm);
  if (diffMin <= 0) return 0;
  return Math.max(
    0,
    parseFloat((diffMin / 60 - (parseFloat(lunchHour) || 0)).toFixed(2))
  );
}

function updateRow(items, idx, patch) {
  const updated = items.map((r, i) => (i !== idx ? r : { ...r, ...patch }));
  const row = updated[idx];
  const wh    = calcWorkingHour(row.startTime, row.finishTime, row.lunchHour);
  const total = parseFloat((wh + (parseFloat(row.bonusHour) || 0)).toFixed(2));
  const mes   = parseFloat(row.mes ?? 0);
  updated[idx] = {
    ...row,
    workingHour:    wh,
    totalWorkingHr: total,
    mes:            Math.min(mes, total),
    supl:           parseFloat(Math.max(total - mes, 0).toFixed(2)),
  };
  return updated;
}

export const emptyRow = () => ({
  manId:          "",
  manCode:        "",
  fullName:       "",
  category:       "",
  startTime:      "",
  finishTime:     "",
  lunchHour:      0,
  workingHour:    0,
  bonusHour:      0,
  totalWorkingHr: 0,
  mes:            0,
  supl:           0,
});

// ── Shared styles ─────────────────────────────────────────────────────────────

const cellCls  = "border border-gray-300 px-1 py-0.5";
const inputCls = "h-[28px] text-[12px] border border-gray-300 rounded-sm px-1 w-full";
const calcCls  = `${inputCls} bg-gray-100 cursor-default`;

const MINPUT = "h-[28px] text-[12px] border border-gray-300 rounded-sm px-1 w-full focus:outline-none focus:border-blue-400";
const MCALC  = `${MINPUT} bg-gray-100 cursor-default`;
const MLBL   = "text-[11px] font-medium text-gray-500 mb-0.5 select-none";

const DEFAULT_FIELDS = { startTime: "09:00", finishTime: "17:00", lunchHour: 1, bonusHour: 0 };

// ── Mass Entry / Mass Change Modal ────────────────────────────────────────────

function MassModal({ open, onClose, mode, labourList, alreadyInTableIds, checkedRows, onSave, supplierId }) {
  const { tableRef } = useColumnResize();
  const [fields,   setFields]   = useState(DEFAULT_FIELDS);
  const [selected, setSelected] = useState([]);
  const [sheet,    setSheet]    = useState(null);   // result of the uploaded labour sheet
  const [reading,  setReading]  = useState(false);
  const fileRef = useRef(null);

  // Workers shown in modal
  const available = useMemo(() => {
    if (mode === "change") {
      return checkedRows.map((r) => ({ manId: r.manId, fullName: r.fullName, category: r.category }));
    }
    // entry mode: workers from supplier not yet in table
    return labourList.filter((l) => !alreadyInTableIds.includes(l.manId));
  }, [mode, labourList, alreadyInTableIds, checkedRows]);

  // After a sheet upload: sheet workers first, in the sheet's own serial order.
  const listed = useMemo(() => {
    if (!sheet) return available;
    const pos = (l) => sheet.serials.get(l.manId) ?? Infinity;
    const inSheet = available.filter((l) => sheet.serials.has(l.manId)).sort((a, b) => pos(a) - pos(b));
    return [...inSheet, ...available.filter((l) => !sheet.serials.has(l.manId))];
  }, [available, sheet]);

  // Initialise on open
  useEffect(() => {
    if (!open) return;
    if (mode === "change" && checkedRows.length > 0) {
      const first = checkedRows[0];
      setFields({
        startTime:  first.startTime  || "09:00",
        finishTime: first.finishTime || "17:00",
        lunchHour:  first.lunchHour  ?? 1,
        bonusHour:  first.bonusHour  ?? 0,
      });
    } else {
      setFields(DEFAULT_FIELDS);
    }
    // Pre-select all available
    setSelected(available.map((l) => l.manId));
    setSheet(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const wh      = calcWorkingHour(fields.startTime, fields.finishTime, fields.lunchHour);
  const totalWH = parseFloat((wh + (parseFloat(fields.bonusHour) || 0)).toFixed(2));

  const allSelected  = available.length > 0 && selected.length === available.length;
  const someSelected = selected.length > 0;
  const setField     = (k, v) => setFields((p) => ({ ...p, [k]: v }));

  const toggleAll = () => setSelected(allSelected ? [] : available.map((l) => l.manId));
  const toggleOne = (manId) =>
    setSelected((p) => (p.includes(manId) ? p.filter((x) => x !== manId) : [...p, manId]));

  // Upload a labour sheet (PDF / photo): tick only the workers named in it.
  const handleSheet = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !supplierId) return;
    const fd = new FormData();
    fd.append("file", file);
    setReading(true);
    try {
      const res = await apiRequest({
        url: `${API_ENDPOINTS.RESOURCE.MANPOWER.DLR.LABOUR_SHEET_MATCH}/${supplierId}`,
        method: "POST",
        data: fd,
      });
      const d = res?.data || {};
      const serials = new Map((d.matched || []).map((m, i) => [m.manId, m.serial ?? i + 1]));
      setSelected(available.filter((l) => serials.has(l.manId)).map((l) => l.manId));
      setSheet({ ...d, serials, fileName: file.name });
      if (d.warning) toast.warning(d.warning);
    } catch (err) {
      toast.error(err?.message || "Could not read the labour sheet");
    } finally {
      setReading(false);
    }
  };

  const handleSave = () => {
    const timeData = {
      startTime:      fields.startTime,
      finishTime:     fields.finishTime,
      lunchHour:      parseFloat(fields.lunchHour) || 0,
      workingHour:    wh,
      bonusHour:      parseFloat(fields.bonusHour) || 0,
      totalWorkingHr: totalWH,
      mes:            0,
      supl:           totalWH,
    };

    const chosen = listed.filter((l) => selected.includes(l.manId));

    if (mode === "change") {
      onSave(chosen.map((l) => ({ manId: l.manId, ...timeData })), "change");
    } else {
      onSave(
        chosen.map((l) => ({
          manId:    l.manId,
          fullName: l.fullName || "",
          category: l.category || "",
          ...timeData,
        })),
        "entry"
      );
    }
    onClose();
  };

  if (!open) return null;

  const title       = mode === "change" ? "Bulk Change" : "Bulk Entry";
  const listLabel   = mode === "change" ? "Workers to Update" : "Select Workers to Add";
  const saveLabel   = mode === "change" ? "Apply Changes" : "Add to Table";
  const emptyLabel  = mode === "change"
    ? "No workers selected in the table"
    : "All labourers from this supplier are already in the table";

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-3">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl lg:max-w-4xl flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#d8e0d1] rounded-t-lg border-b border-[#c7cfbf] shrink-0">
          <span className="font-semibold text-[#1a3a5c] text-[13px]">{title}</span>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-800 transition-colors rounded p-0.5 hover:bg-black/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Time & Location fields */}
        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 shrink-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
            {mode === "change"
              ? "New Time — applied to selected workers"
              : "Common Time — applied to all selected workers"}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-3 gap-y-2">
            <div>
              <div className={MLBL}>Start Time</div>
              <input type="time" value={fields.startTime}
                onChange={(e) => setField("startTime", e.target.value)} className={MINPUT} />
            </div>
            <div>
              <div className={MLBL}>Finish Time</div>
              <input type="time" value={fields.finishTime}
                onChange={(e) => setField("finishTime", e.target.value)} className={MINPUT} />
            </div>
            <div>
              <div className={MLBL}>Lunch Hr</div>
              <input type="number" min="0" step="0.25" value={fields.lunchHour}
                onChange={(e) => setField("lunchHour", e.target.value)} className={MINPUT} />
            </div>
            <div>
              <div className={MLBL}>Working Hr</div>
              <input type="number" value={wh} readOnly disabled className={MCALC} />
            </div>
            <div>
              <div className={MLBL}>Bonus Hr</div>
              <input type="number" min="0" step="0.25" value={fields.bonusHour}
                onChange={(e) => setField("bonusHour", e.target.value)} className={MINPUT} />
            </div>
            <div>
              <div className={MLBL}>Total Working Hr</div>
              <input type="number" value={totalWH} readOnly disabled className={MCALC} />
            </div>
          </div>
        </div>

        {/* Worker list */}
        <div className="flex flex-col flex-1 min-h-0 px-4 py-3">
          <div className="flex items-center justify-between mb-2 shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              {listLabel}&ensp;
              <span className="normal-case font-normal text-gray-500">
                ({selected.length} of {available.length})
              </span>
            </span>
            <div className="flex items-center gap-3">
              {mode === "entry" && available.length > 0 && supplierId && (
                <>
                  <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp"
                    className="hidden" onChange={handleSheet} />
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={reading}
                    className="inline-flex items-center gap-1 h-[24px] px-2 text-[11px] border border-blue-300 text-blue-700 rounded-sm bg-white hover:bg-blue-50 disabled:opacity-50">
                    {reading ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileUp className="w-3 h-3" />}
                    {reading ? "Reading…" : "Upload Labour Sheet"}
                  </button>
                </>
              )}
              {available.length > 0 && (
                <button type="button" onClick={toggleAll}
                  className="text-[11px] text-blue-600 hover:underline select-none">
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              )}
            </div>
          </div>

          {sheet && (
            <div className="mb-2 shrink-0 rounded border border-gray-200 bg-gray-50 px-3 py-2 text-[12px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-gray-500 truncate max-w-[220px]" title={sheet.fileName}>{sheet.fileName}</span>
                <span>Names in sheet: <b>{sheet.totalNames ?? 0}</b></span>
                <span className="text-green-700">Matched: <b>{sheet.matchedCount ?? 0}</b></span>
                <span className="text-red-600">Not matched: <b>{sheet.unmatchedCount ?? 0}</b></span>
              </div>
              {sheet.unmatched?.length > 0 && (
                <div className="mt-1 text-red-600">
                  Not matched:{" "}
                  {(sheet.unmatchedRows
                    ? sheet.unmatchedRows.map((r) => `${r.serial}. ${r.sheetName}`)
                    : sheet.unmatched
                  ).join(", ")}
                </div>
              )}
            </div>
          )}

          {available.length === 0 ? (
            <div className="flex items-center justify-center flex-1 text-[12px] text-gray-400 border border-dashed border-gray-300 rounded py-8">
              {emptyLabel}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto border border-gray-200 rounded min-h-0">
              <table ref={tableRef} className="erp-skin min-w-full text-[12px] border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#d9d9d9]">
                    <th className="w-[40px] border-b border-gray-300 px-2 py-1.5 text-center">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} className="cursor-pointer" />
                    </th>
                    <th className="w-[50px] border-b border-gray-300 px-2 py-1.5 text-center font-semibold text-gray-700 whitespace-nowrap">Sl No</th>
                    <th className="border-b border-gray-300 px-2 py-1.5 text-left font-semibold text-gray-700 whitespace-nowrap">Man ID</th>
                    <th className="border-b border-gray-300 px-2 py-1.5 text-left font-semibold text-gray-700">Full Name</th>
                    <th className="border-b border-gray-300 px-2 py-1.5 text-left font-semibold text-gray-700">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {listed.map((l, idx) => {
                    const isChecked = selected.includes(l.manId);
                    return (
                      <tr
                        key={l.manId}
                        onClick={() => toggleOne(l.manId)}
                        className={`cursor-pointer transition-colors ${
                          isChecked ? "bg-[#e4f1fb]" : idx % 2 === 1 ? "bg-gray-50" : "bg-white"
                        } hover:bg-[#d0e9f8]`}
                      >
                        <td className="border-b border-gray-100 px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleOne(l.manId)}
                            onClick={(e) => e.stopPropagation()}
                            className="cursor-pointer"
                          />
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5 text-center text-gray-500">
                          {sheet ? sheet.serials.get(l.manId) ?? "—" : idx + 1}
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5">
                          <span className="inline-block bg-[#dde7f2] text-[#1a3a5c] rounded px-1.5 py-0.5 text-[11px] font-mono font-semibold">
                            {l.manId}
                          </span>
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5 font-medium">
                          {l.fullName}
                          {sheet?.serials.has(l.manId) && (
                            <span className="ml-2 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">In sheet</span>
                          )}
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5 text-gray-500">{l.category}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-200 bg-gray-50 rounded-b-lg shrink-0">
          <span className="text-[12px] text-gray-500">
            {someSelected
              ? `${selected.length} worker${selected.length !== 1 ? "s" : ""} ${mode === "change" ? "will be updated" : "will be added"}`
              : "No workers selected"}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose}
              className="px-4 h-[30px] text-[12px] border border-gray-300 rounded-sm bg-white hover:bg-gray-100 transition-colors">
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!someSelected}
              className="px-4 h-[30px] text-[12px] bg-[#6366f1] text-white rounded-sm border border-[#4f46e5] hover:bg-[#4f46e5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {saveLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DLRDetailsTable({
  items         = [],
  onItemsChange,
  disabled      = false,
  labourList    = [],
  supplierId,
}) {
  const [massOpen, setMassOpen] = useState(false);

  const rows = items.length > 0 ? items : [emptyRow()];

  // Human-readable manIds already in table (used for dedup in modal)
  const selectedManIds = useMemo(
    () => rows.map((r) => r.manId).filter(Boolean),
    [rows]
  );

  const checkedRows = useMemo(() => rows.filter((r) => r._checked), [rows]);
  const { tableRef } = useColumnResize();
  const anyChecked  = checkedRows.length > 0;

  const setRows = (next) => onItemsChange?.(next);

  const addRow = () => {
    const base = rows[0]?.manId === "" && rows.length === 1 ? [] : rows;
    setRows([...base, emptyRow()]);
  };

  const handleCheck = (idx, checked) =>
    setRows(rows.map((r, i) => (i === idx ? { ...r, _checked: checked } : r)));

  const deleteChecked = () => {
    const next = rows.filter((r) => !r._checked);
    setRows(next.length > 0 ? next : [emptyRow()]);
  };

  const handleChange = (idx, field, value) =>
    setRows(updateRow(rows, idx, { [field]: value }));

  const handleMassave = (updates, mode) => {
    if (mode === "change") {
      const map = new Map(updates.map((u) => [u.manId, u]));
      setRows(
        rows.map((r) => {
          if (!r._checked || !map.has(r.manId)) return { ...r, _checked: false };
          return { ...r, ...map.get(r.manId), _checked: false };
        })
      );
    } else {
      const existingFilled = rows.filter((r) => r.manId);
      setRows([...existingFilled, ...updates]);
    }
  };

  const showMassBtn = labourList.length > 0;
  const massLabel   = anyChecked ? "Bulk Change" : "Bulk Entry";
  // Add Row only when no supplier loaded (manual free-text entry)
  const showAddRow  = labourList.length === 0;

  // Totals
  const totalWorkingHr    = rows.reduce((s, r) => s + (parseFloat(r.workingHour)    || 0), 0);
  const totalBonusHour    = rows.reduce((s, r) => s + (parseFloat(r.bonusHour)      || 0), 0);
  const totalTotalWorking = rows.reduce((s, r) => s + (parseFloat(r.totalWorkingHr) || 0), 0);
  const totalMes          = rows.reduce((s, r) => s + (parseFloat(r.mes)            || 0), 0);
  const totalSupl         = rows.reduce((s, r) => s + (parseFloat(r.supl)           || 0), 0);

  return (
    <>
      <MassModal
        open={massOpen}
        onClose={() => setMassOpen(false)}
        mode={anyChecked ? "change" : "entry"}
        labourList={labourList}
        alreadyInTableIds={selectedManIds}
        checkedRows={checkedRows}
        onSave={handleMassave}
        supplierId={supplierId}
      />

      <div className="w-full min-w-0">
        {/* Section label */}
        <div className="bg-[#d6e4f5] border border-[#b5b5b5] text-[#1c3a5e] px-3 py-1">
          <span className="text-[13px] font-semibold text-[#1a3a5c]">DLR DETAILS</span>
        </div>

        {/* Table */}
        <div className="overflow-auto max-h-[490px] border border-gray-300">
          <table ref={tableRef} className="erp-skin min-w-full text-[12px] border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#d9d9d9] font-bold text-gray-800">
                {!disabled && <th className={`${cellCls} w-[30px]`} />}
                <th className={`${cellCls} w-[40px] text-center`}>Sl No</th>
                <th className={`${cellCls} min-w-[100px]`}>Man ID</th>
                <th className={`${cellCls} min-w-[130px]`}>Full Name</th>
                <th className={`${cellCls} min-w-[110px]`}>Category</th>
                <th className={`${cellCls} min-w-[90px]`}>Start Time</th>
                <th className={`${cellCls} min-w-[90px]`}>Finish Time</th>
                <th className={`${cellCls} min-w-[70px]`}>Lunch Hr</th>
                <th className={`${cellCls} min-w-[80px]`}>Working Hr</th>
                <th className={`${cellCls} min-w-[70px]`}>Bonus Hr</th>
                <th className={`${cellCls} min-w-[100px]`}>Total Working Hr</th>
                <th className={`${cellCls} min-w-[80px]`}>MES (Hr)</th>
                <th className={`${cellCls} min-w-[80px]`}>SUPL (Hr)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => {
                const rowBg = idx % 2 === 1 ? "bg-[#dce9f8]" : "bg-white";
                return (
                  <tr key={idx} className={rowBg}>
                    {!disabled && (
                      <td className={`${cellCls} text-center`}>
                        <input
                          type="checkbox"
                          checked={!!row._checked}
                          onChange={(e) => handleCheck(idx, e.target.checked)}
                          className="cursor-pointer"
                        />
                      </td>
                    )}

                    {/* Sl No */}
                    <td className={`${cellCls} text-center text-gray-500`}>{idx + 1}</td>

                    {/* Man Code */}
                    <td className={cellCls}>
                      {!disabled && labourList.length === 0 ? (
                        <input
                          type="text"
                          value={row.manCode || ""}
                          onChange={(e) => handleChange(idx, "manCode", e.target.value)}
                          className={inputCls}
                          placeholder="Enter Code"
                        />
                      ) : (
                        <span className="px-1 font-mono text-[11px]">{row.manCode || "—"}</span>
                      )}
                    </td>

                    {/* Full Name */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.fullName || "—"}</span>
                      ) : (
                        <input type="text" value={row.fullName || ""} disabled readOnly
                          className={calcCls} placeholder="[Auto]" />
                      )}
                    </td>

                    {/* Category */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.category || "—"}</span>
                      ) : (
                        <input type="text" value={row.category || ""} disabled readOnly
                          className={calcCls} placeholder="[Auto]" />
                      )}
                    </td>

                    {/* Start Time */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.startTime || "—"}</span>
                      ) : (
                        <input type="time" value={row.startTime || ""}
                          onChange={(e) => handleChange(idx, "startTime", e.target.value)}
                          className={inputCls} />
                      )}
                    </td>

                    {/* Finish Time */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.finishTime || "—"}</span>
                      ) : (
                        <input type="time" value={row.finishTime || ""}
                          onChange={(e) => handleChange(idx, "finishTime", e.target.value)}
                          className={inputCls} />
                      )}
                    </td>

                    {/* Lunch Hour */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.lunchHour ?? 0}</span>
                      ) : (
                        <input type="number" min="0" step="0.25" value={row.lunchHour ?? 0}
                          onChange={(e) => handleChange(idx, "lunchHour", e.target.value)}
                          className={inputCls} />
                      )}
                    </td>

                    {/* Working Hour — calculated */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.workingHour ?? 0}</span>
                      ) : (
                        <input type="number" value={row.workingHour ?? 0} disabled readOnly className={calcCls} />
                      )}
                    </td>

                    {/* Bonus Hour */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.bonusHour ?? 0}</span>
                      ) : (
                        <input type="number" min="0" step="0.25" value={row.bonusHour ?? 0}
                          onChange={(e) => handleChange(idx, "bonusHour", e.target.value)}
                          className={inputCls} />
                      )}
                    </td>

                    {/* Total Working Hr — calculated */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.totalWorkingHr ?? 0}</span>
                      ) : (
                        <input type="number" value={row.totalWorkingHr ?? 0} disabled readOnly className={calcCls} />
                      )}
                    </td>

                    {/* MES */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.mes ?? 0}</span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="0.25"
                          value={row.mes ?? 0}
                          onChange={(e) => {
                            const mes = Math.min(
                              parseFloat(e.target.value) || 0,
                              parseFloat(row.totalWorkingHr) || 0
                            );
                            handleChange(idx, "mes", parseFloat(mes.toFixed(2)));
                          }}
                          className={inputCls}
                        />
                      )}
                    </td>

                    {/* SUPL — auto = totalWorkingHr - MES */}
                    <td className={cellCls}>
                      {disabled ? (
                        <span className="px-1">{row.supl ?? 0}</span>
                      ) : (
                        <input
                          type="number"
                          value={parseFloat(Math.max((parseFloat(row.totalWorkingHr) || 0) - (parseFloat(row.mes) || 0), 0).toFixed(2))}
                          readOnly
                          disabled
                          className={calcCls}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Totals */}
            <tfoot className="sticky bottom-0 z-10">
              <tr className="bg-gray-200 font-semibold text-[12px]">
                {!disabled && <td className={cellCls} />}
                <td className={cellCls} />
                <td className={`${cellCls} text-right`} colSpan={5}>TOTAL</td>
                <td className={cellCls} />
                <td className={cellCls}>{parseFloat(totalWorkingHr.toFixed(2))}</td>
                <td className={cellCls}>{parseFloat(totalBonusHour.toFixed(2))}</td>
                <td className={cellCls}>{parseFloat(totalTotalWorking.toFixed(2))}</td>
                <td className={cellCls}>{parseFloat(totalMes.toFixed(2))}</td>
                <td className={cellCls}>{parseFloat(totalSupl.toFixed(2))}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Toolbar */}
        {!disabled && (
          <div className="flex items-center justify-between mt-1.5">
            <div>
              {anyChecked && (
                <button
                  type="button"
                  onClick={deleteChecked}
                  className="px-3 h-[28px] text-[12px] bg-red-100 border border-red-400 rounded-sm text-red-700 hover:bg-red-200 transition-colors"
                >
                  Delete Selected
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {showMassBtn && (
                <button
                  type="button"
                  onClick={() => setMassOpen(true)}
                  className="flex items-center gap-1.5 px-3 h-[28px] text-[12px] bg-[#6366f1] border border-[#4f46e5] rounded-sm text-white hover:bg-[#4f46e5] transition-colors font-medium"
                >
                  <Users className="w-3.5 h-3.5" />
                  {massLabel}
                </button>
              )}
              {showAddRow && (
                <button data-shortcut="add-row" title="Shortcut: Alt+I"
                  type="button"
                  onClick={addRow}
                  className="px-3 h-[28px] text-[12px] bg-[#7fc3d4] border border-[#4a9fb5] rounded-sm text-black hover:bg-[#6ab8cb] transition-colors"
                >
                  + Add Row
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
