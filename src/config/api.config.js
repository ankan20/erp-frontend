// Override only for local testing: NEXT_PUBLIC_API_BASE_URL=http://localhost:5099
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "https://132.154.156.82/api";

export const API_ENDPOINTS = {
  LOGIN: "/auth/login",
  LOGOUT: "/auth/logout",
  FORGOT_PASSWORD: "/auth/forgot-password",
  VERIFY_OTP: "/auth/verify-otp",
  RESET_PASSWORD: "/auth/reset-password",
  UPLOAD_PROFILE_PICTURE: "/auth/profile-picture", // POST multipart "file" — any logged-in user
  ME: "/auth/me", // GET logged-in user (name, role, profilePicture)
  MASTER_ID: { // only for a Master ID login
    USERS:  "/master-access/users",
    ENTER:  "/master-access/enter",  // POST { userId } → token to work as that user
    LEAVE:  "/master-access/leave",  // POST, ends the visit
    VISITS: "/master-access/visits", // GET history; /:id/actions = changes made in one visit
  },
  GET_COMPANIES: "/compny/my-companies", //only for super admin
  GET_PROJECT_PERMISSION: "/project/enter", //projectcode
  SETTINGS: {
    CREATE_COMPANY: "/compny/company", //used for update also
    GET_COMPANY_DETAILS_BY_ID: "/compny/company",
    GET_ALL_USERS: "/setting/users",
    GET_USER_BY_ID: "/setting/user", //get /put
    CREATE_USER: "/setting/create-user", //used for update also,
    EMPLOYEE_OPTIONS: "/setting/employee-options", // GET employees with no login yet (?search)
    USER_EMPLOYEE_SYNC: "/setting/user-employee-sync", // GET preview, POST apply
    HR_ACCESS: "/setting/hr-access", // GET users with their HR login · /:userId PUT {hr, payroll, email, password} (super admin)
    GET_ALL_PROJECTS: "/setting/project-list",
    CREATE_PROJECT: "/setting/create-project",
    GET_PROJECT_BY_ID: "/setting/project", //get and put for update
    PROJECT_DESIGNATIONS: "/setting/project-designations", // GET /:projectCode — designations by department, people, rights counts
    DESIGNATION_RIGHTS: "/setting/designation-rights", // /:projectCode/:teamId/:designationId GET | PUT { permissions: ["page.EDIT"], allProjects? }

    PROJECT_LOCATION: {
      LIST:   "/setting/project-location", // GET  /{projectCode}
      CREATE: "/setting/project-location", // POST
      UPDATE: "/setting/project-location", // PUT  /{locationId}
      DELETE: "/setting/project-location", // DELETE /{locationId}
    },

    APPROVAL_PATH: {
      SAVE: "/setting/approval-path",
      GET_USERS_BY_PROJECT: "/setting/users",
      LIST: "/setting/approval-path/list",
      EDIT_USERS: "/setting/edit-users",
    },
  },
  // Deep search: find a vendor / ledger / item, then its 360 view (read-only)
  // Context-aware history for the form being filled / approved (read-only)
  // GET /suggestions/<context>?itemCode&projectCode&vendorId&scope=all|project&vendorOnly&excludeId&…
  SUGGESTIONS: "/suggestions",
  DEEP_SEARCH: {
    QUICK: "/search/quick",   // GET ?type=vendor|item&q&limit
    VIEW: "/search/360",      // GET /:kind/:id  |  /:kind/:id/docs?type&limit  |  /vendor/:id/ledger?fromDate&toDate
  },
  MASTER: {
    // Traceability Workbench (read-only document flow)
    TRACEABILITY: {
      CONTEXT: "/traceability/workbench/context",   // GET — accessible projects + document types
      SEARCH: "/traceability/workbench/search",     // GET ?q&type&projectCode
      FLOW: "/traceability/workbench/flow",         // GET ?type&id&mode=LINEAGE|FULL
      DOCUMENT: "/traceability/workbench/document", // GET /:docType/:docId
    },
    CREATE_GROUP: "/master/group/create",
    UPDATE_GROUP_BY_ID: "/master/group/update", //id
    DELETE_GROUP_BY_ID: "/master/group/delete", // /{id}
    GET_ALL_GROUP: "/master/group/list",
    CREATE_CATEGORY: "/master/category/create",
    UPDATE_CATEGORY_BY_ID: "/master/category/update",
    GET_ALL_CATEGORY: "/master/category/list",
    // sub group (many per group, optional category link)
    GET_ALL_SUB_GROUP: "/master/sub-group/list", // ?groupId=&parentId=(id|root)&level=&status=
    GET_SUB_GROUP_BY_ID: "/master/sub-group", // /{id}
    CREATE_SUB_GROUP: "/master/sub-group/create",
    UPDATE_SUB_GROUP_BY_ID: "/master/sub-group/update", // /{id}
    DELETE_SUB_GROUP_BY_ID: "/master/sub-group/delete", // /{id}
    CHECK_SUB_GROUP_CODE: "/master/sub-group/check-code", // ?code=&excludeId=  (live check)
    SUGGEST_SUB_GROUP_CODE: "/master/sub-group/suggest-code", // ?name=&parentId=  (auto code preview)
    REORDER_GROUPS: "/master/group/reorder",
    REORDER_SUB_GROUPS: "/master/sub-group/reorder",
    GET_ALL_CC_CODE: "/master/cc-code/list",
    GET_CC_CODE_BY_ID: "/master/cc-code",
    CREATE_CC_CODE: "/master/cc-code/create",
    UPDATE_CC_CODE_BY_ID: "/master/cc-code/update",
    DELETE_CC_CODE_BY_ID: "/master/cc-code/delete", // /{ccId} DELETE — this CC code only (no cascade)
    //ledger
    GET_ALL_LEDGER: "/master/ledger/list",
    CREATE_LEDGER: "/master/ledger/create",
    GET_LEDGER_BY_ID: "/master/ledger",
    UPDATE_LEDGER_BY_ID: "/master/ledger/update",
    //item
    GET_ALL_ITEM: "/master/item/list",
    GET_ITEM_BY_ID: "/master/item",
    UPDATE_ITEM_BY_ID: "/master/item/update",
    CREATE_ITEM: "/master/item/create",
    //asset
    GET_ALL_ASSET: "/master/asset/list",
    GET_ASSET_BY_ID: "/master/asset",
    UPDATE_ASSET_BY_ID: "/master/asset/update",
    CREATE_ASSET: "/master/asset/create",
    //unit
    GET_ALL_UNIT: "/master/unit/list", //unitType ,categoryId filter options
    CREATE_UNIT: "/master/unit/create",
    UPDATE_UNIT_BY_ID: "/master/unit/update", //unitId
    GET_UNIT_BY_ID: "/master/unit", //unitId

    TERM: {
      CREATE: "/master/term/create",
      LIST: "/master/term/list",
      GET_BY_ID: "/master/term",
      UPDATE: "/master/term/update",
      DELETE: "/master/term/delete",
    },
    BANK_CASH: {
      LIST:           "/master/bank-cash/list",
      CREATE:         "/master/bank-cash/create",
      GET_BY_ID:      "/master/bank-cash",        // /<id>
      UPDATE:         "/master/bank-cash/update",  // /<id>
      DELETE:         "/master/bank-cash/delete",  // /<id>
      MIGRATE:        "/master/bank-cash/migrate", // POST { bankCashIds, projectIds }
      LINK_PROJECT:   "/master/bank-cash",         // POST /<id>/link-project   { projectId }
      UNLINK_PROJECT: "/master/bank-cash",         // POST /<id>/unlink-project { projectId }
    },
  },
  // resource/indent
  RESOURCE: {
    PROCUREMENT: {
      INDENT: {
        GET_ALL_INDENT: "/resource/indent/list",
        CREATE_INDENT: "/resource/indent/create",
        GET_INDENT_BY_ID: "/resource/indent/", //id
        UPDATE_INDENT_BY_ID: "/resource/indent/update/", //id ,put
        SUBMIT_INDENT_BY_ID: "/resource/indent/submit/", //id ,post
        GET_ITEMS_BY_CATEGORY: "/resource/indent/items-by-category", //?categoryCode=CAT001 get
        APPROVE: "/resource/indent/approve", //indenId POST
        REBACK: "/resource/indent/reback", //indenId POST
        REJECT: "/resource/indent/reject", //indenId POST
        DELETE: "/resource/indent/delete", //indentId DELETE
        HISTORY: "/resource/indent/history", //indentId GET
        GET_BY_UUID: "/resource/indent/uuid", // /:uuid GET — no auth required
        MY_APPROVAL_STATUS: "/resource/indent/my-approval-status", // /:id GET
        ITEM_TRACE: "/traceability/indent-item/", // /:indentItemId GET — read-only item lifecycle
      },
      ORDER: {
        GET_ALL_ORDER: "/resource/order/list",
        CREATE_ORDER: "/resource/order/create",
        GET_ORDER_BY_ID: "/resource/order/details", //id
        UPDATE_ORDER_BY_ID: "/resource/order/edit/", //id ,put
        SUBMIT_ORDER_BY_ID: "/resource/order/submit/", //id ,post
        GET_ITEMS_BY_CATEGORY: "/resource/order/items-by-category", //?categoryCode=CAT001 get
        GET_INDENT_LIST: "/resource/order/indent-pending", //projectCode subCategoryCode
        APPROVE: "/resource/order/approve", //orderId POST
        REBACK: "/resource/order/reback", //orderId POST
        REJECT: "/resource/order/reject", //orderId POST
        DELETE: "/resource/order/delete", //orderId DELETE
        HISTORY: "/resource/order/history", //orderId GET
        GET_BY_UUID: "/resource/order/uuid", // /:uuid GET — no auth required
        MY_APPROVAL_STATUS: "/resource/order/my-approval-status", // /:id GET
        PROJECT_WORK: {
          GET_ALL_ORDER: "/resource/pw-order/list", //projectCode GET
          CREATE_ORDER: "/resource/pw-order/create",
          GET_ORDER_BY_ID: "/resource/pw-order/details", //id
          UPDATE_ORDER_BY_ID: "/resource/pw-order/edit/", //id ,put
          SUBMIT_ORDER_BY_ID: "/resource/pw-order/submit/", //id ,post
          GET_ITEM_LIST: "/resource/pw-order/item-list", //projectCode subCodes[] GET
          APPROVE: "/resource/pw-order/approve", //orderId POST
          REBACK: "/resource/pw-order/reback", //orderId POST
          REJECT: "/resource/pw-order/reject", //orderId POST
          DELETE: "/resource/pw-order/delete", //orderId DELETE
          HISTORY: "/resource/pw-order/history", //orderId GET
          GET_BY_UUID: "/resource/pw-order/uuid", // /:uuid GET — no auth required
          MY_APPROVAL_STATUS: "/resource/pw-order/my-approval-status", // /:id GET
        },
      },
    },
    BILL_RECEIVE_REGISTER: {
      GET_VENDOR_ORDERS: "/billing/brr/vendor-orders", // vendorId projectCode orderCategory GET
      CREATE:            "/billing/brr/create",         // POST FormData
      LIST:              "/billing/brr/list",            // GET projectCode
      DETAILS:           "/billing/brr/details",         // /:brrId GET
      GET_BY_UUID:       "/billing/brr/uuid",            // /:uuid GET — no auth required
      EDIT:              "/billing/brr/edit",            // /:brrId PUT FormData
      SUBMIT:            "/billing/brr/submit",          // /:brrId POST
      APPROVE:           "/billing/brr/approve",         // /:brrId POST
      REBACK:            "/billing/brr/reback",          // /:brrId POST
      REJECT:            "/billing/brr/reject",          // /:brrId POST
      HISTORY:           "/billing/brr/history",         // /:brrId GET
      MY_APPROVAL_STATUS: "/billing/brr/my-approval-status", // /:id GET
    },
    PAYMENT_REQUEST: {
      ELIGIBLE_BRRS:      "/billing/payment-request/eligible-brrs",      // GET ?projectCode&vendorId — approved BRRs with balance
      BRR_SUMMARY:        "/billing/payment-request/brr-summary",        // /:brrId GET ?excludeId
      ELIGIBLE_JOURNALS:  "/billing/payment-request/eligible-journals",  // GET ?projectCode&vendorId — restricted (payment_request_journal.EDIT)
      JOURNAL_SUMMARY:    "/billing/payment-request/journal-summary",    // /:journalId GET ?vendorId&excludeId
      CREATE:             "/billing/payment-request/create",             // POST FormData
      LIST:               "/billing/payment-request/list",               // GET ?projectCode&brrId&workflowStatus
      DETAILS:            "/billing/payment-request/details",            // /:id GET
      GET_BY_UUID:        "/billing/payment-request/uuid",               // /:uuid GET — no auth required
      EDIT:               "/billing/payment-request/edit",               // /:id PUT FormData
      SUBMIT:             "/billing/payment-request/submit",             // /:id POST
      APPROVE:            "/billing/payment-request/approve",            // /:id POST
      REBACK:             "/billing/payment-request/reback",             // /:id POST
      REJECT:             "/billing/payment-request/reject",             // /:id POST
      HISTORY:            "/billing/payment-request/history",            // /:id GET
      MY_APPROVAL_STATUS: "/billing/payment-request/my-approval-status", // /:id GET
      ADVANCE_VENDORS:    "/billing/payment-request/advance-vendors",    // GET ?projectCode — sundry creditors of the project
      PAYABLE_ADVANCES:   "/billing/payment-request/payable-advances",   // GET ?projectCode&vendorId&includeId — approved advances with balance
    },
    BRB: {
      ITEMS_BY_BRR: "/billing/brb/items-by-brr", // /:brrId GET — returns grns[] or srns[] based on billingType
      CREATE:       "/billing/brb/create",         // POST JSON
      LIST:         "/billing/brb/list",            // GET
      DETAILS:      "/billing/brb/details",         // /:brbId GET
      GET_BY_UUID:  "/billing/brb/uuid",            // /:uuid GET — no auth required
      EDIT:         "/billing/brb/edit",            // /:brbId PUT JSON
      SUBMIT:       "/billing/brb/submit",          // /:brbId POST
      APPROVE:      "/billing/brb/approve",         // /:brbId POST
      REBACK:       "/billing/brb/reback",          // /:brbId POST
      REJECT:       "/billing/brb/reject",          // /:brbId POST
      HISTORY:           "/billing/brb/history",            // /:brbId GET
      MY_APPROVAL_STATUS: "/billing/brb/my-approval-status", // /:id GET
    },
    MACHINERY: {
      PM_ID: {
        CREATE:     "/resource/machinery/pm-id/create",
        LIST:       "/resource/machinery/pm-id/list",
        GET_BY_ID:  "/resource/machinery/pm-id/",      // + id
        GET_BY_UID: "/resource/machinery/pm-id/by-uid/", // + uid
        EDIT:       "/resource/machinery/pm-id/edit/", // + id
      },
      SERVICE_HISTORY: {
        CREATE:    "/resource/machinery/service-history/create",
        LIST:      "/resource/machinery/service-history/list",
        GET_BY_ID: "/resource/machinery/service-history/", // + historyId
        EDIT:      "/resource/machinery/service-history/edit/", // + historyId
      },
      SERVICE_SCHEDULE: {
        CREATE:    "/resource/machinery/service-schedule/create",
        LIST:      "/resource/machinery/service-schedule/list",
        GET_BY_ID: "/resource/machinery/service-schedule/", // + scheduleId
        EDIT:      "/resource/machinery/service-schedule/edit/", // + scheduleId
      },
      LOG_BOOK: {
        GET_PW_ORDERS: "/resource/machinery/log-book/pw-orders",
        CREATE:        "/resource/machinery/log-book/create",
        LIST:          "/resource/machinery/log-book/list",
        DETAILS:       "/resource/machinery/log-book/details",
        EDIT:          "/resource/machinery/log-book/edit",
        SUBMIT:        "/resource/machinery/log-book/submit",
        APPROVE:       "/resource/machinery/log-book/approve",
        REBACK:        "/resource/machinery/log-book/reback",
        REJECT:        "/resource/machinery/log-book/reject",
        HISTORY:            "/resource/machinery/log-book/history",
        LAST_ENTRY:         "/resource/machinery/log-book/last-entry", // /:id GET ?projectCode&entryId
        MY_APPROVAL_STATUS: "/resource/machinery/log-book/my-approval-status", // /:id GET
      },
      LOG_ENTRY: {
        CREATE:  "/resource/machinery/log-entry/create",
        LIST:    "/resource/machinery/log-entry/list",
        DETAILS: "/resource/machinery/log-entry/details",
        EDIT:    "/resource/machinery/log-entry/edit",
        SUBMIT:  "/resource/machinery/log-entry/submit",
        APPROVE: "/resource/machinery/log-entry/approve",
        REBACK:  "/resource/machinery/log-entry/reback",
        REJECT:  "/resource/machinery/log-entry/reject",
        HISTORY:            "/resource/machinery/log-entry/history",
        MY_APPROVAL_STATUS: "/resource/machinery/log-entry/my-approval-status", // /:id GET
      },
    },
    MATERIAL_MANAGEMENT: {
      // resource/gin
      GIN: {
        GET_VENDOR_ORDERS: "/resource/gin/vendor-orders", // vendorId projectCode filters GET
        GET_ORDER_ITEMS: "/resource/gin/order-items", // /:orderId GET
        GET_STOCK_ITEMS: "/resource/gin/stock-items", // ?projectCode&locationId&search GET
        CREATE_GIN: "/resource/gin/create", // POST multipart/form-data
        GET_ALL_GIN: "/resource/gin/list", // GET
        GET_GIN_BY_ID: "/resource/gin/details", // /:ginId GET
        UPDATE_GIN_BY_ID: "/resource/gin/edit", // /:ginId PUT
        SUBMIT_GIN_BY_ID: "/resource/gin/submit", // /:ginId POST
        APPROVE: "/resource/gin/approve", // /:ginId POST
        REBACK: "/resource/gin/reback", // /:ginId POST
        REJECT: "/resource/gin/reject", // /:ginId POST
        HISTORY: "/resource/gin/history", // /:ginId GET
        GET_BY_UUID: "/resource/gin/uuid", // /:uuid GET — no auth required
        MY_APPROVAL_STATUS: "/resource/gin/my-approval-status", // /:id GET
      },
      //resource/grn
      GRN: {
        GET_VENDOR_ORDERS: "/resource/grn/vendor-orders", // vendorId projectCode filters GET
        GET_ORDER_ITEMS: "/resource/grn/order-items", // /:orderId GET
        CREATE_GRN: "/resource/grn/create", // POST multipart/form-data
        GET_ALL_GRN: "/resource/grn/list", // GET
        GET_GRN_BY_ID: "/resource/grn/details", // /:grnId GET
        UPDATE_GRN_BY_ID: "/resource/grn/edit", // /:grnId PUT
        SUBMIT_GRN_BY_ID: "/resource/grn/submit", // /:grnId POST
        APPROVE: "/resource/grn/approve", // /:grnId POST
        REBACK: "/resource/grn/reback", // /:grnId POST
        REJECT: "/resource/grn/reject", // /:grnId POST
        HISTORY: "/resource/grn/history", // /:grnId GET
        GET_BY_UUID: "/resource/grn/uuid", // /:uuid GET — no auth required
        MY_APPROVAL_STATUS: "/resource/grn/my-approval-status", // /:id GET
        BULK_REFERENCE: "/resource/grn/bulk/reference", // GET ?projectCode — categories, vendors, projects, approved POs, permissions
        BULK_VALIDATE: "/resource/grn/bulk/validate", // POST {projectCode, grns, items}
        BULK_IMPORT: "/resource/grn/bulk/import", // POST {projectCode, grns, items} — Draft, backfills Indent + PO
      },
      SRN: {
        GET_VENDOR_ORDERS: "/resource/srn/vendor-orders", // vendorId projectCode filters GET
        GET_ORDER_ITEMS: "/resource/srn/order-items", // /:orderId GET pw
        CREATE_SRN: "/resource/srn/create", // POST multipart/form-data
        GET_ALL_SRN: "/resource/srn/list", // GET
        GET_SRN_BY_ID: "/resource/srn/details", // /:srnId GET
        UPDATE_SRN_BY_ID: "/resource/srn/edit", // /:srnId PUT
        SUBMIT_SRN_BY_ID: "/resource/srn/submit", // /:srnId POST
        APPROVE: "/resource/srn/approve", // /:srnId POST
        REBACK: "/resource/srn/reback", // /:srnId POST
        REJECT: "/resource/srn/reject", // /:srnId POST
        HISTORY: "/resource/srn/history", // /:srnId GET
        GET_BY_UUID: "/resource/srn/uuid", // /:uuid GET — no auth required
        MY_APPROVAL_STATUS: "/resource/srn/my-approval-status", // /:id GET
      },
      LOGISTICS: {
        DC: {
          GET_APPROVED_ORDERS: "/resource/dc/approved-orders", // GET ?projectCode&orderType
          GET_ORDER_ITEMS:     "/resource/dc/order-items",     // /:orderId GET
          GET_FROM_DETAILS:    "/resource/dc/from-details",    // /:orderId GET ?currentProjectCode
          CREATE:              "/resource/dc/create",          // POST multipart/form-data
          LIST:                "/resource/dc/list",            // GET ?projectCode&orderType&workflowStatus&search
          GET_BY_ID:           "/resource/dc/detail",          // /:dcId GET
          UPDATE:              "/resource/dc/edit",            // /:dcId PUT
          SUBMIT:              "/resource/dc/submit",          // /:dcId POST
          APPROVE:             "/resource/dc/approve",         // /:dcId POST
          REBACK:              "/resource/dc/reback",          // /:dcId POST
          REJECT:              "/resource/dc/reject",          // /:dcId POST
          HISTORY:             "/resource/dc/history",         // /:dcId GET
          MY_APPROVAL_STATUS:  "/resource/dc/my-approval-status", // /:id GET
          DELETE:              "/resource/dc",                 // /:dcId DELETE
          PRINT:               "/resource/dc/print",           // /:dcUuid GET
          UPDATE_TRANSIT_STATUS:"/resource/dc/update-transit-status", // /:dcId POST
          UPLOAD_POD:          "/resource/dc/upload-pod",      // /:dcId POST multipart
          VERIFY_POD:          "/resource/dc/verify-pod",      // /:dcId POST
        },
        TRANSIT_REQUEST: {
          GET_APPROVED_ORDERS: "/logistics/transit-request/approved-orders", // GET ?projectCode&orderType
          GET_ORDER_ITEMS:     "/logistics/transit-request/order-items",     // /:orderId GET
          GET_APPROVED_FOR_DC: "/logistics/transit-request/approved-for-dc", // GET ?projectCode&orderId
          CREATE:              "/logistics/transit-request/create",          // POST multipart/form-data
          LIST:                "/logistics/transit-request/list",            // GET ?projectCode
          GET_BY_ID:           "/logistics/transit-request/detail",          // /:trId GET
          UPDATE:              "/logistics/transit-request/edit",            // /:trId PUT
          SUBMIT:              "/logistics/transit-request/submit",          // /:trId POST
          APPROVE:             "/logistics/transit-request/approve",         // /:trId POST
          REBACK:              "/logistics/transit-request/reback",          // /:trId POST
          REJECT:              "/logistics/transit-request/reject",          // /:trId POST
          HISTORY:             "/logistics/transit-request/history",         // /:trId GET
          MY_APPROVAL_STATUS:  "/logistics/transit-request/my-approval-status", // /:id GET
          DELETE:              "/logistics/transit-request",                 // /:trId DELETE
          PRINT:               "/logistics/transit-request/print",           // /:trUuid GET
          UPDATE_TRANSIT_STATUS: "/logistics/transit-request/update-transit-status", // /:trId POST
        },
        BILL_REGISTER: {
          ELIGIBLE_DCS:        "/logistics/bill-register/eligible-dcs",      // GET ?projectCode
          CREATE:              "/logistics/bill-register/create",             // POST multipart/form-data
          LIST:                "/logistics/bill-register/list",               // GET ?projectCode
          GET_BY_ID:           "/logistics/bill-register/detail",             // /:lbId GET
          UPDATE:              "/logistics/bill-register/edit",               // /:lbId PUT
          SUBMIT:              "/logistics/bill-register/submit",             // /:lbId POST
          APPROVE:             "/logistics/bill-register/approve",            // /:lbId POST
          REBACK:              "/logistics/bill-register/reback",             // /:lbId POST
          REJECT:              "/logistics/bill-register/reject",             // /:lbId POST
          HISTORY:             "/logistics/bill-register/history",            // /:lbId GET
          MY_APPROVAL_STATUS:  "/logistics/bill-register/my-approval-status", // /:id GET
          DELETE:              "/logistics/bill-register",                    // /:lbId DELETE
          PRINT:               "/logistics/bill-register/print",              // /:lbUuid GET
        },
      },
      STOCK: {
        LIST:              "/resource/stock/list",              // GET ?project_code&item_category
        ITEM_DETAIL:       "/resource/stock/item-detail",      // GET ?project_code&item_code
        LEDGER_SUMMARY:    "/resource/stock/ledger-summary",   // GET ?project_code&as_of_date
        BATCHES: "/resource/stock/batches", // GET ?project_code&(item_code|item_id|order_item_id)&location_id — stock left per batch, in issue order
        LEDGER_MOVEMENTS:  "/resource/stock/ledger-movements", // GET ?project_code&item_code&location_id&from_date&to_date&page&limit
        CLOSING_STOCK_LIST:   "/resource/stock/closing-stock/list",   // GET ?project_code
        CLOSING_STOCK_DETAIL: "/resource/stock/closing-stock",        // GET /:id
        CLOSING_STOCK_CREATE: "/resource/stock/closing-stock/create", // POST
        CLOSING_STOCK_FINALIZE: "/resource/stock/closing-stock",      // POST /:id/finalize
        CLOSING_STOCK_DELETE: "/resource/stock/closing-stock",        // DELETE /:id
      },
    },
    BATCHING_PLANT: {
      CREATE:             "/resource/batching/create",
      LIST:               "/resource/batching/list",
      DETAILS:            "/resource/batching/details",             // /<id>
      EDIT:               "/resource/batching/edit",                // /<id>
      SUBMIT:             "/resource/batching/submit",              // /<id>
      APPROVE:            "/resource/batching/approve",             // /<id>
      REBACK:             "/resource/batching/reback",              // /<id>
      REJECT:             "/resource/batching/reject",              // /<id>
      DELETE:             "/resource/batching/delete",              // /<id>
      HISTORY:            "/resource/batching/history",             // /<id>
      MY_APPROVAL_STATUS: "/resource/batching/my-approval-status",  // /<id>
      APPROVED_PW_ORDERS: "/resource/batching/approved-pw-orders",  // ?projectCode
      VENDOR_FROM_ORDER:  "/resource/batching/vendor-from-order",   // /<pwOrderId>
      GET_BY_UUID:        "/resource/batching/uuid",                // /<uuid>
    },
    MANPOWER: {
      VENDOR_DROPDOWN: "/master/ledger/dropdown", // GET ?type&projectCode (only parties linked to it) — id, ledgerCode, ledgerName, gstin
      LABOUR_ID: {
        LIST:       "/resource/manpower/list",    // GET
        CREATE:     "/resource/manpower/create",  // POST multipart/form-data
        GET_BY_ID:  "/resource/manpower",         // /:workerId GET
        UPDATE:     "/resource/manpower/update",  // /:workerId PUT multipart/form-data
      },
      DLR: {
        LIST:               "/resource/dlr/list",
        CREATE:             "/resource/dlr/create",
        GET_BY_ID:          "/resource/dlr/details",
        UPDATE:             "/resource/dlr/edit",
        SUBMIT:             "/resource/dlr/submit",
        APPROVE:            "/resource/dlr/approve",
        REBACK:             "/resource/dlr/reback",
        REJECT:             "/resource/dlr/reject",
        HISTORY:            "/resource/dlr/history",
        MY_APPROVAL_STATUS: "/resource/dlr/my-approval-status",
        SUMMARY:            "/resource/dlr/summary",
        LABOUR_BY_SUPPLIER: "/resource/dlr/labour-by-supplier",
        LABOUR_SHEET_MATCH: "/resource/dlr/labour-sheet-match",
        VENDOR_ORDERS:      "/resource/dlr/pw-orders-by-supplier",
        REPORT:             "/resource/dlr/report",
      },
    },
  },
  SUPPLIER: {
    LIST:               "/master/supplier/list",             // GET ?supplierType= ?supplierName=
    CREATE:             "/master/supplier/create",           // POST
    GET_BY_ID:          "/master/supplier",                  // GET  /<supplierId>
    UPDATE:             "/master/supplier/update",           // PUT  /<supplierId>
    DELETE:             "/master/supplier/delete",           // DELETE /<supplierId>
    LINK_LEDGER:        "/master/supplier",                  // POST /<supplierId>/link-ledger
    UNLINK_LEDGER:      "/master/supplier",                  // DELETE /<supplierId>/unlink-ledger/<ledgerId>
    NATURE_OF_SERVICE:  "/master/supplier/nature-of-service",// GET  /<supplierType>
    BULK_ASSIGN_PROJECTS: "/master/supplier/bulk-assign-projects", // POST
  },

  //project-management/register/concrete
  PROJECT: {
    // Daily Progress Report — site photos → AI → daily report (module code "daily_progress_report")
    DPR: {
      PHOTOS:             "/project-mgmt/dpr/photos",             // POST multipart (projectCode, photos[], meta) · GET ?projectCode&date · PUT/DELETE /:id
      REANALYSE:          "/project-mgmt/dpr/photos",             // /:id/reanalyse POST
      LIST:               "/project-mgmt/dpr/list",               // GET ?projectCode — one row per day
      DAY:                "/project-mgmt/dpr/day",                // GET ?projectCode&date — report + photos + site records
      DETAILS:            "/project-mgmt/dpr/details",            // /:id GET
      GENERATE:           "/project-mgmt/dpr/generate",           // POST { projectCode, date }
      UPDATE:             "/project-mgmt/dpr/edit",               // /:id PUT
      SUBMIT:             "/project-mgmt/dpr/submit",             // /:id POST
      APPROVE:            "/project-mgmt/dpr/approve",            // /:id POST
      REBACK:             "/project-mgmt/dpr/reback",             // /:id POST
      REJECT:             "/project-mgmt/dpr/reject",             // /:id POST
      HISTORY:            "/project-mgmt/dpr/history",            // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/dpr/my-approval-status", // /:id GET
      GET_BY_UUID:        "/project-mgmt/dpr/uuid",               // /:uuid GET no-auth
    },
    OG_SALE_ORDER: {
      LIST:               "/project-mgmt/og-sale-order/list",                       // GET ?projectCode&workflowStatus&search
      CREATE:             "/project-mgmt/og-sale-order/create",                     // POST multipart/form-data
      GET_BY_ID:          "/project-mgmt/og-sale-order/",                           // /:id GET
      UPDATE:             "/project-mgmt/og-sale-order/edit/",                      // /:id PUT multipart/form-data
      SUBMIT:             "/project-mgmt/og-sale-order/submit/",                    // /:id POST
      APPROVE:            "/project-mgmt/og-sale-order/approve/",                   // /:id POST
      REBACK:             "/project-mgmt/og-sale-order/reback/",                    // /:id POST
      REJECT:             "/project-mgmt/og-sale-order/reject/",                    // /:id POST
      HISTORY:            "/project-mgmt/og-sale-order/history/",                   // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/og-sale-order/my-approval-status/",        // /:id GET
      GET_BY_UUID:        "/project-mgmt/og-sale-order/uuid/",                      // /:uuid GET no-auth
      BULK_REFERENCE:     "/project-mgmt/og-sale-order/bulk/reference",             // GET ?projectCode — debtor list
      BULK_VALIDATE:      "/project-mgmt/og-sale-order/bulk/validate",              // POST {projectCode, orders, items}
      BULK_IMPORT:        "/project-mgmt/og-sale-order/bulk/import",                // POST {projectCode, orders, items, submit}
      // Amendments (new items / changed qty, rate on an Approved order) — ids appended as /<id>
      AMENDMENTS_OF:      "/project-mgmt/og-sale-order",                            // /:soId/amendments GET · /:soId/amendment/order-lines GET
      AMENDMENT_CREATE:   "/project-mgmt/og-sale-order",                            // /:soId/amendment/create POST multipart
      AMENDMENT:          "/project-mgmt/og-sale-order/amendment",                  // /:id GET · DELETE
      AMENDMENT_EDIT:     "/project-mgmt/og-sale-order/amendment/edit",             // /:id PUT multipart
      AMENDMENT_REVISE:   "/project-mgmt/og-sale-order/amendment/revise",           // /:id POST multipart: edit an Approved one, same AMD number
      AMENDMENT_SUBMIT:   "/project-mgmt/og-sale-order/amendment/submit",           // /:id POST
      AMENDMENT_APPROVE:  "/project-mgmt/og-sale-order/amendment/approve",          // /:id POST {comments}
      AMENDMENT_REBACK:   "/project-mgmt/og-sale-order/amendment/reback",           // /:id POST {comments}
      AMENDMENT_REJECT:   "/project-mgmt/og-sale-order/amendment/reject",           // /:id POST {comments}
      AMENDMENT_HISTORY:  "/project-mgmt/og-sale-order/amendment/history",          // /:id GET
      AMENDMENT_MY_STATUS:"/project-mgmt/og-sale-order/amendment/my-approval-status", // /:id GET
      REVENUE_CC_LIST:    "/project-mgmt/og-sale-order/revenue-cc-list",              // GET — revenue CC codes for item selection
    },
    BUDGET_MASTER: {
      // Lookups
      SALE_ORDERS:        "/project-mgmt/contract/budget/sale-orders",             // GET ?projectCode — approved sale orders
      SALE_ORDER_ITEMS:   "/project-mgmt/contract/budget/sale-order-items/",       // /:saleOrderId GET
      CC_CODES:           "/project-mgmt/contract/budget/cc-codes",                // GET — active CC codes
      // CRUD
      CREATE:             "/project-mgmt/contract/budget/create",                  // POST JSON
      LIST:               "/project-mgmt/contract/budget/list",                    // GET ?projectCode
      GET_BY_ID:          "/project-mgmt/contract/budget/",                        // /:id GET
      GET_BY_UUID:        "/project-mgmt/contract/budget/uuid/",                   // /:uuid GET no-auth
      UPDATE:             "/project-mgmt/contract/budget/edit/",                   // /:id PUT (Draft / Reback only)
      // Workflow — no trailing slash: ApprovalActionModal / HistoryTimelineSheet
      // and useMyApprovalStatus all append `/${id}` themselves
      SUBMIT:             "/project-mgmt/contract/budget/submit/",                 // /:id POST
      APPROVE:            "/project-mgmt/contract/budget/approve",                 // /:id POST
      REBACK:             "/project-mgmt/contract/budget/reback",                  // /:id POST
      REJECT:             "/project-mgmt/contract/budget/reject",                  // /:id POST
      HISTORY:            "/project-mgmt/contract/budget/history",                 // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/contract/budget/my-approval-status",      // /:id GET
    },
    // Planning (see erp_backend/PLANNING_PLAN.md). Workflow urls without trailing
    // slash: ApprovalActionModal / HistoryTimelineSheet / useMyApprovalStatus add `/${id}`.
    PLANNING: {
      L1: {
        SALE_ORDERS:        "/project-mgmt/planning/l1/sale-orders",          // GET ?projectCode
        SO_ITEMS:           "/project-mgmt/planning/l1/so-items/",            // /:soId GET
        LIST:               "/project-mgmt/planning/l1/list",                 // GET ?projectCode
        CURRENT:            "/project-mgmt/planning/l1/current",              // GET ?projectCode — live activities
        CREATE:             "/project-mgmt/planning/l1/create",               // POST
        GET_BY_ID:          "/project-mgmt/planning/l1/",                     // /:id GET
        UPDATE:             "/project-mgmt/planning/l1/edit/",                // /:id PUT
        DELETE:             "/project-mgmt/planning/l1/delete/",              // /:id DELETE (never-submitted Draft)
        REVISE:             "/project-mgmt/planning/l1/revise/",              // /:id POST
        SUBMIT:             "/project-mgmt/planning/l1/submit/",              // /:id POST
        APPROVE:            "/project-mgmt/planning/l1/approve",
        REBACK:             "/project-mgmt/planning/l1/reback",
        REJECT:             "/project-mgmt/planning/l1/reject",
        HISTORY:            "/project-mgmt/planning/l1/history",
        MY_APPROVAL_STATUS: "/project-mgmt/planning/l1/my-approval-status",
      },
      MONTHLY: {
        PREFILL:            "/project-mgmt/planning/monthly/prefill",         // GET ?projectCode&month=YYYY-MM
        LIST:               "/project-mgmt/planning/monthly/list",
        CREATE:             "/project-mgmt/planning/monthly/create",
        GET_BY_ID:          "/project-mgmt/planning/monthly/",
        UPDATE:             "/project-mgmt/planning/monthly/edit/",
        DELETE:             "/project-mgmt/planning/monthly/delete/",
        REVISE:             "/project-mgmt/planning/monthly/revise/",
        SUBMIT:             "/project-mgmt/planning/monthly/submit/",
        APPROVE:            "/project-mgmt/planning/monthly/approve",
        REBACK:             "/project-mgmt/planning/monthly/reback",
        REJECT:             "/project-mgmt/planning/monthly/reject",
        HISTORY:            "/project-mgmt/planning/monthly/history",
        MY_APPROVAL_STATUS: "/project-mgmt/planning/monthly/my-approval-status",
      },
      MICRO: {
        BY_MONTH:           "/project-mgmt/planning/micro/by-month",          // GET ?projectCode&month
        SAVE:               "/project-mgmt/planning/micro/",                  // /:monthlyId PUT {rows}
      },
      ACHIEVEMENT: {
        DAY_SHEET:          "/project-mgmt/planning/achievement/day-sheet",   // GET ?projectCode&date
        SUMMARY:            "/project-mgmt/planning/achievement/summary",     // GET ?projectCode&month
        ENTRIES:            "/project-mgmt/planning/achievement/entries",     // GET list · POST batch · /:id PUT/DELETE
      },
      PROMISE: {
        LIST:               "/project-mgmt/planning/promise/list",
        CREATE:             "/project-mgmt/planning/promise/create",
        GET_BY_ID:          "/project-mgmt/planning/promise/",
        UPDATE:             "/project-mgmt/planning/promise/edit/",
        REVISE_DATE:        "/project-mgmt/planning/promise/revise-date/",
        ACHIEVE:            "/project-mgmt/planning/promise/achieve/",
        DELETE:             "/project-mgmt/planning/promise/delete/",
      },
    },
    SALE_CLAIM_BILL: {
      LIST:               "/project-mgmt/billing/list",                             // GET ?projectCode&mode=sale_order_bill
      MONTHLY_SUMMARY:    "/project-mgmt/billing/monthly-summary",                  // GET ?projectCode — month-wise claim, certified, uncertified
      CREATE:             "/project-mgmt/billing/create",                           // POST
      GET_BY_ID:          "/project-mgmt/billing/",                                 // /:id GET
      GET_BY_UUID:        "/project-mgmt/billing/uuid/",                            // /:uuid GET no-auth
      UPDATE:             "/project-mgmt/billing/edit/",                            // /:id PUT
      SUBMIT:             "/project-mgmt/billing/submit/",                          // /:id POST
      APPROVE:            "/project-mgmt/billing/approve/",                         // /:id POST
      REBACK:             "/project-mgmt/billing/reback/",                          // /:id POST
      REJECT:             "/project-mgmt/billing/reject/",                          // /:id POST
      HISTORY:            "/project-mgmt/billing/history/",                         // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/billing/my-approval-status/",              // /:id GET
      ORDER_LOOKUP:       "/project-mgmt/billing/order-lookup",                     // GET ?erpDocNumber&projectCode&mode
      BULK_REFERENCE:     "/project-mgmt/billing/bulk/reference",                   // GET ?projectCode&mode — sale orders, job locations
      BULK_VALIDATE:      "/project-mgmt/billing/bulk/validate",                    // POST {projectCode, mode, rows}
      BULK_IMPORT:        "/project-mgmt/billing/bulk/import",                      // POST {projectCode, mode, rows} → Drafts
    },
    EXTRA_WORK: {
      LIST:               "/project-mgmt/extra-work/",                              // GET ?projectCode&workflowStatus&search
      CREATE:             "/project-mgmt/extra-work/create",                        // POST multipart/form-data
      GET_BY_ID:          "/project-mgmt/extra-work/",                              // /:id GET
      UPDATE:             "/project-mgmt/extra-work/edit/",                         // /:id PUT multipart/form-data
      SUBMIT:             "/project-mgmt/extra-work/submit/",                       // /:id POST
      APPROVE:            "/project-mgmt/extra-work/approve/",                      // /:id POST
      REBACK:             "/project-mgmt/extra-work/reback/",                       // /:id POST
      REJECT:             "/project-mgmt/extra-work/reject/",                       // /:id POST
      HISTORY:            "/project-mgmt/extra-work/history/",                      // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/extra-work/my-approval-status/",           // /:id GET
      GET_BY_UUID:        "/project-mgmt/extra-work/uuid/",                         // /:uuid GET no-auth
    },
    SALE_CERTIFIED_BILL: {
      LIST:                 "/project-mgmt/billing/list",                           // GET ?projectCode&mode=certified_bill
      CREATE:               "/project-mgmt/billing/create",                         // POST
      GET_BY_ID:            "/project-mgmt/billing/",                               // /:id GET
      GET_BY_UUID:          "/project-mgmt/billing/uuid/",                          // /:uuid GET no-auth
      UPDATE:               "/project-mgmt/billing/edit/",                          // /:id PUT
      SUBMIT:               "/project-mgmt/billing/submit/",                        // /:id POST
      APPROVE:              "/project-mgmt/billing/approve/",                       // /:id POST
      REBACK:               "/project-mgmt/billing/reback/",                        // /:id POST
      REJECT:               "/project-mgmt/billing/reject/",                        // /:id POST
      HISTORY:              "/project-mgmt/billing/history/",                       // /:id GET
      MY_APPROVAL_STATUS:   "/project-mgmt/billing/my-approval-status/",            // /:id GET
      ORDER_LOOKUP:         "/project-mgmt/billing/order-lookup",                   // GET ?erpDocNumber&projectCode&mode
      CERT_BILLS_FOR_CLAIM: "/project-mgmt/billing/cert-bills-for-claim",           // GET ?claimBillId
      BULK_REFERENCE:       "/project-mgmt/billing/bulk/reference",                 // GET ?projectCode&mode — claim bills, job locations
      BULK_VALIDATE:        "/project-mgmt/billing/bulk/validate",                  // POST {projectCode, mode, rows}
      BULK_IMPORT:          "/project-mgmt/billing/bulk/import",                    // POST {projectCode, mode, rows} → Drafts
    },
    UNCERTAIN_ALLOCATION: {
      SALE_ORDER_LOOKUP:  "/project-mgmt/uncertain-allocation/sale-order-lookup",   // GET ?projectCode&search
      CLAIM_BILLS:        "/project-mgmt/uncertain-allocation/claim-bills/",        // /:ogSaleOrderId GET, each with its certified bills
      CLAIM_BILL_ITEMS:   "/project-mgmt/uncertain-allocation/claim-bill-items/",   // /:claimBillId GET
      CREATE:             "/project-mgmt/uncertain-allocation/create",              // POST JSON
      LIST:               "/project-mgmt/uncertain-allocation/list",                // GET ?projectCode
      GET_BY_ID:          "/project-mgmt/uncertain-allocation/",                    // /:id GET
      GET_BY_UUID:        "/project-mgmt/uncertain-allocation/uuid/",               // /:uuid GET no-auth
      UPDATE:             "/project-mgmt/uncertain-allocation/edit/",               // /:id PUT
      HOLDS:              "/holds",                                                 // after GET_BY_ID + id: held work of the statement
      CLAIM_HOLDS:        "/claim-holds",                                           // after GET_BY_ID + id: POST → draft claim bill
      SUBMIT:             "/project-mgmt/uncertain-allocation/submit/",             // /:id POST
      APPROVE:            "/project-mgmt/uncertain-allocation/approve/",            // /:id POST
      REBACK:             "/project-mgmt/uncertain-allocation/reback/",             // /:id POST
      REJECT:             "/project-mgmt/uncertain-allocation/reject/",             // /:id POST
      HISTORY:            "/project-mgmt/uncertain-allocation/history/",            // /:id GET
      MY_APPROVAL_STATUS: "/project-mgmt/uncertain-allocation/my-approval-status/", // /:id GET
      BULK_REFERENCE:     "/project-mgmt/uncertain-allocation/bulk/reference",      // GET ?projectCode — approved claim bills
      BULK_VALIDATE:      "/project-mgmt/uncertain-allocation/bulk/validate",       // POST {projectCode, rows}
      BULK_IMPORT:        "/project-mgmt/uncertain-allocation/bulk/import",         // POST {projectCode, rows} → Drafts
    },
    REGISTER: {
      CONCRETE: {
        CREATE: "/project-mgmt/register/concrete-registry/create", //post
        GET_ALL_CONCRETE: "/project-mgmt/register/concrete-registry/list", //get
        GET_DETAILS_BY_ID: "/project-mgmt/register/concrete-registry/list", //reg_id
        UPDATE: "/project-mgmt/register/concrete-registry/update", //registry_id
        SUBMIT:"/project-mgmt/register/concrete-registry/submit",//registry_id
        APPROVE: "/project-mgmt/register/concrete-registry/approve", //indenId POST
        REBACK: "/project-mgmt/register/concrete-registry/reback", //indenId POST
        REJECT: "/project-mgmt/register/concrete-registry/reject", //indenId POST
        DELETE: "/project-mgmt/register/concrete-registry/delete", //indentId DELETE
        HISTORY: "/project-mgmt/register/concrete-registry/history", //indentId GET
        MY_APPROVAL_STATUS: "/project-mgmt/register/concrete-registry/my-approval-status", // /:id GET
      },
      DRAWING_REGISTER: {
        CREATE: "/project-mgmt/register/drawing-register/create", // POST multipart/form-data
        GET_ALL_DRAWING_REGISTER:
          "/project-mgmt/register/drawing-register/list", // GET
        GET_DRAWING_REGISTER_BY_ID:
          "/project-mgmt/register/drawing-register/details", // /:drId GET
        UPDATE_DRAWING_REGISTER_BY_ID:
          "/project-mgmt/register/drawing-register/edit", // /:drId PUT
        SUBMIT_DRAWING_REGISTER_BY_ID:
          "/project-mgmt/register/drawing-register/submit", // /:drId POST
        APPROVE: "/project-mgmt/register/drawing-register/approve", // /:drId POST
        REBACK: "/project-mgmt/register/drawing-register/reback", // /:drId POST
        REJECT: "/project-mgmt/register/drawing-register/reject", // /:drId POST
        HISTORY: "/project-mgmt/register/drawing-register/history", // /:drId GET
        MY_APPROVAL_STATUS: "/project-mgmt/register/drawing-register/my-approval-status", // /:id GET
      },
      HINDRANCE_REGISTER: {
        CREATE:             "/project-mgmt/register/hindrance-register/create",             // POST multipart/form-data
        LIST:               "/project-mgmt/register/hindrance-register/list",               // GET ?projectCode
        GET_BY_ID:          "/project-mgmt/register/hindrance-register/details",            // /:id GET
        GET_BY_UUID:        "/project-mgmt/register/hindrance-register/uuid",               // /:uuid GET no-auth
        UPDATE:             "/project-mgmt/register/hindrance-register/edit",               // /:id PUT multipart/form-data
        SUBMIT:             "/project-mgmt/register/hindrance-register/submit",             // /:id POST
        APPROVE:            "/project-mgmt/register/hindrance-register/approve",            // /:id POST
        REBACK:             "/project-mgmt/register/hindrance-register/reback",             // /:id POST
        REJECT:             "/project-mgmt/register/hindrance-register/reject",             // /:id POST
        DELETE:             "/project-mgmt/register/hindrance-register/delete",             // /:id DELETE
        HISTORY:            "/project-mgmt/register/hindrance-register/history",            // /:id GET
        MY_APPROVAL_STATUS: "/project-mgmt/register/hindrance-register/my-approval-status", // /:id GET
      },
      BBS_REGISTER: {
        CREATE:             "/project-mgmt/register/bbs-register/create",              // POST multipart/form-data
        LIST:               "/project-mgmt/register/bbs-register/list",               // GET ?projectCode
        GET_BY_ID:          "/project-mgmt/register/bbs-register/details",            // /:id GET
        GET_BY_UUID:        "/project-mgmt/register/bbs-register/uuid",               // /:uuid GET — no auth
        UPDATE:             "/project-mgmt/register/bbs-register/edit",               // /:id PUT multipart/form-data
        SUBMIT:             "/project-mgmt/register/bbs-register/submit",             // /:id POST
        APPROVE:            "/project-mgmt/register/bbs-register/approve",            // /:id POST
        REBACK:             "/project-mgmt/register/bbs-register/reback",             // /:id POST
        REJECT:             "/project-mgmt/register/bbs-register/reject",             // /:id POST
        DELETE:             "/project-mgmt/register/bbs-register/delete",             // /:id DELETE
        HISTORY:            "/project-mgmt/register/bbs-register/history",            // /:id GET
        MY_APPROVAL_STATUS: "/project-mgmt/register/bbs-register/my-approval-status", // /:id GET
      },
    },
  },
  FINANCE: {
    SALE_BILL: {
      ORDERS_WITH_PENDING_BILLS: "/finance/sale-bill/orders-with-pending-bills", // GET ?projectCode&excludeSaleBillId
      CREATE:               "/finance/sale-bill/create",                  // POST JSON
      LIST:                 "/finance/sale-bill/list",                    // GET ?projectCode&mode&workflowStatus&search
      GET_BY_ID:            "/finance/sale-bill/",                        // /:id GET
      EDIT:                 "/finance/sale-bill/edit/",                   // /:id PUT JSON
      SUBMIT:               "/finance/sale-bill/submit/",                 // /:id POST
      APPROVE:              "/finance/sale-bill/approve/",                // /:id POST
      REBACK:               "/finance/sale-bill/reback/",                 // /:id POST
      REJECT:               "/finance/sale-bill/reject/",                 // /:id POST
      HISTORY:              "/finance/sale-bill/history/",                // /:id GET
      MY_APPROVAL_STATUS:   "/finance/sale-bill/my-approval-status/",     // /:id GET
      GET_BY_UUID:          "/finance/sale-bill/uuid/",                   // /:uuid GET no-auth
    },
    PURCHASE_BILL: {
      AVAILABLE_BRRS: "/finance/purchase-bill/available-brrs",           // GET ?vendorId&projectCode
      BRR_ITEMS:      "/finance/purchase-bill/brr-items",                // GET ?brrId&projectCode
      CREATE:        "/finance/purchase-bill/create",                    // POST JSON
      LIST:          "/finance/purchase-bill/list",                      // GET ?projectCode&mode&workflowStatus&vendorId&search
      GET_BY_ID:     "/finance/purchase-bill/",                          // /:id GET
      EDIT:          "/finance/purchase-bill/edit/",                     // /:id PUT JSON
      SUBMIT:        "/finance/purchase-bill/submit/",                   // /:id POST
      APPROVE:       "/finance/purchase-bill/approve/",                  // /:id POST
      REBACK:        "/finance/purchase-bill/reback/",                   // /:id POST
      REJECT:        "/finance/purchase-bill/reject/",                   // /:id POST
      HISTORY:       "/finance/purchase-bill/history/",                  // /:id GET
      MY_APPROVAL_STATUS: "/finance/purchase-bill/my-approval-status/",  // /:id GET
      GET_BY_UUID:   "/finance/purchase-bill/uuid/",                     // /:uuid GET no-auth
    },
    SALE_RECEIPT: {
      OG_SALE_ORDERS: "/finance/sale-receipt/og-sale-orders",            // GET ?projectCode — Approved OG Sale Orders
      CREATE:         "/finance/sale-receipt/create",                    // POST JSON
      LIST:           "/finance/sale-receipt/list",                      // GET ?projectCode&search
      GET_BY_ID:      "/finance/sale-receipt/",                          // /:id GET (returns parent + billings summary)
      EDIT:           "/finance/sale-receipt/edit/",                     // /:id PUT JSON
      DELETE:         "/finance/sale-receipt/delete/",                   // /:id DELETE (blocked if any child not Rejected)
    },
    SALE_RECEIPT_BILLING: {
      AVAILABLE_INVOICES: "/finance/sale-receipt-billing/available-invoices",  // GET ?projectCode
      INVOICE_LOOKUP:     "/finance/sale-receipt-billing/invoice-lookup",      // GET ?invoiceNo&projectCode
      CREATE:             "/finance/sale-receipt-billing/create",              // POST JSON (needs receiptId)
      CREATE_MANY:        "/finance/sale-receipt-billing/create-many",         // POST { projectCode, receiptId, srbDate, submit, lines: [{ invoiceNo, basicAmount, gstAmount }] } — all or none
      LIST:               "/finance/sale-receipt-billing/list",                // GET ?receiptId&projectCode&workflowStatus
      LIST_BY_PROJECT:    "/finance/sale-receipt-billing/list-by-project",     // GET ?projectCode&workflowStatus&search
      GET_BY_ID:          "/finance/sale-receipt-billing/",                    // /:id GET
      EDIT:               "/finance/sale-receipt-billing/edit/",               // /:id PUT JSON (Draft/Reback only)
      SUBMIT:             "/finance/sale-receipt-billing/submit/",             // /:id POST
      APPROVE:            "/finance/sale-receipt-billing/approve/",            // /:id POST { comments }
      REBACK:             "/finance/sale-receipt-billing/reback/",             // /:id POST { comments }
      REJECT:             "/finance/sale-receipt-billing/reject/",             // /:id POST { comments }
      HISTORY:            "/finance/sale-receipt-billing/history/",            // /:id GET
      MY_APPROVAL_STATUS: "/finance/sale-receipt-billing/my-approval-status/", // /:id GET
      GET_BY_UUID:        "/finance/sale-receipt-billing/uuid/",               // /:uuid GET no-auth
    },
    // Choosing an invoice on a debit note, credit note or journal. type = purchase | sale
    INVOICES: {
      ORDERS:  "/finance/invoices/orders",    // GET ?type&projectCode[&partyId] — orders with an approved invoice
      LIST:    "/finance/invoices/list",      // GET ?type&projectCode[&partyId&orderKey] — invoices with what remains
      DETAIL:  "/finance/invoices/detail",    // GET ?type&projectCode&id[&excludeNoteId&excludeJournalId]
      REASONS: "/finance/invoices/reasons",   // GET ?type — reasons of a debit / credit note
      NOTE_NUMBER: "/finance/invoices/note-number", // GET ?type&projectCode[&number&excludeId] — { prefix, next, error }
      TRACK:     "/finance/invoices/track",     // GET ?type&projectCode[&from&to&partyId&search&status&by&page&limit] — invoice report
      RECONCILE: "/finance/invoices/reconcile", // GET ?type&projectCode — invoices of each party against its ledger
    },
    DEBIT_NOTE: {
      CREATE:             "/finance/debit-note/create",                 // POST JSON
      LIST:               "/finance/debit-note/list",                   // GET ?projectCode&workflowStatus&search
      GET_BY_ID:          "/finance/debit-note/",                       // /:id GET
      EDIT:               "/finance/debit-note/edit/",                  // /:id PUT JSON (Draft/Reback only)
      SUBMIT:             "/finance/debit-note/submit/",                // /:id POST
      BULK_OPTIONS:       "/finance/debit-note/bulk/options",           // GET — the user's sites with their open invoices and next number, reasons, CC codes
      BULK_VALIDATE:      "/finance/debit-note/bulk/validate",          // POST { projectCode, rows } — checks only
      BULK_IMPORT:        "/finance/debit-note/bulk/import",            // POST { projectCode, rows } — good notes saved as Draft
      APPROVE:            "/finance/debit-note/approve/",               // /:id POST { comments }
      REBACK:             "/finance/debit-note/reback/",                // /:id POST { comments }
      REJECT:             "/finance/debit-note/reject/",                // /:id POST { comments }
      HISTORY:            "/finance/debit-note/history/",               // /:id GET
      MY_APPROVAL_STATUS: "/finance/debit-note/my-approval-status/",    // /:id GET
      GET_BY_UUID:        "/finance/debit-note/uuid/",                  // /:uuid GET no-auth
    },
    CREDIT_NOTE: {
      CREATE:             "/finance/credit-note/create",                 // POST JSON
      LIST:               "/finance/credit-note/list",                   // GET ?projectCode&workflowStatus&search
      GET_BY_ID:          "/finance/credit-note/",                       // /:id GET
      EDIT:               "/finance/credit-note/edit/",                  // /:id PUT JSON (Draft/Reback only)
      SUBMIT:             "/finance/credit-note/submit/",                // /:id POST
      BULK_OPTIONS:       "/finance/credit-note/bulk/options",           // GET — the user's sites with their open invoices and next number, reasons, CC codes
      BULK_VALIDATE:      "/finance/credit-note/bulk/validate",          // POST { projectCode, rows } — checks only
      BULK_IMPORT:        "/finance/credit-note/bulk/import",            // POST { projectCode, rows } — good notes saved as Draft
      APPROVE:            "/finance/credit-note/approve/",               // /:id POST { comments }
      REBACK:             "/finance/credit-note/reback/",                // /:id POST { comments }
      REJECT:             "/finance/credit-note/reject/",                // /:id POST { comments }
      HISTORY:            "/finance/credit-note/history/",               // /:id GET
      MY_APPROVAL_STATUS: "/finance/credit-note/my-approval-status/",    // /:id GET
      GET_BY_UUID:        "/finance/credit-note/uuid/",                  // /:uuid GET no-auth
    },
    PAYMENT_VOUCHER: {
      CREATE:             "/finance/payment-voucher/create",                // POST JSON
      LIST:               "/finance/payment-voucher/list",                  // GET ?projectCode&workflowStatus&vendorId&search
      GET_BY_ID:          "/finance/payment-voucher/",                      // /<pvm_id> GET
      GET_BY_UUID:        "/finance/payment-voucher/uuid/",                 // /<uuid> GET no-auth
      EDIT:               "/finance/payment-voucher/edit/",                 // /<pvm_id> PUT JSON
      SUBMIT:             "/finance/payment-voucher/submit/",               // /<pvm_id> POST
      APPROVE:            "/finance/payment-voucher/approve/",              // /<pvm_id> POST { comments }
      REBACK:             "/finance/payment-voucher/reback/",               // /<pvm_id> POST { comments }
      REJECT:             "/finance/payment-voucher/reject/",               // /<pvm_id> POST { comments }
      HISTORY:            "/finance/payment-voucher/history/",              // /<pvm_id> GET
      MY_APPROVAL_STATUS: "/finance/payment-voucher/my-approval-status/",   // /<pvm_id> GET
    },
    CASH_FLOW: {
      GET:         "/finance/cash-flow",               // GET ?month=YYYY-MM&projectCode(blank = all projects, admin)&statuses=submitted|approved|all
      SAVE_WEEKS:  "/finance/cash-flow/weeks",         // POST { month, projectCode, weeks: [{ start, end }] }
      RESET_WEEKS: "/finance/cash-flow/weeks/reset",   // POST { month, projectCode }
      SAVE_INPUTS: "/finance/cash-flow/inputs",        // POST { projectCode, changes: [{ month, weekNo, field, amount|null }] }
    },
    FUND_HEAD: {
      TREE:      "/finance/fund-head/tree",          // GET ?projectCode&bankCashId&includeShared&amount — heads + own / total available, canUse
      CREATE:    "/finance/fund-head/create",        // POST { projectCode, headName, parentId | bankCashId, isShared }
      EDIT:      "/finance/fund-head/edit/",         // /:id PUT { projectCode, headName, status, remarks }
      DELETE:    "/finance/fund-head/delete/",       // /:id DELETE ?projectCode (heads no receipt / payment / transfer used)
      REORDER:   "/finance/fund-head/reorder",       // POST { projectCode, ids: [sibling ids in new order] }
      BREAKDOWN: "/finance/fund-head/breakdown",     // GET ?projectCode (blank = all) — head × account × project money + open loans
      STATEMENT: "/finance/fund-head/",              // /:id/statement GET ?fromDate&toDate
      LOANS:     "/finance/fund-head/loans",         // GET ?headId&projectCode — outstanding loans between heads / projects
      LENDERS:   "/finance/fund-head/lenders",       // GET ?projectCode&headId — heads with money: own project first, then others
      PERCENTAGES:  "/finance/fund-head/percentages",  // GET ?projectCode&bankCashId · PUT { projectCode, bankCashId, rows: [{headId, percent}] }
      RECEIPT_PLAN: "/finance/fund-head/receipt-plan", // GET ?projectCode&bankCashId&amount[&receiptId] — loans first, then the split of the rest
      SETTINGS:    "/finance/fund-head/settings",      // GET / PUT { projectCode, changeHeadAfterSubmit } (admin)
      CHANGE_HEAD: "/finance/fund-head/change-head",   // POST { projectCode, sourceType bill_payment|sale_receipt, sourceId, fundHeadId }
      ADJUSTMENT: {
        CREATE:  "/finance/fund-head/adjustment/create",   // POST { projectCode, headId, direction IN|OUT, amount, reason } | { …, setAvailable }
        LIST:    "/finance/fund-head/adjustment/list",     // GET ?headId&bankCashId&status
        DELETE:  "/finance/fund-head/adjustment/delete/",  // /:id DELETE ?projectCode { reason } — reverses, kept for audit
      },
      TRANSFER: {
        CREATE:  "/finance/fund-head/transfer/create",   // POST { projectCode, otherProjectCode?, transferType LOAN|REPAYMENT|TRANSFER, fromHeadId, toHeadId, amount, reason }
        LIST:    "/finance/fund-head/transfer/list",     // GET ?projectCode&workflowStatus&headId
        GET_BY_ID: "/finance/fund-head/transfer/",       // /:id GET
        EDIT:    "/finance/fund-head/transfer/edit/",    // /:id PUT
        SUBMIT:  "/finance/fund-head/transfer/submit/",  // /:id POST
        APPROVE: "/finance/fund-head/transfer/approve/", // /:id POST { comments }
        REBACK:  "/finance/fund-head/transfer/reback/",  // /:id POST { comments }
        REJECT:  "/finance/fund-head/transfer/reject/",  // /:id POST { comments }
        DELETE:  "/finance/fund-head/transfer/delete/",  // /:id DELETE
        MY_APPROVAL_STATUS: "/finance/fund-head/transfer/my-approval-status/", // /:id GET
      },
    },
    BILL_PAYMENT: {
      APPROVED_PURCHASE_BILLS:       "/finance/bill-payment/approved-purchase-bills",       // GET ?projectCode&vendorId
      PURCHASE_BILL_ITEMS:           "/finance/bill-payment/purchase-bill-items/",          // /<bill_id> GET
      PURCHASE_BILL_ITEMS_MULTI:     "/finance/bill-payment/purchase-bill-items-multi",     // GET ?billIds=1&billIds=2
      APPROVED_JOURNAL_VOUCHERS:     "/finance/bill-payment/approved-journal-vouchers",     // GET ?projectCode&vendorId
      JOURNAL_VOUCHER_ITEMS:         "/finance/bill-payment/journal-voucher-items/",        // /<je_id> GET
      JOURNAL_VOUCHER_ITEMS_MULTI:   "/finance/bill-payment/journal-voucher-items-multi",   // GET ?jeIds=1&jeIds=2
      CREATE:             "/finance/bill-payment/create",                   // POST JSON
      LIST:               "/finance/bill-payment/list",                     // GET ?projectCode&workflowStatus&vendorId&search
      GET_BY_ID:          "/finance/bill-payment/",                         // /<receipt_id> GET
      GET_BY_UUID:        "/finance/bill-payment/uuid/",                    // /<uuid> GET no-auth
      EDIT:               "/finance/bill-payment/edit/",                    // /<receipt_id> PUT JSON
      SUBMIT:             "/finance/bill-payment/submit/",                  // /<receipt_id> POST
      APPROVE:            "/finance/bill-payment/approve/",                 // /<receipt_id> POST { comments }
      REBACK:             "/finance/bill-payment/reback/",                  // /<receipt_id> POST { comments }
      REJECT:             "/finance/bill-payment/reject/",                  // /<receipt_id> POST { comments }
      HISTORY:            "/finance/bill-payment/history/",                 // /<receipt_id> GET
      MY_APPROVAL_STATUS: "/finance/bill-payment/my-approval-status/",      // /<receipt_id> GET
      BILL_PAYMENTS:      "/finance/bill-payment/bill-payments",            // GET ?purchaseBillId | ?brrId | ?journalEntryId&vendorId — popup
    },
    // Vendor Advance Register + Advance Adjustment (advance settled against bills)
    ADVANCE_ADJUSTMENT: {
      REGISTER:      "/finance/advance-adjustment/register",       // GET ?projectCode&vendorId&outstandingOnly
      BILLS:         "/finance/advance-adjustment/bills",          // GET ?paymentRequestId — bills it can go to
      BILL_ADVANCES: "/finance/advance-adjustment/bill-advances",  // GET ?purchaseBillId | ?journalId&vendorId — notice
      ROWS:          "/finance/advance-adjustment/rows",           // GET ?paymentRequestId&purchaseBillId|journalId&amount
      LIST:          "/finance/advance-adjustment/list",           // GET ?paymentRequestId | ?purchaseBillId | ?journalId | ?projectCode
      CREATE:        "/finance/advance-adjustment/create",         // POST
      CANCEL:        "/finance/advance-adjustment/cancel",         // /:id POST { reason }
    },
    CONTRA_ENTRY: {
      CREATE:             "/finance/contra-entry/create",                // POST JSON
      LIST:               "/finance/contra-entry/list",                  // GET ?projectCode&search&fromDate&toDate&workflowStatus
      GET_BY_ID:          "/finance/contra-entry/",                      // /:id GET
      GET_BY_UUID:        "/finance/contra-entry/uuid/",                 // /:uuid GET no-auth
      EDIT:               "/finance/contra-entry/edit/",                 // /:id PUT JSON
      SUBMIT:             "/finance/contra-entry/submit/",               // /:id POST
      APPROVE:            "/finance/contra-entry/approve/",              // /:id POST { comments }
      REBACK:             "/finance/contra-entry/reback/",               // /:id POST { comments }
      REJECT:             "/finance/contra-entry/reject/",               // /:id POST { comments }
      HISTORY:            "/finance/contra-entry/history/",              // /:id GET
      MY_APPROVAL_STATUS: "/finance/contra-entry/my-approval-status/",   // /:id GET
    },
    JOURNAL_ENTRY: {
      CREATE:             "/finance/journal-entry/create",               // POST JSON
      LIST:               "/finance/journal-entry/list",                 // GET ?projectCode&search&fromDate&toDate&workflowStatus
      GET_BY_ID:          "/finance/journal-entry/",                     // /:id GET
      GET_BY_UUID:        "/finance/journal-entry/uuid/",                // /:uuid GET no-auth
      EDIT:               "/finance/journal-entry/edit/",                // /:id PUT JSON
      SUBMIT:             "/finance/journal-entry/submit/",              // /:id POST
      APPROVE:            "/finance/journal-entry/approve/",             // /:id POST { comments }
      REBACK:             "/finance/journal-entry/reback/",              // /:id POST { comments }
      REJECT:             "/finance/journal-entry/reject/",              // /:id POST { comments }
      HISTORY:            "/finance/journal-entry/history/",             // /:id GET
      MY_APPROVAL_STATUS: "/finance/journal-entry/my-approval-status/",  // /:id GET
      DR_LINES_BY_CC:     "/finance/journal-entry/lines/by-cc/",         // /:cc_id GET ?projectCode&fromDate&toDate&workflowStatus
      DR_LINES_BY_VENDOR: "/finance/journal-entry/lines/by-vendor/",     // /:vendor_id GET ?projectCode&fromDate&toDate&workflowStatus
      APPROVED_DOCKETS:   "/finance/journal-entry/approved-dockets",     // GET ?projectCode
      BULK_VALIDATE:      "/finance/journal-entry/bulk/validate",         // POST { projectCode, rows[] } — dry run
      BULK_IMPORT:        "/finance/journal-entry/bulk/import",           // POST { projectCode, rows[] } — creates valid vouchers as Draft
      RECURRING:          "/finance/journal-entry/recurring/",            // /:id GET — source + Draft copies made from it | PUT { isRecurring, recurringDay, recurringEndDate }
    },
    JOURNAL_VOUCHERING: {
      BASE:              "/finance/journal-entry/journal-voucher",
      LIST:              "/finance/journal-entry/journal-voucher/list",               // GET ?projectCode&page&pageSize&workflowStatus&fundSource
      CREATE:            "/finance/journal-entry/journal-voucher/create",             // POST multipart { projectCode, fundSource, lines(JSON) }
      GET_BY_ID:         "/finance/journal-entry/journal-voucher/",                   // /:id GET
      GET_BY_UUID:       "/finance/journal-entry/journal-voucher/uuid/",              // /:uuid GET no-auth
      EDIT:              "/finance/journal-entry/journal-voucher/edit/",                   // /:id/ PUT multipart
      SUBMIT:            "/finance/journal-entry/journal-voucher/submit/",                   // /:id/ POST
      APPROVE:           "/finance/journal-entry/journal-voucher/approve",                    // /:id POST {comments}
      REBACK:            "/finance/journal-entry/journal-voucher/reback",                    // /:id POST {comments}
      REJECT:            "/finance/journal-entry/journal-voucher/reject",                    // /:id POST {comments}
      HISTORY:           "/finance/journal-entry/journal-voucher/history/",                   // /:id/ GET
      MY_APPROVAL_STATUS: "/finance/journal-entry/journal-voucher/my-approval-status/",  // /:id GET
      AVAILABLE_DOCKETS: "/finance/journal-entry/journal-voucher/available-dockets",  // GET ?projectCode&fundSource=Cash|Bank/UPI
    },
    VENDOR_LEDGER: {
      GET:      "/finance/vendor-ledger",           // GET ?vendorId&projectCode&fromDate&toDate (JWT)
      GET_BY_UUID: "/finance/vendor-ledger/uuid/",  // /:vendor_uuid GET (public)
    },
    MY_LEDGER: {
      GET: "/finance/my-ledger",                    // GET ?projectCode&fromDate&toDate (JWT)
    },
    PROFIT_LOSS: {
      // GET ?projectCode[&fromDate&toDate] (JWT) — view only, no create/edit.
      // Expected: { data: { rows: [ { code, order, workDone, booked, stock, actual,
      //   orderPercent?, workDonePercent?, bookedPercent?, stockPercent?,
      //   actualPercent? } ] } }  — `code` is the CC code (CRIN, DRCW, …).
      // Section totals and % are derived on the client from the leaf rows;
      // any *Percent the API sends overrides the derived value for that cell.
      GET: "/finance/profit-loss",
    },
    BALANCE_SHEET: {
      // GET ?projectCode[&fromDate&toDate] (JWT) — view only.
      // Returns { data: { equityAndLiabilities, assets, difference, filters } }
      GET: "/finance/balance-sheet",
    },
    ACCOUNTING: {
      LEDGER:                  "/finance/accounting/ledger",
      TRIAL_BALANCE:           "/finance/accounting/trial-balance",
      PROFIT_LOSS:             "/finance/accounting/profit-loss",
      BALANCE_SHEET:           "/finance/accounting/balance-sheet",
      VENDOR_LEDGER:           "/finance/accounting/vendor-ledger",
      CUSTOMER_LEDGER:         "/finance/accounting/customer-ledger",
      BANK_LEDGER:             "/finance/accounting/bank-ledger",
      CC_LEDGER:               "/finance/accounting/cc-ledger",
      RECONCILIATION:          "/finance/accounting/reconciliation",
      DAY_BOOK:                "/finance/accounting/day-book",
      VOUCHER_REGISTER:        "/finance/accounting/voucher-register",
      OUTSTANDING_PAYABLES:    "/finance/accounting/outstanding-payables",
      OUTSTANDING_RECEIVABLES: "/finance/accounting/outstanding-receivables",
      GST_SUMMARY:             "/finance/accounting/gst-summary",
      GST_RECONCILIATION:      "/finance/accounting/gst-reconciliation",
      GSTR1:                   "/finance/accounting/gstr1",          // GET ?month=YYYY-MM
      GSTR1_ADD:               "/finance/accounting/gstr1/add",      // POST { month, saleBillIds }
      GSTR1_REMOVE:            "/finance/accounting/gstr1/remove",   // POST { month, saleBillIds }
      PROJECT_SUMMARY:         "/finance/accounting/project-summary",
      GROUP_LEDGER:            "/finance/accounting/group-ledger",
      GROUP_LEDGER_BREAKDOWN:  "/finance/accounting/group-ledger/breakdown",
      FINANCIAL_YEAR:          "/finance/accounting/financial-year",
      HISTORICAL_POSTING:      "/finance/accounting/historical-posting",
      POSTING_STATUS:          "/finance/accounting/posting-status",
      POSTING_AUDIT:           "/finance/accounting/posting-audit",
      OPENING_BALANCE:         "/finance/accounting/opening-balance",
      CANCEL:                  "/finance/accounting/cancel",
      CANCELLATION_STATUS:     "/finance/accounting/cancellation-status",
    },
    BANK_STATEMENT: {
      ACCOUNTS:      "/finance/bank-statement/accounts",             // GET — BANK accounts the user may use (+ linked sites)
      VALIDATE:      "/finance/bank-statement/validate",             // POST { bankAccountId, rows[] } — preview, no writes
      IMPORT:        "/finance/bank-statement/import",               // POST { bankAccountId, fileName, rows[] }
      BATCHES:       "/finance/bank-statement/batches",              // GET ?bankAccountId — import history
      REVERT:        "/finance/bank-statement/batches/",             // /:id/revert POST
      TRANSACTIONS:  "/finance/bank-statement/transactions",         // GET ?bankAccountId&site&type&status&fromDate&toDate&search&page&pageSize
      TXN_VALUES:    "/finance/bank-statement/transactions/values",  // GET same filters + column — a column filter's choices
      TXN_HISTORY:   "/finance/bank-statement/transactions/",        // /:id/history GET
      AVAILABLE:     "/finance/bank-statement/available-for-docket", // GET ?projectCode&bankCashId&kind=bank|upi|all&docketId
      AVAILABLE_FOR: "/finance/bank-statement/available/",           // + receipt|payment — GET ?projectCode&bankCashId&kind&docId
    },
    // ICICI Corporate API (CIB): vendor payouts from approved Bill Payments + statement fetch
    BANK_API: {
      RELEASE_CHECK: "/finance/bank-api/payouts/release-check/",   // /<receiptId> GET ?txnType — problems[], suggested mode, attempts
      RELEASE:       "/finance/bank-api/payouts/release/",         // /<receiptId> POST { txnType }
      PAYOUTS:       "/finance/bank-api/payouts",                  // GET ?status=A,B&projectCode&needsAttention=1
      PAYOUT:        "/finance/bank-api/payouts/",                 // /<id> GET (with call log) · /<id>/check-status POST · /<id>/resend POST
      STATEMENT_FETCH: "/finance/bank-api/statement/fetch",        // POST { bankCashId, fromDate, toDate } DD-MM-YYYY
      BALANCE:       "/finance/bank-api/balance/",                 // /<bankCashId> GET
    },
    PETTY_CASH: {
      LEDGER: {
        PROJECT_ACCOUNTS: "/finance/petty-cash/ledger/project-accounts", // GET ?projectCode
        ACCOUNT_LEDGER:   "/finance/petty-cash/ledger/account-ledger",   // GET ?projectCode[&bankCashId&page&pageSize&fromDate&toDate]
        // budget-based (kept for BudgetDetail panel if still needed)
        LIST:          "/finance/petty-cash/ledger/list",
        BUDGET_DETAIL: "/finance/petty-cash/ledger/budget/",
      },
      BUDGET: {
        LIST:               "/finance/petty-cash/budget/list",                // GET ?projectCode[&workflowStatus&search&fromDate&toDate]
        CREATE:             "/finance/petty-cash/budget/create",              // POST multipart (details JSON string + attachment file)
        GET_BY_ID:          "/finance/petty-cash/budget/",                    // /:id GET
        GET_BY_UUID:        "/finance/petty-cash/budget/uuid/",               // /:uuid GET no-auth
        UPDATE:             "/finance/petty-cash/budget/edit/",               // /:id PUT multipart
        SUBMIT:             "/finance/petty-cash/budget/submit/",             // /:id POST (no body)
        APPROVE:            "/finance/petty-cash/budget/approve/",            // /:id POST { comments }
        REBACK:             "/finance/petty-cash/budget/reback/",             // /:id POST { comments } required
        REJECT:             "/finance/petty-cash/budget/reject/",             // /:id POST { comments } required
        HISTORY:            "/finance/petty-cash/budget/history/",            // /:id GET
        MY_APPROVAL_STATUS: "/finance/petty-cash/budget/my-approval-status/", // /:id GET
        REVISE:             "/finance/petty-cash/budget/revise/",             // /:id PUT { revisions:[{detailRowId,newAmount,remark}] }
        REVISION_HISTORY:   "/finance/petty-cash/budget/revision-history/",  // /:id GET
      },
      DOCKET_VOUCHER: {
        LIST:               "/finance/petty-cash/docket-voucher/list",                // GET ?projectCode[&workflowStatus&search&fromDate&toDate]
        CREATE:             "/finance/petty-cash/docket-voucher/create",              // POST multipart (details JSON string + attachment file)
        GET_BY_ID:          "/finance/petty-cash/docket-voucher/",                    // /:id GET
        GET_BY_UUID:        "/finance/petty-cash/docket-voucher/uuid/",               // /:uuid GET no-auth
        UPDATE:             "/finance/petty-cash/docket-voucher/edit/",               // /:id PUT multipart
        SUBMIT:             "/finance/petty-cash/docket-voucher/submit/",             // /:id POST (no body)
        APPROVE:            "/finance/petty-cash/docket-voucher/approve/",            // /:id POST { comments }
        REBACK:             "/finance/petty-cash/docket-voucher/reback/",             // /:id POST { comments } required
        REJECT:             "/finance/petty-cash/docket-voucher/reject/",             // /:id POST { comments } required
        DELETE:             "/finance/petty-cash/docket-voucher/delete/",             // /:id DELETE
        HISTORY:            "/finance/petty-cash/docket-voucher/history/",            // /:id GET
        MY_APPROVAL_STATUS: "/finance/petty-cash/docket-voucher/my-approval-status/", // /:id GET
        BUDGET_ROWS:        "/finance/petty-cash/docket-voucher/budget-rows/",        // /:budgetId GET — pre-fill helper
        BULK_REFERENCE:     "/finance/petty-cash/docket-voucher/bulk/reference",      // GET ?projectCode — approved budgets (per-CC balance) + accounts
        BULK_VALIDATE:      "/finance/petty-cash/docket-voucher/bulk/validate",       // POST { projectCode, rows[] } — dry run
        BULK_IMPORT:        "/finance/petty-cash/docket-voucher/bulk/import",         // POST { projectCode, rows[] } — creates valid dockets as Draft
      },
    },
  },
  HR: {
    DASHBOARD: {
      HOME:       "/hr/dashboard",              // GET ?view=hr|self&project_id&department — HR view or own details
      CALENDAR:   "/hr/dashboard/calendar",     // GET ?month&project_id&department&employee_id — HR login
      CALENDAR_DAY: "/hr/dashboard/calendar/day", // GET ?date + the same filters: names, times, interviews
      BIRTHDAY_WISH: (empId) => `/hr/dashboard/birthdays/${empId}/wish`, // POST — WhatsApp wish today, once; HR login
      MY_PAYSLIP: "/hr/dashboard/my-payslip/",  // /:entryId GET — own payslip only
    },
    ORG: { // one chart for the company; every change answers with the whole fresh chart
      CHART:       "/hr/org-structure",             // GET { access, teams, projects, positions }
      PEOPLE:      "/hr/org-structure/people",      // GET active users, names only
      ASSIGNMENTS: "/hr/org-structure/assignments", // PUT { positionId, userId, all? | projectIds: [] } — [] removes the person
      POSITIONS:   "/hr/org-structure/positions",   // POST { kind: designation|department, title, parentId, … } · /:id PUT { title?, icon?, scope?, teamId? } · /:id/place PUT { parentId, index? } · /:id DELETE
      OLD:         "/hr/org-structure/old",         // Admin 2: GET people on designations from before the chart · POST { projectId, designationId, teamId, positionId }
    },
    EMPLOYEE: {
      LIST:        "/hr/employee",         // GET ?search&department&status
      CREATE:      "/hr/employee",         // POST
      GET_BY_ID:   "/hr/employee/",        // /:id GET
      UPDATE:      "/hr/employee/",        // /:id PUT
      UPLOAD_DOC:  "/hr/employee/",        // /:id/upload-doc POST multipart
      DEPARTMENTS: "/hr/employee/departments", // GET
      ME:          "/hr/employee/me",          // GET own profile (safe fields, no HR permission)
      SUMMARY:     "/hr/employee/summary",     // GET head-count figures
      NEXT_CODE:   "/hr/employee/next-code",   // GET next EMP-0001 code
      LOGIN_OPTIONS: "/hr/employee/login-options", // GET ERP logins with no employee yet
      LOGIN:       "/hr/employee/",            // /:id/login PUT {user_id | null}
    },
    LETTERS: {
      LIST:    "/hr/letters",          // GET ?type=offer|appointment|relieving|experience&status
      SOURCES: "/hr/letters/sources",  // GET ?type — who a new letter can be made for
      PREFILL: "/hr/letters/prefill",  // GET ?type&candidate_id|employee_id
      BASE:    "/hr/letters/",         // /:id GET, PUT · /:id/issue · /:id/respond · /:id/cancel POST
      CREATE:  "/hr/letters",          // POST
      PRINT:   "/hr/letters/print/",   // /:uuid GET (public)
    },
    EXIT: {
      LIST:      "/hr/exit",             // GET ?status&search
      EMPLOYEES: "/hr/exit/employees",   // GET employees without an open exit
      COMPUTE:   "/hr/exit/compute",     // POST suggested settlement lines
      CREATE:    "/hr/exit",             // POST
      BASE:      "/hr/exit/",            // /:id GET, PUT · /:id/submit|approve|send-back|paid|cancel POST
      PRINT:     "/hr/exit/print/",      // /:uuid GET (public)
    },
    LEAVE: {
      ME:        "/hr/leave/me",           // GET my balances, requests, holidays
      PREVIEW:   "/hr/leave/preview",      // GET ?from_date&to_date&half_day → days
      REQUESTS:  "/hr/leave/requests",     // GET ?scope=mine|approvals|all · POST apply · /:id/decide|cancel POST
      BALANCES:  "/hr/leave/balances",     // GET ?year (HR)
      LEDGER:    "/hr/leave/ledger",       // GET ?employee_id&year
      ADJUST:    "/hr/leave/adjust",       // POST (HR)
      TYPES:     "/hr/leave/types",        // GET · POST · /:id PUT
      HOLIDAYS:  "/hr/leave/holidays",     // GET ?year · POST · /:id PUT DELETE
      SETTINGS:  "/hr/leave/settings",     // GET · PUT
      USERS:     "/hr/leave/users",        // GET logins for approver / link selects
    },
    ATTENDANCE: {
      ME:        "/hr/attendance/me",      // GET ?month
      MARK:      "/hr/attendance/mark",    // POST {action in|out, latitude, longitude, accuracy}
      REGISTER:  "/hr/attendance/register",// GET ?month&department
      DAY:       "/hr/attendance/day",     // GET ?date
      RECORD:    "/hr/attendance/record",  // PUT (HR)
      COMP_OFFS: "/hr/attendance/comp-offs", // GET ?status · /:id/decide POST
      SITES:     "/hr/attendance/sites",   // GET · POST · /:id PUT DELETE
      SITE_PROJECTS: "/hr/attendance/sites/projects", // GET projects a site can belong to
      WARNINGS:  "/hr/attendance/warnings", // GET ?status=Open|Settled · /:id/decide POST {reason}
      SITE_FIND: "/hr/attendance/sites/find", // POST {text}: address, Google Maps link or coordinates
      SETUP:     "/hr/attendance/setup",   // GET · /:empId PUT
      PHONES:    "/hr/attendance/phones",  // GET · /:id/decide POST {action, remarks} · /:id/remove POST
      RULES:     "/hr/attendance/rules",   // PUT {device_lock, selfie: off|optional|required}
    },
    STATUTORY: {
      YEAR:   "/hr/statutory",         // GET ?year
      MONTH:  "/hr/statutory/month",   // GET ?year&month
      FILING: "/hr/statutory/filing",  // PUT
    },
    RECRUITMENT: {
      JOBS_LIST:   "/hr/recruitment/jobs",           // GET ?search&status&department
      JOBS_CREATE: "/hr/recruitment/jobs",           // POST
      JOBS_UPDATE: "/hr/recruitment/jobs/",          // /:id PUT
      JOBS_PICTURE: "/hr/recruitment/jobs/pictures", // POST multipart file → { url }
      CANDIDATES_LIST:   "/hr/recruitment/candidates",      // GET ?jobId&stage&search
      CANDIDATES_CREATE: "/hr/recruitment/candidates",      // POST
      CANDIDATES_UPDATE: "/hr/recruitment/candidates/",     // /:id GET detail | PUT profile · /:id/move POST · /:id/cv POST
      PARSE_CV:          "/hr/recruitment/candidates/parse-cv",         // POST multipart file (+job_opening_id)
      CHECK_DUPLICATES:  "/hr/recruitment/candidates/check-duplicates", // POST {email, mobile}
      META:              "/hr/recruitment/meta",            // GET stages, reasons, sources, rounds
      PIPELINE_STATS:    "/hr/recruitment/stats",           // GET
      INTERVIEWS_LIST:   "/hr/recruitment/interviews",      // GET ?candidate_id&status
      INTERVIEWS_CREATE: "/hr/recruitment/interviews",      // POST
      INTERVIEWS_UPDATE: "/hr/recruitment/interviews/",     // /:id PUT
    },
    PAYROLL: {
      LIST:              "/hr/payroll",                    // GET ?month&year&status&search
      PAYSLIP:           "/hr/payroll/payslip/",          // /:id GET
      RUN:               "/hr/payroll/run",               // POST
      UPDATE_STATUS:     "/hr/payroll/",                  // /:id/status PUT
      DEPARTMENT_SUMMARY: "/hr/payroll/department-summary", // GET ?month&year
    },
    PERFORMANCE: {
      PEOPLE:            "/hr/performance/people",            // GET who a review can be written for (own team, or all for HR)
      REVIEWS_LIST:      "/hr/performance/reviews",           // GET ?search&status&department
      REVIEWS_GET:       "/hr/performance/reviews/",          // /:id GET
      REVIEWS_CREATE:    "/hr/performance/reviews",           // POST
      REVIEWS_UPDATE:    "/hr/performance/reviews/",          // /:id PUT
      REVIEWS_STATS:     "/hr/performance/reviews/stats",     // GET
      DISCIPLINE_LIST:   "/hr/performance/discipline",        // GET ?search&severity&status
      DISCIPLINE_CREATE: "/hr/performance/discipline",        // POST
      DISCIPLINE_UPDATE: "/hr/performance/discipline/",       // /:id PUT
      DISCIPLINE_STATS:  "/hr/performance/discipline/stats",  // GET
      // auto performance score (MIS tasks + follow-ups + appraisal + discipline)
      SCORE_LIST:        "/hr/performance/score",             // GET ?period=month|week &date &department &search &grade (HR)
      SCORE_ME:          "/hr/performance/score/me",          // GET ?period &date — own score + trend
      SCORE_SUBJECT:     "/hr/performance/score/subject/",    // /:e<empId>|u<userId> GET ?period &date
      SCORE_RECOMPUTE:   "/hr/performance/score/recompute",   // POST ?period &date (HR edit)
      SCORE_CONFIG:      "/hr/performance/score/config",      // GET weights / grade bands
    },
    OFFER_LETTER: {
      GET_CANDIDATE_DATA: "/hr/recruitment/offer-letter/",   // /:candidateId GET
    },
    KRA: {
      META:   "/hr/kra/meta",    // GET ?fy  years, rights; for HR also templates, ERP figures, projects, employees
      SHEETS: "/hr/kra/sheets",  // GET ?fy&scope=mine|team|all | POST · /:id GET, PUT, DELETE · /:id/action POST
    },
    NOTICES: {
      BASE: "/hr/notices",       // GET ?kind list | POST create · /:id GET, PUT, DELETE · /:id/publish|withdraw|website|whatsapp|read POST
      MINE: "/hr/notices/mine",  // GET ?unread=1&kind — the logged-in user's own
    },
    ONBOARDING: {
      LIST:        "/hr/onboarding",              // GET ?search
      STATS:       "/hr/onboarding/stats",        // GET
      GET_BY_EMP:  "/hr/onboarding/",             // /:empId GET
      INIT:        "/hr/onboarding/",             // /:empId/init POST
      ADD_TASK:    "/hr/onboarding/",             // /:empId/tasks POST
      UPDATE_TASK: "/hr/onboarding/task/",        // /:taskId PUT, DELETE
      PENDING_START: "/hr/onboarding/pending-start", // GET employees without a checklist
      READY_TO_JOIN: "/hr/onboarding/ready-to-join", // GET appointment letter accepted, not joined yet
      JOIN:          "/hr/onboarding/join/",         // /:candidateId POST {date_of_joining}
    },
    GANG_TRACKER: {
      LIST:     "/hr/gang-tracker",          // GET ?search&status&skill
      CREATE:   "/hr/gang-tracker",          // POST
      GET:      "/hr/gang-tracker/",         // /:id GET
      UPDATE:   "/hr/gang-tracker/",         // /:id PUT
      DELETE:   "/hr/gang-tracker/",         // /:id DELETE
      FOLLOWUP: "/hr/gang-tracker/",         // /:id/followup POST
      SKILLS:   "/hr/gang-tracker/skills",   // GET
      PEOPLE:   "/hr/gang-tracker/people",   // GET ?search — light list for the person picker
      BULK:     "/hr/gang-tracker/bulk",     // POST {rows, dryRun} — gang list upload from Excel / CSV
      THREADS:  "/hr/gang-tracker/threads",  // GET ?search&status(open|<status>)&project&memberId&due  ·  POST start
      THREAD:   "/hr/gang-tracker/threads/", // /:id GET · PUT (topic/project) · DELETE · /:id/entries POST
      THREAD_PROJECTS: "/hr/gang-tracker/threads/projects", // GET project names used before
      MOBILIZATION:         "/hr/gang-tracker/mobilization",         // GET ?site&trade&status&search  ·  POST
      MOBILIZATION_ITEM:    "/hr/gang-tracker/mobilization/",        // /:id GET · PUT · DELETE
      MOBILIZATION_OPTIONS: "/hr/gang-tracker/mobilization/options", // GET sites / trades / contractors / states used + gangs
      REQUIREMENTS:         "/hr/gang-tracker/mobilization/requirements",  // GET ?site&skill&open=1  ·  POST {site, lines:[{skill, required, requiredBy}]}
      REQUIREMENT:          "/hr/gang-tracker/mobilization/requirements/", // /:id GET (with history) · PUT · DELETE
      GANGS:                "/hr/gang-tracker/gangs",                // GET ?trade&status&contractor&search  ·  POST
      GANG:                 "/hr/gang-tracker/gangs/",               // /:id GET (with history) · PUT · DELETE
    },
  },

  AI: {
    SUGGEST_SALE_BILL:     "/ai/suggest/sale-bill",     // POST { project_code, query? }
    SUGGEST_PURCHASE_BILL: "/ai/suggest/purchase-bill", // POST { project_code, vendor_id?, query? }
    INSIGHTS_FINANCE:      "/ai/insights/finance",      // GET  ?project_code
    INSIGHTS_PROJECT:      "/ai/insights/project",      // POST { project_code }
    CHAT:                  "/ai/chat",                  // POST { query, module? }
  },

  MIS: {
    TASKS: {
      LIST:       "/mis/tasks",                  // GET ?scope=my_all|self|team_task|mine|assigned_by_me|team|all &status &priority &ownerUserId &projectCode &fromDate &toDate &overdue &search &page &perPage
      CREATE:     "/mis/tasks",                  // POST
      STATS:      "/mis/tasks/stats",            // GET ?scope &projectCode
      ACCESS:     "/mis/tasks/access",           // GET → { isSuperAdmin, canViewOthers, canEditOthers, canDashboard, canSetHours, workHours }
      WORK_HOURS: "/mis/tasks/work-hours",       // GET company working hours · PUT (mis_task_dashboard.EDIT)
      DASHBOARD:  "/mis/tasks/dashboard",        // GET ?month=YYYY-MM &projectCode (mis_task_dashboard.VIEW)
      ASSIGNABLE: "/mis/tasks/assignable-users", // GET ?projectCode
      OWNERS:     "/mis/tasks/owners",           // GET
      DAILY:      "/mis/tasks/daily-report",     // GET ?date &userId=<id>|all &open=1 · POST add a row (creates a task) · /meta GET
      MY_DASHBOARD: "/mis/tasks/my-dashboard",   // GET ?userId (me, or someone below me) &projectCode
      PEOPLE:     "/mis/tasks/people",           // GET ?projectCode &days — superiors: per person / project / team
      CALENDAR:   "/mis/tasks/calendar",         // GET ?from &to &userId · /entries POST · /entries/:id GET|PUT|DELETE (?date = only that date)
      ALERTS:     "/mis/tasks/alerts",           // GET unread task notifications · /read POST { ids }
      SERIES:     "/mis/tasks/series",           // GET · POST (task fields + repeat) · /:id PUT · /preview POST
      CHECK:      "/mis/tasks/schedule-check",   // POST { ownerUserId, projectCode, dates, estimatedHours } → conflicts
      RESCHEDULES: "/mis/tasks/reschedule-requests", // GET ?scope=decide|mine · /:id/decide POST { approve, note }
      TYPES:      "/mis/tasks/task-types",       // PUT { types: [{ code, name }] } (mis_task_dashboard.EDIT)
      BY_UUID:    "/mis/tasks/uuid/",            // /:uuid GET
      ONE:        "/mis/tasks/",                 // /:id GET | PUT | DELETE · /:id/status PATCH · /:id/comments POST · /:id/day-log PUT { date, startTime?, endTime?, progress? }
    },
    SPRINTS: {
      LIST:   "/mis/sprints",                    // GET ?projectCode=<code>|company &status &sprintType · POST create
      ONE:    "/mis/sprints/",                   // /:id GET | PUT | DELETE · /:id/start · /:id/close · /:id/report
    },
    COMPLIANCE: "/mis/compliance",              // GET ?period=month|week &date &projectCode &department
    WORK_ITEMS: {
      LIST:       "/mis/work-items",             // GET ?projectCode &type &state &sprintId|backlog &parentId|none &assignedTo &tag &blocked &search · POST create
      META:       "/mis/work-items/meta",        // GET types, states, parent rules
      ACCESS:     "/mis/work-items/access",      // GET projects + where I manage sprints
      ASSIGNABLE: "/mis/work-items/assignable",  // GET ?projectCode &type
      TREE:       "/mis/work-items/tree",        // GET ?projectCode &sprintId &includeDone
      LINKED:     "/mis/work-items/linked",      // GET ?targetType &targetId|targetRef
      REORDER:    "/mis/work-items/reorder",     // POST { itemId, afterId?, beforeId? }
      BULK:       "/mis/work-items/bulk",        // POST { ids, changes }
      VELOCITY:   "/mis/work-items/velocity",    // GET ?projectCode &count
      KANBAN:     "/mis/work-items/kanban",      // GET ?projectCode &level=PBI|Feature|Epic
      BOARD_CONFIG: "/mis/work-items/board-config", // GET ?projectCode &level · PUT { projectCode, level, columns, swimlanes }
      QUERIES:    "/mis/work-items/queries",     // GET ?projectCode · POST · /:id PUT|DELETE
      BY_UUID:    "/mis/work-items/uuid/",       // /:uuid GET
      ONE:        "/mis/work-items/",            // /:id GET|PUT|DELETE · /:id/state PATCH · /:id/comments · /:id/links
    },
    FOLLOWUPS: {
      LIST:       "/mis/followups",              // GET ?scope=board|mine|supervised|involved &projectCode &sprintId|backlog=1 … · POST create
      STATS:      "/mis/followups/stats",
      ACCESS:     "/mis/followups/access",
      ASSIGNABLE: "/mis/followups/assignable-users", // ?projectCode
      BY_UUID:    "/mis/followups/uuid/",
      ONE:        "/mis/followups/",             // /:id GET|PUT|DELETE · board-status · move-sprint · comments · assign · start · handoff · return · close · reject
    },
  },

  CONSENT: {
    STATUS: "/auth/consent/status", // GET — { consent_required: bool, document_version: string }
    ACCEPT: "/auth/consent/accept", // POST — { acknowledgements: {...}, final_consent: bool }
  },

  WORKFLOW: {
    MY_APPROVALS:     "/workflow/my-approvals",          // GET /<module_code>
    MY_DASHBOARD:     "/workflow/my-dashboard",          // GET — my approvals across all my projects
    BULK_ACTION:      "/workflow/bulk-action",           // POST { module, action: approve|reback|reject, ids, remarks }
    BULK_ELIGIBLE:    "/workflow/bulk-action/eligible",  // POST { module, ids } -> { eligibleIds }
    BULK_MODULES:     "/workflow/bulk-action/modules",   // GET
    // reback request on a fully approved record (final approver / admin accepts)
    REBACK_REQUESTS:        "/workflow/reback-requests",               // GET list ?status=&module= · POST { module, id, reason, pageUrl }
    REBACK_REQUEST_RECORD:  "/workflow/reback-requests/record",        // GET ?path=<my-approval-status url>&id=
    REBACK_REQUEST_COUNT:   "/workflow/reback-requests/pending-count", // GET -> { count } waiting on me
    REBACK_REQUEST_MODULES: "/workflow/reback-requests/modules",       // GET
    // POST /workflow/reback-requests/<id>/accept|decline|cancel  { comment }
  },

  CONNECT_TODO: {
    ITEMS: "/connect-todo/items", // GET ?status=open|done|all · POST · PUT|DELETE /:id · POST /:id/status { status, updateNote, nextAt }
    USERS: "/connect-todo/users", // GET { users: [{ id, name, empCode }] } — Linked person pick
  },

  // Page guide (F1) — text lives in src/config/guides; only feedback goes to the server
  GUIDE: {
    FEEDBACK: "/guide/feedback",                 // POST { guideId, route, item, helpful, comment }
    FEEDBACK_SUMMARY: "/guide/feedback/summary", // GET (super admin) { items, comments }
  },

  ISSUE_TRACKER: {
    STATUS:   "/issue-tracker/status",   // GET  { enabled, showMenu, isSuperAdmin, canView, canEdit, isDeveloper }
    SETTINGS: "/issue-tracker/settings", // PUT  { enabled } — super admin kill switch
    MEMBERS:  "/issue-tracker/members",  // GET (members + users) / POST { userId, canEdit, isDeveloper } / DELETE /:userId
    ITEMS:    "/issue-tracker/items",    // GET ?status=open|done|all / POST { kind, bodyHtml } / PUT|DELETE /:id
    // POST /items/:id/done multipart { comment, keepImages (JSON), images[] } · DELETE /items/:id/done = untick
  },

  // Asset Management (see erp_backend/ASSET_MANAGEMENT_PLAN.md). Workflow urls
  // without trailing slash: ApprovalActionModal / HistoryTimelineSheet add `/${id}`.
  ASSET_MGMT: {
    REGISTER:  "/asset-management/register",      // GET ?projectCode&search
    BATCHES:   "/asset-management/batches",       // GET ?projectCode&assetCode ; /:id GET
    TAG_UNITS: (batchId) => `/asset-management/batches/${batchId}/tag-units`,  // POST {units:[...]}
    UNITS:     "/asset-management/units",         // GET ?projectCode&assetCode&tagged ; /:id GET
    LEDGER:    "/asset-management/ledger",        // GET ?projectCode&assetCode&batchId&unitId
    OPENING: {
      LIST:               "/asset-management/opening/list",
      CREATE:             "/asset-management/opening/create",
      GET_BY_ID:          "/asset-management/opening/",
      UPDATE:             "/asset-management/opening/edit/",
      DELETE:             "/asset-management/opening/delete/",
      SUBMIT:             "/asset-management/opening/submit/",
      APPROVE:            "/asset-management/opening/approve",
      REBACK:             "/asset-management/opening/reback",
      REJECT:             "/asset-management/opening/reject",
      HISTORY:            "/asset-management/opening/history",
      MY_APPROVAL_STATUS: "/asset-management/opening/my-approval-status",
    },
    // Phase 2 — inter-project loans
    AVAILABLE:        "/asset-management/available",          // GET ?projectCode&assetCode&orderItemId → free batches + tags
    LOANS:            "/asset-management/loans",              // GET ?projectCode&role=lender|borrower&status&overdue ; /:id GET
    LOAN_LEDGER:      (id) => `/asset-management/loans/${id}/ledger`,
    LOAN_RESOLVE:     (id) => `/asset-management/loans/${id}/resolve-dispute`, // POST {loanLineId, qty, action, remark}
    LOAN_STATEMENT:   "/asset-management/loan-statement",     // GET ?projectCode&counterparty&assetCode&from&to
    RECEIPTS_PENDING: "/asset-management/receipts/pending",   // GET ?projectCode
    RECEIPTS:         "/asset-management/receipts",           // POST {kind, projectCode, loanId|returnId, lines}
    RECEIPT_REVERSE:  (id) => `/asset-management/receipts/${id}/reverse`,
    LOAN_RETURN: {
      LIST:               "/asset-management/loan-returns/list",
      CREATE:             "/asset-management/loan-returns/create",
      GET_BY_ID:          "/asset-management/loan-returns/",
      UPDATE:             "/asset-management/loan-returns/edit/",
      DELETE:             "/asset-management/loan-returns/delete/",
      SUBMIT:             "/asset-management/loan-returns/submit/",
      APPROVE:            "/asset-management/loan-returns/approve",
      REBACK:             "/asset-management/loan-returns/reback",
      REJECT:             "/asset-management/loan-returns/reject",
      HISTORY:            "/asset-management/loan-returns/history",
      MY_APPROVAL_STATUS: "/asset-management/loan-returns/my-approval-status",
      SUGGEST:            "/asset-management/loan-returns/suggest", // GET ?loanId
      EARMARKS:           (id) => `/asset-management/loan-returns/${id}/earmarks`, // POST {earmarkId, remark}
    },
    LOAN_INCIDENT: {
      LIST:               "/asset-management/loan-incidents/list",
      CREATE:             "/asset-management/loan-incidents/create",
      GET_BY_ID:          "/asset-management/loan-incidents/",
      UPDATE:             "/asset-management/loan-incidents/edit/",
      DELETE:             "/asset-management/loan-incidents/delete/",
      SUBMIT:             "/asset-management/loan-incidents/submit/",
      APPROVE:            "/asset-management/loan-incidents/approve",
      REBACK:             "/asset-management/loan-incidents/reback",
      REJECT:             "/asset-management/loan-incidents/reject",
      HISTORY:            "/asset-management/loan-incidents/history",
      MY_APPROVAL_STATUS: "/asset-management/loan-incidents/my-approval-status",
    },
    // Phase 3 — custody, maintenance, disposal
    HELD:        "/asset-management/held",                 // GET ?projectCode&bucket&ownOnly[&assetCode]
    CUSTODY:     "/asset-management/custody",              // GET ?projectCode&status&overdue ; POST ; /:id GET
    CUSTODIANS:  "/asset-management/custody/custodians",   // GET ?search → employees
    CUSTODY_RETURN:  (id) => `/asset-management/custody/${id}/return`,   // POST {returnDate, lines:[{lineId, qty, damaged, remark}]}
    CUSTODY_REVERSE: (id, retId) => `/asset-management/custody/${id}/returns/${retId}/reverse`, // POST {remark}
    CUSTODY_CANCEL:  (id) => `/asset-management/custody/${id}/cancel`,   // POST {remark}
    MAINTENANCE: "/asset-management/maintenance",          // GET ?projectCode&status&unitId ; POST ; /:id GET|PUT
    MAINT_ACTION: (id, action) => `/asset-management/maintenance/${id}/${action}`, // close|reopen|cancel
    SETTINGS:    "/asset-management/settings",             // GET ; PUT {disposalLossCc} (admin)
    DASHBOARD:     "/asset-management/dashboard",          // GET ?projectCode
    ORG_DASHBOARD: "/asset-management/org-dashboard",      // GET (am_asset_reports_org)
    REPORTS: {
      ACCESS:         "/asset-management/reports/access",          // GET → {org}
      HOLDINGS:       "/asset-management/reports/holdings",        // GET ?projectCode|scope=org &asOf
      OUTSTANDING:    "/asset-management/reports/outstanding",     // GET ?projectCode|scope=org &overdue
      MAINTENANCE:    "/asset-management/reports/maintenance",     // GET ?projectCode|scope=org &from&to&dueWithin
      DISPOSALS:      "/asset-management/reports/disposals",       // GET ?projectCode|scope=org &from&to
      RECONCILIATION: "/asset-management/reports/reconciliation",  // GET (org)
    },
    DISPOSAL: {
      LIST:               "/asset-management/disposals/list",
      CREATE:             "/asset-management/disposals/create",
      GET_BY_ID:          "/asset-management/disposals/",
      UPDATE:             "/asset-management/disposals/edit/",
      DELETE:             "/asset-management/disposals/delete/",
      SUBMIT:             "/asset-management/disposals/submit/",
      APPROVE:            "/asset-management/disposals/approve",
      REBACK:             "/asset-management/disposals/reback",
      REJECT:             "/asset-management/disposals/reject",
      HISTORY:            "/asset-management/disposals/history",
      MY_APPROVAL_STATUS: "/asset-management/disposals/my-approval-status",
    },
  },
  DELETE_MANAGER: {
    CHECK:          "/delete-manager/check",       // GET  /<module_code>/<record_id>
    RAISE_REQUEST:  "/delete-manager/request",     // POST /<module_code>/<record_id>  body: { reason }
    LIST_REQUESTS:  "/delete-manager/requests",    // GET  ?module_code&project_code&status&page&per_page
    GET_REQUEST:    "/delete-manager/requests",    // GET  /<dr_id>
    CANCEL_REQUEST: "/delete-manager/requests",    // DELETE /<dr_id>
    NOTIFICATIONS:  "/delete-manager/notifications", // GET ?module_code&status&wa_sent_only&page&per_page
    MY_REQUESTS:    "/delete-manager/my-requests", // GET ?status&module_code&page&per_page
  },
};

export default API_BASE_URL;
