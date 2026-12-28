"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { API_ENDPOINTS } from "@/config/api.config";
import { isHrLogin } from "@/lib/hrLogin";
import { getLocalStorage } from "@/lib/localStorage";
import { Btn, GridTable, HrDialog, PageLoader, Pill, Section, Tabs, fmtDate, fmtDateTime, hrCall } from "@/components/hr/common/HrKit";
import NoticeBody from "./NoticeBody";
import NoticeFormDialog from "./NoticeFormDialog";
import MyNoticeList from "./MyNoticeList";
import { useMyNotices } from "./myNotices";

const N = API_ENDPOINTS.HR.NOTICES;
const WA = { sent: "Sent", delivered: "Delivered", read: "Read", failed: "Not sent", waiting: "Waiting", "no number": "No mobile number" };
const link = "text-[#1f5f8b] underline cursor-pointer text-left";

function Details({ n, canEdit, onClose, onChanged }) {
  const [d, setD] = useState(null);
  const [ask, setAsk] = useState(null); // {title, text, path, data, button, danger}
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => hrCall({ url: `${N.BASE}/${n.id}` }).then((r) => r?.data && setD(r.data)), [n.id]);
  useEffect(() => { load(); }, [load]);

  const act = async () => {
    setBusy(true);
    const r = await hrCall({ url: `${N.BASE}/${n.id}/${ask.path}`, method: "POST", data: ask.data || {} }, { success: true });
    setBusy(false);
    setAsk(null);
    if (r) { load(); onChanged(); }
  };
  if (ask) {
    return (
      <HrDialog open title={ask.title} onClose={() => setAsk(null)}
        footer={<><Btn kind="plain" onClick={() => setAsk(null)}>Back</Btn><Btn kind={ask.danger ? "danger" : "primary"} loading={busy} onClick={act}>{ask.button}</Btn></>}>
        <p className="text-sm">{ask.text}</p>
      </HrDialog>
    );
  }
  const live = d?.status === "Published";
  const notSent = (d?.recipients || []).filter((r) => r.whatsapp === "failed" || r.whatsapp === "waiting" || (!d.send_whatsapp && r.whatsapp === null)).length;
  return (
    <HrDialog open width={860} title={`${n.kind} ${n.ref_no}`} onClose={onClose}
      footer={
        <>
          {canEdit && live && (
            <>
              {notSent > 0 && <Btn kind="plain" onClick={() => setAsk({ path: "whatsapp", button: "Send", title: "Send on WhatsApp", text: "Sends to the employees who have a mobile number and have not got it yet. A sent message can't be taken back." })}>Send on WhatsApp</Btn>}
              <Btn kind="plain" onClick={() => setAsk(d.on_website
                ? { path: "website", data: { on_website: false }, button: "Remove", title: "Remove from website", text: "It leaves the News page within about a minute." }
                : { path: "website", data: { on_website: true }, button: "Post", title: "Post on website", text: "Anyone will be able to read it on the News page." })}>
                {d.on_website ? "Remove from website" : "Post on website"}
              </Btn>
              <Btn kind="danger" onClick={() => setAsk({ path: "withdraw", danger: true, button: "Withdraw", title: "Withdraw", text: "It disappears from everyone's popup, dashboard and the website. WhatsApp messages already sent stay on people's phones." })}>Withdraw</Btn>
            </>
          )}
          <Btn kind="plain" onClick={onClose}>Close</Btn>
        </>
      }>
      {!d ? <PageLoader /> : (
        <>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            <Pill value={d.status} />
            <span>For: <b>{d.audience === "all" ? "All employees" : `${d.recipient_count} selected`}</b></span>
            <span>Read by: <b>{d.read_count}</b></span>
            {d.published_at && <span>Published {fmtDateTime(d.published_at)} by {d.published_by || "-"}</span>}
            {d.website_url && <a href={d.website_url} target="_blank" rel="noopener noreferrer" className={link}>Open on website</a>}
          </div>
          <div className="border border-[#d0d0d0] p-3"><NoticeBody n={d} /></div>
          {d.recipients.length > 0 && (
            <div className="max-h-[260px] overflow-auto">
              <GridTable rowKey="employee_id" rows={d.recipients} columns={[
                { key: "emp_code", header: "Emp Code" },
                { key: "full_name", header: "Name" },
                { key: "department", header: "Department", render: (r) => r.department || "-" },
                { key: "read", header: "Read in ERP", render: (r) => (r.read ? "Yes" : r.has_login ? "Not yet" : "No login") },
                { key: "whatsapp", header: "WhatsApp", render: (r) => (r.whatsapp ? <span className={["failed", "no number"].includes(r.whatsapp) ? "text-[#9c2b27]" : ""}>{WA[r.whatsapp] || r.whatsapp}</span> : "-") },
              ]} />
            </div>
          )}
        </>
      )}
    </HrDialog>
  );
}

/** Circular / Notice page. HR (View / Edit) manages them; everyone else reads their own. */
export default function NoticeScreen({ kind }) {
  const router = useRouter();
  const [perms] = useState(() => getLocalStorage("permissions") || {});
  const page = kind.toLowerCase();
  const canEdit = !!perms[`${page}.EDIT`];
  const [hr] = useState(isHrLogin); // others with Edit write drafts; HR checks and publishes
  const canManage = canEdit || (hr && !!perms[`${page}.VIEW`]);
  const [tab, setTab] = useState(canManage ? "manage" : "mine");
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null);
  const my = useMyNotices({ kind });

  const load = useCallback(() => hrCall({ url: N.BASE, params: { kind } }).then((r) => setRows(r?.data || [])), [kind]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    if (canManage) load();
  }, [canManage, load]);

  const edit = async (n) => {
    const r = await hrCall({ url: `${N.BASE}/${n.id}` });
    if (r?.data) setForm({ notice: r.data });
  };
  const remove = async (n) => {
    if (!window.confirm(`Delete the draft "${n.title}"?`)) return;
    if (await hrCall({ url: `${N.BASE}/${n.id}`, method: "DELETE" }, { success: true })) load();
  };

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="p-3">
        {canManage && (
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: "manage", label: hr ? `All ${page}s` : "My drafts", count: rows?.length },
            { value: "mine", label: "For me", count: my?.filter((n) => !n.read).length || undefined },
          ]} />
        )}
        {tab === "mine" ? (
          <Section title={`${kind}s`}>
            {!my ? <PageLoader /> : <MyNoticeList rows={my} empty={`No ${page}s for you yet.`} />}
          </Section>
        ) : !rows ? <PageLoader /> : (
          <Section title={`${kind}s`} right={canEdit && <Btn size="sm" onClick={() => setForm({})}>New {kind}</Btn>}>
            <GridTable empty={`No ${page}s yet.`} rows={rows} columns={[
              { key: "ref_no", header: "Ref No", width: 140, render: (n) => <button type="button" className={link} onClick={() => setOpen(n)}>{n.ref_no}</button> },
              { key: "title", header: "Title" },
              { key: "audience", header: "For", width: 130, render: (n) => (n.audience === "all" ? "All employees" : `${n.recipient_count} selected`) },
              { key: "published_at", header: "Published", width: 110, render: (n) => fmtDate(n.published_at) },
              { key: "read_count", header: "Read by", width: 70, align: "right", render: (n) => (n.status === "Draft" ? "-" : n.read_count) },
              { key: "whatsapp", header: "WhatsApp", width: 80, render: (n) => (n.send_whatsapp ? "Yes" : "No") },
              { key: "website", header: "Website", width: 90, render: (n) => (n.website_url ? <a href={n.website_url} target="_blank" rel="noopener noreferrer" className={link}>Open page</a> : n.on_website && n.status === "Draft" ? "On publish" : "No") },
              { key: "status", header: "Status", width: 95, render: (n) => <Pill value={n.status} /> },
              { key: "act", header: "", width: 130, render: (n) => (canEdit && n.status === "Draft" ? (
                <div className="flex gap-1">
                  <Btn size="sm" kind="plain" onClick={() => edit(n)}>Edit</Btn>
                  <Btn size="sm" kind="danger" onClick={() => remove(n)}>Delete</Btn>
                </div>
              ) : <Btn size="sm" kind="plain" onClick={() => setOpen(n)}>Open</Btn>) },
            ]} />
          </Section>
        )}
      </div>
      {form && <NoticeFormDialog kind={kind} notice={form.notice} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
      {open && <Details n={open} canEdit={canEdit && hr} onClose={() => setOpen(null)} onChanged={load} />}
    </HeaderWrapper>
  );
}
