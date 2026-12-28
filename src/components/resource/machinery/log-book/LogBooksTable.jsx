"use client";

// Log Books tab: one row per machine log book, with its last log entry.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import SearchSection from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { apiRequest } from "@/lib/apiClient";
import { LB, LOG_PATHS, atSort, atText } from "@/lib/logSheet";
import { filterRows } from "./filterRows";

export default function LogBooksTable({ projectCode, access }) {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({});

  useEffect(() => {
    let stale = false;
    apiRequest({ url: LB.LIST, params: { projectCode } })
      .then((res) => {
        if (stale) return;
        setRows((res?.data || []).map((r, i) => ({
          id: r.id,
          createdTs: r.createdTs,
          sl: i + 1,
          logBookNo: r.logBookNo || "",
          createDate: r.createDate || "",
          machineryName: r.machineryName || "",
          machineryRegNo: r.machineryRegNo || "",
          partyName: r.partyName || "",
          entryCount: r.entryCount ?? 0,
          lastEntrySort: atSort(r.lastEntryTill),
          lastEntryText: atText(r.lastEntryTill),
          workflowStatus: r.workflowStatus || "",
        })));
      })
      .catch((err) => !stale && toast.error(err?.message || "Failed to fetch Log Books"))
      .finally(() => !stale && setLoading(false));
    return () => { stale = true; };
  }, [projectCode]);

  const data = useMemo(() => filterRows(rows, filter, "createDate"), [rows, filter]);

  const columns = [
    { header: "Sl. No", accessor: "sl", width: "65px" },
    { header: "Log Book No", accessor: "logBookNo", width: "140px" },
    { header: "Create Date", accessor: "createDate", width: "130px" },
    { header: "Machinery Name", accessor: "machineryName" },
    { header: "Reg. Number", accessor: "machineryRegNo" },
    { header: "Party Name", accessor: "partyName" },
    {
      header: "Log Sheets",
      accessor: "entryCount",
      width: "125px",
      render: (row) => (
        <button
          type="button"
          title={`Log sheets of Log Book ${row.logBookNo}`}
          onClick={(e) => { e.stopPropagation(); router.push(LOG_PATHS.sheetsOf(row.id)); }}
          className="cursor-pointer text-blue-600 hover:underline"
        >
          {row.entryCount} {row.entryCount === 1 ? "sheet" : "sheets"}
        </button>
      ),
    },
    {
      header: "Last Entry Till",
      accessor: "lastEntrySort",
      width: "180px",
      filterValues: (row) => [row.lastEntryText || "No entry"],
      render: (row) => row.lastEntryText || <span className="text-gray-400">No entry</span>,
    },
    { header: "Status", accessor: "workflowStatus", width: "110px" },
    ...(access.canAdd
      ? [{
          header: "New Entry",
          accessor: "newEntry",
          width: "100px",
          action: {
            label: "+ Entry",
            title: (row) => `Add a log entry to Log Book ${row.logBookNo}`,
            hidden: (row) => row.workflowStatus === "Rejected",
            onClick: (row) => router.push(LOG_PATHS.newEntry(row.id)),
          },
        }]
      : []),
  ];

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  return (
    <>
      <SearchSection
        storageKey="log-sheet:books"
        onSearch={setFilter}
        showDateRange
        actions={access.canAdd ? [{ label: "+ Create Log Book", onClick: () => router.push(LOG_PATHS.NEW_BOOK) }] : []}
      />
      <BulkWorkflowTable
        module="log_book"
        canAct={access.canApprove}
        statusKey="workflowStatus"
        storageKey="log-sheet:books"
        columns={columns}
        data={data}
        onRowClick={(row) => router.push(LOG_PATHS.book(row.id))}
      />
    </>
  );
}
