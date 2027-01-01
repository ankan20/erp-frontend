import InvoiceNoteForm from "@/components/finance/account/notes/InvoiceNoteForm";

export default function CreditNoteForm(props) {
  return <InvoiceNoteForm note="credit" {...props} />;
}
