import {
  Settings,
  Database,
  Package,
  Briefcase,
  Boxes,
  Wallet,
  Users,
  ListTodo,
  Bug,
  FolderLock,
} from "lucide-react";
import { addHubPaths } from "@/lib/moduleHub";
//dummy changes
export const sidebarConfig = [
  {
    title: "Settings",
    key: "settings",
    icon: Settings,
    basePath: "/settings",
    hideInPermissions: true,
    children: [
      {
        title: "Company Details",
        path: "/settings/company-details",
        activePaths: ["/settings/company-details"],
        permissionKey: "company_details",
      },
      {
        title: "User ID & Password",
        path: "/settings/user-id-password",
        activePaths: ["/settings/user-id-password"],
        permissionKey: "user_id_password",
      },
      {
        title: "Project Code",
        path: "/settings/project-code",
        activePaths: ["/settings/project-code"],
        permissionKey: "project_code",
      },
      {
        title: "Roles & User Assignment",
        path: "/settings/role-designation",
        activePaths: ["/settings/role-designation"],
        permissionKey: "roles_and_user_assignment",
      },
      {
        // try out birthdays and event days (super admin only, like all of Settings)
        title: "Event Themes",
        path: "/settings/event-themes",
        activePaths: ["/settings/event-themes"],
        permissionKey: "event_themes",
      },
      // {
      //   title: "Approval Path Line & User",
      //   path: "/settings/approval-path",
      //   permissionKey: "approval_path_line_user",
      // },
    ],
  },

  {
    title: "Master",
    key: "master",
    icon: Database,
    hideInPermissions: true,
    basePath: "/master",
    children: [
      {
        title: "Vendor Code",
        path: "/master/ledger-code",
        activePaths: ["/master/ledger-code"],
        permissionKey: "ledger_code",
      },
      {
        title: "Item Code",
        path: "/master/item-code",
        activePaths: ["/master/item-code"],
        permissionKey: "item_code",
      },
      {
        title: "Asset Code",
        path: "/master/asset-code",
        activePaths: ["/master/asset-code"],
        permissionKey: "asset_code",
      },
      { title: "Unit", path: "/master/unit", activePaths: ["/master/unit"], permissionKey: "unit" },
      {
        title: "Cost Center (CC)",
        path: "/master/cc-code",
        activePaths: ["/master/cc-code"],
        permissionKey: "cost_center_code",
      },
      {
        title: "Category & Group",
        path: "/master/category-group",
        activePaths: ["/master/category-group"],
        permissionKey: "category_group",
      },
      {
        title: "Terms & Conditions",
        path: "/master/terms-condition",
        activePaths: ["/master/terms-condition"],
        permissionKey: "terms_condition",
      },
      {
        title: "Bank & Cash Master",
        path: "/master/bank-cash",
        activePaths: ["/master/bank-cash"],
        permissionKey: "bank_cash",
      },
      {
        title: "Traceability Workbench",
        path: "/master/traceability-workbench",
        activePaths: ["/master/traceability-workbench"],
        permissionKey: "traceability_workbench",
      },
      {
        title: "Contact Dairy",
        key: "master_contact_dairy",
        children: [
          {
            title: "Materials",
            path: "/master/contact-dairy/materials",
            activePaths: ["/master/contact-dairy/materials"],
            permissionKey: "master_contact_dairy_materials",
          },
          {
            title: "Work Force",
            path: "/master/contact-dairy/work-force",
            activePaths: ["/master/contact-dairy/work-force"],
            permissionKey: "master_contact_dairy_work_force",
          },
          {
            title: "Plant & Machinery",
            path: "/master/contact-dairy/plant-machinery",
            activePaths: ["/master/contact-dairy/plant-machinery"],
            permissionKey: "master_contact_dairy_plant_machinery",
          },
        ],
      },
    ],
  },

  {
    title: "Resources Management",
    key: "hr",
    icon: Package,
    basePath: "/resource-management",
    children: [
      {
        title: "Procurement",
        children: [
          {
            title: "Indent",
            path: "/resource-management/procurement/indent",
            activePaths: ["/resource-management/procurement/indent"],
            permissionKey: "indent",
          },
          {
            title: "Enquiry",
            path: "/resource-management/procurement/enquiry",
            activePaths: ["/resource-management/procurement/enquiry"],
            permissionKey: "enquiry",
          },
          {
            title: "Order",
            showChildrenInPermission: false,
            children: [
              {
                title: "Material Order",
                path: "/resource-management/procurement/order/material-order",
                activePaths: ["/resource-management/procurement/order/material-order"],
                permissionKey: "order",
              },
              {
                title: "Service Order",
                path: "/resource-management/procurement/order/service-order",
                activePaths: ["/resource-management/procurement/order/service-order"],
                permissionKey: "order",
              },
            ],
          },
        ],
      },
      {
        title: "Materials",
        children: [
          {
            title: "Goods Received Note (GRN)",
            path: "/resource-management/material/grn",//need path change
            activePaths: ["/resource-management/material/grn"],
            permissionKey: "goods_received_note",
          },
          {
            title: "Goods Issue Note (GIN)",
            path: "/resource-management/material/gin",
            activePaths: ["/resource-management/material/gin"],
            permissionKey: "goods_issue_note",
          },
          {
            title: "Inventory",
            path: "/resource-management/material/stock-report",
            activePaths: ["/resource-management/material/stock-report"],
            permissionKey: "stock_report",
          },
        ],
      },
      {
        title: "Services",
        children: [
          {
            title: "Manpower",
            children: [
              {
                title: "DLR",
                path: "/resource-management/services/manpower/dlr",
                activePaths: ["/resource-management/services/manpower/dlr"],
                permissionKey: "dlr",
              },
              {
                title: "Labour ID",
                path: "/resource-management/services/manpower/labour-id",
                activePaths: ["/resource-management/services/manpower/labour-id"],
                permissionKey: "labour_id",
              },
            ],
          },
          {
            title: "Plant & Machinery",
            children: [
              {
                title: "P&M Inventory",
                path: "/resource-management/services/plant-machinery/pm-inventory",
                activePaths: ["/resource-management/services/plant-machinery/pm-inventory"],
                permissionKey: "pm_inventory",
              },
              {
                title: "Log Sheet",
                path: "/resource-management/services/plant-machinery/log-sheet", //chanded required latter in file u
                activePaths: ["/resource-management/services/plant-machinery/log-sheet"],
                permissionKey: "log_sheet",
              },
              {
                title: "Batching Plant",
                path: "/resource-management/services/plant-machinery/batching-plant",
                activePaths: ["/resource-management/services/plant-machinery/batching-plant"],
                permissionKey: "batching_plant",
              },
            ],
          },
          {
            title: "Service Received Note (SRN)",
            path: "/resource-management/services/srn",
            activePaths: ["/resource-management/services/srn"],
            permissionKey: "service_received_note",
          },
        ],
      },
      {
        title: "Sub Contractor Billing",
        children: [
          {
            title: "Bill Receive Register",
            path: "/resource-management/sub-contractor-billing/bill-receive-register",
            permissionKey: "bill_receive_register",
            // Also highlight when on the BRR-linked e-reconcile bill pages
            activePaths: [
              "/resource-management/sub-contractor-billing/bill-receive-register",
              "/resource-management/sub-contractor-billing/e-reconcile-bill",
            ],
          },
          // {
          //   title: "e-Reconcile Bill (GRN)",
          //   path: "/resource-management/sub-contractor-billing/e-reconcile-bill/grn",
          //   permissionKey: "billing_by_grn",
          // },
          // {
          //   title: "e-Reconcile Bill (SRN)",
          //   path: "/resource-management/sub-contractor-billing/e-reconcile-bill/srn",
          //   permissionKey: "billing_by_srn",
          // },
          {
            title: "Payment Request",
            path: "/resource-management/sub-contractor-billing/payment-request",
            activePaths: ["/resource-management/sub-contractor-billing/payment-request"],
            permissionKey: "payment_request",
          },
          // Permission-only (no menu item): who may see / raise Payment Requests
          // against a Journal entry. Granted by super admin in
          // Settings › Roles & User Assignment. Has its OWN approval path row
          // (creators = Add/Edit holders, approvers picked per level).
          {
            title: "Payment Request – Journal",
            permissionKey: "payment_request_journal",
            permissionOnly: true,
          },
        ],
      },
      {
        title: "Contact Dairy",
        children: [
          {
            title: "Materials",
            path: "/resource-management/contact-dairy/materials",
            activePaths: ["/resource-management/contact-dairy/materials"],
            permissionKey: "contact_dairy_materials",
          },
          {
            title: "Work Force",
            path: "/resource-management/contact-dairy/work-force",
            activePaths: ["/resource-management/contact-dairy/work-force"],
            permissionKey: "contact_dairy_work_force",
          },
          {
            title: "Plant & Machinery",
            path: "/resource-management/contact-dairy/plant-machinery",
            activePaths: ["/resource-management/contact-dairy/plant-machinery"],
            permissionKey: "contact_dairy_plant_machinery",
          },
          {
            title: "Gang Tracker",
            path: "/resource-management/contact-dairy/gang-tracker",
            activePaths: ["/resource-management/contact-dairy/gang-tracker"],
            permissionKey: "hr_gang_tracker",
          },
        ],
      },
    ],
  },

  {
    title: "Project Management",
    key: "pm",
    icon: Briefcase,
    basePath: "/project-management",
    children: [
      {
        title: "Contracts",
        children: [
          {
            title: "Sale Order",
            path: "/project-management/contacts/sale-order",
            activePaths: ["/project-management/contacts/sale-order"],
            permissionKey: "sale_order",
          },
          {
            title: "Budget Master",
            path: "/project-management/contacts/budget",
            activePaths: ["/project-management/contacts/budget"],
            permissionKey: "budget_master",
          },
          {
            title: "Extra Work",
            path: "/project-management/contacts/extra-work",
            activePaths: ["/project-management/contacts/extra-work"],
            permissionKey: "extra_work",
          },
        ],
      },

      {
        title: "Planning",
        children: [
          {
            title: "L1 Schedule",
            path: "/project-management/planning/l1-schedule",
            activePaths: ["/project-management/planning/l1-schedule"],
            permissionKey: "l1_schedule",
          },
          {
            title: "Monthly Planning",
            path: "/project-management/planning/monthly",
            activePaths: ["/project-management/planning/monthly"],
            permissionKey: "monthly_planning",
          },
          {
            title: "Micro Planning",
            path: "/project-management/planning/micro",
            activePaths: ["/project-management/planning/micro"],
            permissionKey: "micro_planning",
          },
          {
            title: "Promise Schedule",
            path: "/project-management/planning/promise-schedule",
            activePaths: ["/project-management/planning/promise-schedule"],
            permissionKey: "promise_schedule",
          },
        ],
      },

      {
        title: "Progress",
        children: [
          {
            title: "Daily Progress Report",
            path: "/project-management/planning/dpr",
            activePaths: ["/project-management/planning/dpr"],
            permissionKey: "daily_progress_report",
          },
          {
            title: "Job Achievement",
            path: "/project-management/progress/job-achievement",
            activePaths: ["/project-management/progress/job-achievement"],
            permissionKey: "job_achievement",
          },
        ],
      },

      {
        title: "Register",
        children: [
          {
            title: "Drawing Register",
            path: "/project-management/register/drawing",
            activePaths: ["/project-management/register/drawing"],
            permissionKey: "drawing_register",
          },
          {
            title: "BBS Register",
            path: "/project-management/register/bbs",
            activePaths: ["/project-management/register/bbs"],
            permissionKey: "bbs_register",
          },
          {
            title: "Concrete Register",
            path: "/project-management/register/concrete",
            activePaths: ["/project-management/register/concrete"],
            permissionKey: "concrete_register",
          },
          {
            title: "Hindrance Register",
            path: "/project-management/register/hindrance",
            activePaths: ["/project-management/register/hindrance"],
            permissionKey: "hindrance_register",
          },
        ],
      },

      {
        title: "Customer Billing",
        children: [
          {
            title: "Sale Bill - Claim",
            path: "/project-management/customer-billing/sale-bill-claim",
            activePaths: ["/project-management/customer-billing/sale-bill-claim"],
            permissionKey: "sale_claim_bill",
          },
          {
            title: " Sale Bill - Certified",
            path: "/project-management/customer-billing/sale-bill-certified",
            activePaths: ["/project-management/customer-billing/sale-bill-certified"],
            permissionKey: "sale_certified_bill",
          },
          {
            title: "Uncertified Statement",
            path: "/project-management/customer-billing/uncertified-statement",
            activePaths: ["/project-management/customer-billing/uncertified-statement"],
            permissionKey: "uncertified_statement",
          },
        ],
      },
    ],
  },

  {
    title: "Asset Management",
    key: "am",
    icon: Boxes,
    basePath: "/asset-management",
    children: [
      {
        title: "Asset Dashboard",
        path: "/asset-management/dashboard",
        activePaths: ["/asset-management/dashboard"],
        permissionKey: "am_asset_register",
      },
      {
        title: "Asset Register",
        path: "/asset-management/asset-register",
        activePaths: ["/asset-management/asset-register"],
        permissionKey: "am_asset_register",
      },
      {
        title: "Opening Registration",
        path: "/asset-management/opening-registration",
        activePaths: ["/asset-management/opening-registration"],
        permissionKey: "am_opening_registration",
      },
      {
        title: "Tag Units",
        path: "/asset-management/tag-units",
        activePaths: ["/asset-management/tag-units"],
        permissionKey: "am_tag_units",
      },
      {
        title: "Asset Loans",
        path: "/asset-management/loans",
        activePaths: ["/asset-management/loans"],
        permissionKey: "am_asset_receipt",
      },
      {
        title: "Asset Receipts",
        path: "/asset-management/asset-receipts",
        activePaths: ["/asset-management/asset-receipts"],
        permissionKey: "am_asset_receipt",
      },
      {
        title: "Loan Returns",
        path: "/asset-management/loan-returns",
        activePaths: ["/asset-management/loan-returns"],
        permissionKey: "am_loan_return",
      },
      {
        title: "Loan Incidents",
        path: "/asset-management/loan-incidents",
        activePaths: ["/asset-management/loan-incidents"],
        permissionKey: "am_loan_incident",
      },
      {
        title: "Custody (Issue / Return)",
        path: "/asset-management/daily-issue-return",
        activePaths: ["/asset-management/daily-issue-return"],
        permissionKey: "am_daily_issue_return",
      },
      {
        title: "Maintenance & Repair",
        path: "/asset-management/maintenance-repair",
        activePaths: ["/asset-management/maintenance-repair"],
        permissionKey: "am_maintenance_repair",
      },
      {
        title: "Rental & Utilization",
        path: "/asset-management/rental-utilization",
        activePaths: ["/asset-management/rental-utilization"],
        permissionKey: "am_rental_utilization",
      },
      {
        title: "Asset Disposal",
        path: "/asset-management/depreciation-disposal",
        activePaths: ["/asset-management/depreciation-disposal"],
        permissionKey: "am_depreciation_disposal",
      },
      {
        title: "Asset Reports",
        path: "/asset-management/reports",
        activePaths: ["/asset-management/reports"],
        permissionKey: "am_asset_register",
      },
      {
        title: "Company Asset Dashboard",
        path: "/asset-management/org-dashboard",
        activePaths: ["/asset-management/org-dashboard"],
        permissionKey: "am_asset_reports_org",
      },
    ],
  },

  {
    title: "Logistics",
    key: "logistics",
    icon: Package,
    basePath: "/logistics",
    children: [
      {
        title: "Transit Request",
        path: "/logistics/transit-request",
        activePaths: ["/logistics/transit-request"],
        permissionKey: "transit_request",
      },
      {
        title: "Delivery Challan",
        path: "/logistics/delivery-challan",
        activePaths: ["/logistics/delivery-challan"],
        permissionKey: "delivery_challan",
      },
      {
        title: "Logistics Bill Register",
        path: "/logistics/bill-register",
        activePaths: ["/logistics/bill-register"],
        permissionKey: "logistics_bill_register",
      },
    ],
  },

  {
    title: "Finance Management",
    key: "fm",
    icon: Wallet,
    basePath: "/finance-management",
    children: [
      {
        title: "Accounts",
        children: [
          {
            title: "Sale",
            path: "/finance-management/account/sale",
            activePaths: ["/finance-management/account/sale"],
            permissionKey: "sale",
          },
          {
            title: "Purchases",
            path: "/finance-management/account/purchases",
            activePaths: ["/finance-management/account/purchases"],
            permissionKey: "purchases",
          },
          {
            title: "Receipt",
            path: "/finance-management/account/receipt",
            activePaths: ["/finance-management/account/receipt"],
            permissionKey: "receipt",
          },
          {
            title: "Payment",
            path: "/finance-management/account/payment",
            activePaths: ["/finance-management/account/payment"],
            permissionKey: "payment",
          },
          {
            title: "Contra",
            path: "/finance-management/account/contra",
            activePaths: ["/finance-management/account/contra"],
            permissionKey: "contra",
          },
          {
            title: "Debit Note",
            path: "/finance-management/account/debit-note",
            activePaths: ["/finance-management/account/debit-note"],
            permissionKey: "debit_note",
          },
          {
            title: "Credit Note",
            path: "/finance-management/account/credit-note",
            activePaths: ["/finance-management/account/credit-note"],
            permissionKey: "credit_note",
          },
          {
            title: "Journal",
            path: "/finance-management/account/journal",
            activePaths: ["/finance-management/account/journal"],
            permissionKey: "journal",
          },
          {
            title: "Petty Cash",
            path: "/finance-management/account/petty-cash",
            activePaths: ["/finance-management/account/petty-cash"],
            permissionKey: "petty_cash",
          },
          {
            title: "Bank Statements",
            path: "/finance-management/account/bank-statement",
            activePaths: ["/finance-management/account/bank-statement"],
            permissionKey: "bank_statement",
          },
          {
            title: "Bank Payouts",
            path: "/finance-management/account/bank-payouts",
            activePaths: ["/finance-management/account/bank-payouts"],
            permissionKey: "bank_payout",
          },
          {
            title: "Fund Heads",
            path: "/finance-management/account/fund-heads",
            activePaths: ["/finance-management/account/fund-heads"],
            permissionKey: "fund_head",
          },
          {
            title: "Cash Flow",
            path: "/finance-management/account/cash-flow",
            activePaths: ["/finance-management/account/cash-flow"],
            permissionKey: "cash_flow",
          },
          {
            title: "Ledger View",
            path: "/finance-management/account/ledger",
            activePaths: ["/finance-management/account/ledger"],
            permissionKey: "ledger_view",
          },
        ],
      },

      {
        title: "Finance",
        children: [
          {
            title: "Profit & Loss",
            path: "/finance-management/report/pnl",
            activePaths: ["/finance-management/report/pnl"],
            permissionKey: "profit_loss",
          },
          {
            title: "Balance Sheet",
            path: "/finance-management/report/balance-sheet",
            activePaths: ["/finance-management/report/balance-sheet"],
            permissionKey: "balance_sheet",
          },
          {
            title: "Cash Flow",
            path: "/finance-management/report/cash-flow",
            comingSoon: true, // no page yet: shown as "Soon", opens nothing. Remove this line once the page exists
            activePaths: ["/finance-management/report/cash-flow"],
            permissionKey: "cash_flow",
          },
          {
            title: "GST Reconciliation",
            children: [
              {
                title: "GSTR-1",
                path: "/finance-management/report/gst/gstr-1",
                activePaths: ["/finance-management/report/gst/gstr-1"],
                permissionKey: "gstr_1",
              },
            ],
          },
          {
            title: "Vendor Liability",
            path: "/finance-management/report/vendor-liability",
            comingSoon: true, // no page yet: shown as "Soon", opens nothing. Remove this line once the page exists
            activePaths: ["/finance-management/report/vendor-liability"],
            permissionKey: "vendor_liability",
          },
        ],
      },

      {
        title: "Central Accounting",
        children: [
          {
            title: "Accounting Dashboard",
            path: "/finance-management/report/accounting",
            activePaths: ["/finance-management/report/accounting"],
            permissionKey: "accounting_dashboard",
          },
          {
            title: "General Ledger",
            path: "/finance-management/report/accounting/general-ledger",
            activePaths: ["/finance-management/report/accounting/general-ledger"],
            permissionKey: "accounting_ledger",
          },
          {
            title: "Trial Balance",
            path: "/finance-management/report/accounting/trial-balance",
            activePaths: ["/finance-management/report/accounting/trial-balance"],
            permissionKey: "accounting_trial_balance",
          },
          {
            title: "Profit & Loss (Central)",
            path: "/finance-management/report/accounting/profit-loss",
            activePaths: ["/finance-management/report/accounting/profit-loss"],
            permissionKey: "accounting_profit_loss",
          },
          {
            title: "Balance Sheet (Central)",
            path: "/finance-management/report/accounting/balance-sheet",
            activePaths: ["/finance-management/report/accounting/balance-sheet"],
            permissionKey: "accounting_balance_sheet",
          },
          {
            title: "Vendor Ledger",
            path: "/finance-management/report/accounting/vendor-ledger",
            activePaths: ["/finance-management/report/accounting/vendor-ledger"],
            permissionKey: "accounting_vendor_ledger",
          },
          {
            title: "Customer Ledger",
            path: "/finance-management/report/accounting/customer-ledger",
            activePaths: ["/finance-management/report/accounting/customer-ledger"],
            permissionKey: "accounting_customer_ledger",
          },
          {
            title: "Bank Ledger",
            path: "/finance-management/report/accounting/bank-ledger",
            activePaths: ["/finance-management/report/accounting/bank-ledger"],
            permissionKey: "accounting_bank_ledger",
          },
          {
            title: "CC-Code Ledger",
            path: "/finance-management/report/accounting/cc-ledger",
            activePaths: ["/finance-management/report/accounting/cc-ledger"],
            permissionKey: "accounting_cc_ledger",
          },
          {
            title: "Day Book",
            path: "/finance-management/report/accounting/day-book",
            activePaths: ["/finance-management/report/accounting/day-book"],
            permissionKey: "accounting_day_book",
          },
          {
            title: "Voucher Register",
            path: "/finance-management/report/accounting/voucher-register",
            activePaths: ["/finance-management/report/accounting/voucher-register"],
            permissionKey: "accounting_voucher_register",
          },
          {
            title: "Outstanding Payables",
            path: "/finance-management/report/accounting/outstanding-payables",
            activePaths: ["/finance-management/report/accounting/outstanding-payables"],
            permissionKey: "accounting_outstanding_payables",
          },
          {
            title: "Outstanding Receivables",
            path: "/finance-management/report/accounting/outstanding-receivables",
            activePaths: ["/finance-management/report/accounting/outstanding-receivables"],
            permissionKey: "accounting_outstanding_receivables",
          },
          {
            title: "GST Summary",
            path: "/finance-management/report/accounting/gst-summary",
            activePaths: ["/finance-management/report/accounting/gst-summary"],
            permissionKey: "accounting_gst_summary",
          },
          {
            title: "Project Summary",
            path: "/finance-management/report/accounting/project-summary",
            activePaths: ["/finance-management/report/accounting/project-summary"],
            permissionKey: "accounting_project_summary",
          },
          {
            title: "Group Ledger",
            path: "/finance-management/report/accounting/group-ledger",
            activePaths: ["/finance-management/report/accounting/group-ledger"],
            permissionKey: "accounting_group_ledger",
          },
          {
            title: "Financial Year",
            path: "/finance-management/report/accounting/financial-year",
            activePaths: ["/finance-management/report/accounting/financial-year"],
            permissionKey: "accounting_financial_year",
          },
          {
            title: "Historical Posting",
            path: "/finance-management/report/accounting/historical-posting",
            activePaths: ["/finance-management/report/accounting/historical-posting"],
            permissionKey: "accounting_posting_status",
          },
          {
            title: "Accounting Health",
            path: "/finance-management/report/accounting/health-check",
            activePaths: ["/finance-management/report/accounting/health-check"],
            permissionKey: "accounting_posting_status",
          },
          {
            title: "Opening Balance",
            path: "/finance-management/report/accounting/opening-balance",
            activePaths: ["/finance-management/report/accounting/opening-balance"],
            permissionKey: "accounting_opening_balance",
          },
        ],
      },
    ],
  },

  {
    title: "HRMS",
    key: "hr",
    icon: Users,
    basePath: "/hr-management",
    children: [
      {
        // Everyone: own HR details. HR login: all employees with a project filter.
        title: "HR Dashboard",
        path: "/hr-management/dashboard",
        activePaths: ["/hr-management/dashboard"],
        selfService: true,
      },
      {
        title: "Employee Management",
        children: [
          {
            title: "Recruitment",
            path: "/hr-management/employee/recruitment",
            activePaths: ["/hr-management/employee/recruitment"],
            permissionKey: "recruitment",
          },
          {
            title: "Offer Letter",
            path: "/hr-management/employee/offer-letter",
            activePaths: ["/hr-management/employee/offer-letter"],
            permissionKey: "offer_letter",
          },
          {
            title: "Appointment Letter",
            path: "/hr-management/employee/appointment-letter",
            activePaths: ["/hr-management/employee/appointment-letter"],
            permissionKey: "appointment_letter",
          },
          {
            title: "Onboarding",
            path: "/hr-management/employee/onboarding",
            activePaths: ["/hr-management/employee/onboarding"],
            permissionKey: "onboarding",
          },
          {
            title: "Employee Master",
            path: "/hr-management/employee",
            activePaths: ["/hr-management/employee"],
            permissionKey: "employee_management",
          },
          {
            title: "Employee F&F",
            path: "/hr-management/employee/fnf",
            activePaths: ["/hr-management/employee/fnf"],
            permissionKey: "employee_fnf",
          },
        ],
      },
      {
        title: "Administration",
        children: [
          {
            title: "Attendance",
            path: "/hr-management/admin/attendance",
            activePaths: ["/hr-management/admin/attendance"],
            permissionKey: "hr_attendance",
            selfService: true, // every employee opens it for their own attendance / leave
          },
          {
            title: "Leave",
            path: "/hr-management/admin/leave",
            activePaths: ["/hr-management/admin/leave"],
            permissionKey: "leave",
            selfService: true, // every employee opens it for their own attendance / leave
          },
          {
            title: "Payroll",
            path: "/hr-management/admin/payroll",
            activePaths: ["/hr-management/admin/payroll"],
            permissionKey: "payroll",
          },
          {
            title: "Statutory Compliance",
            path: "/hr-management/admin/statutory-compliance",
            activePaths: ["/hr-management/admin/statutory-compliance"],
            permissionKey: "statutory_compliance",
          },
        ],
      },
      {
        title: "IT & Office Asset",
        path: "/hr-management/it-office-asset",
        comingSoon: true, // no page yet: shown as "Soon", opens nothing. Remove this line once the page exists
        activePaths: ["/hr-management/it-office-asset"],
        permissionKey: "it_office_asset",
      },
      {
        title: "Travel & Expense",
        path: "/hr-management/travel-expense",
        comingSoon: true, // no page yet: shown as "Soon", opens nothing. Remove this line once the page exists
        activePaths: ["/hr-management/travel-expense"],
        permissionKey: "travel_expense",
      },
      {
        title: "Organization Structure",
        path: "/hr-management/org-structure",
        activePaths: ["/hr-management/org-structure"],
        permissionKey: "org_structure",
      },
      {
        title: "Reports & Analytics",
        children: [
          {
            title: "Performance Appraisal",
            path: "/hr-management/reports/performance-appraisal",
            activePaths: ["/hr-management/reports/performance-appraisal"],
            permissionKey: "performance_appraisal",
          },
          {
            title: "Financial KRA",
            path: "/hr-management/reports/fy-kra",
            activePaths: ["/hr-management/reports/fy-kra"],
            permissionKey: "fy_kra",
            selfService: true, // own KRA and own team for everyone; HR (View/Edit) sees all
          },
        ],
      },
      {
        title: "Circular",
        path: "/hr-management/circular",
        activePaths: ["/hr-management/circular"],
        permissionKey: "circular",
        selfService: true, // everyone reads their own; HR (View/Edit) manages
      },
      {
        title: "Notice",
        path: "/hr-management/notice",
        activePaths: ["/hr-management/notice"],
        permissionKey: "notice",
        selfService: true,
      },
    ],
  },

  {
    title: "MIS",
    key: "tm",
    icon: ListTodo,
    basePath: "/task-management",
    children: [
      {
        // Everyone's tasks and performance + the company working hours.
        // VIEW = dashboard (and open others' tasks), EDIT = also set the working hours.
        title: "Task Dashboard",
        path: "/task-management/dashboard",
        activePaths: ["/task-management/dashboard"],
        permissionKey: "mis_task_dashboard",
      },
      {
        title: "Boards",
        path: "/task-management/boards",
        activePaths: ["/task-management/boards"],
        permissionKey: "mis_boards",
      },
      {
        title: "Follow-up Board",
        path: "/task-management/task-tracker",
        activePaths: ["/task-management/task-tracker"],
        permissionKey: "task_tracker",
      },
      {
        title: "Self Task",
        path: "/task-management/todo",
        activePaths: ["/task-management/todo"],
        permissionKey: "to_do_list",
        selfService: true, // everyone works on their own tasks; others' tasks need a permission
      },
      {
        // Personal "whom to connect, when" list — own items only, WhatsApp reminder 5 min before + on time.
        title: "Connect To-Do",
        path: "/task-management/connect-todo",
        activePaths: ["/task-management/connect-todo"],
        permissionKey: "connect_todo",
        selfService: true, // open to everyone; no permission to grant
        hideInPermissions: true,
      },
      // Permission-only (not a menu item): VIEW = see every project member's
      // self tasks, EDIT = also edit / assign / delete them.
      {
        title: "Self Task – View/Edit All Users",
        permissionKey: "self_task_all",
        permissionOnly: true,
      },
      // Permission-only: EDIT = create / start / close Boards sprints and set capacity
      // (Follow-up Board supervisors with task_tracker EDIT can do this too).
      {
        title: "Sprints – Manage (Boards)",
        permissionKey: "sprint_admin",
        permissionOnly: true,
      },
      {
        title: "Schedule Compliance",
        path: "/task-management/schedule-compliance",
        activePaths: ["/task-management/schedule-compliance"],
        permissionKey: "schedule_compliance",
      },

    ],
  },
  // Issues & Feature Requests — own access list (super admin manages it on the
  // page) and a kill switch; AppSidebar shows it only when /issue-tracker/status says so.
  {
    title: "Issues & Requests",
    key: "issue_tracker",
    icon: Bug,
    basePath: "/issue-tracker",
    hideInPermissions: true,
    issueTracker: true,
    children: [
      {
        title: "Issues & Feature Requests",
        path: "/issue-tracker",
        activePaths: ["/issue-tracker"],
      },
    ],
  },
  // Document Register (kept in Edox Drive) — own access lists; AppSidebar shows it only to
  // super admins and people who were given a page (/document-register/status).
  {
    title: "Document Register",
    key: "document_register",
    icon: FolderLock,
    basePath: "/document-register",
    hideInPermissions: true,
    documentRegister: true,
    children: [
      {
        title: "Important Documents",
        path: "/document-register",
        activePaths: ["/document-register"],
      },
    ],
  },
];

addHubPaths(sidebarConfig); // hubPath: the page of each module and group (lib/moduleHub.js)

// for more levels use like this

// {
//   title: "Order",
//       permissionKey: "order",
//     showChildrenInPermission: true,
//
//     children: [
//   {
//     title: "Material Order",
//     permissionKey: "material_order",
//     showChildrenInPermission: true,
//
//     children: [
//       {
//         title: "Local Material Order",
//         path: "/resource-management/procurement/order/material-order/local",
//         permissionKey: "local_material_order",
//       },
//       {
//         title: "Import Material Order",
//         path: "/resource-management/procurement/order/material-order/import",
//         permissionKey: "import_material_order",
//       },
//     ],
//   },
//   {
//     title: "Service Order",
//     path: "/resource-management/procurement/order/service-order",
//     permissionKey: "service_order",
//   },
// ],
// }
