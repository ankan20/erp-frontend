"use client";

// Plant & Machinery log: the log books (one per machine) and their log sheets
// (running entries), each on its own tab. The tab is in the address
// (?tab=sheets, &logBook=<id> for one book), so Back returns to the same list.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import LogBooksTable from "@/components/resource/machinery/log-book/LogBooksTable";
import LogSheetsTable from "@/components/resource/machinery/log-book/LogSheetsTable";
import { getPageAccess } from "@/helper/getPageAccess";
import { getLocalStorage } from "@/lib/localStorage";
import { LOG_PATHS } from "@/lib/logSheet";

const TABS = [
  { key: "books", label: "Log Books", path: LOG_PATHS.BOOKS },
  { key: "sheets", label: "Log Sheets", path: LOG_PATHS.SHEETS },
];

export default function Page() {
  const router = useRouter();
  const params = useSearchParams();
  const access = getPageAccess({ pageCode: "log_sheet", pageType: "LIST" });
  const [projectCode, setProjectCode] = useState("");

  useEffect(() => {
    setProjectCode(getLocalStorage("projectInfo")?.projectCode || "");
  }, []);

  if (!access.allowed) return <PageNotAvailable />;

  const tab = params.get("tab") === "sheets" ? "sheets" : "books";
  const logBookId = params.get("logBook") || "";

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="p-3">
        <div className="step-tabs mb-3 flex-wrap" role="tablist">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="step-tab"
              onClick={() => t.key !== tab && router.replace(t.path, { scroll: false })}>
              {t.label}
            </button>
          ))}
        </div>

        {projectCode && (tab === "books"
          ? <LogBooksTable key={projectCode} projectCode={projectCode} access={access} />
          : <LogSheetsTable key={`${projectCode}:${logBookId}`} projectCode={projectCode} access={access} logBookId={logBookId} />)}
      </div>
    </HeaderWrapper>
  );
}
