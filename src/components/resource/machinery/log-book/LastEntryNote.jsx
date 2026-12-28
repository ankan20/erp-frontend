"use client";

// On the log entry form: the last entry of the chosen log book and from when
// this one may start.

import { useRouter } from "next/navigation";
import { LOG_PATHS, atText } from "@/lib/logSheet";

export default function LastEntryNote({ logBookId, last, loading, failed, onRetry }) {
  const router = useRouter();
  const box = "mb-1 rounded-sm border px-3 py-2 text-[13px] leading-5";

  if (!logBookId)
    return <div className={`${box} border-[#c2cdd4] bg-white text-gray-600`}>Select a Log Book to see its last entry.</div>;
  if (loading)
    return <div className={`${box} border-[#c2cdd4] bg-white text-gray-600`}>Checking the last entry…</div>;
  if (failed)
    return (
      <div className={`${box} border-amber-300 bg-amber-50 text-amber-800`}>
        Could not load the last entry of this Log Book.{" "}
        <button type="button" onClick={onRetry} className="cursor-pointer font-medium underline">Try again</button>
      </div>
    );
  if (!last?.lastEntry)
    return (
      <div className={`${box} border-[#7fa37f] bg-[#edf8ed] text-[#24502a]`}>
        No other entry in Log Book {last?.logBookNo}: this one may start at any time.
      </div>
    );

  const { lastEntry: e, slot } = last;
  return (
    <div className={`${box} border-[#93b5cc] bg-[#e8f2ff] text-[#1c3a5e]`}>
      <div>
        Last entry of Log Book {last.logBookNo}: <b>{atText(e.from)}</b> to <b>{atText(e.till)}</b>
      </div>
      <div className="text-[12px] text-[#4a6580]">
        Log UID{" "}
        <button type="button" onClick={() => router.push(LOG_PATHS.entry(e.entryId))}
          className="cursor-pointer text-blue-600 hover:underline">{e.logUid}</button>
        {" · "}{(e.workflowStatus || "").replace(/_/g, " ")}
        {e.operatorName ? ` · Operator ${e.operatorName}` : ""}
      </div>
      <div className="mt-0.5 font-medium">
        {slot
          ? <>Newer entries exist, so this one must stay {slot.notBefore ? <>between {atText(slot.notBefore)} and {atText(slot.notAfter)}</> : <>before {atText(slot.notAfter)}</>}.</>
          : <>This entry can start from {atText(last.nextStartFrom)}.</>}
      </div>
    </div>
  );
}
