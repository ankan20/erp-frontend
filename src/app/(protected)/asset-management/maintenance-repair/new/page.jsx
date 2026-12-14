"use client";

// Send one batch quantity or one tagged unit to maintenance (Available or Damaged → Maintenance).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import HeldAssetLines, { blankHeldLine, heldLineProblem } from "@/components/assetmanagement/lifecycle/HeldAssetLines";
import MaintInfoFields, { Field } from "@/components/assetmanagement/lifecycle/MaintInfoFields";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import { AM, AM_PATHS, Btn, inputCls, useProjectCode } from "@/lib/assetMgmt";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_maintenance_repair", pageType: "ADD" });
  const projectCode = useProjectCode();
  const [lines, setLines] = useState([blankHeldLine()]);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ maintType: "BREAKDOWN", doneBy: "IN_HOUSE", vendorName: "", orderRef: "", problem: "",
    startDate: todayIST() });
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;

  const save = async () => {
    const l = lines[0];
    const problem = heldLineProblem(l, {});
    if (problem) return toast.error(problem);
    if (f.doneBy === "VENDOR" && !f.vendorName.trim()) return toast.error("Name the vendor");
    setBusy(true);
    try {
      const r = await apiRequest({
        url: AM.MAINTENANCE, method: "POST",
        data: { ...f, projectCode, assetCode: l.assetCode, fromBucket: l.fromBucket,
          batchId: l.batchId ? Number(l.batchId) : undefined,
          ...(l.unitIds.length ? { unitId: l.unitIds[0] } : { qty: Number(l.qty) }) },
      });
      toast.success(`${r.data?.maintNo} opened`);
      router.replace(`${AM_PATHS.MAINTENANCE}/${r.data.id}`);
    } catch (e) {
      toast.error(e.message || "Could not open");
    } finally {
      setBusy(false);
    }
  };

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="text-[12px] text-gray-500">
          One record per batch or per tagged unit. While open, the quantity shows as <b>Maintenance</b> in the register
          and cannot be issued, lent or disposed.
        </div>
        <HeldAssetLines projectCode={projectCode} lines={lines} onChange={setLines} buckets={["AVAILABLE", "DAMAGED"]}
          qtyLabel="Qty" single />
        <div className="space-y-3 rounded border border-gray-200 bg-white p-3">
          <Field label="Start date" className="max-w-[200px]">
            <input type="date" className={inputCls} value={f.startDate} onChange={(e) => set({ startDate: e.target.value })} />
          </Field>
          <MaintInfoFields f={f} set={set} />
        </div>
        <div className="flex justify-end gap-2">
          <Btn kind="ghost" onClick={() => router.push(AM_PATHS.MAINTENANCE)} disabled={busy}>Cancel</Btn>
          <Btn data-shortcut="submit" onClick={save} disabled={busy || !projectCode}>Send to maintenance</Btn>
        </div>
      </div>
    </HeaderWrapper>
  );
}
