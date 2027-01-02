import FinanceAskPanel from "@/components/ai/FinanceAskPanel";

export default function FinanceLayout({ children }) {
  return (
    <>
      {children}
      <FinanceAskPanel />
    </>
  );
}
