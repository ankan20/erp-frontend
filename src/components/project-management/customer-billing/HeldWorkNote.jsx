"use client";

import { Fragment } from "react";
import Link from "next/link";

const BASE = "/project-management/customer-billing";
const LINK = "font-semibold underline underline-offset-2 hover:text-[#1d4ed8]";
const SHOWN = 4;

/** Says which uncertified statement and which first claim the held work on a bill comes from. */
export default function HeldWorkNote({ rows }) {
  if (!rows?.length) return null;
  const statements = [...new Set(rows.map((r) => r.uaId))].map((id) => [id, rows.filter((r) => r.uaId === id)]);
  return (
    <div className="mb-2 border border-[#bfdbfe] bg-[#eff6ff] px-3 py-1.5 text-[12px] text-[#1e3a8a]">
      {statements.map(([id, list]) => (
        <p key={id}>
          Held work claimed again from Uncertified Statement{" "}
          <Link href={`${BASE}/uncertified-statement/${id}`} className={LINK}>{list[0].uaNo}</Link>
          {", first claimed in "}
          {[...new Map(list.map((r) => [r.claimId, r.claimNo]))].map(([claimId, no], i) => (
            <Fragment key={claimId}>
              {i > 0 && ", "}
              <Link href={`${BASE}/sale-bill-claim/${claimId}`} className={LINK}>{no}</Link>
            </Fragment>
          ))}
          {": "}
          <span className="text-[#475569]" title={list.map((r) => `${r.itemCode}: ${r.qty} ${r.unit} (${r.reason})`).join("\n")}>
            {list.slice(0, SHOWN).map((r) => `${r.itemCode} ${r.qty} ${r.unit} (${r.reason})`).join("; ")}
            {list.length > SHOWN && ` and ${list.length - SHOWN} more`}
          </span>
        </p>
      ))}
    </div>
  );
}
