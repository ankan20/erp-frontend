// The names on the path line of the page header, shown exactly as written here. Where each of them leads is worked out
// from the page's address, never from the name (lib/breadcrumbs.js), so a name may differ from the menu's.
// A page without an entry here gets the names of the menu.
//   menuPath  the menu page it belongs to, when its address does not say so
export const routeMetaConfig = [
  {
    basePath: "/reback-requests",
    breadcrumbs: ["Reback Requests"],
  },
  {
    basePath: "/delete-requests",
    breadcrumbs: ["Delete Requests"],
  },
  // asset loans and opening, planning, enquiry, task dashboard
  {
    basePath: "/asset-management/opening-registration",
    breadcrumbs: ["Asset Management", "Opening Registration"],
  },
  {
    basePath: "/asset-management/opening-registration/new",
    breadcrumbs: ["Asset Management", "Opening Registration", "New"],
  },
  {
    basePath: "/asset-management/opening-registration/[id]",
    breadcrumbs: ["Asset Management", "Opening Registration", "Details"],
  },
  {
    basePath: "/asset-management/tag-units",
    breadcrumbs: ["Asset Management", "Tag Units"],
  },
  {
    basePath: "/asset-management/asset-register/batch/[batchId]",
    breadcrumbs: ["Asset Management", "Asset Register", "Batch"],
  },
  {
    basePath: "/asset-management/asset-register/unit/[unitId]",
    breadcrumbs: ["Asset Management", "Asset Register", "Tagged Unit"],
  },
  {
    basePath: "/asset-management/loans",
    breadcrumbs: ["Asset Management", "Asset Loans"],
  },
  {
    basePath: "/asset-management/loans/[loanId]",
    breadcrumbs: ["Asset Management", "Asset Loans", "Loan Details"],
  },
  {
    basePath: "/asset-management/asset-receipts",
    breadcrumbs: ["Asset Management", "Asset Receipts"],
  },
  {
    basePath: "/asset-management/loan-returns",
    breadcrumbs: ["Asset Management", "Loan Returns"],
  },
  {
    basePath: "/asset-management/loan-returns/new",
    breadcrumbs: ["Asset Management", "Loan Returns", "New"],
  },
  {
    basePath: "/asset-management/loan-returns/[id]",
    breadcrumbs: ["Asset Management", "Loan Returns", "Details"],
  },
  {
    basePath: "/asset-management/loan-incidents",
    breadcrumbs: ["Asset Management", "Loan Incidents"],
  },
  {
    basePath: "/asset-management/loan-incidents/new",
    breadcrumbs: ["Asset Management", "Loan Incidents", "New"],
  },
  {
    basePath: "/asset-management/loan-incidents/[id]",
    breadcrumbs: ["Asset Management", "Loan Incidents", "Details"],
  },
  {
    basePath: "/project-management/planning/l1-schedule",
    breadcrumbs: ["Project Management", "Planning", "L1 Schedule", "List"],
  },
  {
    basePath: "/project-management/planning/l1-schedule/new",
    breadcrumbs: ["Project Management", "Planning", "L1 Schedule", "New"],
  },
  {
    basePath: "/project-management/planning/l1-schedule/[id]",
    breadcrumbs: ["Project Management", "Planning", "L1 Schedule", "Details"],
  },
  {
    basePath: "/project-management/planning/monthly",
    breadcrumbs: ["Project Management", "Planning", "Monthly Planning", "List"],
  },
  {
    basePath: "/project-management/planning/monthly/new",
    breadcrumbs: ["Project Management", "Planning", "Monthly Planning", "New"],
  },
  {
    basePath: "/project-management/planning/monthly/[id]",
    breadcrumbs: ["Project Management", "Planning", "Monthly Planning", "Details"],
  },
  {
    basePath: "/project-management/planning/micro",
    breadcrumbs: ["Project Management", "Planning", "Micro Planning"],
  },
  {
    basePath: "/project-management/planning/promise-schedule",
    breadcrumbs: ["Project Management", "Planning", "Promise Schedule"],
  },
  {
    basePath: "/project-management/planning/dpr",
    breadcrumbs: ["Project Management", "Progress", "Daily Progress Report", "List"],
  },
  {
    basePath: "/project-management/planning/dpr/[date]",
    breadcrumbs: ["Project Management", "Progress", "Daily Progress Report", "Details"],
  },
  {
    basePath: "/project-management/progress/job-achievement",
    breadcrumbs: ["Project Management", "Progress", "Job Achievement"],
  },
  {
    basePath: "/resource-management/procurement/enquiry",
    breadcrumbs: ["Resources Management", "Procurement", "Enquiry"],
  },
  {
    basePath: "/task-management/dashboard",
    breadcrumbs: ["MIS", "Task Dashboard"],
  },
  //deep search (360 view of a vendor / ledger / item)
  {
    basePath: "/deep-search/vendor/[id]",
    breadcrumbs: ["Search", "Vendor / Ledger 360"],
  },
  {
    basePath: "/deep-search/item/[id]",
    breadcrumbs: ["Search", "Item 360"],
  },
  {
    basePath: "/deep-search/asset/[id]",
    breadcrumbs: ["Search", "Asset 360"],
  },
  {
    basePath: "/deep-search/project/[id]",
    breadcrumbs: ["Search", "Project 360"],
  },
  {
    basePath: "/deep-search/bank/[id]",
    breadcrumbs: ["Search", "Bank / Cash 360"],
  },
  {
    basePath: "/deep-search/cc/[id]",
    breadcrumbs: ["Search", "Cost Centre 360"],
  },
  {
    basePath: "/deep-search/employee/[id]",
    breadcrumbs: ["Search", "Employee 360"],
  },
  //help
  {
    basePath: "/shortcuts",
    breadcrumbs: ["Help", "Keyboard Shortcuts"],
  },
  //dashboard
  {
    basePath: "/dashboard",
    breadcrumbs: ["Dashboard"],
  },
  //settings
  {
    basePath: "/settings/company-details",
    breadcrumbs: ["Settings", "Company Details"],
  },
  {
    basePath: "/settings/user-id-password",
    breadcrumbs: ["Settings", "User ID & Password List"],
  },
  {
    basePath: "/settings/user-id-password/new",
    breadcrumbs: ["Settings", "User ID & Password","New"],
  },
  {
    basePath: "/settings/user-id-password/[id]",
    breadcrumbs: ["Settings", "User ID & Password","Edit"],
  },
  {
    basePath: "/settings/project-code",
    breadcrumbs: ["Settings", "Project Code List"],
  },
  {
    basePath: "/settings/project-code/new",
    breadcrumbs: ["Settings", "Project Code", "New"],
  },
  {
    basePath: "/settings/project-code/[id]",
    breadcrumbs: ["Settings", "Project Details","Edit"],
  },
  {
    basePath: "/settings/role-designation",
    breadcrumbs: ["Settings", "Role & Designation"],
  },
  {
    basePath: "/settings/event-themes",
    breadcrumbs: ["Settings", "Event Themes"],
  },
  {
    basePath: "/settings/approval-path",
    breadcrumbs: ["Settings", "Approval Path Line"],
  },
  //master
  {
    basePath: "/master/traceability-workbench",
    breadcrumbs: ["Master", "Traceability Workbench"],
  },
  {
    basePath: "/master/ledger-code",
    breadcrumbs: ["Master", "Ledger Code List"],
  },
  {
    basePath: "/master/ledger-code/new",
    breadcrumbs: ["Master", "Ledger Code", "New"],
  },
  {
    basePath: "/master/ledger-code/[id]",
    breadcrumbs: ["Master", "Ledger Code", "Edit"],
  },
  {
    basePath: "/master/terms-condition",
    breadcrumbs: ["Master", "Terms & Condition"],
  },
  {
    basePath: "/master/terms-condition/new",
    breadcrumbs: ["Master", "Terms & Condition", "New"],
  },
  {
    basePath: "/master/terms-condition/[termId]",
    breadcrumbs: ["Master", "Terms & Condition", "Edit"],
  },
  //cc code
  {
    basePath: "/master/cc-code",
    breadcrumbs: ["Master", "CC Code List" ],
  },
  {
    basePath: "/master/cc-code/new",
    breadcrumbs: ["Master", "CC Code", "New"],
  },
  {
    basePath: "/master/cc-code/[id]",
    breadcrumbs: ["Master", "CC Code", "Edit"],
  },
  //item
  {
    basePath: "/master/item-code",
    breadcrumbs: ["Master", "Item Code List" ],
  },
  {
    basePath: "/master/item-code/new",
    breadcrumbs: ["Master", "Item Code", "New"],
  },
  {
    basePath: "/master/item-code/[id]",
    breadcrumbs: ["Master", "Item Code", "Edit"],
  },
  //asset
  {
    basePath: "/master/asset-code",
    breadcrumbs: ["Master", "Asset Code List" ],
  },
  {
    basePath: "/master/asset-code/new",
    breadcrumbs: ["Master", "Asset Code", "New"],
  },
  {
    basePath: "/master/asset-code/[id]",
    breadcrumbs: ["Master", "Asset Code", "Edit"],
  },
  //group and category
  {
    basePath: "/master/category-group",
    breadcrumbs: ["Master", "Category & Group"],
  },
  //unit
  {
    basePath: "/master/unit",
    breadcrumbs: ["Master", "Unit List" ],
  },
  {
    basePath: "/master/unit/new",
    breadcrumbs: ["Master", "Unit", "New"],
  },
  {
    basePath: "/master/unit/[id]",
    breadcrumbs: ["Master", "Unit", "Edit"],
  },
  //bank & cash
  {
    basePath: "/master/bank-cash",
    breadcrumbs: ["Master", "Bank & Cash ID" ],
  },
  {
    basePath: "/master/bank-cash/new",
    breadcrumbs: ["Master", "Bank & Cash ID", "New"],
  },
  {
    basePath: "/master/bank-cash/[id]",
    breadcrumbs: ["Master", "Bank & Cash ID", "Edit"],
  },
  //contact dairy for master
  {
    basePath: "/master/contact-dairy/materials",
    breadcrumbs: ["Master", "Contact Dairy","Materials","List"],
  },
  // {
  //   basePath: "/master/contact-dairy/materials/new",
  //   breadcrumbs: ["Master", "Contact Dairy","Materials","New"],
  // },
  {
    basePath: "/master/contact-dairy/materials/[id]",
    breadcrumbs: ["Master", "Contact Dairy","Materials","Edit"],
  },
  {
    basePath: "/master/contact-dairy/work-force",
    breadcrumbs: ["Master", "Contact Dairy","Work Force","List"],
  },
  // {
  //   basePath: "/master/contact-dairy/work-force/new",
  //   breadcrumbs: ["Master", "Contact Dairy","Work Force","New"],
  // },
  {
    basePath: "/master/contact-dairy/work-force/[id]",
    breadcrumbs: ["Master", "Contact Dairy","Work Force","Edit"],
  },
  {
    basePath: "/master/contact-dairy/plant-machinery",
    breadcrumbs: ["Master", "Contact Dairy","Plant & Machinery","List"],
  },
  // {
  //   basePath: "/master/contact-dairy/plant-machinery/new",
  //   breadcrumbs: ["Master", "Contact Dairy","Plant & Machinery","New"],
  // },
  {
    basePath: "/master/contact-dairy/plant-machinery/[id]",
    breadcrumbs: ["Master", "Contact Dairy","Plant & Machinery","Edit"],
  },
  //resource-management/procurement
  //indent
  {
    basePath: "/resource-management/procurement/indent",
    breadcrumbs: ["Resources Management", "Procurement","Indent List"],
  },
  {
    basePath: "/resource-management/procurement/indent/new",
    breadcrumbs: ["Resources Management", "Procurement","Indent","New"],
  },
  {
    basePath: "/resource-management/procurement/indent/[id]",
    breadcrumbs: ["Resources Management", "Procurement","Indent","Edit"],
  },
  ///resource-management/procurement/order/material-order/new
  //material-order
  {
    basePath: "/resource-management/procurement/order/material-order",
    breadcrumbs: ["Resources Management", "Procurement","Order","Material Order","Material Order List"],
  },
  {
    basePath: "/resource-management/procurement/order/material-order/new",
    breadcrumbs: ["Resources Management", "Procurement","Order","Material Order","New"],
  },
  {
    basePath: "/resource-management/procurement/order/material-order/[id]",
    breadcrumbs: ["Resources Management", "Procurement","Order","Material Order","Edit"],
  },
  //service-order
  {
    basePath: "/resource-management/procurement/order/service-order",
    breadcrumbs: ["Resources Management", "Procurement","Order","Service Order","Service Order List"],
  },
  {
    basePath: "/resource-management/procurement/order/service-order/new",
    breadcrumbs: ["Resources Management", "Procurement","Order","Service Order","New"],
  },
  {
    basePath: "/resource-management/procurement/order/service-order/[id]",
    breadcrumbs: ["Resources Management", "Procurement","Order","Service Order","Edit"],
  },
  //Material management
  //grn
  {
    basePath: "/resource-management/material/grn",
    breadcrumbs: ["Resources Management", "Materials","Goods Received Note (GRN)","List"],
  },
  {
    basePath: "/resource-management/material/grn/bulk-upload",
    breadcrumbs: ["Resources Management", "Materials","Goods Received Note (GRN)","Bulk Upload"],
  },
  {
    basePath: "/resource-management/material/grn/new",
    breadcrumbs: ["Resources Management", "Materials","Goods Received Note (GRN)","New"],
  },
  {
    basePath: "/resource-management/material/grn/[id]",
    breadcrumbs: ["Resources Management", "Materials","Goods Received Note (GRN)","Edit"],
  },
  //srn
  {
    basePath: "/resource-management/services/srn",
    breadcrumbs: ["Resources Management", "Services","Service Received Note (SRN)","List"],
  },
  {
    basePath: "/resource-management/services/srn/new",
    breadcrumbs: ["Resources Management", "Services","Service Received Note (SRN)","New"],
  },
  {
    basePath: "/resource-management/services/srn/[id]",
    breadcrumbs: ["Resources Management", "Services","Service Received Note (SRN)","Edit"],
  },
  //gin
  {
    basePath: "/resource-management/material/gin",
    breadcrumbs: ["Resources Management", "Materials","Goods Issue Note","List"],
  },
  {
    basePath: "/resource-management/material/gin/new",
    breadcrumbs: ["Resources Management", "Materials","Goods Issue Note","New"],
  },
  {
    basePath: "/resource-management/material/gin/[id]",
    breadcrumbs: ["Resources Management", "Materials","Goods Issue Note","Edit"],
  },
  
  //machinery/pm-inventory
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "PM Inventory"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/pm-id",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "P&M ID", "List"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/pm-id/new",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "P&M ID", "Add"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/pm-id/[id]",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "P&M ID", "Edit"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/service-data",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Service Data"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/service-data/service-history/new",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Service History", "Add"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/service-data/service-history/[id]",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Service History", "Edit"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/service-data/service-schedule/new",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Service Schedule", "Add"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/pm-inventory/service-data/service-schedule/[id]",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Service Schedule", "Edit"],
  },

  //machinery/log-sheet
  {
    basePath: "/resource-management/services/plant-machinery/log-sheet",
    breadcrumbs: ["Resource Management", "Services","Plant Machinery" ,"Log Sheet"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/log-sheet/log-book/new",
    breadcrumbs: ["Resource Management", "Services","Plant Machinery" ,"Machine Log Book","Add"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/log-sheet/log-book/[id]",
    breadcrumbs: ["Resource Management", "Services","Plant Machinery" ,"Machine Log Book","Edit"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/log-sheet/log-entry/new",
    breadcrumbs: ["Resource Management", "Services","Plant Machinery" ,"Log Book Entry","Add"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/log-sheet/log-entry/[id]",
    breadcrumbs: ["Resource Management", "Services","Plant Machinery" ,"Log Book Entry","Edit"],
  },

  //machinery/batching-plant
  {
    basePath: "/resource-management/services/plant-machinery/batching-plant",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Batching Plant"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/batching-plant/new",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Batching Plant", "New"],
  },
  {
    basePath: "/resource-management/services/plant-machinery/batching-plant/[id]",
    breadcrumbs: ["Resource Management", "Services", "Plant Machinery", "Batching Plant", "Details"],
  },

  //manpower / labour-id
  {
    basePath: "/resource-management/services/manpower/labour-id",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "Labour ID", "List"],
  },
  {
    basePath: "/resource-management/services/manpower/labour-id/new",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "Labour ID", "New"],
  },
  {
    basePath: "/resource-management/services/manpower/labour-id/[workerId]",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "Labour ID", "Edit"],
  },

  //manpower / dlr
  {
    basePath: "/resource-management/services/manpower/dlr",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "DLR", "List"],
  },
  {
    basePath: "/resource-management/services/manpower/dlr/new",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "DLR", "New"],
  },
  {
    basePath: "/resource-management/services/manpower/dlr/[dlrId]",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "DLR", "Edit"],
  },
  {
    basePath: "/resource-management/services/manpower/dlr/report",
    breadcrumbs: ["Resources Management", "Services", "Manpower", "DLR", "Report"],
  },

  //bill receive register
  {
    basePath: "/resource-management/sub-contractor-billing/bill-receive-register",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Bill Receive Register", "List"],
  },
  {
    basePath: "/resource-management/sub-contractor-billing/bill-receive-register/new",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Bill Receive Register", "New"],
  },
  {
    basePath: "/resource-management/sub-contractor-billing/bill-receive-register/[id]",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Bill Receive Register", "Edit"],
  },
  //payment request (against approved BRR)
  {
    basePath: "/resource-management/sub-contractor-billing/payment-request",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Payment Request", "List"],
  },
  {
    basePath: "/resource-management/sub-contractor-billing/payment-request/new",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Payment Request", "New"],
  },
  {
    basePath: "/resource-management/sub-contractor-billing/payment-request/[id]",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "Payment Request", "Edit"],
  },
  //e-reconcile bill (unified grn/srn via [id])
  {
    basePath: "/resource-management/sub-contractor-billing/e-reconcile-bill/new",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "e-Reconcile Bill", "New"],
  },
  {
    basePath: "/resource-management/sub-contractor-billing/e-reconcile-bill/[id]",
    breadcrumbs: ["Resources Management", "Sub Contractor Billing", "e-Reconcile Bill", "Edit"],
  },
  //stock report
  {
    basePath: "/resource-management/material/stock-report",
    breadcrumbs: ["Resources Management", "Materials", "Inventory"],
  },
  //logistics/delivery-challan
  {
    basePath: "/logistics/delivery-challan",
    breadcrumbs: ["Logistics","Delivery Challan","List"],
  },
  {
    basePath: "/logistics/delivery-challan/new",
    breadcrumbs: ["Logistics","Delivery Challan","New"],
  },
  {
    basePath: "/logistics/delivery-challan/[id]",
    breadcrumbs: ["Logistics","Delivery Challan","Edit"],
  },
  //logistics/transit-request
  {
    basePath: "/logistics/transit-request",
    breadcrumbs: ["Logistics","Transit Request","List"],
  },
  {
    basePath: "/logistics/transit-request/new",
    breadcrumbs: ["Logistics","Transit Request","New"],
  },
  {
    basePath: "/logistics/transit-request/[id]",
    breadcrumbs: ["Logistics","Transit Request","Edit"],
  },
  //logistics/bill-register
  {
    basePath: "/logistics/bill-register",
    breadcrumbs: ["Logistics","Bill Register","List"],
  },
  {
    basePath: "/logistics/bill-register/new",
    breadcrumbs: ["Logistics","Bill Register","New"],
  },
  {
    basePath: "/logistics/bill-register/[id]",
    breadcrumbs: ["Logistics","Bill Register","Edit"],
  },
  //contact dairy
  {
    basePath: "/resource-management/contact-dairy/materials",
    breadcrumbs: ["Resource Management", "Contact Dairy","Materials","List"],
  },
  {
    basePath: "/resource-management/contact-dairy/materials/new",
    breadcrumbs: ["Resource Management", "Contact Dairy","Materials","New"],
  },
  {
    basePath: "/resource-management/contact-dairy/materials/[id]",
    breadcrumbs: ["Resource Management", "Contact Dairy","Materials","Edit"],
  },
  {
    basePath: "/resource-management/contact-dairy/work-force",
    breadcrumbs: ["Resource Management", "Contact Dairy","Work Force","List"],
  },
  {
    basePath: "/resource-management/contact-dairy/work-force/new",
    breadcrumbs: ["Resource Management", "Contact Dairy","Work Force","New"],
  },
  {
    basePath: "/resource-management/contact-dairy/work-force/[id]",
    breadcrumbs: ["Resource Management", "Contact Dairy","Work Force","Edit"],
  },
  {
    basePath: "/resource-management/contact-dairy/plant-machinery",
    breadcrumbs: ["Resource Management", "Contact Dairy","Plant & Machinery","List"],
  },
  {
    basePath: "/resource-management/contact-dairy/plant-machinery/new",
    breadcrumbs: ["Resource Management", "Contact Dairy","Plant & Machinery","New"],
  },
  {
    basePath: "/resource-management/contact-dairy/plant-machinery/[id]",
    breadcrumbs: ["Resource Management", "Contact Dairy","Plant & Machinery","Edit"],
  },
  {
    basePath: "/resource-management/contact-dairy/gang-tracker",
    breadcrumbs: ["Resource Management", "Contact Dairy", "Gang Tracker"],
  },
  {
    basePath: "/resource-management/contact-dairy/gang-mobilization",
    menuPath: "/resource-management/contact-dairy/gang-tracker",
    breadcrumbs: ["Resource Management", "Contact Dairy", "Gang Mobilization"],
  },
  {
    basePath: "/resource-management/contact-dairy/gang-list",
    menuPath: "/resource-management/contact-dairy/gang-tracker",
    breadcrumbs: ["Resource Management", "Contact Dairy", "Gang List"],
  },
  // Sale Certified Bill
  {
    basePath: "/project-management/customer-billing/sale-bill-certified",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Certified", "List"],
  },
  {
    basePath: "/project-management/customer-billing/sale-bill-certified/new",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Certified", "New"],
  },
  {
    basePath: "/project-management/customer-billing/sale-bill-certified/[id]",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Certified", "Details"],
  },
  // Uncertified Statement
  {
    basePath: "/project-management/customer-billing/uncertified-statement",
    breadcrumbs: ["Project Management", "Customer Billing", "Uncertified Statement", "List"],
  },
  {
    basePath: "/project-management/customer-billing/uncertified-statement/new",
    breadcrumbs: ["Project Management", "Customer Billing", "Uncertified Statement", "New"],
  },
  {
    basePath: "/project-management/customer-billing/uncertified-statement/[id]",
    breadcrumbs: ["Project Management", "Customer Billing", "Uncertified Statement", "Details"],
  },
  // Sale Claim Bill
  {
    basePath: "/project-management/customer-billing/sale-bill-claim",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Claim", "List"],
  },
  {
    basePath: "/project-management/customer-billing/sale-bill-claim/new",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Claim", "New"],
  },
  {
    basePath: "/project-management/customer-billing/sale-bill-claim/[id]",
    breadcrumbs: ["Project Management", "Customer Billing", "Sale Bill-Claim", "Details"],
  },
  // Sale Order
  {
    basePath: "/project-management/contacts/sale-order",
    breadcrumbs: ["Project Management", "Contacts", "Sale Order", "List"],
  },
  {
    basePath: "/project-management/contacts/sale-order/new",
    breadcrumbs: ["Project Management", "Contacts", "Sale Order", "New"],
  },
  {
    basePath: "/project-management/contacts/sale-order/[id]",
    breadcrumbs: ["Project Management", "Contacts", "Sale Order", "Details"],
  },
  // Budget Master
  {
    basePath: "/project-management/contacts/budget",
    breadcrumbs: ["Project Management", "Contacts", "Budget Master", "List"],
  },
  {
    basePath: "/project-management/contacts/budget/new",
    breadcrumbs: ["Project Management", "Contacts", "Budget Master", "New"],
  },
  {
    basePath: "/project-management/contacts/budget/[id]",
    breadcrumbs: ["Project Management", "Contacts", "Budget Master", "Details"],
  },
  // Extra Work
  {
    basePath: "/project-management/contacts/extra-work",
    breadcrumbs: ["Project Management", "Contacts", "Extra Work", "List"],
  },
  {
    basePath: "/project-management/contacts/extra-work/new",
    breadcrumbs: ["Project Management", "Contacts", "Extra Work", "New"],
  },
  {
    basePath: "/project-management/contacts/extra-work/[id]",
    breadcrumbs: ["Project Management", "Contacts", "Extra Work", "Details"],
  },
  //project management
  {
    basePath: "/project-management/register/concrete",
    breadcrumbs: ["Project Management", "Register","Concrete Register","List"],
  },
  {
    basePath: "/project-management/register/concrete/new",
    breadcrumbs: ["Project Management", "Register","Concrete Register","New"],
  },
  {
    basePath: "/project-management/register/concrete/[id]",
    breadcrumbs: ["Project Management", "Register","Concrete Register","Edit"],
  },
  // drawing register
  {
    basePath: "/project-management/register/drawing",
    breadcrumbs: ["Project Management", "Register", "Drawing Register", "List"],
  },
  {
    basePath: "/project-management/register/drawing/new",
    breadcrumbs: ["Project Management", "Register", "Drawing Register", "New"],
  },
  {
    basePath: "/project-management/register/drawing/[id]",
    breadcrumbs: ["Project Management", "Register", "Drawing Register", "Edit"],
  },
  // bbs register
  {
    basePath: "/project-management/register/bbs",
    breadcrumbs: ["Project Management", "Register", "BBS Register", "List"],
  },
  {
    basePath: "/project-management/register/bbs/new",
    breadcrumbs: ["Project Management", "Register", "BBS Register", "New"],
  },
  {
    basePath: "/project-management/register/bbs/[id]",
    breadcrumbs: ["Project Management", "Register", "BBS Register", "Edit"],
  },
  // hindrance register
  {
    basePath: "/project-management/register/hindrance",
    breadcrumbs: ["Project Management", "Register", "Hindrance Register", "List"],
  },
  {
    basePath: "/project-management/register/hindrance/new",
    breadcrumbs: ["Project Management", "Register", "Hindrance Register", "New"],
  },
  {
    basePath: "/project-management/register/hindrance/[id]",
    breadcrumbs: ["Project Management", "Register", "Hindrance Register", "Edit"],
  },
  // Finance Management — Sale Bill
  {
    basePath: "/finance-management/account/sale",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Invoice", "List"],
  },
  {
    basePath: "/finance-management/account/sale/new",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Invoice", "New"],
  },
  {
    basePath: "/finance-management/account/sale/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Invoice", "Details"],
  },
  // Finance Management — Sale Receipt (Parent)
  {
    basePath: "/finance-management/account/receipt",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Receipt", "List"],
  },
  {
    basePath: "/finance-management/account/receipt/new",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Receipt", "New"],
  },
  {
    basePath: "/finance-management/account/receipt/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Receipt", "Details"],
  },
  // Finance Management — Sale Receipt Billing (Child, SRB)
  {
    basePath: "/finance-management/account/receipt-billing/new",
    menuPath: "/finance-management/account/receipt",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Receipt", "Add Billing"],
  },
  {
    basePath: "/finance-management/account/receipt-billing/[id]",
    menuPath: "/finance-management/account/receipt",
    breadcrumbs: ["Finance Management", "Accounts", "Sale Receipt", "Billing Details"],
  },
  // Finance Management — Purchases
  {
    basePath: "/finance-management/account/purchases",
    breadcrumbs: ["Finance Management", "Accounts", "Purchases", "List"],
  },
  {
    basePath: "/finance-management/account/purchases/bill/new",
    breadcrumbs: ["Finance Management", "Accounts", "Purchases", "Bill Processing", "New"],
  },
  {
    basePath: "/finance-management/account/purchases/bill/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Purchases", "Bill Processing", "Details"],
  },
  // Finance Management — Debit Note
  {
    basePath: "/finance-management/account/debit-note",
    breadcrumbs: ["Finance Management", "Accounts", "Debit Note", "List"],
  },
  {
    basePath: "/finance-management/account/debit-note/bulk-upload",
    breadcrumbs: ["Finance Management", "Accounts", "Debit Note", "Bulk Upload"],
  },
  {
    basePath: "/finance-management/account/debit-note/new",
    breadcrumbs: ["Finance Management", "Accounts", "Debit Note", "New"],
  },
  {
    basePath: "/finance-management/account/debit-note/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Debit Note", "Details"],
  },
  // Finance Management — Credit Note
  {
    basePath: "/finance-management/account/credit-note",
    breadcrumbs: ["Finance Management", "Accounts", "Credit Note", "List"],
  },
  {
    basePath: "/finance-management/account/credit-note/bulk-upload",
    breadcrumbs: ["Finance Management", "Accounts", "Credit Note", "Bulk Upload"],
  },
  {
    basePath: "/finance-management/account/credit-note/new",
    breadcrumbs: ["Finance Management", "Accounts", "Credit Note", "New"],
  },
  {
    basePath: "/finance-management/account/credit-note/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Credit Note", "Details"],
  },
  // Finance Management — Payment
  {
    basePath: "/finance-management/account/payment",
    breadcrumbs: ["Finance Management", "Accounts", "Payment", "List"],
  },
  {
    basePath: "/finance-management/account/payment/new",
    breadcrumbs: ["Finance Management", "Accounts", "Payment", "New"],
  },
  {
    basePath: "/finance-management/account/payment/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Payment", "Details"],
  },
  // Finance Management — Ledger View
  {
    basePath: "/finance-management/account/ledger",
    breadcrumbs: ["Finance Management", "Accounts", "Ledger View"],
  },
  // Finance Management — Finance reports
  {
    basePath: "/finance-management/report/pnl",
    breadcrumbs: ["Finance Management", "Finance", "Profit & Loss"],
  },
  {
    basePath: "/finance-management/report/balance-sheet",
    breadcrumbs: ["Finance Management", "Finance", "Balance Sheet"],
  },
  {
    basePath: "/finance-management/report/gst/gstr-1",
    breadcrumbs: ["Finance Management", "Finance", "GST Reconciliation", "GSTR-1"],
  },
  // Finance Management — Central Accounting
  {
    basePath: "/finance-management/report/accounting",
    breadcrumbs: ["Finance Management", "Central Accounting", "Dashboard"],
  },
  {
    basePath: "/finance-management/report/accounting/general-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "General Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/trial-balance",
    breadcrumbs: ["Finance Management", "Central Accounting", "Trial Balance"],
  },
  {
    basePath: "/finance-management/report/accounting/profit-loss",
    breadcrumbs: ["Finance Management", "Central Accounting", "Profit & Loss"],
  },
  {
    basePath: "/finance-management/report/accounting/balance-sheet",
    breadcrumbs: ["Finance Management", "Central Accounting", "Balance Sheet"],
  },
  {
    basePath: "/finance-management/report/accounting/vendor-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "Vendor Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/customer-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "Customer Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/bank-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "Bank Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/cc-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "CC-Code Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/day-book",
    breadcrumbs: ["Finance Management", "Central Accounting", "Day Book"],
  },
  {
    basePath: "/finance-management/report/accounting/voucher-register",
    breadcrumbs: ["Finance Management", "Central Accounting", "Voucher Register"],
  },
  {
    basePath: "/finance-management/report/accounting/outstanding-payables",
    breadcrumbs: ["Finance Management", "Central Accounting", "Outstanding Payables"],
  },
  {
    basePath: "/finance-management/report/accounting/outstanding-receivables",
    breadcrumbs: ["Finance Management", "Central Accounting", "Outstanding Receivables"],
  },
  {
    basePath: "/finance-management/report/accounting/gst-summary",
    breadcrumbs: ["Finance Management", "Central Accounting", "GST Summary"],
  },
  {
    basePath: "/finance-management/report/accounting/project-summary",
    breadcrumbs: ["Finance Management", "Central Accounting", "Project Summary"],
  },
  {
    basePath: "/finance-management/report/accounting/group-ledger",
    breadcrumbs: ["Finance Management", "Central Accounting", "Group Ledger"],
  },
  {
    basePath: "/finance-management/report/accounting/financial-year",
    breadcrumbs: ["Finance Management", "Central Accounting", "Financial Year"],
  },
  {
    basePath: "/finance-management/report/accounting/historical-posting",
    breadcrumbs: ["Finance Management", "Central Accounting", "Historical Posting"],
  },
  {
    basePath: "/finance-management/report/accounting/health-check",
    breadcrumbs: ["Finance Management", "Central Accounting", "Accounting Health"],
  },
  {
    basePath: "/finance-management/report/accounting/opening-balance",
    breadcrumbs: ["Finance Management", "Central Accounting", "Opening Balance"],
  },
  // Finance Management — Contra Entry
  {
    basePath: "/finance-management/account/contra",
    breadcrumbs: ["Finance Management", "Accounts", "Contra Entry", "List"],
  },
  {
    basePath: "/finance-management/account/contra/new",
    breadcrumbs: ["Finance Management", "Accounts", "Contra Entry", "New"],
  },
  {
    basePath: "/finance-management/account/contra/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Contra Entry", "Details"],
  },
  // Finance Management — Journal Entry (Adjustment)
  {
    basePath: "/finance-management/account/journal",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "List"],
  },
  {
    basePath: "/finance-management/account/journal/bulk-upload",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Bulk Upload"],
  },
  {
    basePath: "/finance-management/account/journal/new",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Journal Adjustment", "New"],
  },
  {
    basePath: "/finance-management/account/journal/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Journal Adjustment", "Details"],
  },
  // Journal Voucher
  {
    basePath: "/finance-management/account/journal/vouchering",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Bulk Docket", "List"],
  },
  {
    basePath: "/finance-management/account/journal/vouchering/new",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Bulk Docket", "New"],
  },
  {
    basePath: "/finance-management/account/journal/vouchering/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Bulk Docket", "Details"],
  },
  // Journal — Voucher Docket (same module as Petty Cash → Voucher Docket)
  {
    basePath: "/finance-management/account/journal/docket-voucher",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Voucher Docket", "List"],
  },
  {
    basePath: "/finance-management/account/journal/docket-voucher/new",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Voucher Docket", "New"],
  },
  {
    basePath: "/finance-management/account/journal/docket-voucher/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Journal", "Voucher Docket", "Details"],
  },
  // Issues & Feature Requests
  {
    basePath: "/issue-tracker",
    breadcrumbs: ["Issues & Requests", "Issues & Feature Requests"],
  },
  // Document Register (Edox Drive)
  {
    basePath: "/document-register",
    breadcrumbs: ["Document Register", "Important Documents"],
  },
  {
    basePath: "/document-register/[id]",
    breadcrumbs: ["Document Register", "Important Documents", "Page"],
  },
  // Finance Management — Bank Payouts (ICICI Corporate API)
  {
    basePath: "/finance-management/account/bank-payouts",
    breadcrumbs: ["Finance Management", "Accounts", "Bank Payouts"],
  },
  // Finance Management — Fund Heads
  {
    basePath: "/finance-management/account/fund-heads",
    breadcrumbs: ["Finance Management", "Accounts", "Fund Heads"],
  },
  // Finance Management — Cash Flow
  {
    basePath: "/finance-management/account/cash-flow",
    breadcrumbs: ["Finance Management", "Accounts", "Cash Flow"],
  },
  // Finance Management — Bank Statements
  {
    basePath: "/finance-management/account/bank-statement",
    breadcrumbs: ["Finance Management", "Accounts", "Bank Statements"],
  },
  // Finance Management — Petty Cash
  {
    basePath: "/finance-management/account/petty-cash",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash"],
  },
  // Petty Cash — Budget
  {
    basePath: "/finance-management/account/petty-cash/budget",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Budget", "List"],
  },
  {
    basePath: "/finance-management/account/petty-cash/budget/new",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Budget", "New"],
  },
  {
    basePath: "/finance-management/account/petty-cash/budget/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Budget", "Details"],
  },
  // Petty Cash — Voucher Docket
  {
    basePath: "/finance-management/account/petty-cash/expenses-docket",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Expenses Docket", "List"],
  },
  {
    basePath: "/finance-management/account/petty-cash/expenses-docket/new",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Expenses Docket", "New"],
  },
  {
    basePath: "/finance-management/account/petty-cash/expenses-docket/[id]",
    breadcrumbs: ["Finance Management", "Accounts", "Petty Cash", "Expenses Docket", "Details"],
  },
  // HR Management — Offer Letter & Onboarding
  {
    basePath: "/hr-management/employee/offer-letter",
    breadcrumbs: ["HR Management", "Employee", "Offer Letter"],
  },
  {
    basePath: "/hr-management/employee/onboarding",
    breadcrumbs: ["HR Management", "Employee", "Onboarding"],
  },
  {
    basePath: "/hr-management/employee/onboarding/[empId]",
    breadcrumbs: ["HR Management", "Employee", "Onboarding", "Checklist"],
  },
  // HR Management — Employee
  {
    basePath: "/hr-management/employee",
    breadcrumbs: ["HR Management", "Employee", "Employee Master"],
  },
  {
    basePath: "/hr-management/employee/[empId]",
    breadcrumbs: ["HR Management", "Employee", "Employee Details"],
  },
  {
    basePath: "/hr-management/employee/recruitment",
    breadcrumbs: ["HR Management", "Employee", "Recruitment & Joining"],
  },
  {
    basePath: "/hr-management/employee/appointment-letter",
    breadcrumbs: ["HR Management", "Employee", "Appointment Letter"],
  },
  {
    basePath: "/hr-management/employee/offer-letter/new",
    breadcrumbs: ["HR Management", "Employee", "Offer Letter", "New"],
  },
  {
    basePath: "/hr-management/employee/offer-letter/[letterId]",
    breadcrumbs: ["HR Management", "Employee", "Offer Letter", "Details"],
  },
  {
    basePath: "/hr-management/employee/appointment-letter/new",
    breadcrumbs: ["HR Management", "Employee", "Appointment Letter", "New"],
  },
  {
    basePath: "/hr-management/employee/appointment-letter/[letterId]",
    breadcrumbs: ["HR Management", "Employee", "Appointment Letter", "Details"],
  },
  {
    basePath: "/hr-management/employee/new",
    breadcrumbs: ["HR Management", "Employee", "Employee Master", "New"],
  },
  {
    basePath: "/hr-management/admin/attendance",
    breadcrumbs: ["HR Management", "Administration", "Attendance"],
  },
  {
    basePath: "/hr-management/reports/fy-kra",
    breadcrumbs: ["HR Management", "Reports & Analytics", "Financial KRA"],
  },
  {
    basePath: "/hr-management/circular",
    breadcrumbs: ["HR Management", "Circular"],
  },
  {
    basePath: "/hr-management/notice",
    breadcrumbs: ["HR Management", "Notice"],
  },
  {
    basePath: "/hr-management/dashboard",
    breadcrumbs: ["HR Management", "Dashboard"],
  },
  {
    basePath: "/hr-management/admin/leave",
    breadcrumbs: ["HR Management", "Administration", "Leave"],
  },
  {
    basePath: "/hr-management/admin/statutory-compliance",
    breadcrumbs: ["HR Management", "Administration", "Statutory Compliance"],
  },
  {
    basePath: "/hr-management/employee/fnf",
    breadcrumbs: ["HR Management", "Employee", "Employee F&F"],
  },
  {
    basePath: "/hr-management/employee/fnf/new",
    breadcrumbs: ["HR Management", "Employee", "Employee F&F", "New Exit"],
  },
  {
    basePath: "/hr-management/employee/fnf/[exitId]",
    breadcrumbs: ["HR Management", "Employee", "Employee F&F", "Details"],
  },
  {
    basePath: "/hr-management/employee/fnf/letter/new",
    breadcrumbs: ["HR Management", "Employee", "Employee F&F", "New Letter"],
  },
  {
    basePath: "/hr-management/employee/fnf/letter/[letterId]",
    breadcrumbs: ["HR Management", "Employee", "Employee F&F", "Letter"],
  },
  {
    basePath: "/hr-management/org-structure",
    breadcrumbs: ["HR Management", "Organization Structure"],
  },
  // HR Management — Payroll
  {
    basePath: "/hr-management/admin/payroll",
    breadcrumbs: ["HR Management", "Admin", "Payroll Management"],
  },
  // HR Management — Performance
  {
    basePath: "/hr-management/reports/performance-appraisal",
    breadcrumbs: ["HR Management", "Reports", "Performance & Discipline"],
  },

  // My Profile (own data only)
  {
    basePath: "/my-profile",
    breadcrumbs: ["My Profile"],
  },
  // MIS
  {
    basePath: "/task-management/todo",
    breadcrumbs: ["MIS", "Self Task"],
  },
  {
    basePath: "/task-management/connect-todo",
    breadcrumbs: ["MIS", "Connect To-Do"],
  },
  {
    basePath: "/task-management/schedule-compliance",
    breadcrumbs: ["MIS", "Schedule Compliance"],
  },
  {
    basePath: "/task-management/task-tracker",
    breadcrumbs: ["MIS", "Follow-up Board"],
  },
  {
    basePath: "/task-management/boards",
    breadcrumbs: ["MIS", "Boards"],
  },


  // Asset Management
  {
    basePath: "/asset-management/asset-register/new",
    breadcrumbs: ["Asset Management", "Asset Register", "New"],
  },
  {
    basePath: "/asset-management/asset-register/[id]",
    breadcrumbs: ["Asset Management", "Asset Register", "Details"],
  },
  {
    basePath: "/asset-management/asset-register",
    breadcrumbs: ["Asset Management", "Asset Register"],
  },
  {
    basePath: "/asset-management/site-allocation",
    breadcrumbs: ["Asset Management", "Site Allocation & Transfer"],
  },
  {
    basePath: "/asset-management/site-allocation/new",
    breadcrumbs: ["Asset Management", "Site Allocation & Transfer", "New"],
  },
  {
    basePath: "/asset-management/site-allocation/[id]",
    breadcrumbs: ["Asset Management", "Site Allocation & Transfer", "Details"],
  },
  {
    basePath: "/asset-management/maintenance-repair",
    breadcrumbs: ["Asset Management", "Maintenance & Repair"],
  },
  {
    basePath: "/asset-management/maintenance-repair/new",
    breadcrumbs: ["Asset Management", "Maintenance & Repair", "New"],
  },
  {
    basePath: "/asset-management/maintenance-repair/[id]",
    breadcrumbs: ["Asset Management", "Maintenance & Repair", "Details"],
  },
  {
    basePath: "/asset-management/rental-utilization",
    breadcrumbs: ["Asset Management", "Rental & Utilization Management"],
  },
  {
    basePath: "/asset-management/rental-utilization/new",
    breadcrumbs: ["Asset Management", "Rental & Utilization Management", "New"],
  },
  {
    basePath: "/asset-management/rental-utilization/[id]",
    breadcrumbs: ["Asset Management", "Rental & Utilization Management", "Details"],
  },
  {
    basePath: "/asset-management/dashboard",
    breadcrumbs: ["Asset Management", "Asset Dashboard"],
  },
  {
    basePath: "/asset-management/reports",
    breadcrumbs: ["Asset Management", "Asset Reports"],
  },
  {
    basePath: "/asset-management/org-dashboard",
    breadcrumbs: ["Asset Management", "Company Asset Dashboard"],
  },
  {
    basePath: "/asset-management/depreciation-disposal",
    breadcrumbs: ["Asset Management", "Asset Disposal"],
  },
  {
    basePath: "/asset-management/depreciation-disposal/new",
    breadcrumbs: ["Asset Management", "Asset Disposal", "New"],
  },
  {
    basePath: "/asset-management/depreciation-disposal/[id]",
    breadcrumbs: ["Asset Management", "Asset Disposal", "Details"],
  },
  {
    basePath: "/asset-management/disposal-requests",
    breadcrumbs: ["Asset Management", "Depreciation & Disposal", "Disposal Requests"],
  },
  {
    basePath: "/asset-management/disposal-requests/new",
    breadcrumbs: ["Asset Management", "Depreciation & Disposal", "Disposal Requests", "New"],
  },
  {
    basePath: "/asset-management/disposal-requests/[id]",
    breadcrumbs: ["Asset Management", "Depreciation & Disposal", "Disposal Requests", "Details"],
  },
  {
    basePath: "/asset-management/daily-issue-return",
    breadcrumbs: ["Asset Management", "Custody (Issue / Return)"],
  },
  {
    basePath: "/asset-management/daily-issue-return/new",
    breadcrumbs: ["Asset Management", "Custody (Issue / Return)", "Issue Asset"],
  },
  {
    basePath: "/asset-management/daily-issue-return/[id]",
    breadcrumbs: ["Asset Management", "Custody (Issue / Return)", "Details"],
  },
];