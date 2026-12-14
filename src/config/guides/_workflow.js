// Approval statuses shared by every document that goes through an approval
// path (Settings › Approval Path, set per project and per module).
// Source: the workflow code in erp_backend (submit / approve / reback /
// reject in each module's service.py, whatsapp_events.py).

export function workflowStatuses(doc) {
  return [
    {
      name: "Draft",
      body: `Saved but not sent for approval. The creator can still change or delete the ${doc}.`,
    },
    {
      name: "Pending L1, L2, …",
      body: `Submitted and waiting for the approver at that level. The ${doc} is locked while it waits. Each approver gets a WhatsApp message with Approve / Send back buttons, and the next level is told when the earlier level approves.`,
    },
    {
      name: "Reback (sent back)",
      body: `An approver sent it back with a comment. The creator corrects it and submits again; approval then starts again from the first level.`,
    },
    {
      name: "Approved",
      body: `Every level has approved. The ${doc} is locked and the next document in the flow can use it. If it must change later, open it and raise a Reback request.`,
    },
    {
      name: "Rejected",
      body: `Stopped for good, with the approver's comment. A rejected ${doc} cannot be submitted again; create a new one if still needed.`,
    },
    {
      name: "How approval works",
      body: "• Approve, Send back and Reject are on the record (Alt+A, Alt+B, Alt+X). Send back and Reject need a comment.\n• Only the approver of the current level can act.\n• If no approver is set for this project, Submit approves it at once.\n• \"L2 is not assigned\" means a level in the approval path has no person: ask your admin to fill it in Settings.",
    },
  ];
}

// FAQ entries that apply to every document with an approval path
export function workflowFaq(doc) {
  return [
    {
      q: `I submitted the ${doc} by mistake. Can I take it back?`,
      a: `Not yourself. Ask the current approver to send it back (Reback). It returns to you as editable and you can submit it again.`,
    },
    {
      q: `Why is the Edit button missing on my ${doc}?`,
      a: `Only Draft and Reback records can be edited, and only by the person who created them. Once it is submitted it is locked until an approver sends it back.`,
    },
    {
      q: `Who is my approver?`,
      a: `Open the record and press Alt+H (View history). It shows every level of the approval path and who is at each level.`,
    },
  ];
}
