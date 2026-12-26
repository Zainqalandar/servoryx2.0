import { roles, businessTypes } from "../../shared/persistence/values";
import { reportStatuses, reportTargets } from "../engagement/schemas";
import { recordKinds, state } from "./contracts";

const ref = (name: string) => ({ $ref: "#/components/schemas/" + name });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const nullable = (schema: object) => ({ ...schema, nullable: true });
const enumeration = (values: readonly string[]) => ({
  type: "string",
  enum: values,
});
const string = { type: "string" };
const text = (maxLength: number) => ({ ...string, minLength: 1, maxLength });
const date = { ...string, format: "date-time" };
const id = { ...string, pattern: "^[a-f0-9]{24}$" };
const count = { type: "integer", minimum: 0 };
const flag = { type: "boolean" };
const states = enumeration(state.options);
const status = enumeration(reportStatuses);
const kinds = enumeration(recordKinds);
const types = enumeration(reportTargets);
const note = text(1000);
const decision = { expectedState: states, state: states };
const base = {
  id,
  targetType: types,
  targetId: id,
  status,
  reason: text(2000),
  createdAt: date,
  decidedAt: nullable(date),
  resultingTargetState: nullable({ ...states, enum: [...states.enum, null] }),
};
const reporter = { ...base, reporterId: id };
const audit = {
  type: "array",
  maxItems: 30,
  items: object({
    id,
    actorId: id,
    actorName: nullable(string),
    action: string,
    createdAt: date,
    previousState: nullable(string),
    newState: nullable(string),
    note: nullable(note),
  }),
};
const coordinates = nullable(object({
  latitude: { type: "number", minimum: -90, maximum: 90 },
  longitude: { type: "number", minimum: -180, maximum: 180 },
}));
const publicPhoto = { nullable: true, type: "object", allOf: [ref("PublicImage")] };
const record = {
  coordinates,
  id,
  kind: kinds,
  name: string,
  state: states,
  createdAt: date,
  companyId: nullable(id),
  businessId: nullable(id),
  ownerId: nullable(id),
  email: nullable(string),
  role: nullable(string),
  businessType: nullable(string),
  verificationStatus: nullable(string),
  published: nullable(flag),
  city: nullable(string),
  countryCode: nullable(string),
  categoryId: nullable(id),
};
const page = (name: string) =>
  object({
    items: { type: "array", items: ref(name), maxItems: 100 },
    page: ref("Page"),
  });
const envelope = (name: string | object) =>
  object({
    success: { type: "boolean", enum: [true] },
    data: typeof name === "string" ? ref(name) : name,
    meta: ref("ResponseMeta"),
  });
export const moderationSchemas = {
  ModerationOverview: envelope(
    object({
      pendingVerification: count,
      openReports: count,
      supportedTypes: {
        type: "array",
        items: enumeration(businessTypes),
        minItems: 2,
        maxItems: 2,
      },
    })
  ),
  ReportInput: object(
    {
      targetType: types,
      targetId: id,
      reason: text(2000),
      contextId: {
        ...id,
        description:
          "Required inquiry ID for an account complaint. Optional branch ID for a service complaint.",
      },
      requestKey: { ...string, format: "uuid" },
    },
    ["targetType", "targetId", "reason", "requestKey"]
  ),
  ReportReceipt: object(base),
  AdminReportSummary: object(reporter),
  ReportResponse: envelope("ReportReceipt"),
  ReportPage: envelope(page("ReportReceipt")),
  AdminReportPage: envelope(page("AdminReportSummary")),
  ReportDecisionInput: {
    oneOf: [
      object({
        action: enumeration(["START"]),
        expectedStatus: enumeration(["OPEN"]),
        note,
      }),
      object({
        action: enumeration(["DISMISS"]),
        expectedStatus: enumeration(["UNDER_REVIEW"]),
        note,
      }),
      object(
        {
          action: enumeration(["RESOLVE"]),
          expectedStatus: enumeration(["UNDER_REVIEW"]),
          note,
          moderation: object(decision),
        },
        ["action", "expectedStatus", "note"]
      ),
    ],
  },
  AdminReportDetail: envelope(
    object({
      ...reporter,
      reporterName: nullable(string),
      reporterRole: nullable({ ...enumeration(roles), enum: [...roles, null] }),
      decision: nullable(note),
      audit,
      target: nullable(
        object({
          kind: types,
          name: string,
          state: states,
          description: nullable(string),
          stars: nullable(count),
        })
      ),
      evidence: nullable(
        object({
          id,
          body: nullable(string),
          kind: enumeration(["TEXT", "IMAGE", "VOICE", "QUOTATION"]),
          createdAt: date,
          quotation: nullable(
            object({
              summary: string,
              price: ref("Money"),
              validityNote: nullable(string),
            })
          ),
          attachments: { type: "array", maxItems: 5, items: ref("MediaRef") },
        })
      ),
    })
  ),
  AdminRecordSummary: object(record),
  AdminRecordPage: envelope(
    object({
      ...page("AdminRecordSummary").properties,
      total: {
        ...count,
        description:
          "Total records matching the kind, optional parent and search, across all pages.",
      },
    })
  ),
  AdminRecordDetail: envelope(
    object({
      ...record,
      audit,
      details: object({
        ownerName: nullable(string),
        companyName: nullable(string),
        businessName: nullable(string),
        trade: nullable(string),
        categoryName: nullable(string),
        logo: publicPhoto,
        cover: publicPhoto,
        image: publicPhoto,
        businesses: {
          type: "array",
          maxItems: 2,
          items: object({ id, name: string, type: enumeration(businessTypes), active: flag }),
        },
        catalogue: nullable(object({ services: count, products: count })),
        description: nullable(string),
        address: nullable(string),
        contactPhone: nullable(string),
        contactEmail: nullable(string),
        timezone: nullable(string),
        currency: nullable(string),
        employeeCount: nullable(count),
        serviceAreas: { type: "array", items: string },
        location: nullable(
          object({
            latitude: { type: "number" },
            longitude: { type: "number" },
          })
        ),
        hours: {
          type: "array",
          maxItems: 7,
          items: object({
            weekday: { type: "integer", minimum: 0, maximum: 6 },
            intervals: {
              type: "array",
              items: object({ open: string, close: string, overnight: flag }),
            },
          }),
        },
        price: { nullable: true, type: "object", allOf: [ref("Money")] },
      }),
    })
  ),
  AdminRecordDecisionInput: object({ ...decision, note }),
  CategoryCreateInput: object({
    businessType: enumeration(businessTypes),
    name: text(120),
  }),
  CategoryEditInput: object({ name: text(120), expectedName: text(120), note }),
};

const tags = ["Moderation"];
const security = [{ bearerAuth: [] }];
const path = (name: string, schema: object = id) => ({
  name,
  in: "path",
  required: true,
  schema,
});
const query = (name: string, schema: object) => ({ name, in: "query", schema });
const paging = [
  { $ref: "#/components/parameters/Limit" },
  { $ref: "#/components/parameters/Cursor" },
];
const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 429, 500, 503].map((code) => [
    code,
    { $ref: "#/components/responses/Error" + code },
  ])
);
const body = (name: string) => ({
  required: true,
  content: { "application/json": { schema: ref(name) } },
});
function response(name: string, description: string) {
  return {
    description,
    content: { "application/json": { schema: ref(name) } },
  };
}
function operation(
  operationId: string,
  description: string,
  output: string,
  parameters: object[] = [],
  input?: string
) {
  return {
    tags,
    security,
    operationId,
    summary: description,
    parameters,
    ...(input ? { requestBody: body(input) } : {}),
    responses: { ...errors, 200: response(output, "Operation result") },
  };
}
const submit = operation(
  "submitContentReport",
  "Report content the current account can access",
  "ReportResponse",
  [],
  "ReportInput"
);
const createCategory = operation(
  "createServiceCategory",
  "Create a service category for a supported type",
  "AdminRecordDetail",
  [],
  "CategoryCreateInput"
);
const evidence = [path("id"), path("assetId", text(200))];
export const moderationPaths = {
  "/api/v1/reports": {
    get: operation(
      "listOwnReports",
      "List the current account’s saved report receipts",
      "ReportPage",
      [query("status", status), ...paging]
    ),
    post: {
      ...submit,
      responses: {
        ...submit.responses,
        201: response(
          "ReportResponse",
          "Report saved. Identical retries return 200."
        ),
      },
    },
  },
  "/api/v1/admin/overview": {
    get: operation(
      "adminOverview",
      "Read moderation and verification workload",
      "ModerationOverview"
    ),
  },
  "/api/v1/admin/reports": {
    get: operation(
      "listAdminReports",
      "List reports by case status",
      "AdminReportPage",
      [query("status", status), ...paging]
    ),
  },
  "/api/v1/admin/reports/{id}": {
    get: {
      ...operation(
        "readAdminReport",
        "Read one moderation case and its latest decisions",
        "AdminReportDetail",
        [path("id")]
      ),
      description:
        "Active Administrators may read only the exact reported message while the case is under review. No conversation history is exposed.",
    },
  },
  "/api/v1/admin/reports/{id}/decision": {
    post: operation(
      "decideAdminReport",
      "Start, resolve or dismiss a case with an expected status and audit note",
      "AdminReportDetail",
      [path("id")],
      "ReportDecisionInput"
    ),
  },
  "/api/v1/admin/reports/{id}/evidence/{assetId}/access": {
    post: operation(
      "openReportEvidence",
      "Issue a restricted ticket for an attachment on the reported message",
      "MediaTicketResponse",
      evidence
    ),
  },
  "/api/v1/admin/verification-submissions/{id}/evidence/{assetId}/access": {
    post: operation(
      "openVerificationEvidence",
      "Issue a restricted ticket for a document in the selected submission revision",
      "MediaTicketResponse",
      evidence
    ),
  },
  "/api/v1/admin/records/{kind}": {
    get: operation(
      "listAdminRecords",
      "List one class of platform records",
      "AdminRecordPage",
      [
        path("kind", kinds),
        query("parentId", id),
        query("q", {
          ...text(160),
          description:
            "Case-insensitive literal search by name. Accounts also match email, branches match city, and businesses and categories match business type.",
        }),
        ...paging,
      ]
    ),
  },
  "/api/v1/admin/records/{kind}/{id}": {
    get: operation(
      "inspectAdminRecord",
      "Read record details, linked names, public image references and recent audit",
      "AdminRecordDetail",
      [path("kind", kinds), path("id")]
    ),
  },
  "/api/v1/admin/records/{kind}/{id}/decision": {
    post: operation(
      "decideAdminRecord",
      "Apply a state transition with an expected state and audit note",
      "AdminRecordDetail",
      [path("kind", kinds), path("id")],
      "AdminRecordDecisionInput"
    ),
  },
  "/api/v1/admin/service-categories": {
    post: {
      ...createCategory,
      responses: {
        ...errors,
        201: response("AdminRecordDetail", "Category created"),
      },
    },
  },
  "/api/v1/admin/service-categories/{id}": {
    patch: operation(
      "updateServiceCategory",
      "Rename a service category while retaining its type and references",
      "AdminRecordDetail",
      [path("id")],
      "CategoryEditInput"
    ),
    delete: {
      tags,
      security,
      operationId: "deleteServiceCategory",
      summary: "Permanently delete an unused service category",
      description:
        "Requires an active Admin. A retry after deletion succeeds with 204. Categories assigned to any service return 409 CONFLICT with category_in_use in the error details.",
      parameters: [path("id")],
      responses: { ...errors, 204: { description: "Service category deleted" } },
    },
  },
};
