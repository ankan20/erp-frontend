"use client";

// Log Sheets tab: the running entries, newest first; of every log book of the
// project, or of one (`logBookId`), then with its last entry on top.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";

import SearchSection from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { apiRequest } from "@/lib/apiClient";
import { LB, LE, LOG_PATHS, atSort, atText, minutesText, timeText } from "@/lib/logSheet";
import { filterRows } from "./filterRows";

export default function LogSheetsTable({ projectCode, access, logBookId }) {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({});

  useEffect(() => {
    let stale = false;
    const params = { projectCode, ...(logBookId ? { logBookId } : {}) };
    apiRequest({ url: LE.LIST, params })
      .then((res) => {
        if (stale) return;
        setRows((res?.data || []).map((r, i) => ({
          id: r.id,
          logBookId: r.logBookId,
          createdTs: r.createdTs,
          sl: i + 1,
          logUid: r.logUid || "",
          logBookNo: r.logBookNo || "",
          runningDate: r.runningDate || "",
          startSort: atSort(r.runningDate && r.runningStartTime && `${r.runningDate}T${r.runningStartTime}`),
          startText: timeText(r.runningStartTime),
          finishSort: atSort(r.runningTill),
          // past midnight: the finish needs its own date
          finishText: r.runningTill && !r.runningTill.startsWith(r.runningDate)
            ? atText(r.runningTill) : timeText(r.runningFinishTime),
          runningMinutes: r.runningMinutes ?? "",
          machineryName: r.machineryName || "",
          machineryRegNo: r.machineryRegNo || "",
          partyName: r.partyName || "",
          operatorName: r.operatorName || "",
          workflowStatus: r.workflowStatus || "",
        })));
      })
      .catch((err) => !stale && toast.error(err?.message || "Failed to fetch Log Sheets"))
      .finally(() => !stale && setLoading(false));
    if (logBookId) {
      apiRequest({ url: `${LB.LAST_ENTRY}/${logBookId}`, params: { projectCode } })
        .then((res) => !stale && setBook(res?.data || null))
        .catch(() => {});
    }
    return () => { stale = true; };
  }, [projectCode, logBookId]);

  const data = useMemo(() => filterRows(rows, filter, "runningDate"), [rows, filter]);

  const columns = [
    { header: "Sl. No", accessor: "sl", width: "65px" },
    { header: "Log UID", accessor: "logUid", width: "110px" },
    ...(logBookId
      ? []
      : [{
          header: "Log Book No",
          accessor: "logBookNo",
          width: "125px",
          render: (row) => (
            <button
              type="button"
              title={`Open Log Book ${row.logBookNo}`}
              onClick={(e) => { e.stopPropagation(); router.push(LOG_PATHS.book(row.logBookId)); }}
              className="cursor-pointer text-blue-600 hover:underline"
            >
              {row.logBookNo}
            </button>
          ),
        }]),
    { header: "Running Date", accessor: "runningDate", width: "140px" },
    {
      header: "Start", accessor: "startSort", width: "95px",
      filterValues: (row) => [row.startText || "-"], render: (row) => row.startText || "-",
    },
    {
      header: "Finish", accessor: "finishSort", width: "175px",
      filterValues: (row) => [row.finishText || "-"], render: (row) => row.finishText || "-",
    },
    {
      header: "Running Time", accessor: "runningMinutes", width: "140px",
      filterValues: (row) => [row.runningMinutes === "" ? "-" : minutesText(row.runningMinutes)],
      render: (row) => (row.runningMinutes === "" ? "-" : minutesText(row.runningMinutes)),
    },
    { header: "Machinery Name", accessor: "machineryName" },
    { header: "Reg. Number", accessor: "machineryRegNo" },
    { header: "Party Name", accessor: "partyName" },
    { header: "Operator", accessor: "operatorName" },
    { header: "Status", accessor: "workflowStatus" },
  ];

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  return (
    <>
      {logBookId && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm border border-[#93b5cc] bg-[#e8f2ff] px-3 py-1.5 text-[13px] text-[#1c3a5e]">
          <span>
            Log Book{" "}
            <button type="button" className="cursor-pointer font-semibold text-blue-600 hover:underline"
              onClick={() => router.push(LOG_PATHS.book(logBookId))}>
              {book?.logBookNo || ""}
            </button>
          </span>
          {book && (
            <span>
              {book.nextStartFrom
                ? <>Last entry till <b>{atText(book.nextStartFrom)}</b></>
                : "No log entry yet"}
            </span>
          )}
          <button type="button" onClick={() => router.push(LOG_PATHS.SHEETS)}
            className="ml-auto inline-flex cursor-pointer items-center gap-1 text-[#b03030] hover:underline">
            <X size={13} /> Show all log books
          </button>
        </div>
      )}
      <SearchSection
        storageKey="log-sheet:sheets"
        onSearch={setFilter}
        showDateRange
        actions={access.canAdd
          ? [{ label: "+ Log Book Data Entry", onClick: () => router.push(LOG_PATHS.newEntry(logBookId)) }]
          : []}
      />
      <BulkWorkflowTable
        module="log_entry"
        canAct={access.canApprove}
        statusKey="workflowStatus"
        storageKey="log-sheet:sheets"
        columns={columns}
        data={data}
        onRowClick={(row) => router.push(LOG_PATHS.entry(row.id))}
      />
    </>
  );
}
