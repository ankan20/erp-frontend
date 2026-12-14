"use client";

// Issue assets to a custodian. Saved = issued (no approval): Available → In use.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import SearchableSelect from "@/components/common/SearchableSelect";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import HeldAssetLines, {
  blankHeldLine, heldLinePayload, heldLineProblem,
} from "@/components/assetmanagement/lifecycle/HeldAssetLines";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import { AM, AM_PATHS, Btn, inputCls, useProjectCode } from "@/lib/assetMgmt";

const Field = ({ label, children }) => (
  <div className="space-y-1">
    <label className="block text-[11px] font-semibold uppercase text-gray-500">{label}</label>
    {children}
  </div>
);

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_daily_issue_return", pageType: "ADD" });
  const projectCode = useProjectCode();
  const [emps, setEmps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState([blankHeldLine()]);
  const [f, setF] = useState({ custodianType: "EMPLOYEE", employeeId: "", custodianName: "", location: "", purpose: "",
    issueDate: todayIST(), expectedReturnDate: "", remarks: "" });
  const set = (p) => setF((x) => ({ ...x, ...p }));

  useEffect(() => {
    apiRequest({ url: AM.CUSTODIANS })
      .then((r) => setEmps((r.data || []).map((e) => ({ ...e, label: `${e.name} · ${e.empCode}` }))))
      .catch(() => toast.error("Could not load employees"));
  }, []);

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;

  const save = async () => {
    if (f.custodianType === "EMPLOYEE" && !f.employeeId) return toast.error("Pick the employee");
    if (f.custodianType === "OTHER" && !f.custodianName.trim()) return toast.error("Name the custodian");
    const used = lines.filter((l) => l.assetCode);
    if (!used.length) return toast.error("Add at least one asset");
    const bad = used.find((l) => heldLineProblem(l, {}));   // the server re-checks quantity
    if (bad) return toast.error(`Line ${lines.indexOf(bad) + 1}: ${heldLineProblem(bad, {})}`);
    if (f.expectedReturnDate && f.expectedReturnDate < f.issueDate) return toast.error("Return date is before the issue date");
    setBusy(true);
    try {
      const r = await apiRequest({
        url: AM.CUSTODY, method: "POST",
        data: { ...f, projectCode, employeeId: f.employeeId ? Number(f.employeeId) : undefined,
          lines: used.map(heldLinePayload) },
      });
      toast.success(`${r.data?.custodyNo} issued`);
      router.replace(`${AM_PATHS.CUSTODY}/${r.data.id}`);
    } catch (e) {
      toast.error(e.message || "Could not issue");
    } finally {
      setBusy(false);
    }
  };

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-4 rounded border border-gray-200 bg-white p-3 md:grid-cols-3">
          <div className="space-y-2">
            <Field label="Custodian">
              <div className="flex gap-4 text-[13px]">
                {[["EMPLOYEE", "Employee"], ["OTHER", "Gang / sub-contractor / other"]].map(([k, t]) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="radio" name="ct" checked={f.custodianType === k}
                      onChange={() => set({ custodianType: k, employeeId: "", custodianName: "" })} />
                    {t}
                  </label>
                ))}
              </div>
            </Field>
            {f.custodianType === "EMPLOYEE" ? (
              <SearchableSelect options={emps} value={f.employeeId ? Number(f.employeeId) : ""}
                onChange={(v) => set({ employeeId: v || "" })} placeholder="Search employee…" labelKey="label"
                valueKey="id" searchKeys={["name", "empCode"]} />
            ) : (
              <input className={inputCls} placeholder="Name (e.g. Gang 7 — Ramesh)" value={f.custodianName}
                maxLength={150} aria-label="Custodian name" onChange={(e) => set({ custodianName: e.target.value })} />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Issue date">
              <input type="date" className={inputCls} value={f.issueDate} onChange={(e) => set({ issueDate: e.target.value })} />
            </Field>
            <Field label="Expected return">
              <input type="date" className={inputCls} value={f.expectedReturnDate}
                onChange={(e) => set({ expectedReturnDate: e.target.value })} />
            </Field>
            <div className="col-span-2 text-[11px] text-gray-500">Leave the return date empty for a long-term placement.</div>
          </div>
          <div className="space-y-2">
            <Field label="Location">
              <input className={inputCls} value={f.location} maxLength={150} placeholder="Block / floor / area"
                onChange={(e) => set({ location: e.target.value })} />
            </Field>
            <Field label="Purpose">
              <input className={inputCls} value={f.purpose} maxLength={500} onChange={(e) => set({ purpose: e.target.value })} />
            </Field>
          </div>
        </div>
        <HeldAssetLines projectCode={projectCode} lines={lines} onChange={setLines} qtyLabel="Issue Qty" />
        <div className="flex items-center justify-end gap-2">
          <Btn kind="ghost" onClick={() => router.push(AM_PATHS.CUSTODY)} disabled={busy}>Cancel</Btn>
          <Btn onClick={save} disabled={busy || !projectCode}>Issue</Btn>
        </div>
      </div>
    </HeaderWrapper>
  );
}
