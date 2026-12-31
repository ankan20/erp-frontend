"use client";

// The document pages this user can open. The super admin makes new ones.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { call, refreshRegisterStatus, ROLES } from "@/lib/documentRegister";
import { PageNameDialog } from "./DocumentDialogs";
import { BTN_PRIMARY, TD, TH } from "./ui";

const ROLE = Object.fromEntries(ROLES.map(([k, l]) => [k, l]));

export default function RegisterList() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  useEffect(() => { call().then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="p-4 text-sm text-red-600">{error}</div>;
  if (!data) return <div className="flex items-center gap-2 p-4 text-sm text-gray-500"><Loader2 className="animate-spin" size={16} /> Loading…</div>;
  return (
    <div className="p-3 space-y-2 max-w-4xl">
      <div className="flex items-center gap-2">
        <h1 className="text-[15px] font-semibold flex-1">Document pages</h1>
        {data.can_create && <button type="button" className={BTN_PRIMARY} onClick={() => setCreating(true)}><Plus size={15} /> New page</button>}
      </div>
      <table className="w-full border-collapse text-[13px] bg-white">
        <thead><tr>{["Sl. No.", "Page", "Documents", "Your access"].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
        <tbody>
          {data.registers.map((p, i) => (
            <tr key={p.id} className="hover:bg-gray-50">
              <td className={`${TD} w-16 text-center`}>{i + 1}</td>
              <td className={TD}><Link href={`/document-register/${p.id}`} className="font-semibold text-blue-700 hover:underline">{p.name}</Link>{p.description && <div className="text-[12px] text-gray-500">{p.description}</div>}</td>
              <td className={`${TD} w-28`}>{p.documents}</td>
              <td className={`${TD} w-28`}>{ROLE[p.role]}</td>
            </tr>
          ))}
          {data.registers.length === 0 && <tr><td colSpan={4} className={`${TD} py-6 text-center text-gray-500`}>{data.can_create ? "No pages yet. Make one, for example Company Documents." : "No page has been shared with you."}</td></tr>}
        </tbody>
      </table>
      {creating && <PageNameDialog onClose={() => setCreating(false)} onSaved={(r) => { refreshRegisterStatus(); router.push(`/document-register/${r.id}`); }} />}
    </div>
  );
}
