"use client";

// Asset Dashboard — the selected project at a glance (ASSET_MANAGEMENT_PLAN.md §11 "P4 design" Q1):
// what it owns and holds (qty + value at cost), what needs action, and who holds what.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { ChartSection, EmptyState, KpiCard, SegmentBars, fmtNumber } from "@/components/common/dashboard";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { AM, AM_PATHS, BUCKET_LEGEND, money, useProjectCode } from "@/lib/assetMgmt";

const ALERT_STYLE = {
  LOAN_LENT: ["Lent, overdue", "bg-red-100 text-red-700"],
  LOAN_BORROWED: ["Borrowed, overdue", "bg-red-100 text-red-700"],
  CUSTODY: ["Custody overdue", "bg-amber-100 text-amber-800"],
  SERVICE_DUE: ["Service due", "bg-orange-100 text-orange-700"],
  RECEIPT_WAITING: ["To confirm", "bg-blue-100 text-blue-700"],
};

function Tile({ label, value, hint, href, tone = "gray", router }) {
  const hot = value > 0;
  const cls = !hot
    ? "border-gray-200 bg-white text-gray-400"
    : tone === "red"
      ? "border-red-200 bg-red-50 text-red-700"
      : tone === "amber"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-blue-200 bg-blue-50 text-blue-700";
  return (
    <button type="button" onClick={() => href && router.push(href)} disabled={!href}
      className={`flex min-w-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition hover:shadow-sm ${cls}`}>
      <span className="text-xl font-bold tabular-nums leading-7">{fmtNumber(value)}</span>
      <span className="truncate text-[11px] font-semibold">{label}</span>
      {hint && <span className="truncate text-[10px] opacity-70">{hint}</span>}
    </button>
  );
}

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const projectCode = useProjectCode();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const actions = getPageActions({ router });

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    apiRequest({ url: `${AM.DASHBOARD}?projectCode=${projectCode}` })
      .then((r) => setData(r.data))
      .catch((e) => toast.error(e.message || "Failed to load the dashboard"))
      .finally(() => setLoading(false));
  }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!access.allowed) return <PageNotAvailable />;

  const k = data?.kpis || {};
  const t = data?.tiles || {};
  const bv = k.bucketValue || {};
  const byAsset = (data?.byAsset || []).map((r) => ({
    key: r.assetCode,
    label: `${r.assetCode} ${r.assetName || ""}`.trim(),
    total: r.atSite,
    right: `${fmtNumber(r.atSite)} at site`,
    note: r.lentOut ? `${fmtNumber(r.lentOut)} lent out` : undefined,
    segments: BUCKET_LEGEND.map((b) => ({ key: b.key, value: r.buckets?.[b.key] || 0 })),
  }));
  const parties = (data?.counterparties || []).map((c) => ({
    key: c.projectCode, label: c.projectCode, total: c.lent + c.borrowed,
    right: [c.lent && `lent ${fmtNumber(c.lent)}`, c.borrowed && `borrowed ${fmtNumber(c.borrowed)}`].filter(Boolean).join(" · "),
    segments: [{ key: "lent", value: c.lent }, { key: "borrowed", value: c.borrowed }],
  }));
  const custodians = (data?.custodians || []).map((c) => ({
    key: c.name, label: c.name, total: c.qty, right: fmtNumber(c.qty), segments: [{ key: "out", value: c.qty }],
  }));

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-gray-500">
            {projectCode} · values at purchase cost (no depreciation yet). Owned = this project&apos;s assets
            wherever they are; At site = what is physically here, borrowed included.
          </p>
          <button type="button" onClick={() => router.push(AM_PATHS.REPORTS)}
            className="rounded-md border border-[#1e40af] px-3 py-1 text-xs font-semibold text-[#1e40af] hover:bg-blue-50">
            Open reports →
          </button>
        </div>

        {loading && !data ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
              <KpiCard compact label="Owned" value={fmtNumber(k.owned)} sub={money(k.ownedValue)} tone="blue" />
              <KpiCard compact label="At site" value={fmtNumber(k.atSite)} sub={money(k.atSiteValue)} />
              <KpiCard compact label="Available" value={fmtNumber(k.available)} sub={money(bv.AVAILABLE)} tone="emerald" />
              <KpiCard compact label="In use" value={fmtNumber(k.in_use)} sub={money(bv.IN_USE)} tone="amber" />
              <KpiCard compact label="Maintenance" value={fmtNumber(k.maintenance)} sub={money(bv.MAINTENANCE)} tone="amber" />
              <KpiCard compact label="Damaged" value={fmtNumber(k.damaged)} sub={money(bv.DAMAGED)} tone="red" />
              <KpiCard compact label="Lent out" value={fmtNumber(k.lentOut)} sub="ours, at other sites" />
              <KpiCard compact label="Borrowed" value={fmtNumber(k.borrowed)} sub="others', held here" />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
              <Tile router={router} tone="red" label="Lent, overdue" value={t.overdueLent}
                href={`${AM_PATHS.LOANS}?role=lender&overdue=1`} hint="not back by the due date" />
              <Tile router={router} tone="red" label="Borrowed, overdue" value={t.overdueBorrowed}
                href={`${AM_PATHS.LOANS}?role=borrower&overdue=1`} hint="we owe a return" />
              <Tile router={router} tone="amber" label="Custody overdue" value={t.overdueCustody}
                href={`${AM_PATHS.CUSTODY}?tab=overdue`} hint="not returned by custodians" />
              <Tile router={router} tone="amber" label="In maintenance" value={t.openMaintenance}
                href={AM_PATHS.MAINTENANCE} hint="open records" />
              <Tile router={router} tone="amber" label="Service due" value={t.serviceDue}
                href={`${AM_PATHS.REPORTS}?tab=maintenance`} hint="within 3 days" />
              <Tile router={router} label="Receipts to confirm" value={t.receiptsToConfirm}
                href={AM_PATHS.RECEIPTS} hint="loans / returns arriving" />
              <Tile router={router} label="Disposals pending" value={t.disposalsPending}
                href={AM_PATHS.DISPOSAL} hint="awaiting approval" />
              <Tile router={router} label="Units to tag" value={t.unitsToTag} href={AM_PATHS.TAG} hint="received, no tag yet" />
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
              <ChartSection title="Where things are at this site" hint="By Asset Code, split by state"
                className="lg:col-span-2">
                <SegmentBars rows={byAsset} legend={BUCKET_LEGEND} columns={1}
                  onSelect={(key) => key && router.push(`${AM_PATHS.REGISTER}/${encodeURIComponent(key)}`)} />
              </ChartSection>
              <ChartSection title="Needs attention" hint={`${(data?.alerts || []).length} item(s), oldest first`}>
                {(data?.alerts || []).length ? (
                  <ul className="max-h-[360px] space-y-1.5 overflow-y-auto">
                    {data.alerts.map((a) => {
                      const [label, cls] = ALERT_STYLE[a.kind] || [a.kind, "bg-gray-100 text-gray-700"];
                      return (
                        <li key={`${a.kind}-${a.id}-${a.projectCode}`}>
                          <button type="button" onClick={() => router.push(a.link)}
                            className="w-full rounded-md px-2 py-1.5 text-left text-xs hover:bg-gray-50">
                            <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{label}</span>
                            {a.text}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState text="Nothing overdue" />
                )}
              </ChartSection>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <ChartSection title="Loans with other projects" hint="Outstanding qty, per project">
                <SegmentBars rows={parties} legend={[
                  { key: "lent", label: "We lent", color: "#2563eb" },
                  { key: "borrowed", label: "We borrowed", color: "#7c3aed" },
                ]} />
              </ChartSection>
              <ChartSection title="Held by custodians" hint="Open custody slips, top 10">
                <SegmentBars rows={custodians} legend={[{ key: "out", label: "Qty out", color: "#d97706" }]} />
              </ChartSection>
            </div>
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
