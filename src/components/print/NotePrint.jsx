"use client";
import { DOCX_FONT } from "@/config/fonts.config";

import { useEffect, useRef, useState } from "react";
import { useParams }      from "next/navigation";
import Image              from "next/image";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import { publicRequest }  from "@/lib/publicRequest";
import { API_ENDPOINTS }  from "@/config/api.config";
import PrintTopBar        from "@/components/print/PrintTopBar";
import { date, downloadDocument } from "@/lib/excel/erpExcel";
import { noteDocument, orderNoOf } from "@/lib/excel/parts";
import PrintErrorPage     from "@/components/print/PrintErrorPage";
import { SIZE, WEIGHT, COLOR, FmtNum, fmt } from "@/components/print/printStyles";
import { amountToWordsIN } from "@/lib/amountToWords";

// What differs between the two notes; the paper is the same.
const NOTES = {
  debit: {
    title: "Debit Note", short: "DN", file: "DebitNote", no: "debitNoteNo", party: "Vendor", order: "Order Number",
    url: API_ENDPOINTS.FINANCE.DEBIT_NOTE.GET_BY_UUID, other: ["Credit Note", "creditNoteNo", "creditNoteDate"],
  },
  credit: {
    title: "Credit Note", short: "CN", file: "CreditNote", no: "creditNoteNo", party: "Client", order: "Sale Order No",
    url: API_ENDPOINTS.FINANCE.CREDIT_NOTE.GET_BY_UUID, other: ["Debit Note", "debitNoteNo", "debitNoteDate"],
  },
};

const COLS = [["SL", 5], ["CC Code", 11], ["CC Name & Reason", 50], ["GST %", 12], ["Amount (₹)", 22]];

/** Top of the note: [left rows, right rows] of [label, value]. */
function infoOf(n, d) {
  const [other, otherNo, otherDate] = n.other;
  const partyBill = d.partyInvoiceNo && [d.partyInvoiceNo, d.partyInvoiceDate && `(${fmt.date(d.partyInvoiceDate)})`].filter(Boolean).join(" ");
  return [
    [
      [`${n.short} No.`, d[n.no]],
      ["Entry Date", fmt.date(d.entryDate)],
      ["Invoice No", d.invoiceNo],
      ["Invoice Date", d.invoiceDate && fmt.date(d.invoiceDate)],
      ...(n.short === "DN" ? [["Party Bill No", partyBill]] : []),
      ["Project Code", d.projectCode],
    ],
    [
      [n.order, orderNoOf(d)],
      ["Order Date", d.orderDate && fmt.date(d.orderDate)],
      [`${n.party} Name`, d.vendorName],
      [`${n.party} GSTIN`, d.vendorGstn],
      ...(d[otherNo] ? [[`${other} No`, d[otherNo]], [`${other} Date`, d[otherDate] && fmt.date(d[otherDate])]] : []),
    ],
  ];
}

/** Lines at their basic amount, then the GST lines: the column adds up to the total. */
function sumsOf(d) {
  const items = d.items || [];
  const gst   = (d.gstLines || []).filter((l) => l.isSelected && Number(l.gstAmount || 0) > 0);
  const basic = items.reduce((t, it) => t + Number(it.basicAmount || 0), 0);
  const tax   = gst.reduce((t, l) => t + Number(l.gstAmount || 0), 0);
  return { items, gst, basic, tax, total: Math.round((basic + tax) * 100) / 100 };
}

/* ── helpers ───────────────────────────────────────────────────────────────── */
const LBL = `${SIZE.labelText} ${WEIGHT.semibold} text-gray-800`;
const VAL = `${SIZE.labelText} text-gray-700`;
const B   = "border border-[#b0b0b0]";

function InfoRow({ label, value }) {
  return (
    <p className={VAL}>
      <span className={LBL}>{label}</span> : {value || "-"}
    </p>
  );
}

function SigRow({ label, name, dateStr }) {
  return (
    <div className="flex items-baseline py-[1px]">
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-700 w-[140px] min-w-[140px]`}>{label}</span>
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-700 mr-2`}>:</span>
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-900`}>{name || "-"}</span>
      {dateStr && dateStr !== "-" && (
        <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-500 ml-3`}>[{dateStr}]</span>
      )}
    </div>
  );
}

function printAsPDF() { window.print(); }

/* ── DOCX export ───────────────────────────────────────────────────────────── */
async function downloadDocx(n, data, uuid, qrCanvasRef) {
  const {
    Document, Packer, Paragraph, Table, TableRow, TableCell,
    TextRun, ImageRun, WidthType, ShadingType, BorderStyle,
  } = await import("docx");

  let logoBuffer = null;
  try { const r = await fetch("/assets/pdf-images/erp_company_img_pdf.png"); logoBuffer = await r.arrayBuffer(); } catch (_) {}
  let qrBuffer = null;
  try { const c = qrCanvasRef?.current; if (c) { const d = c.toDataURL("image/png"); qrBuffer = await fetch(d).then(r => r.arrayBuffer()); } } catch (_) {}

  const run      = (text, opts = {}) => new TextRun({ text: String(text ?? "-"), font: DOCX_FONT, size: 20, ...opts });
  const nilB     = { style: BorderStyle.NIL, size: 0, color: "auto" };
  const nilBords = { top: nilB, bottom: nilB, left: nilB, right: nilB, insideH: nilB, insideV: nilB };
  const tblB     = { style: BorderStyle.SINGLE, size: 4, color: "B0B0B0" };
  const tblBords = { top: tblB, bottom: tblB, left: tblB, right: tblB, insideH: tblB, insideV: tblB };
  const headShd  = { type: ShadingType.CLEAR, color: "D3D3D3", fill: "D3D3D3" };
  const totalShd = { type: ShadingType.CLEAR, color: "F2B07E", fill: "F2B07E" };
  const PAGE_W   = 10466;

  // Header table
  const hLogoW = 2600; const hQrW = 2400; const hSpW = PAGE_W - hLogoW - hQrW;
  const logoContent = logoBuffer
    ? [new ImageRun({ data: logoBuffer, transformation: { width: 180, height: 90 }, type: "png" })]
    : [run("DISHAAN HI-TECH", { bold: true, size: 22 })];
  const qrImage = qrBuffer ? new ImageRun({ data: qrBuffer, transformation: { width: 68, height: 68 }, type: "png" }) : null;

  const headerTable = new Table({
    columnWidths: [hLogoW, hSpW, hQrW], width: { size: PAGE_W, type: WidthType.DXA }, borders: nilBords,
    rows: [new TableRow({ children: [
      new TableCell({ children: [new Paragraph({ children: logoContent })], width: { size: hLogoW, type: WidthType.DXA }, borders: nilBords, margins: { top: 60, bottom: 60, left: 80, right: 80 } }),
      new TableCell({ children: [new Paragraph({ text: "" })], width: { size: hSpW, type: WidthType.DXA }, borders: nilBords }),
      new TableCell({
        children: [
          new Paragraph({ children: [run(n.title.toUpperCase(), { bold: true, size: 36 })] }),
          ...(qrImage ? [new Paragraph({ children: [qrImage] })] : []),
          new Paragraph({ children: [run("www.dishaanhitech.com", { size: 16, color: "4B5563" })] }),
        ],
        width: { size: hQrW, type: WidthType.DXA }, borders: nilBords, margins: { top: 60, bottom: 60, left: 80, right: 80 },
      }),
    ]})],
  });

  // Info table
  const iL = 1600; const iV = 2400; const iG = 1000; const iR = 1600;
  const iW = PAGE_W - iL - iV - iG - iR;
  const ic = (paras, w) => new TableCell({ children: paras, width: { size: w, type: WidthType.DXA }, borders: nilBords, margins: { top: 40, bottom: 40, left: 60, right: 60 } });

  const [leftInfo, rightInfo] = infoOf(n, data);
  const maxRows = Math.max(leftInfo.length, rightInfo.length);
  const infoTable = new Table({
    columnWidths: [iL, iV, iG, iR, iW], width: { size: PAGE_W, type: WidthType.DXA }, borders: nilBords,
    rows: Array.from({ length: maxRows }, (_, i) => {
      const l = leftInfo[i]  || ["", ""];
      const r = rightInfo[i] || ["", ""];
      return new TableRow({ children: [
        ic([new Paragraph({ children: [run(l[0], { bold: true })] })], iL),
        ic([new Paragraph({ children: [run(l[0] ? `: ${l[1] || "-"}` : "")] })],   iV),
        ic([new Paragraph({ text: "" })], iG),
        ic([new Paragraph({ children: [run(r[0], { bold: true })] })], iR),
        ic([new Paragraph({ children: [run(r[0] ? `: ${r[1] || "-"}` : "")] })],  iW),
      ]});
    }),
  });

  const cW = COLS.map(([, p]) => Math.round(PAGE_W * p / 100));
  cW[2] += PAGE_W - cW.reduce((a, b) => a + b, 0);

  const tc = (content, w, bold = false, shading, align = "left") => {
    const children = Array.isArray(content)
      ? content
      : [new Paragraph({ alignment: align, children: [run(String(content ?? ""), { bold, size: bold ? 20 : 18 })] })];
    return new TableCell({ children, width: { size: w, type: WidthType.DXA }, shading: shading || undefined, margins: { top: 50, bottom: 50, left: 70, right: 70 } });
  };
  const nc = (val, w, bold = false, shading) => tc(fmt.number(val), w, bold, shading, "right");

  const { items, gst, basic, tax, total } = sumsOf(data);
  // name, reason and description, one below the other
  const textLines = (texts) => texts.filter(Boolean).map((t) => new Paragraph({ children: [run(t, { size: 18 })] }));

  const mainTable = new Table({
    columnWidths: cW, width: { size: PAGE_W, type: WidthType.DXA }, borders: tblBords,
    rows: [
      new TableRow({ tableHeader: true, children: COLS.map(([h], i) => tc(h, cW[i], true, headShd, "center")) }),
      ...items.map((it, idx) => new TableRow({ cantSplit: true, children: [
        tc(idx + 1,   cW[0], false, undefined, "center"),
        tc(it.ccCode, cW[1]),
        tc(textLines([it.ccName || "-", it.reason, it.description]), cW[2]),
        tc(`${it.gstPercent || 0}%`, cW[3], false, undefined, "center"),
        nc(it.basicAmount, cW[4], true),
      ]})),
      ...gst.map((l) => new TableRow({ children: [
        tc("",       cW[0]),
        tc(l.ccCode, cW[1]),
        tc(l.ccName, cW[2]),
        tc(`${l.percent}%`, cW[3], false, undefined, "center"),
        nc(l.gstAmount, cW[4], true),
      ]})),
      // Totals
      new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run("Basic Total", { bold: true })] })], columnSpan: 3, width: { size: cW[0]+cW[1]+cW[2], type: WidthType.DXA }, borders: tblBords, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run(fmt.number(basic), { bold: true })] })], columnSpan: 2, width: { size: cW[3]+cW[4], type: WidthType.DXA }, borders: tblBords, shading: headShd, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
      ]}),
      new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run("GST Total", { bold: true })] })], columnSpan: 3, width: { size: cW[0]+cW[1]+cW[2], type: WidthType.DXA }, borders: tblBords, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run(fmt.number(tax), { bold: true })] })], columnSpan: 2, width: { size: cW[3]+cW[4], type: WidthType.DXA }, borders: tblBords, shading: headShd, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
      ]}),
      new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run("TOTAL AMOUNT (Rs.)", { bold: true, size: 20 })] })], columnSpan: 3, width: { size: cW[0]+cW[1]+cW[2], type: WidthType.DXA }, borders: tblBords, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run(fmt.number(total), { bold: true, size: 20 })] })], columnSpan: 2, width: { size: cW[3]+cW[4], type: WidthType.DXA }, borders: tblBords, shading: totalShd, margins: { top: 50, bottom: 50, left: 70, right: 70 } }),
      ]}),
      new TableRow({ children: [
        new TableCell({
          children: [new Paragraph({ children: [run("Amount in Words: ", { bold: true }), run(total > 0 ? amountToWordsIN(total) : "-", { italics: true })] })],
          columnSpan: 5, width: { size: PAGE_W, type: WidthType.DXA }, borders: tblBords,
          margins: { top: 50, bottom: 50, left: 80, right: 80 },
        }),
      ]}),
      ...(data.remarks ? [new TableRow({ children: [
        new TableCell({
          children: [new Paragraph({ children: [run("Remarks: ", { bold: true }), run(data.remarks)] })],
          columnSpan: 5, width: { size: PAGE_W, type: WidthType.DXA }, borders: tblBords,
          margins: { top: 50, bottom: 50, left: 80, right: 80 },
        }),
      ]})] : []),
    ],
  });

  const doc = new Document({
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: [
      headerTable,
      new Paragraph({ text: "", spacing: { after: 80 } }),
      infoTable,
      new Paragraph({ text: "", spacing: { after: 80 } }),
      mainTable,
      new Paragraph({ text: "", spacing: { after: 200 } }),
      ...[
        ["Created By",   data.createdBy,   fmt.dateTime(data.createdAt)],
        ["Submitted By", data.submittedBy, fmt.dateTime(data.submittedAt)],
        ["Approved By",  data.approvedBy,  fmt.dateTime(data.finalApprovedAt)],
      ].map(([lbl, name, date]) => new Paragraph({
        children: [
          run(lbl, { color: "374151" }),
          run(" : ", { color: "374151" }),
          run(name || "-"),
          ...(date && date !== "-" ? [run(`  [${date}]`, { color: "6B7280", size: 18 })] : []),
        ],
        spacing: { after: 60 },
      })),
    ]}],
  });

  const blob = await Packer.toBlob(doc);
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `${n.file}_${String(data[n.no] || uuid).replace(/[\\/:*?"<>|]+/g, "-")}.docx`;   // CN/SIRO/01 → CN-SIRO-01
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Main Page ─────────────────────────────────────────────────────────────── */
// ─── Excel ───────────────────────────────────────────────────────────────────
function downloadExcel(n, data) {
  const [other, otherNo, otherDate] = n.other;
  const note = noteDocument(data, {
    title: n.title.toUpperCase(), no: data[n.no], date: data.entryDate, short: n.short, party: n.party,
    against: data[otherNo] && [`${other} No`, data[otherNo], `${other} Date`, date(data[otherDate])],
  });
  return downloadDocument({ ...note, file: `${n.title.replace(" ", "_")}_${data[n.no] || "print"}`, sheet: n.title, words: note.total > 0 ? amountToWordsIN(note.total) : "" });
}

/** note: "debit" | "credit" */
export default function NotePrint({ note }) {
  const n = NOTES[note];
  const { uuid }  = useParams();
  const [data,    setData]    = useState(null);
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(true);
  const qrCanvasRef = useRef(null);

  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    if (!uuid) return;
    publicRequest({ url: `${n.url}${uuid}` })
      .then((res) => setData(res.data))
      .catch((err) => setError({ status: err.status, message: err.message }))
      .finally(() => setLoading(false));
  }, [uuid, n.url]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
          <p className="text-[13px] text-gray-500">Loading document…</p>
        </div>
      </div>
    );
  }

  if (error || !data) return <PrintErrorPage status={error?.status} message={error?.message} />;

  const { items, gst, basic, tax, total } = sumsOf(data);
  const [left, right] = infoOf(n, data);

  return (
    <>
      <PrintTopBar
        title={`${n.title} — ${data[n.no] || ""}`}
        onDownloadPDF={printAsPDF} onDownloadExcel={() => downloadExcel(n, data)}
        onDownloadDocx={() => downloadDocx(n, data, uuid, qrCanvasRef)}
      />

      <div className="bg-gray-100 py-6 px-3 print:p-0 print:bg-white">
        <div
          className="bg-white max-w-[960px] mx-auto shadow-md print:shadow-none print:max-w-none"
          style={{ fontFamily: "var(--font-print), sans-serif" }}
        >

          {/* HEADER */}
          <div className="flex items-center px-6 pt-4 pb-3">
            <div className="w-[150px] shrink-0">
              <Image src="/assets/pdf-images/erp_company_img_pdf.png" alt="Company Logo"
                width={150} height={75} className="object-contain" priority />
            </div>
            <div className="flex-1 flex items-center justify-center">
              <h1 className={`${SIZE.pageTitle} ${WEIGHT.bold} tracking-widest text-gray-900 uppercase`}>
                {n.title}
              </h1>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className={`${SIZE.subText} text-gray-600`}>www.dishaanhitech.com</span>
              <div className="relative p-[5px]">
                <span className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-gray-900" />
                <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-gray-900" />
                <span className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-gray-900" />
                <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-gray-900" />
                <QRCodeSVG value={pageUrl} size={64} bgColor="#ffffff" fgColor="#000000" level="M" />
              </div>
            </div>
          </div>

          {/* INFO */}
          <div className="grid px-6 pb-3" style={{ gridTemplateColumns: "50% 50%" }}>
            <div className="space-y-0.5">{left.map(([l, v]) => <InfoRow key={l} label={l} value={v} />)}</div>
            <div className="space-y-0.5 pl-6">{right.map(([l, v]) => <InfoRow key={l} label={l} value={v} />)}</div>
          </div>

          {/* ITEMS TABLE */}
          <div className="px-6 pb-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                <colgroup>{COLS.map(([h, p]) => <col key={h} style={{ width: `${p}%` }} />)}</colgroup>
                <thead>
                  <tr className={COLOR.tableHeadBg}>
                    {COLS.map(([h]) => (
                      <th key={h} className={`${B} px-2 py-1.5 text-center ${SIZE.tableHead} font-semibold text-gray-900`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={idx} className={idx % 2 === 0 ? COLOR.tableRowOdd : COLOR.tableRowEven} style={{ breakInside: "avoid" }}>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-center`}>{idx + 1}</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell}`}>{it.ccCode || "-"}</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell}`} style={{ wordBreak: "break-word" }}>
                        <span className="font-medium">{it.ccName || "-"}</span>
                        {it.reason && <div>{it.reason}</div>}
                        {it.description && <span className="block text-[11px] text-gray-500">{it.description}</span>}
                      </td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-center`}>{it.gstPercent || 0}%</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-right font-semibold`}><FmtNum value={it.basicAmount} /></td>
                    </tr>
                  ))}

                  {/* GST lines in use */}
                  {gst.map((l, idx) => (
                    <tr key={`gst-${idx}`} className={(items.length + idx) % 2 === 0 ? COLOR.tableRowOdd : COLOR.tableRowEven}>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell}`} />
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell}`}>{l.ccCode}</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell}`}>{l.ccName}</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-center`}>{l.percent}%</td>
                      <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-right font-semibold`}><FmtNum value={l.gstAmount} /></td>
                    </tr>
                  ))}

                  {/* Basic Total */}
                  <tr>
                    <td colSpan={3} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 600 }} className={`${SIZE.tableCell} text-right`}>Basic Total</td>
                    <td colSpan={2} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 600, backgroundColor: "#D3D3D3" }} className={`${SIZE.tableCell} text-right`}><FmtNum value={basic} /></td>
                  </tr>

                  {/* GST Total */}
                  <tr>
                    <td colSpan={3} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 600 }} className={`${SIZE.tableCell} text-right`}>GST Total</td>
                    <td colSpan={2} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 600, backgroundColor: "#D3D3D3" }} className={`${SIZE.tableCell} text-right`}><FmtNum value={tax} /></td>
                  </tr>

                  {/* Grand Total */}
                  <tr>
                    <td colSpan={3} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 700 }} className={SIZE.tableCell + " text-right"}>TOTAL AMOUNT (Rs.)</td>
                    <td colSpan={2} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 700, backgroundColor: "#F2B07E" }} className={SIZE.tableCell + " text-right"}><FmtNum value={total} /></td>
                  </tr>

                  {/* Amount in Words */}
                  <tr>
                    <td colSpan={5} style={{ border: "1px solid #b0b0b0", borderTop: "none", padding: "4px 8px" }} className={SIZE.labelText}>
                      <span style={{ fontWeight: 700 }}>Amount in Words: </span>
                      {total > 0 ? amountToWordsIN(total) : "-"}
                    </td>
                  </tr>

                  {/* Remarks */}
                  {data.remarks && (
                    <tr>
                      <td colSpan={5} style={{ border: "1px solid #b0b0b0", borderTop: "none", padding: "4px 8px" }} className={SIZE.labelText}>
                        <span style={{ fontWeight: 700 }}>Remarks: </span>
                        {data.remarks}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

{/* ── AUDIT TRAIL + PHYSICAL SIGNATURES ── */}
          <div className="px-6 pt-3 pb-5" style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr", gridTemplateRows: "auto auto auto", columnGap: "32px", rowGap: 0 }}>

            {/* col 1 spans rows 1-2: audit trail */}
            <div style={{ gridColumn: 1, gridRow: "1 / 3" }}>
              <SigRow label="Created By"   name={data.createdBy}   dateStr={fmt.dateTime(data.createdAt)} />
              <SigRow label="Submitted By" name={data.submittedBy} dateStr={fmt.dateTime(data.submittedAt)} />
              <SigRow label="Approved By"  name={data.approvedBy}  dateStr={fmt.dateTime(data.finalApprovedAt)} />
            </div>

            {/* row 1 col 2-3: empty space above line */}
            <div style={{ gridColumn: 2, gridRow: 1 }} />
            <div style={{ gridColumn: 3, gridRow: 1 }} />

            {/* row 2 col 2-3: the line, aligned with bottom of last audit row */}
            <div style={{ gridColumn: 2, gridRow: 2, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
              <div style={{ borderTop: "1px solid #1f2937" }} />
            </div>
            <div style={{ gridColumn: 3, gridRow: 2, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
              <div style={{ borderTop: "1px solid #1f2937" }} />
            </div>

            {/* row 3 col 2-3: labels below the line */}
            {["Verified By", "Prepared By"].map((lbl, i) => (
              <p key={lbl} style={{ gridColumn: i + 2, gridRow: 3 }}
                className={`mt-0.5 text-center ${SIZE.labelText} ${WEIGHT.bold} text-gray-800 uppercase tracking-wider`}
              >{lbl}</p>
            ))}

          </div>

        </div>
      </div>

      {/* Hidden QR canvas for DOCX */}
      <div style={{ position: "fixed", left: "-9999px", top: 0 }}>
        <QRCodeCanvas ref={qrCanvasRef} value={pageUrl} size={80} />
      </div>

      <style>{`
        @page {
          size: A4 landscape;
          margin: 8mm 8mm 12mm 8mm;
          @bottom-center {
            content: counter(page, decimal-leading-zero) " of " counter(pages, decimal-leading-zero);
            font-size: 9pt; color: #6b7280; font-family: ${DOCX_FONT}, sans-serif;
          }
        }
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          html, body, body > * { background: white !important; margin: 0 !important; }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:max-w-none { max-width: none !important; }
        }
      `}</style>
    </>
  );
}
