"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicRequest } from "@/lib/publicRequest";
import { API_ENDPOINTS } from "@/config/api.config";
import PrintTopBar from "@/components/print/PrintTopBar";
import PrintErrorPage from "@/components/print/PrintErrorPage";
import { LetterBody } from "@/components/hr/letters/letterConfig";

export default function Page() {
  const { uuid } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uuid) return;
    publicRequest({ url: `${API_ENDPOINTS.HR.LETTERS.PRINT}${uuid}` })
      .then((r) => setData(r.data))
      .catch((err) => setError({ status: err.status, message: err.message }))
      .finally(() => setLoading(false));
  }, [uuid]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-[13px] text-gray-500">Loading document…</p>
      </div>
    );
  }
  if (error || !data) return <PrintErrorPage status={error?.status} message={error?.message} />;

  return (
    <>
      <PrintTopBar title={`${data.letter_label} — ${data.ref_no}`} onDownloadPDF={() => window.print()} />
      <div className="bg-gray-100 py-6 px-3 print:p-0 print:bg-white">
        <div className="bg-white max-w-[794px] mx-auto shadow-md print:shadow-none print:max-w-none px-14 py-12 print:px-0 print:py-0">
          <LetterBody
            type={data.letter_type}
            d={data.details}
            refNo={data.ref_no}
            letterDate={data.letter_date}
            company={data.company || {}}
            draft={data.status === "Draft"}
          />
        </div>
      </div>
      <style>{`
        @page { size: A4; margin: 18mm 18mm 18mm 18mm; }
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          html, body, body > * { background: white !important; margin: 0 !important; }
          .print\\:hidden { display: none !important; }
          .print\\:p-0 { padding: 0 !important; }
          .print\\:px-0 { padding-left: 0 !important; padding-right: 0 !important; }
          .print\\:py-0 { padding-top: 0 !important; padding-bottom: 0 !important; }
          .print\\:bg-white { background: white !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:max-w-none { max-width: none !important; }
        }
      `}</style>
    </>
  );
}
