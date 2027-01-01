import InvoiceNoteForm from "@/components/finance/account/notes/InvoiceNoteForm";

export default function DebitNoteForm(props) {
  return <InvoiceNoteForm note="debit" {...props} />;
}
