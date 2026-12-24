"use client";
import { DOCX_FONT } from "@/config/fonts.config";

import { useEffect, useRef, useState } from "react";
import { useParams }     from "next/navigation";
import Image             from "next/image";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import { publicRequest } from "@/lib/publicRequest";
import { API_ENDPOINTS } from "@/config/api.config";
import PrintTopBar       from "@/components/print/PrintTopBar";
import { date, downloadDocument } from "@/lib/excel/erpExcel";
import { amount, approvals } from "@/lib/excel/parts";
import PrintErrorPage    from "@/components/print/PrintErrorPage";
import { SIZE, WEIGHT, COLOR, FmtNum, fmt } from "@/components/print/printStyles";
import { amountToWordsIN } from "@/lib/amountToWords";

/* ── helpers ────────────────────────────────────────────────────────────────── */
const LBL = `${SIZE.labelText} ${WEIGHT.semibold} text-gray-800`;
const VAL = `${SIZE.labelText} text-gray-700`;
const B   = "border border-[#b0b0b0]";

function InfoRow({ label, value }) {
  return (
    <p className={VAL}>
      <span className={LBL}>{label}</span> : {value || "—"}
    </p>
  );
}

function SigRow({ label, name, dateStr }) {
  return (
    <div className="flex items-baseline py-[1px]">
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-700 w-[140px] min-w-[140px]`}>{label}</span>
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-700 mr-2`}>:</span>
      <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-900`}>{name || "—"}</span>
      {dateStr && dateStr !== "-" && (
        <span className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-500 ml-3`}>[{dateStr}]</span>
      )}
    </div>
  );
}

function printAsPDF() { window.print(); }

/* ── transfer-type helper ───────────────────────────────────────────────────── */
function getTransferType(lines = []) {
  const dr = lines.find((l) => l.drCr === "Dr");
  const cr = lines.find((l) => l.drCr === "Cr");
  if (!dr || !cr) return "—";
  return `${dr.accountType || "?"} → ${cr.accountType || "?"}`;
}

/* ── DOCX export ────────────────────────────────────────────────────────────── */
async function downloadDocx(data, uuid, qrCanvasRef) {
  const {
    Document, Packer, Paragraph, Table, TableRow, TableCell,
    TextRun, ImageRun, WidthType, ShadingType, BorderStyle,
  } = await import("docx");

  let logoBuffer = null;
  try { const r = await fetch("/assets/pdf-images/erp_company_img_pdf.png"); logoBuffer = await r.arrayBuffer(); } catch (_) {}
  let qrBuffer = null;
  try {
    const c = qrCanvasRef?.current;
    if (c) { const d = c.toDataURL("image/png"); qrBuffer = await fetch(d).then((r) => r.arrayBuffer()); }
  } catch (_) {}

  const run = (text, opts = {}) => new TextRun({ text: String(text ?? "—"), font: DOCX_FONT, size: 20, ...opts });
  const nilB       = { style: BorderStyle.NIL, size: 0, color: "auto" };
  const nilBorders = { top: nilB, bottom: nilB, left: nilB, right: nilB, insideH: nilB, insideV: nilB };
  const tblBorder  = { style: BorderStyle.SINGLE, size: 4, color: "B0B0B0" };
  const tblBorders = { top: tblBorder, bottom: tblBorder, left: tblBorder, right: tblBorder, insideH: tblBorder, insideV: tblBorder };
  const noB        = { style: BorderStyle.NIL, size: 0, color: "auto" };
  const headShading = { type: ShadingType.CLEAR, color: "D3D3D3", fill: "D3D3D3" };
  const totShading  = { type: ShadingType.CLEAR, color: "D9D9D9", fill: "D9D9D9" };

  const PAGE_W = 9638; // A4 portrait usable width in twips at 1cm margins

  // ── Header ────────────────────────────────────────────────────────────────
  const hLogoW = 2600; const hQrW = 2400; const hSpacerW = PAGE_W - hLogoW - hQrW;
  const logoContent = logoBuffer
    ? [new ImageRun({ data: logoBuffer, transformation: { width: 150, height: 75 }, type: "png" })]
    : [run("DISHAAN HI-TECH", { bold: true, size: 22 })];
  const qrImage = qrBuffer
    ? new ImageRun({ data: qrBuffer, transformation: { width: 68, height: 68 }, type: "png" })
    : null;

  const headerTable = new Table({
    columnWidths: [hLogoW, hSpacerW, hQrW],
    width: { size: PAGE_W, type: WidthType.DXA },
    borders: nilBorders,
    rows: [new TableRow({ children: [
      new TableCell({ children: [new Paragraph({ children: logoContent })], width: { size: hLogoW, type: WidthType.DXA }, borders: nilBorders, margins: { top: 60, bottom: 60, left: 80, right: 80 } }),
      new TableCell({ children: [new Paragraph({ text: "" })],              width: { size: hSpacerW, type: WidthType.DXA }, borders: nilBorders }),
      new TableCell({
        children: [
          new Paragraph({ children: [run("CONTRA ENTRY", { bold: true, size: 36 })] }),
          ...(qrImage ? [new Paragraph({ children: [qrImage] })] : []),
          new Paragraph({ children: [run("www.dishaanhitech.com", { size: 16, color: "4B5563" })] }),
        ],
        width: { size: hQrW, type: WidthType.DXA }, borders: nilBorders, margins: { top: 60, bottom: 60, left: 80, right: 80 },
      }),
    ]})],
  });

  // ── Info 2-col ────────────────────────────────────────────────────────────
  const iL = 1800; const iV = 2200; const iG = 800; const iR = 1600;
  const iW = PAGE_W - iL - iV - iG - iR;
  const infoCell = (paras, w) => new TableCell({ children: paras, width: { size: w, type: WidthType.DXA }, borders: nilBorders, margins: { top: 40, bottom: 40, left: 60, right: 60 } });

  const drLine = (data.lines || []).find((l) => l.drCr === "Dr") || {};
  const crLine = (data.lines || []).find((l) => l.drCr === "Cr") || {};

  const leftInfo  = [
    ["Voucher No",     data.voucherNo   || "—"],
    ["Entry Date",     fmt.date(data.entryDate)],
    ["Transfer Type",  getTransferType(data.lines)],
    ["Status",         data.workflowStatus || "—"],
  ];
  const rightInfo = [
    ["Debit From",  drLine.accountName || "—"],
    ["Credit To",   crLine.accountName || "—"],
    ...(data.remarks ? [["Remarks", data.remarks]] : []),
  ];

  const maxRows = Math.max(leftInfo.length, rightInfo.length);
  const infoTable = new Table({
    columnWidths: [iL, iV, iG, iR, iW],
    width: { size: PAGE_W, type: WidthType.DXA },
    borders: nilBorders,
    rows: Array.from({ length: maxRows }, (_, i) => {
      const left  = leftInfo[i]  || ["", ""];
      const right = rightInfo[i] || ["", ""];
      return new TableRow({ children: [
        infoCell([new Paragraph({ children: [run(left[0],  { bold: true })] })], iL),
        infoCell([new Paragraph({ children: [run(`: ${left[1] || "—"}`)] })],   iV),
        infoCell([new Paragraph({ text: "" })], iG),
        infoCell([new Paragraph({ children: [run(right[0], { bold: true })] })], iR),
        infoCell([new Paragraph({ children: [run(`: ${right[1] || "—"}`)] })],  iW),
      ]});
    }),
  });

  // ── Contra lines table ────────────────────────────────────────────────────
  // Columns: Dr/Cr | Particulars | Ac. Type | Opening | Debit | Credit | Closing
  const cW = [0.07, 0.30, 0.11, 0.13, 0.13, 0.13, 0.13].map((p) => Math.round(PAGE_W * p));
  cW[1] += PAGE_W - cW.reduce((a, b) => a + b, 0); // absorb rounding

  const tCell = (content, w, bold = false, shading, align = "left") =>
    new TableCell({
      children: [new Paragraph({ alignment: align, children: [run(String(content ?? ""), { bold, size: bold ? 20 : 18 })] })],
      width: { size: w, type: WidthType.DXA },
      shading: shading || undefined,
      margins: { top: 50, bottom: 50, left: 70, right: 70 },
    });

  const numCell = (val, w, bold = false, shading) =>
    tCell(fmt.number(val), w, bold, shading, "right");

  const lines = (data.lines || []).slice().sort((a, b) => a.slNo - b.slNo);
  const totalDebit  = lines.reduce((s, l) => s + Number(l.debitAmount  || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.creditAmount || 0), 0);

  const linesTable = new Table({
    columnWidths: cW,
    width: { size: PAGE_W, type: WidthType.DXA },
    borders: tblBorders,
    rows: [
      // Header
      new TableRow({ tableHeader: true, children:
        ["Dr./Cr.", "Particulars", "Ac. Type", "Opening (₹)", "Debit (₹)", "Credit (₹)", "Closing (₹)"].map((h, i) =>
          tCell(h, cW[i], true, headShading, "center")
        ),
      }),
      // Data rows
      ...lines.map((l) => {
        const shading = l.drCr === "Dr" ? drShading : crShading;
        return new TableRow({ children: [
          tCell(l.drCr,           cW[0], true,  shading, "center"),
          tCell(l.accountName,    cW[1], false, shading),
          tCell(l.accountType,    cW[2], false, shading, "center"),
          numCell(l.openingBalance, cW[3], false, undefined),
          numCell(l.debitAmount,    cW[4], l.drCr === "Dr"),
          numCell(l.creditAmount,   cW[5], l.drCr === "Cr"),
          numCell(l.closingBalance, cW[6]),
        ]});
      }),
      // Total row
      new TableRow({ children: [
        tCell("TOTAL", cW[0] + cW[1] + cW[2] + cW[3], true, totShading, "right"),
        // override: need manual column span — use a single cell spanning 4 cols
        ...(() => {
          // Build 3 remaining cols manually since docx doesn't let us split easily
          // We'll just make 4 separate cells below
          return [];
        })(),
      ]}),
    ],
  });

  // The total row needs special handling — rebuild it properly
  const totalRow = new TableRow({ children: [
    new TableCell({
      children: [new Paragraph({ alignment: "right", children: [run("TOTAL", { bold: true, size: 20 })] })],
      columnSpan: 4,
      width: { size: cW[0] + cW[1] + cW[2] + cW[3], type: WidthType.DXA },
      shading: totShading,
      margins: { top: 50, bottom: 50, left: 70, right: 70 },
    }),
    numCell(totalDebit,  cW[4], true, totShading),
    numCell(totalCredit, cW[5], true, totShading),
    tCell("",            cW[6], false, totShading),
  ]});

  // Words row
  const wordsRow = new TableRow({ children: [
    new TableCell({
      children: [new Paragraph({ children: [
        run("Amount in Words: ", { bold: true }),
        run(amountToWordsIN(Number(data.totalAmount || 0)), { italic: true }),
      ]})],
      columnSpan: 7,
      width: { size: PAGE_W, type: WidthType.DXA },
      borders: { left: tblBorder, right: tblBorder, top: noB, bottom: tblBorder },
      margins: { top: 50, bottom: 50, left: 80, right: 80 },
    }),
  ]});

  const mainTable = new Table({
    columnWidths: cW,
    width: { size: PAGE_W, type: WidthType.DXA },
    borders: tblBorders,
    rows: [
      // Header
      new TableRow({ tableHeader: true, children:
        ["Dr./Cr.", "Particulars", "Ac. Type", "Opening (₹)", "Debit (₹)", "Credit (₹)", "Closing (₹)"].map((h, i) =>
          tCell(h, cW[i], true, headShading, "center"),
        ),
      }),
      // Data rows
      ...lines.map((l, idx) => {
        const rowShading = idx % 2 === 0 ? undefined : { type: ShadingType.CLEAR, color: "F2F2F2", fill: "F2F2F2" };
        return new TableRow({ children: [
          tCell(l.drCr,               cW[0], true,  rowShading, "center"),
          tCell(l.accountName || "—", cW[1], false, rowShading),
          tCell(l.accountType || "—", cW[2], false, rowShading, "center"),
          numCell(l.openingBalance,   cW[3], false, rowShading),
          numCell(l.debitAmount,      cW[4], l.drCr === "Dr", rowShading),
          numCell(l.creditAmount,     cW[5], l.drCr === "Cr", rowShading),
          numCell(l.closingBalance,   cW[6], false, rowShading),
        ]});
      }),
      // Total
      totalRow,
      // Words
      wordsRow,
    ],
  });

  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
      children: [
        headerTable,
        new Paragraph({ text: "", spacing: { after: 80 } }),
        infoTable,
        new Paragraph({ text: "", spacing: { after: 80 } }),
        mainTable,
        new Paragraph({ text: "", spacing: { after: 200 } }),
        ...["Created By", "Submitted By", "Approved By"].map((lbl, i) => {
          const [name, date] = [
            [data.createdBy,   fmt.dateTime(data.createdAt)],
            [data.submittedBy, fmt.dateTime(data.submittedAt)],
            [data.approvedBy,  fmt.dateTime(data.finalApprovedAt)],
          ][i];
          return new Paragraph({
            children: [
              run(lbl, { color: "374151" }),
              run(" : ", { color: "374151" }),
              run(name || "—"),
              ...(date && date !== "-" ? [run(`  [${date}]`, { color: "6B7280", size: 18 })] : []),
            ],
            spacing: { after: 60 },
          });
        }),
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `ContraEntry_${data.voucherNo || uuid}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Main page ──────────────────────────────────────────────────────────────── */
// ─── Excel ───────────────────────────────────────────────────────────────────
function downloadExcel(data) {
  const lines = (data.lines || []).slice().sort((a, b) => a.slNo - b.slNo);
  const account = (side) => lines.find((l) => l.drCr === side)?.accountName;
  return downloadDocument({
    file: `Contra_Entry_${data.voucherNo || "print"}`, sheet: "Contra Entry",
    title: "CONTRA ENTRY", number: data.voucherNo, status: data.workflowStatus,
    info: [
      ["Voucher No", data.voucherNo, "Entry Date", date(data.entryDate)],
      ["Transfer Type", getTransferType(lines), "", ""],
      ["Debit From", account("Dr"), "Credit To", account("Cr")],
    ],
    blocks: [
      {
        columns: [
          { head: "Dr / Cr", key: "drCr", type: "code", width: 9 },
          { head: "Particulars", key: "accountName", width: 40 },
          { head: "Account Type", key: "accountType", width: 16 },
          amount("Opening (INR)", "openingBalance"),
          { head: "Debit (INR)", get: (l) => (l.drCr === "Dr" ? l.debitAmount : ""), type: "money", width: 17, total: true },
          { head: "Credit (INR)", get: (l) => (l.drCr === "Dr" ? "" : l.creditAmount), type: "money", width: 17, total: true },
          amount("Closing (INR)", "closingBalance"),
        ],
        rows: lines, empty: "No lines",
      },
      data.remarks && { title: "Remarks", text: data.remarks },
    ],
    words: Number(data.totalAmount) > 0 ? amountToWordsIN(data.totalAmount) : "",
    people: approvals(data),
  });
}

export default function ContraEntryPrintPage() {
  const { uuid }  = useParams();
  const [data,    setData]    = useState(null);
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(true);
  const qrCanvasRef = useRef(null);

  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    if (!uuid) return;
    publicRequest({ url: `${API_ENDPOINTS.FINANCE.CONTRA_ENTRY.GET_BY_UUID}${uuid}` })
      .then((res) => setData(res.data))
      .catch((err) => setError({ status: err.status, message: err.message }))
      .finally(() => setLoading(false));
  }, [uuid]);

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

  const lines       = (data.lines || []).slice().sort((a, b) => a.slNo - b.slNo);
  const totalDebit  = lines.reduce((s, l) => s + Number(l.debitAmount  || 0), 0);
  const totalCredit = lines.reduce((s, l) => s + Number(l.creditAmount || 0), 0);
  const totalAmount = Number(data.totalAmount || 0);

  const transferType = getTransferType(lines);
  const B_side = "border-l border-r border-[#b0b0b0]";

  return (
    <>
      <PrintTopBar
        title={`Contra Entry — ${data.voucherNo || ""}`}
        onDownloadPDF={printAsPDF} onDownloadExcel={() => downloadExcel(data)}
        onDownloadDocx={() => downloadDocx(data, uuid, qrCanvasRef)}
      />

      <div className="bg-gray-100 py-6 px-3 print:p-0 print:bg-white">
        <div
          className="bg-white max-w-[820px] mx-auto shadow-md print:shadow-none print:max-w-none"
          style={{ fontFamily: "var(--font-print), sans-serif" }}
        >

          {/* ── HEADER ──────────────────────────────────────────────────── */}
          <div className="flex items-center px-6 pt-4 pb-3">
            <div className="w-[130px] shrink-0">
              <Image
                src="/assets/pdf-images/erp_company_img_pdf.png"
                alt="Company Logo"
                width={130} height={65}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex-1 flex items-center justify-center">
              <h1 className={`${SIZE.pageTitle} ${WEIGHT.bold} tracking-widest text-gray-900 uppercase`}>
                Contra Entry
              </h1>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className={`${SIZE.subText} text-gray-600`}>www.dishaanhitech.com</span>
              <div className="relative p-[5px]">
                <span className="absolute top-0 left-0  w-3 h-3 border-t-2 border-l-2 border-gray-900" />
                <span className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-gray-900" />
                <span className="absolute bottom-0 left-0  w-3 h-3 border-b-2 border-l-2 border-gray-900" />
                <span className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-gray-900" />
                <QRCodeSVG value={pageUrl} size={60} bgColor="#ffffff" fgColor="#000000" level="M" />
              </div>
            </div>
          </div>

          {/* ── INFO SECTION ────────────────────────────────────────────── */}
          <div className="grid px-6 pb-3" style={{ gridTemplateColumns: "50% 50%" }}>
            <div className="space-y-0.5">
              <InfoRow label="Voucher No"     value={data.voucherNo} />
              <InfoRow label="Entry Date"     value={fmt.date(data.entryDate)} />
              <InfoRow label="Transfer Type"  value={transferType} />
              <InfoRow label="Status"         value={data.workflowStatus} />
            </div>
            <div className="space-y-0.5 pl-6">
              {lines.find((l) => l.drCr === "Dr") && (
                <InfoRow label="Debit From" value={lines.find((l) => l.drCr === "Dr")?.accountName} />
              )}
              {lines.find((l) => l.drCr === "Cr") && (
                <InfoRow label="Credit To"  value={lines.find((l) => l.drCr === "Cr")?.accountName} />
              )}
              {data.remarks && (
                <p className={VAL}>
                  <span className={LBL}>Remarks</span> :{" "}
                  <span className="whitespace-pre-wrap">{data.remarks}</span>
                </p>
              )}
            </div>
          </div>

          {/* ── CONTRA LINES TABLE ──────────────────────────────────────── */}
          <div className="px-6 pb-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" style={{ tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "7%"  }} />
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "11%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "13%" }} />
                </colgroup>
                <thead>
                  <tr className={COLOR.tableHeadBg}>
                    {["Dr./Cr.", "Particulars", "Ac. Type", "Opening (₹)", "Debit (₹)", "Credit (₹)", "Closing (₹)"].map((h) => (
                      <th key={h} className={`${B} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, idx) => {
                    const isDr = l.drCr === "Dr";
                    const rowBg = idx % 2 === 0 ? COLOR.tableRowOdd : COLOR.tableRowEven;
                    return (
                      <tr key={idx} className={rowBg}>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-center ${WEIGHT.bold} ${isDr ? "text-[#c0392b]" : "text-[#1a7a3c]"}`}>
                          {l.drCr}
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} ${WEIGHT.medium}`} style={{ wordBreak: "break-word" }}>
                          {l.accountName || "—"}
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-center text-gray-600`}>
                          {l.accountType || "—"}
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-right tabular-nums`} style={{ whiteSpace: "nowrap" }}>
                          <FmtNum value={l.openingBalance} />
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-right tabular-nums ${isDr ? WEIGHT.semibold : "text-gray-400"}`} style={{ whiteSpace: "nowrap" }}>
                          {isDr ? <FmtNum value={l.debitAmount} /> : "—"}
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-right tabular-nums ${!isDr ? WEIGHT.semibold : "text-gray-400"}`} style={{ whiteSpace: "nowrap" }}>
                          {!isDr ? <FmtNum value={l.creditAmount} /> : "—"}
                        </td>
                        <td className={`${B} px-2 py-2 ${SIZE.tableCell} text-right tabular-nums`} style={{ whiteSpace: "nowrap" }}>
                          <FmtNum value={l.closingBalance} />
                        </td>
                      </tr>
                    );
                  })}

                  {/* Total row */}
                  <tr className={`${COLOR.tableHeadBg} ${WEIGHT.bold}`}>
                    <td colSpan={4} className={`${B} px-3 py-1.5 ${SIZE.tableCell} text-right`}>
                      TOTAL
                    </td>
                    <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-right tabular-nums`} style={{ whiteSpace: "nowrap" }}>
                      <FmtNum value={totalDebit} />
                    </td>
                    <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-right tabular-nums`} style={{ whiteSpace: "nowrap" }}>
                      <FmtNum value={totalCredit} />
                    </td>
                    <td className={`${B} px-2 py-1.5 ${SIZE.tableCell} text-right text-gray-500`}>—</td>
                  </tr>

                  {/* Amount in Words */}
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        borderLeft:   "1px solid #b0b0b0",
                        borderRight:  "1px solid #b0b0b0",
                        borderBottom: "1px solid #b0b0b0",
                        borderTop:    "none",
                        padding:      "5px 10px",
                      }}
                      className={SIZE.labelText}
                    >
                      <span className={WEIGHT.bold}>Amount in Words: </span>
                      {totalAmount > 0 ? amountToWordsIN(totalAmount) : "—"}
                    </td>
                  </tr>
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
          size: A4 portrait;
          margin: 8mm 8mm 12mm 8mm;
          @bottom-center {
            content: counter(page, decimal-leading-zero) " of " counter(pages, decimal-leading-zero);
            font-size: 9pt; color: #6b7280; font-family: ${DOCX_FONT}, sans-serif;
          }
        }
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          html, body, body > * { background: white !important; margin: 0 !important; }
          .print\\:hidden   { display: none !important; }
          .print\\:p-0      { padding: 0 !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:shadow-none  { box-shadow: none !important; }
          .print\\:max-w-none  { max-width: none !important; }
        }
      `}</style>
    </>
  );
}
