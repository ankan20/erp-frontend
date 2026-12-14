"use client";

// Company Asset Dashboard (ASSET_MANAGEMENT_PLAN.md §11 "P4 design" Q2): every project's holdings by
// state, who owes whom (inter-project loans) and disposals / maintenance cost by month.
// Needs the "Asset Reports (Company)" page (am_asset_reports_org).

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import DataTable from "@/components/common/DataTable";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { ChartSection, EmptyState, KpiCard, SegmentBars, fmtNumber } from "@/components/common/dashboard";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { AM, AM_PATHS, BUCKET_LEGEND, Pill, money, qty } from "@/lib/assetMgmt";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_reports_org", pageType: "LIST" });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const actions = getPageActions({ router });

  useEffect(() => {
    if (!access.allowed) return;
    apiRequest({ url: AM.ORG_DASHBOARD })
      .then((r) => setData(r.data))
      .catch((e) => toast.error(e.message || "Failed to load the dashboard"))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!access.allowed) return <PageNotAvailable />;

  const projects = data?.projects || [];
  const pairs = data?.loanPairs || [];
  const months = data?.months || [];
  const overdue = pairs.reduce((t, p) => t + (p.overdueQty || 0), 0);
  const maxMonth = Math.max(1, ...months.map((m) => Math.max(m.disposedValue, m.maintenanceCost)));

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-gray-500">All projects · values at purchase cost (no depreciation yet).</p>
          <button type="button" onClick={() => router.push(AM_PATHS.REPORTS)}
            className="rounded-md border border-[#1e40af] px-3 py-1 text-xs font-semibold text-[#1e40af] hover:bg-blue-50">
            Open reports →
          </button>
        </div>
        {loading ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <KpiCard compact label="Assets owned" value={fmtNumber(data?.totals?.owned)} sub={money(data?.totals?.ownedValue)} tone="blue" />
              <KpiCard compact label="Projects holding assets" value={fmtNumber(projects.length)} />
              <KpiCard compact label="On loan between projects" value={fmtNumber(data?.totals?.lentOut)}
                sub={`${pairs.length} lender → borrower pair(s)`} />
              <KpiCard compact label="Loan qty overdue" value={fmtNumber(overdue)} tone={overdue ? "red" : "gray"} />
            </div>

            <ChartSection title="Projects by asset state" hint="Qty held at each site, split by state">
              <SegmentBars columns={2} legend={BUCKET_LEGEND}
                rows={projects.map((p) => ({
                  key: p.projectCode, label: p.projectCode, total: p.atSite,
                  right: `${fmtNumber(p.atSite)} at site · ${money(p.ownedValue)} owned`,
                  note: [p.lentOut && `${fmtNumber(p.lentOut)} lent out`, p.borrowed && `${fmtNumber(p.borrowed)} borrowed`]
                    .filter(Boolean).join(" · ") || undefined,
                  segments: BUCKET_LEGEND.map((b) => ({ key: b.key, value: p.buckets?.[b.key] || 0 })),
                }))} />
            </ChartSection>

            <div className="grid gap-3 lg:grid-cols-2">
              <ChartSection title="Who owes whom" hint="Outstanding inter-project loans (lender → borrower)">
                <DataTable showCreatedOn={false}
                  data={pairs.map((p, i) => ({ ...p, sl: i + 1 }))}
                  columns={[
                    { header: "Lender", accessor: "lender", width: "100px" },
                    { header: "Borrower", accessor: "borrower", width: "100px" },
                    { header: "Loans", accessor: "loans", width: "60px", align: "right" },
                    { header: "Qty", accessor: "qty", width: "70px", align: "right", render: (r) => qty(r.qty) },
                    { header: "Value", accessor: "value", width: "100px", align: "right", render: (r) => money(r.value) },
                    { header: "Overdue", accessor: "overdueQty", width: "90px",
                      render: (r) => (r.overdueQty ? <Pill text={`${qty(r.overdueQty)} qty`} cls="bg-red-100 text-red-700" /> : "") },
                  ]} />
              </ChartSection>

              <ChartSection title="Last 12 months" hint="Value disposed (posted) and maintenance cost (information only)">
                {months.some((m) => m.disposedValue || m.maintenanceCost) ? (
                  <ul className="space-y-1">
                    {months.map((m) => (
                      <li key={m.month} className="grid grid-cols-[60px_1fr] items-center gap-2 text-[11px]">
                        <span className="tabular-nums text-gray-500">{m.month}</span>
                        <div className="space-y-0.5">
                          {[["disposedValue", "#dc2626", "Disposed"], ["maintenanceCost", "#ea580c", "Maintenance"]].map(([k, c, l]) => (
                            <div key={k} className="flex items-center gap-1.5" title={`${l}: ${money(m[k])}`}>
                              <div className="h-2 rounded-full" style={{ width: `${(m[k] / maxMonth) * 85}%`, minWidth: m[k] ? 3 : 0, background: c }} />
                              {m[k] ? <span className="tabular-nums text-gray-600">{money(m[k])}</span> : null}
                            </div>
                          ))}
                        </div>
                      </li>
                    ))}
                    <li className="flex gap-4 pt-1 text-[11px] text-gray-600">
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#dc2626]" />Disposed</span>
                      <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#ea580c]" />Maintenance</span>
                    </li>
                  </ul>
                ) : (
                  <EmptyState text="No disposals or maintenance cost in the last 12 months" />
                )}
              </ChartSection>
            </div>
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
