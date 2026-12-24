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
import { amount, approvals, ccCode, invoiceSums, slNo } from "@/lib/excel/parts";
import PrintErrorPage    from "@/components/print/PrintErrorPage";
import { SIZE, WEIGHT, COLOR, FmtNum, fmt } from "@/components/print/printStyles";
import { amountToWordsIN } from "@/lib/amountToWords";

/* ─── helpers ──────────────────────────────────────────────────────── */
const LBL = `${SIZE.labelText} ${WEIGHT.semibold} text-gray-800`;
const VAL = `${SIZE.labelText} text-gray-700`;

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

async function downloadDocx(data, qrCanvasRef) {
  const {
    Document, Packer, Paragraph, Table, TableRow, TableCell,
    TextRun, ImageRun, WidthType, ShadingType, BorderStyle,
  } = await import("docx");

  let logoBuffer = null;
  try { const r = await fetch("/assets/pdf-images/erp_company_img_pdf.png"); logoBuffer = await r.arrayBuffer(); } catch (_) {}
  let qrBuffer = null;
  try { const c = qrCanvasRef?.current; if (c) { const d = c.toDataURL("image/png"); qrBuffer = await fetch(d).then(r => r.arrayBuffer()); } } catch (_) {}

  const run = (text, opts = {}) => new TextRun({ text: String(text ?? "-"), font: DOCX_FONT, size: 20, ...opts });
  const nilB       = { style: BorderStyle.NIL, size: 0, color: "auto" };
  const nilBorders = { top: nilB, bottom: nilB, left: nilB, right: nilB, insideH: nilB, insideV: nilB };
  const tblBorder  = { style: BorderStyle.SINGLE, size: 4, color: "B0B0B0" };
  const tblBorders = { top: tblBorder, bottom: tblBorder, left: tblBorder, right: tblBorder, insideH: tblBorder, insideV: tblBorder };
  const headShading = { type: ShadingType.CLEAR, color: "D3D3D3", fill: "D3D3D3" };
  const blueShading = { type: ShadingType.CLEAR, color: "B6DDE8", fill: "B6DDE8" };
  const orangeShading = { type: ShadingType.CLEAR, color: "F2B07E", fill: "F2B07E" };

  const PAGE_W = 10466;
  const logoContent = logoBuffer
    ? [new ImageRun({ data: logoBuffer, transformation: { width: 180, height: 90 }, type: "png" })]
    : [run("DISHAAN HI-TECH", { bold: true, size: 22 })];
  const hLogoW = 2600; const hQrW = 2400; const hSpacerW = PAGE_W - hLogoW - hQrW;
  const qrImage = qrBuffer ? new ImageRun({ data: qrBuffer, transformation: { width: 68, height: 68 }, type: "png" }) : null;

  const headerTable = new Table({
    columnWidths: [hLogoW, hSpacerW, hQrW], width: { size: PAGE_W, type: WidthType.DXA }, borders: nilBorders,
    rows: [new TableRow({ children: [
      new TableCell({ children: [new Paragraph({ children: logoContent })], width: { size: hLogoW, type: WidthType.DXA }, borders: nilBorders, margins: { top: 60, bottom: 60, left: 80, right: 80 } }),
      new TableCell({ children: [new Paragraph({ text: "" })], width: { size: hSpacerW, type: WidthType.DXA }, borders: nilBorders, margins: { top: 60, bottom: 60, left: 80, right: 80 } }),
      new TableCell({
        children: [
          new Paragraph({ children: [run(data.mode?.toUpperCase() || "SALE INVOICE", { bold: true, size: 36 })] }),
          ...(qrImage ? [new Paragraph({ children: [qrImage] })] : []),
          new Paragraph({ children: [run("www.dishaanhitech.com", { size: 16, color: "4B5563" })] }),
        ],
        width: { size: hQrW, type: WidthType.DXA }, borders: nilBorders, margins: { top: 60, bottom: 60, left: 80, right: 80 },
      }),
    ]})],
  });

  // Info 2-col table
  const iL = 1800; const iV = 2100; const iG = 1600; const iR = 1800;
  const iW = PAGE_W - iL - iV - iG - iR;
  const infoCell = (paras, w) => new TableCell({ children: paras, width: { size: w, type: WidthType.DXA }, borders: nilBorders, margins: { top: 40, bottom: 40, left: 60, right: 60 } });

  const leftInfo  = [
    ["Invoice No",     data.saleBillNo],
    ["Invoice Date",   fmt.date(data.invoiceDate)],
    ["Reference No",   data.referenceNo || "-"],
    ["Ref. Date",      fmt.date(data.referenceDate)],
    ["Project Code",   data.projectCode],
    ["Bill To",        data.billToAddress],
  ];
  const rightInfo = [
    ["Sale Order No",  data.saleOrderNo],
    ["Cert. Bill No",  data.certifiedBillNo],
    ["Abstract No",    data.billAbstractNo],
    ["Abstract Date",  fmt.date(data.billAbstractDate)],
    ["Payment Terms",  data.paymentTerms || "-"],
    ["Ship To",        data.shipToAddress],
  ];

  const maxRows = Math.max(leftInfo.length, rightInfo.length);
  const infoTable = new Table({
    columnWidths: [iL, iV, iG, iR, iW], width: { size: PAGE_W, type: WidthType.DXA }, borders: nilBorders,
    rows: Array.from({ length: maxRows }, (_, i) => {
      const left  = leftInfo[i]  || ["", ""];
      const right = rightInfo[i] || ["", ""];
      return new TableRow({ children: [
        infoCell([new Paragraph({ children: [run(left[0], { bold: true })] })], iL),
        infoCell([new Paragraph({ children: [run(`: ${left[1] || "-"}`)] })], iV),
        infoCell([new Paragraph({ text: "" })], iG),
        infoCell([new Paragraph({ children: [run(right[0], { bold: true })] })], iR),
        infoCell([new Paragraph({ children: [run(`: ${right[1] || "-"}`)] })], iW),
      ]});
    }),
  });

  // Items table with summary extension
  const cW = [0.05, 0.11, 0.50, 0.12].map(p => Math.round(PAGE_W * p));
  cW.push(PAGE_W - cW.reduce((a, b) => a + b, 0));

  const tCell = (text, w, bold = false, shading, align = "left") =>
    new TableCell({
      children: [new Paragraph({ alignment: align, children: [run(String(text ?? ""), { bold, size: bold ? 20 : 18 })] })],
      width: { size: w, type: WidthType.DXA }, shading: shading || undefined, margins: { top: 50, bottom: 50, left: 70, right: 70 },
    });

  const noB  = { style: BorderStyle.NIL, size: 0, color: "auto" };
  const sideB = { left: tblBorder, right: tblBorder, top: noB, bottom: noB, insideH: noB, insideV: noB };

  const mkSummaryRow = (label, val, highlight = false) => {
    const sh = highlight ? orangeShading : undefined;
    return new TableRow({ children: [
      new TableCell({ children: [new Paragraph({ text: "" })], width: { size: cW[0] + cW[1] + cW[2] + cW[3], type: WidthType.DXA }, borders: { left: tblBorder, right: noB, top: noB, bottom: noB } }),
      new TableCell({ children: [new Paragraph({ alignment: "left", children: [run(label, { bold: highlight, size: 18 })] })], width: { size: Math.floor((cW[4]) * 0.6), type: WidthType.DXA }, shading: sh, borders: { left: tblBorder, right: noB, top: noB, bottom: noB }, margins: { top: 40, bottom: 40, left: 60, right: 0 } }),
      new TableCell({ children: [new Paragraph({ alignment: "right", children: [run(val, { bold: highlight, size: 18 })] })], width: { size: cW[4] - Math.floor(cW[4] * 0.6), type: WidthType.DXA }, shading: sh, borders: { left: noB, right: tblBorder, top: noB, bottom: noB }, margins: { top: 40, bottom: 40, left: 0, right: 60 } }),
    ]});
  };

  const selectedGst = (data.gstLines || []).filter(l => l.isSelected);
  const discount    = Number(data.discount  || 0);
  const roundOff    = Number(data.roundOff  || 0);
  const items       = (data.items || []).filter(Boolean);

  const summaryExtRows = [
    ...selectedGst.map(l => mkSummaryRow(`GST @ ${l.percent}% (${l.gstType})`, fmt.number(l.gstAmount))),
    ...(discount > 0 ? [mkSummaryRow("Discount", `- ${fmt.number(discount)}`)] : []),
    ...(roundOff !== 0 ? [mkSummaryRow("Round Off", fmt.number(roundOff))] : []),
  ];

  const itemsTable = new Table({
    columnWidths: cW, width: { size: PAGE_W, type: WidthType.DXA }, borders: tblBorders,
    rows: [
      new TableRow({ tableHeader: true, children: ["SL", "CC Code", "Name & Description", "HSN/SAC", "Amount (₹)"].map((h, i) => tCell(h, cW[i], true, headShading, "center")) }),
      ...items.map((item, idx) => new TableRow({ children: [
        tCell(idx + 1,                 cW[0], false, undefined, "center"),
        tCell(item.ccCode,             cW[1]),
        tCell(`${item.ccName}${item.description ? `\n${item.description}` : ""}`, cW[2]),
        tCell(item.hsnSac || "-",     cW[3], false, undefined, "center"),
        tCell(fmt.number(item.basicAmount), cW[4], false, undefined, "right"),
      ]})),
      // BASIC TOTAL row
      new TableRow({ children: [
        tCell("", cW[0], false, blueShading),
        tCell("", cW[1], false, blueShading),
        tCell("Total Basic Amount", cW[2], true, blueShading, "right"),
        tCell("", cW[3], false, blueShading),
        tCell(fmt.number(data.basicAmount), cW[4], true, blueShading, "right"),
      ]}),
      // GST + discount + roundOff summary rows
      ...summaryExtRows,
      // Total Invoice Amount row
      new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ text: "" })], width: { size: cW[0] + cW[1] + cW[2] + cW[3], type: WidthType.DXA }, borders: { left: tblBorder, right: noB, top: noB, bottom: tblBorder } }),
        new TableCell({ children: [new Paragraph({ alignment: "left", children: [run("Total Invoice Amount (Rs.)", { bold: true, size: 20 })] })], width: { size: Math.floor(cW[4] * 0.6), type: WidthType.DXA }, shading: orangeShading, borders: { left: tblBorder, right: noB, top: noB, bottom: tblBorder }, margins: { top: 50, bottom: 50, left: 60, right: 0 } }),
        new TableCell({ children: [new Paragraph({ alignment: "right", children: [run(fmt.number(data.totalInvoiceAmount), { bold: true, size: 20 })] })], width: { size: cW[4] - Math.floor(cW[4] * 0.6), type: WidthType.DXA }, shading: orangeShading, borders: { left: noB, right: tblBorder, top: noB, bottom: tblBorder }, margins: { top: 50, bottom: 50, left: 0, right: 60 } }),
      ]}),
      // Amount in words
      new TableRow({ children: [
        new TableCell({
          children: [new Paragraph({ children: [run("Amount in Words: ", { bold: true }), run(amountToWordsIN(Number(data.totalInvoiceAmount || 0)), { italic: true })] })],
          columnSpan: 5,
          width: { size: PAGE_W, type: WidthType.DXA },
          borders: { left: tblBorder, right: tblBorder, top: noB, bottom: tblBorder },
          margins: { top: 50, bottom: 50, left: 80, right: 80 },
        }),
      ]}),
    ],
  });

  const doc = new Document({
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children: [
      headerTable,
      new Paragraph({ text: "", spacing: { after: 80 } }),
      infoTable,
      new Paragraph({ text: "", spacing: { after: 80 } }),
      itemsTable,
      ...(data.declaration ? [
        new Paragraph({ text: "", spacing: { after: 120 } }),
        new Paragraph({ children: [run("Declaration", { bold: true, color: "374151" })], spacing: { after: 40 } }),
        new Paragraph({ children: [run(data.declaration, { size: 18, color: "374151" })], spacing: { after: 80 } }),
      ] : []),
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
  a.href = url; a.download = `SaleInvoice_${data.saleBillNo}.docx`; a.click();
  URL.revokeObjectURL(url);
}

/* ─── Main Page ─────────────────────────────────────────────────────── */
// ─── Excel ───────────────────────────────────────────────────────────────────
function downloadExcel(data) {
  const total = Number(data.totalInvoiceAmount || 0);
  const title = data.mode || "Sale Invoice";
  return downloadDocument({
    file: `${title}_${data.saleBillNo}`, sheet: "Sale Bill",
    title: title.toUpperCase(), number: data.saleBillNo, status: data.workflowStatus,
    info: [
      ["Invoice No", data.saleBillNo, "Invoice Date", date(data.invoiceDate)],
      ["Reference No", data.referenceNo, "Reference Date", date(data.referenceDate)],
      ["Project Code", data.projectCode, "Sale Order No", data.saleOrderNo],
      ["Certified Bill No", data.certifiedBillNo, "Payment Terms", data.paymentTerms],
      ["Bill Abstract No", data.billAbstractNo, "Abstract Date", date(data.billAbstractDate)],
      ["Bill To", data.billToAddress, "Ship To", data.shipToAddress],
    ],
    blocks: [
      {
        columns: [slNo, ccCode, { head: "Name", key: "ccName", width: 38 }, { head: "Description", key: "description", width: 38 }, { head: "HSN / SAC", key: "hsnSac", type: "code", width: 13 }, amount("Amount (INR)", "basicAmount", { total: data.basicAmount ?? true })],
        rows: (data.items || []).filter(Boolean), empty: "No lines",
      },
      { sums: invoiceSums(data) },
      data.declaration && { title: "Declaration", text: data.declaration },
    ],
    words: total > 0 ? amountToWordsIN(total) : "",
    people: approvals(data),
    data: { name: "Lines", lead: [["Invoice No", data.saleBillNo], ["Invoice Date", date(data.invoiceDate)], ["Project", data.projectCode]] },
  });
}

export default function SaleBillPrintPage() {
  const { uuid }    = useParams();
  const [data,      setData]    = useState(null);
  const [error,     setError]   = useState(null);
  const [loading,   setLoading] = useState(true);
  const qrCanvasRef = useRef(null);

  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    if (!uuid) return;
    publicRequest({ url: `${API_ENDPOINTS.FINANCE.SALE_BILL.GET_BY_UUID}${uuid}` })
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

  const items       = (data.items    || []).filter(Boolean);
  const selectedGst = (data.gstLines || []).filter((l) => l.isSelected);
  const totalInvoice = Number(data.totalInvoiceAmount || 0);
  const roundOff    = Number(data.roundOff  || 0);
  const discount    = Number(data.discount  || 0);

  // Shared partial-border style for summary extension rows
  const sideBorder = "border-l border-r border-[#b0b0b0]";

  return (
    <>
      <PrintTopBar
        title={`${data.mode || "Sale Invoice"} — ${data.saleBillNo}`}
        onDownloadPDF={printAsPDF} onDownloadExcel={() => downloadExcel(data)}
        onDownloadDocx={() => downloadDocx(data, qrCanvasRef)}
      />

      <div className="bg-gray-100 py-6 px-3 print:p-0 print:bg-white">
        <div
          className="bg-white max-w-[900px] mx-auto shadow-md print:shadow-none print:max-w-none"
          style={{ fontFamily: "var(--font-print), sans-serif" }}
        >

          {/* ── HEADER ─────────────────────────────────────────────────── */}
          <div className="flex items-center px-6 pt-4 pb-3">
            <div className="w-[150px] shrink-0">
              <Image
                src="/assets/pdf-images/erp_company_img_pdf.png"
                alt="Company Logo"
                width={150} height={75}
                className="object-contain"
                priority
              />
            </div>
            <div className="flex-1 flex items-center justify-center">
              <h1 className={`${SIZE.pageTitle} ${WEIGHT.bold} tracking-widest text-gray-900 uppercase`}>
                {data.mode || "Sale Invoice"}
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

          {/* ── INFO SECTION (plain 2-col, no border separations) ──────── */}
          <div className="grid px-6 pb-3" style={{ gridTemplateColumns: "55% 45%" }}>
            <div className="space-y-0.5">
              <InfoRow label="Invoice No"     value={data.saleBillNo} />
              <InfoRow label="Invoice Date"   value={fmt.date(data.invoiceDate)} />
              <InfoRow label="Reference No"   value={data.referenceNo || "-"} />
              <InfoRow label="Ref. Date"      value={fmt.date(data.referenceDate)} />
              <InfoRow label="Project Code"   value={data.projectCode} />
              {data.billToAddress && (
                <p className={VAL}>
                  <span className={LBL}>Bill To</span> :{" "}
                  <span className="whitespace-pre-wrap">{data.billToAddress}</span>
                </p>
              )}
            </div>
            <div className="space-y-0.5 pl-6">
              <InfoRow label="Sale Order No"     value={data.saleOrderNo} />
              <InfoRow label="Certified Bill No" value={data.certifiedBillNo} />
              <InfoRow label="Bill Abstract No"  value={data.billAbstractNo} />
              <InfoRow label="Abstract Date"     value={fmt.date(data.billAbstractDate)} />
              <InfoRow label="Payment Terms"     value={data.paymentTerms || "-"} />
              {data.shipToAddress && (
                <p className={VAL}>
                  <span className={LBL}>Ship To</span> :{" "}
                  <span className="whitespace-pre-wrap">{data.shipToAddress}</span>
                </p>
              )}
            </div>
          </div>

          {/* ── ITEMS TABLE + SUMMARY EXTENSION ────────────────────────── */}
          {/* Name & Description split into 2×25% cols so extension rows start at the 50% mark */}
          <div className="px-6 pb-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse" style={{ tableLayout: "auto" }}>
                <colgroup>
                  <col style={{ width: "5%" }} />   {/* 0: SL */}
                  <col style={{ width: "11%" }} />  {/* 1: CC Code */}
                  <col style={{ width: "25%" }} />  {/* 2: Name Left (merged for items) */}
                  <col style={{ width: "25%" }} />  {/* 3: Name Right / label start */}
                  <col style={{ width: "12%" }} />  {/* 4: HSN/SAC */}
                  <col style={{ width: "22%" }} />  {/* 5: Amount */}
                </colgroup>
                <thead>
                  <tr className={COLOR.tableHeadBg}>
                    <th className={`border ${COLOR.tableBorder} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`} style={{ whiteSpace: "nowrap" }}>SL</th>
                    <th className={`border ${COLOR.tableBorder} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`} style={{ whiteSpace: "nowrap" }}>CC Code</th>
                    <th colSpan={2} className={`border ${COLOR.tableBorder} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`}>Name & Description</th>
                    <th className={`border ${COLOR.tableBorder} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`} style={{ whiteSpace: "nowrap" }}>HSN/SAC</th>
                    <th className={`border ${COLOR.tableBorder} px-2 py-1.5 text-center ${SIZE.tableHead} ${WEIGHT.bold} text-gray-900`} style={{ whiteSpace: "nowrap" }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => (
                    <tr key={idx} style={{ breakInside: "avoid" }}>
                      <td className={`border ${COLOR.tableBorder} px-2 py-1.5 ${SIZE.tableCell} text-center`} style={{ whiteSpace: "nowrap" }}>{idx + 1}</td>
                      <td className={`border ${COLOR.tableBorder} px-2 py-1.5 ${SIZE.tableCell}`} style={{ whiteSpace: "nowrap" }}>{item.ccCode}</td>
                      <td colSpan={2} className={`border ${COLOR.tableBorder} px-2 py-1.5`}>
                        <p className={`${SIZE.tableCell} ${WEIGHT.medium} text-gray-900`}>{item.ccName}</p>
                        {item.description && (
                          <p className="text-[11px] text-gray-500 mt-0.5">{item.description}</p>
                        )}
                      </td>
                      <td className={`border ${COLOR.tableBorder} px-2 py-1.5 ${SIZE.tableCell} text-center`} style={{ whiteSpace: "nowrap" }}>{item.hsnSac || "-"}</td>
                      <td className={`border ${COLOR.tableBorder} px-2 py-1.5 ${SIZE.tableCell} text-right`} style={{ whiteSpace: "nowrap" }}>
                        <FmtNum value={item.basicAmount} />
                      </td>
                    </tr>
                  ))}

                  {/* ── Summary extension rows ──
                      col 0-2 (SL+CC+Name Left = ~41%): borderLeft only, padding 0
                      col 3-4 (Name Right+HSN = ~37%):  borderLeft only, label
                      col 5   (Amount = ~22%):          borderLeft+Right only, value
                  ── */}
                  {[
                    ["Total Basic Amount", <FmtNum key="basic" value={data.basicAmount} />],
                    ...selectedGst.map((l) => [`GST @ ${l.percent}% (${l.gstType})`, <FmtNum key={l.gstType} value={l.gstAmount} />]),
                    ...(discount > 0 ? [["Discount", <>- <FmtNum value={discount} /></>]] : []),
                    ["Round Off", roundOff === 0
                      ? <span key="ro">-</span>
                      : <span key="ro" className={roundOff > 0 ? "text-green-700" : "text-red-600"}>{roundOff > 0 ? "+" : "-"}<FmtNum value={Math.abs(roundOff)} /></span>
                    ],
                  ].map(([label, val], i) => (
                    <tr key={i}>
                      <td colSpan={3} style={{ borderLeft: "1px solid #b0b0b0", borderRight: "none", borderTop: "none", borderBottom: "none", padding: 0 }} />
                      <td colSpan={2} style={{ borderLeft: "1px solid #b0b0b0", borderRight: "none", borderTop: "none", borderBottom: "none", padding: "2px 6px" }}
                        className={`${SIZE.tableCell} text-left text-gray-700`}>
                        {label}
                      </td>
                      <td style={{ borderLeft: "1px solid #b0b0b0", borderRight: "1px solid #b0b0b0", borderTop: "none", borderBottom: "none", padding: "2px 6px", whiteSpace: "nowrap" }}
                        className={`${SIZE.tableCell} text-right`}>
                        {val}
                      </td>
                    </tr>
                  ))}

                  {/* ── Total Invoice Amount — same empty-left as extension rows, gray bg ── */}
                  <tr>
                    <td colSpan={3} style={{ borderLeft: "1px solid #b0b0b0", borderRight: "none", borderTop: "none", borderBottom: "1px solid #b0b0b0", padding: 0 }} />
                    <td colSpan={2} style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 700, backgroundColor: "#d9d9d9" }}
                      className={`${SIZE.tableCell} text-left`}>
                      Total Invoice Amount (Rs.)
                    </td>
                    <td style={{ border: "1px solid #b0b0b0", padding: "4px 6px", fontWeight: 700, backgroundColor: "#d9d9d9", whiteSpace: "nowrap" }}
                      className={`${SIZE.tableCell} text-right`}>
                      <FmtNum value={totalInvoice} />
                    </td>
                  </tr>

                  {/* ── Amount in Words — full width, left+right+bottom, no top, no bg ── */}
                  <tr>
                    <td colSpan={6}
                      style={{ borderLeft: "1px solid #b0b0b0", borderRight: "1px solid #b0b0b0", borderBottom: "1px solid #b0b0b0", borderTop: "none", padding: "4px 8px" }}
                      className={SIZE.labelText}>
                      <span style={{ fontWeight: 700 }}>Amount in Words: </span>
                      {totalInvoice > 0 ? amountToWordsIN(totalInvoice) : "-"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* ── DECLARATION ────────────────────────────────────────────── */}
          {data.declaration && (
            <div className="px-6 pb-3">
              <p className={`${SIZE.labelText} ${WEIGHT.bold} text-gray-800 mb-0.5`}>Declaration</p>
              <p className={`${SIZE.labelText} ${WEIGHT.normal} text-gray-700 whitespace-pre-wrap leading-relaxed`}>
                {data.declaration}
              </p>
            </div>
          )}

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

      {/* Hidden QR canvas for DOCX download */}
      <div style={{ position: "fixed", left: "-9999px", top: 0 }}>
        <QRCodeCanvas ref={qrCanvasRef} value={pageUrl} size={80} />
      </div>

      <style>{`
        @page {
          size: A4;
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
