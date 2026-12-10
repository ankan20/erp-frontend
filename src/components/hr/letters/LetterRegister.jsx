"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import SearchSection from "@/components/common/SearchSection";
import DataTable from "@/components/common/DataTable";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, FigureStrip, GridTable, PageLoader, Pill, Tabs, fmtDate, fmtMoney, hrCall } from "@/components/hr/common/HrKit";
import { LETTER_TYPES } from "./letterConfig";

const STATUSES = ["Draft", "Issued", "Accepted", "Declined", "Cancelled"];

export default function LetterRegister({ type }) {
  const cfg = LETTER_TYPES[type];
  const router = useRouter();
  const access = getPageAccess({ pageCode: cfg.pageCode, pageType: "LIST" });
  const [letters, setLetters] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("todo");
  const [search, setSearch] = useState({ search: "", from: "", to: "" });
  const pageActions = getPageActions({ router });
  const [soon] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));

  const load = useCallback(async () => {
    const [l, s] = await Promise.all([
      hrCall({ url: API_ENDPOINTS.HR.LETTERS.LIST, method: "GET", params: { type } }),
      hrCall({ url: API_ENDPOINTS.HR.LETTERS.SOURCES, method: "GET", params: { type } }),
    ]);
    setLetters(l?.data || []);
    setSources(s?.data || []);
    setLoading(false);
  }, [type]);

  useEffect(() => {
    if (!access.allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [access.allowed, load]);

  const todo = useMemo(() => sources.filter((s) => !s.blocked && s.kind === "candidate"), [sources]);
  const count = (st) => letters.filter((l) => l.status === st).length;
  const awaiting = letters.filter((l) => l.status === "Issued");
  const expiring = awaiting.filter((l) => l.valid_till && l.valid_till <= soon);

  const rows = useMemo(() => {
    let r = letters;
    if (STATUSES.includes(tab)) r = r.filter((l) => l.status === tab);
    const q = search.search?.toLowerCase();
    if (q) r = r.filter((l) => [l.ref_no, l.name, l.position, l.department, l.status].some((x) => String(x || "").toLowerCase().includes(q)));
    if (search.from) r = r.filter((l) => l.letter_date >= search.from);
    if (search.to) r = r.filter((l) => l.letter_date <= search.to);
    return r.map((l, i) => ({
      ...l,
      sl: i + 1,
      letterDateText: fmtDate(l.letter_date),
      joiningText: fmtDate(l.date_of_joining),
      ctcText: l.ctc_annual ? fmtMoney(l.ctc_annual) : "-",
      replyBy: l.status === "Issued" && l.valid_till ? fmtDate(l.valid_till) : "-",
    }));
  }, [letters, tab, search]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;

  const newPath = (s) => `${cfg.base}/new?${s ? `${s.kind}=${s.id}` : ""}`;

  const columns = [
    { header: "Sl. no", accessor: "sl" },
    { header: "Ref No", accessor: "ref_no" },
    { header: "Name", accessor: "name" },
    { header: "Position", accessor: "position" },
    { header: "Letter Date", accessor: "letterDateText" },
    { header: "Joining", accessor: "joiningText" },
    { header: "Annual CTC", accessor: "ctcText", align: "right" },
    ...(type === "offer" ? [{ header: "Reply By", accessor: "replyBy" }] : []),
    { header: "Letter Status", accessor: "status", render: (r) => <Pill value={r.status} /> },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3">
        <FigureStrip
          items={[
            { label: "To prepare", value: todo.length, sub: type === "offer" ? "selected, no offer yet" : "offer accepted, no letter yet", onClick: () => setTab("todo"), active: tab === "todo" },
            { label: "Draft", value: count("Draft"), onClick: () => setTab("Draft"), active: tab === "Draft" },
            { label: "Issued — awaiting reply", value: count("Issued"), sub: expiring.length ? `${expiring.length} due in 3 days` : null, tone: expiring.length ? "text-amber-700" : undefined, onClick: () => setTab("Issued"), active: tab === "Issued" },
            { label: "Accepted", value: count("Accepted"), tone: "text-green-700", onClick: () => setTab("Accepted"), active: tab === "Accepted" },
            { label: "Declined", value: count("Declined"), tone: count("Declined") ? "text-red-600" : undefined, onClick: () => setTab("Declined"), active: tab === "Declined" },
          ]}
        />

        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "todo", label: "To Prepare", count: todo.length },
            { value: "all", label: "All Letters", count: letters.length },
            ...STATUSES.map((s) => ({ value: s, label: s, count: count(s) })),
          ]}
        />

        {tab === "todo" ? (
          <div className="space-y-3">
            <GridTable
              empty={type === "offer" ? "No selected candidate is waiting for an offer letter." : "No candidate with an accepted offer is waiting for an appointment letter."}
              columns={[
                { key: "sl", header: "Sl. no", width: 60, render: (_, i) => i + 1 },
                { key: "name", header: "Candidate" },
                { key: "sub", header: "Vacancy / status" },
                { key: "stage", header: "Stage", render: (r) => <Pill value={r.stage} /> },
                {
                  key: "act",
                  header: "",
                  width: 150,
                  align: "center",
                  render: (r) => access.canAdd ? (
                    <Btn size="sm" onClick={() => router.push(newPath(r))}>Prepare letter</Btn>
                  ) : "-",
                },
              ]}
              rows={todo}
            />
            {sources.some((s) => s.blocked) && (
              <GridTable
                empty=""
                columns={[
                  { key: "name", header: "Already in progress / not ready" },
                  { key: "sub", header: "Vacancy / status" },
                  { key: "blocked", header: "Why it is not listed above" },
                ]}
                rows={sources.filter((s) => s.blocked && s.kind === "candidate")}
              />
            )}
          </div>
        ) : (
          <>
            <SearchSection
              onSearch={setSearch}
              showDateRange
              actions={access.canAdd ? [{ label: `+ New ${cfg.label}`, onClick: () => router.push(newPath()) }] : []}
            />
            <DataTable columns={columns} data={rows} onRowClick={(r) => router.push(`${cfg.base}/${r.id}`)} />
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
