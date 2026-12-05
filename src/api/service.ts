/**
 * SVAMS — API Service Layer
 * Every call goes through here: `staffApi` (signed-in staff, Bearer token) and
 * `publicApi` (citizen portal, never sends the token). No direct fetch in components.
 */

import type {
  AuctionCaseRow,
  AuctionDashboardData,
  AuctionInbox,
  AuctionRequestRow,
  AuctionRequestType,
  ClassifyInput,
  EventEligible,
  InspectionRow,
  LotQueueRow,
  LotQueueView,
  LotResultInput,
  ValuationInput,
  ValuationRow,
  ValuationState,
  PaymentInput,
  ProposalDetail,
  ProposalEligible,
  ProposalRow,
  ProposalStatus,
  RtoBatchDetail,
  RtoBatchRow,
  RtoBatchStatus,
  RtoInspectorOption,
  RtoSummary,
  SaleEventDetail,
  SaleEventInput,
  SaleEventRow,
  SaleEventStatus,
  ScrapDisposalInput,
  ScrapDisposalRow,
  ScrapEligible,
  AuthSession,
  LoginCredentials,
  User,
  ManagedUser,
  UserInput,
  UserFilters,
  OrgRange,
  StationRecord,
  StationInput,
  StationFilters,
  SystemSetting,
  ActivityRecord,
  ActivityFilters,
  ImportTypeInfo,
  ImportJob,
  ImportJobSummary,
  ImportApplyResult,
  StoredFileInfo,
  CaseHistoryEntry,
  ClaimInput,
  ClaimRecord,
  DuplicateHit,
  NoticeBoardRow,
  NoticeIssueInput,
  NoticeRecord,
  ServiceResultInput,
  TgpauInput,
  TgpauRecord,
  VehicleCaseDetail,
  VehicleCaseFilters,
  VehicleCaseRow,
  VehicleDocumentCategory,
  VehicleDocumentInfo,
  VehicleEditInput,
  VehicleRegisterInput,
  VehicleSummary,
  BatchStatus,
  CaseSource,
  CourtHoldInput,
  CourtHoldRow,
  EligibleVehicle,
  UvBatchDetail,
  UvBatchRow,
  PublishBatchInput,
  StationHeatmap,
  UvSummary,
  ApprovalOrder,
  ApprovalOrderInput,
  ApprovalOrderFilters,
  ReportInfo,
  ReportPreview,
  ExportRequest,
  ExportFormat,
  PublicAuction,
  PublicCaptcha,
  PublicMeta,
  PublicOtp,
  PublicReclaimInput,
  PublicReclaimResult,
  PublicTrackResult,
  PublicVehicleDetail,
  PublicVehicleList,
  ReclaimRequestDetail,
  ReclaimRequestRow,
} from "./types"

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api"

const V1 = `${API_BASE}/v1`

function getStoredToken(): string {
  try {
    return localStorage.getItem("svams_token") ?? ""
  } catch {
    return ""
  }
}

function authFetch(url: string, init?: RequestInit): Promise<Response> {
  const token = getStoredToken()

  const headers: Record<string, string> = {
    "Content-Type": "application/json",

    ...init?.headers as Record<string, string> | undefined,
  }

  if (token) headers["Authorization"] = `Bearer ${token}`

  return fetch(url, { ...init, headers })
}

// ---------------------------------------------------------------------------

// Staff API — always talks to the real server, FEATv3 D7

// ---------------------------------------------------------------------------

/** Window events the AuthProvider listens for */

export const SESSION_EXPIRED_EVENT = "svams:session-expired"

export const PASSWORD_CHANGE_EVENT = "svams:password-change-required"

export class ApiError extends Error {
  status: number

  code: string

  details: Record<string, string[]>

  constructor(
    status: number,

    code: string,

    message: string,

    details?: Record<string, string[]>,
  ) {
    super(message)

    this.name = "ApiError"

    this.status = status

    this.code = code

    this.details = details ?? {}
  }

  /** First message for a field, for inline form errors */

  field(name: string): string | undefined {
    return this.details[name]?.[0]
  }
}

interface ErrorBody {
  code?: string

  message?: string

  details?: Record<string, string[]>
}

function toQuery(params: object): string {
  const qs = new URLSearchParams()

  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v))
  }

  const out = qs.toString()

  return out ? `?${out}` : ""
}

async function request<T>(
  path: string,

  init?: RequestInit & { json?: unknown },
): Promise<T> {
  let res: Response

  try {
    res = await authFetch(`${V1}${path}`, {
      ...init,

      ...(init?.json !== undefined && { body: JSON.stringify(init.json) }),
    })
  } catch {
    throw new ApiError(
      0,

      "NETWORK_ERROR",

      "Cannot reach the server. Check your connection and try again.",
    )
  }

  if (res.ok) return (await res.json()) as T

  const body = (await res.json().catch(() => ({}))) as ErrorBody

  const error = new ApiError(
    res.status,

    body.code ?? "HTTP_ERROR",

    body.message ?? `Request failed (${res.status})`,

    body.details,
  )

  const hadToken = Boolean(getStoredToken())

  if (res.status === 401 && hadToken && !path.startsWith("/auth/login")) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }

  if (res.status === 403 && error.code === "PASSWORD_CHANGE_REQUIRED") {
    window.dispatchEvent(new Event(PASSWORD_CHANGE_EVENT))
  }

  throw error
}

/** A file returned by the API, with the name the server suggested */

export interface DownloadedFile {
  blob: Blob

  fileName: string
}

function fileNameFrom(res: Response, fallback: string): string {
  const match = /filename="([^"]+)"/.exec(
    res.headers.get("Content-Disposition") ?? "",
  )

  return match?.[1] ?? fallback
}

// Binary responses (templates, exports, stored files). Errors are read as JSON like request().

async function requestFile(
  path: string,

  fallbackName: string,

  init?: RequestInit & { json?: unknown },
): Promise<DownloadedFile> {
  let res: Response

  try {
    res = await authFetch(`${V1}${path}`, {
      ...init,

      ...(init?.json !== undefined && { body: JSON.stringify(init.json) }),
    })
  } catch {
    throw new ApiError(
      0,

      "NETWORK_ERROR",

      "Cannot reach the server. Check your connection and try again.",
    )
  }

  if (res.ok)
    return { blob: await res.blob(), fileName: fileNameFrom(res, fallbackName) }

  const body = (await res.json().catch(() => ({}))) as ErrorBody

  if (res.status === 401 && getStoredToken())
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))

  throw new ApiError(
    res.status,

    body.code ?? "HTTP_ERROR",

    body.message ?? `Request failed (${res.status})`,

    body.details,
  )
}

export interface Paginated<T> {
  data: T[]

  total: number

  page: number

  limit: number

  totalPages: number
}

export const staffApi = {
  // Auth

  login: (creds: LoginCredentials) =>
    request<AuthSession>("/auth/login", { method: "POST", json: creds }),

  me: () => request<User>("/auth/me"),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<AuthSession>("/auth/change-password", {
      method: "POST",

      json: { currentPassword, newPassword },
    }),

  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  // Users and access

  listUsers: (filters: UserFilters = {}) =>
    request<Paginated<ManagedUser>>(`/users${toQuery(filters)}`),

  getUser: (id: string) => request<User>(`/users/${encodeURIComponent(id)}`),

  createUser: (input: UserInput) =>
    request<{ user: User, temporaryPassword: string }>("/users", {
      method: "POST",

      json: input,
    }),

  updateUser: (id: string, input: UserInput) =>
    request<User>(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  resetUserPassword: (id: string) =>
    request<{ temporaryPassword: string }>(
      `/users/${encodeURIComponent(id)}/reset-password`,

      {
        method: "POST",
      },
    ),

  unlockUser: (id: string) =>
    request<User>(`/users/${encodeURIComponent(id)}/unlock`, {
      method: "POST",
    }),

  // Organisation

  orgTree: () => request<OrgRange[]>("/org/tree"),

  listStations: (filters: StationFilters = {}) =>
    request<StationRecord[]>(`/police-stations${toQuery(filters)}`),

  getStation: (id: string) =>
    request<StationRecord>(`/police-stations/${encodeURIComponent(id)}`),

  createStation: (input: StationInput) =>
    request<StationRecord>("/police-stations", { method: "POST", json: input }),

  updateStation: (id: string, input: StationInput) =>
    request<StationRecord>(`/police-stations/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  // Workflow settings

  settings: () => request<SystemSetting[]>("/system-config"),

  updateSetting: (key: string, value: string) =>
    request<SystemSetting>(`/system-config/${encodeURIComponent(key)}`, {
      method: "PUT",

      json: { value },
    }),

  // Activity log (scope applied by the server, FEATv3 D4)

  activity: (filters: ActivityFilters = {}) =>
    request<Paginated<ActivityRecord>>(`/activity-logs${toQuery(filters)}`),

  // Bulk imports (FEATv3 §7.3)

  importTypes: () => request<ImportTypeInfo[]>("/imports/types"),

  importTemplate: (type: string, prefill: Record<string, string> = {}) =>
    requestFile(
      `/imports/${encodeURIComponent(type)}/template${toQuery(prefill)}`,

      `svams-${type}-template.csv`,
    ),

  previewImport: (type: string, fileName: string, content: string) =>
    request<ImportJob>(`/imports/${encodeURIComponent(type)}/preview`, {
      method: "POST",

      json: { fileName, content },
    }),

  importJobs: (filters: { type?: string, page?: number, limit?: number } = {}) =>
    request<Paginated<ImportJobSummary>>(`/imports/jobs${toQuery(filters)}`),

  importJob: (id: string) =>
    request<ImportJob>(`/imports/jobs/${encodeURIComponent(id)}`),

  updateImportRow: (id: string, rowNo: number, data: Record<string, string>) =>
    request<ImportJob>(
      `/imports/jobs/${encodeURIComponent(id)}/rows/${rowNo}`,

      { method: "PUT", json: { data } },
    ),

  applyImport: (id: string, includeWarnings: boolean, rowNos?: number[]) =>
    request<ImportApplyResult>(
      `/imports/jobs/${encodeURIComponent(id)}/apply`,

      {
        method: "POST",

        json: { includeWarnings, ...(rowNos && { rowNos }) },
      },
    ),

  rollbackImport: (id: string) =>
    request<ImportJob>(`/imports/jobs/${encodeURIComponent(id)}/rollback`, {
      method: "POST",
    }),

  cancelImport: (id: string) =>
    request<ImportJob>(`/imports/jobs/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
    }),

  // Files and approval orders (FEATv3 §7.4–7.5)

  uploadFile: async (
    file: File,

    purpose: "approval_order" | "vehicle_document" | "auction_document" = "approval_order",
  ): Promise<StoredFileInfo> =>
    request<StoredFileInfo>(`/files?purpose=${purpose}`, {
      method: "POST",

      body: file,

      headers: {
        "Content-Type": "application/octet-stream",

        "X-File-Name": encodeURIComponent(file.name),
      },
    }),

  downloadFile: (id: string, fallbackName: string) =>
    requestFile(`/files/${encodeURIComponent(id)}`, fallbackName),

  approvalOrders: (filters: ApprovalOrderFilters = {}) =>
    request<Paginated<ApprovalOrder>>(`/approval-orders${toQuery(filters)}`),

  approvalOrder: (id: string) =>
    request<ApprovalOrder>(`/approval-orders/${encodeURIComponent(id)}`),

  createApprovalOrder: (input: ApprovalOrderInput) =>
    request<ApprovalOrder>("/approval-orders", { method: "POST", json: input }),

  updateApprovalOrder: (id: string, input: Partial<ApprovalOrderInput>) =>
    request<ApprovalOrder>(`/approval-orders/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  // Vehicle cases (FEATv3 §3, §5.1)

  vehicles: (filters: VehicleCaseFilters = {}) =>
    request<Paginated<VehicleCaseRow>>(`/vehicles${toQuery(filters)}`),

  vehicleSummary: () => request<VehicleSummary>("/vehicles/summary"),

  noticeBoard: () =>
    request<{
      data: NoticeBoardRow[]

      settings: { intervalDays: number, basis: "issue" | "service" }
    }>("/vehicles/board"),

  vehicleDuplicates: (ids: {
    registrationNumber?: string

    chassisNumber?: string

    engineNumber?: string

    excludeId?: string
  }) =>
    request<{ data: DuplicateHit[] }>(`/vehicles/duplicates${toQuery(ids)}`),

  registerVehicle: (input: VehicleRegisterInput) =>
    request<{ id: string, collectionNumber: string, status: string }>(
      "/vehicles",

      { method: "POST", json: input },
    ),

  vehicle: (id: string) =>
    request<VehicleCaseDetail>(`/vehicles/${encodeURIComponent(id)}`),

  vehicleHistory: (id: string) =>
    request<{ data: CaseHistoryEntry[] }>(
      `/vehicles/${encodeURIComponent(id)}/history`,
    ),

  updateVehicle: (id: string, input: VehicleEditInput) =>
    request<{ id: string, changed: string[] }>(
      `/vehicles/${encodeURIComponent(id)}`,

      { method: "PATCH", json: input },
    ),

  addVehicleDocuments: (
    id: string,

    documents: { fileId: string, category: VehicleDocumentCategory }[],
  ) =>
    request<{ data: VehicleDocumentInfo[] }>(
      `/vehicles/${encodeURIComponent(id)}/documents`,

      {
        method: "POST",

        json: { documents },
      },
    ),

  removeVehicleDocument: (id: string, docId: string) =>
    request<{ data: VehicleDocumentInfo[] }>(
      `/vehicles/${encodeURIComponent(id)}/documents/${encodeURIComponent(docId)}`,

      { method: "DELETE" },
    ),

  recordTgpau: (id: string, input: TgpauInput) =>
    request<{ status: string, verification: TgpauRecord }>(
      `/vehicles/${encodeURIComponent(id)}/tgpau`,

      {
        method: "POST",

        json: input,
      },
    ),

  issueNotice: (id: string, input: NoticeIssueInput) =>
    request<NoticeRecord>(`/vehicles/${encodeURIComponent(id)}/notices`, {
      method: "POST",

      json: input,
    }),

  recordNoticeService: (id: string, seq: number, input: ServiceResultInput) =>
    request<NoticeRecord>(
      `/vehicles/${encodeURIComponent(id)}/notices/${seq}/service`,

      {
        method: "POST",

        json: input,
      },
    ),

  recordNoticeResponse: (
    id: string,

    seq: number,

    input: {
      ownerResponseStatus: "owner_responded" | "dispute_raised"

      responseDate: string

      notes: string
    },
  ) =>
    request<NoticeRecord>(
      `/vehicles/${encodeURIComponent(id)}/notices/${seq}/response`,

      {
        method: "POST",

        json: input,
      },
    ),

  noticePdf: (id: string, seq: number) =>
    requestFile(
      `/vehicles/${encodeURIComponent(id)}/notices/${seq}/pdf`,

      `notice-${seq}.pdf`,
    ),

  recommendUnclaimed: (id: string, notes: string) =>
    request<{ status: string }>(
      `/vehicles/${encodeURIComponent(id)}/unclaimed`,

      { method: "POST", json: { notes } },
    ),

  // Ownership claims

  claims: (
    filters: {
      q?: string

      status?: string

      open?: "true"

      caseId?: string

      page?: number

      limit?: number
    } = {},
  ) => request<Paginated<ClaimRecord>>(`/claims${toQuery(filters)}`),

  registerClaim: (input: ClaimInput) =>
    request<ClaimRecord>("/claims", { method: "POST", json: input }),

  verifyClaim: (
    id: string,

    input: {
      outcome: "verified" | "discrepancy" | "documents_pending"

      notes: string

      documents: string[]
    },
  ) =>
    request<ClaimRecord>(`/claims/${encodeURIComponent(id)}/verify`, {
      method: "POST",

      json: input,
    }),

  decideClaim: (id: string, approvalOrderId: string) =>
    request<ClaimRecord>(`/claims/${encodeURIComponent(id)}/decision`, {
      method: "POST",

      json: { approvalOrderId },
    }),

  handoverClaim: (
    id: string,

    input: {
      handoverDate: string

      handoverRef: string

      notes?: string

      receiptFileId?: string
    },
  ) =>
    request<ClaimRecord>(`/claims/${encodeURIComponent(id)}/handover`, {
      method: "POST",

      json: input,
    }),

  withdrawClaim: (id: string, reason: string) =>
    request<ClaimRecord>(`/claims/${encodeURIComponent(id)}/withdraw`, {
      method: "POST",

      json: { reason },
    }),

  // UV Cell (FEATv3 §5.2)

  stationHeatmap: () => request<StationHeatmap>("/vehicles/heatmap"),

  uvSummary: () => request<UvSummary>("/vehicles/uv-summary"),

  batches: (
    filters: {
      q?: string

      status?: BatchStatus

      open?: "true"

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<UvBatchRow>>(`/proclamation-batches${toQuery(filters)}`),

  eligibleForBatch: (
    filters: { q?: string, stationId?: string, wing?: CaseSource } = {},
  ) =>
    request<{ data: EligibleVehicle[] }>(
      `/proclamation-batches/eligible${toQuery(filters)}`,
    ),

  batch: (id: string) =>
    request<UvBatchDetail>(`/proclamation-batches/${encodeURIComponent(id)}`),

  createBatch: (input: { notes?: string, caseIds?: string[] }) =>
    request<UvBatchDetail>("/proclamation-batches", {
      method: "POST",

      json: input,
    }),

  updateBatchNotes: (id: string, notes: string) =>
    request<UvBatchDetail>(`/proclamation-batches/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: { notes },
    }),

  deleteBatch: (id: string) =>
    request<{ deleted: boolean }>(
      `/proclamation-batches/${encodeURIComponent(id)}`,

      {
        method: "DELETE",
      },
    ),

  addToBatch: (id: string, caseIds: string[]) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/vehicles`,

      {
        method: "POST",

        json: { caseIds },
      },
    ),

  removeFromBatch: (id: string, caseIds: string[]) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/vehicles/remove`,

      { method: "POST", json: { caseIds } },
    ),

  batchSheet: (id: string, format: "pdf" | "xlsx") =>
    requestFile(
      `/proclamation-batches/${encodeURIComponent(id)}/sheet?format=${format}`,

      `batch.${format}`,
    ),

  submitBatch: (id: string) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/submit`,

      {
        method: "POST",
      },
    ),

  reopenBatch: (id: string) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/reopen`,

      {
        method: "POST",
      },
    ),

  recordBatchOrder: (id: string, approvalOrderId: string) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/cp-order`,

      {
        method: "POST",

        json: { approvalOrderId },
      },
    ),

  publishBatch: (id: string, input: PublishBatchInput) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/publish`,

      {
        method: "POST",

        json: input,
      },
    ),

  setBatchPortal: (id: string, published: boolean) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/portal`,

      {
        method: "POST",

        json: { published },
      },
    ),

  handOffBatch: (id: string) =>
    request<UvBatchDetail>(
      `/proclamation-batches/${encodeURIComponent(id)}/hand-off`,

      {
        method: "POST",
      },
    ),

  courtHolds: (
    filters: {
      q?: string

      status?: "active" | "vacated"

      caseId?: string

      page?: number

      limit?: number
    } = {},
  ) => request<Paginated<CourtHoldRow>>(`/court-holds${toQuery(filters)}`),

  placeCourtHold: (input: CourtHoldInput) =>
    request<CourtHoldRow>("/court-holds", { method: "POST", json: input }),

  updateCourtHold: (
    id: string,

    input: { nextHearingDate?: string, stayReason?: string },
  ) =>
    request<CourtHoldRow>(`/court-holds/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  liftCourtHold: (
    id: string,

    input: { reason: string, approvalOrderId?: string },
  ) =>
    request<CourtHoldRow>(`/court-holds/${encodeURIComponent(id)}/lift`, {
      method: "POST",

      json: input,
    }),

  // Auction stage (FEATv3 §5.3–5.5)

  rtoBatches: (
    filters: {
      q?: string

      status?: RtoBatchStatus

      page?: number

      limit?: number
    } = {},
  ) => request<Paginated<RtoBatchRow>>(`/rto-batches${toQuery(filters)}`),

  rtoEligible: (
    filters: {
      q?: string

      source?: CaseSource

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<AuctionCaseRow>>(
      `/rto-batches/eligible${toQuery(filters)}`,
    ),

  rtoInspectors: () => request<RtoInspectorOption[]>("/rto-batches/inspectors"),

  rtoBatch: (id: string) =>
    request<RtoBatchDetail>(`/rto-batches/${encodeURIComponent(id)}`),

  createRtoBatch: (input: {
    rtoOffice: string

    notes?: string

    caseIds: string[]
  }) =>
    request<RtoBatchDetail>("/rto-batches", { method: "POST", json: input }),

  updateRtoBatch: (id: string, input: { rtoOffice?: string, notes?: string }) =>
    request<RtoBatchDetail>(`/rto-batches/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  deleteRtoBatch: async (id: string) => {
    const res = await authFetch(`${V1}/rto-batches/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ErrorBody

      throw new ApiError(
        res.status,

        body.code ?? "HTTP_ERROR",

        body.message ?? `Request failed (${res.status})`,

        body.details,
      )
    }
  },

  addToRtoBatch: (id: string, caseIds: string[]) =>
    request<RtoBatchDetail>(`/rto-batches/${encodeURIComponent(id)}/vehicles`, {
      method: "POST",

      json: { caseIds },
    }),

  removeFromRtoBatch: (id: string, caseIds: string[]) =>
    request<RtoBatchDetail>(
      `/rto-batches/${encodeURIComponent(id)}/vehicles/remove`,

      {
        method: "POST",

        json: { caseIds },
      },
    ),

  rtoLetter: (id: string) =>
    requestFile(
      `/rto-batches/${encodeURIComponent(id)}/letter`,

      "rto-letter.pdf",
    ),

  forwardRtoBatch: (id: string, inspectorId: string) =>
    request<RtoBatchDetail>(`/rto-batches/${encodeURIComponent(id)}/forward`, {
      method: "POST",

      json: { inspectorId },
    }),

  classifyVehicle: (batchId: string, caseId: string, input: ClassifyInput) =>
    request<RtoBatchDetail>(
      `/rto-batches/${encodeURIComponent(batchId)}/vehicles/${encodeURIComponent(caseId)}/classify`,

      { method: "POST", json: input },
    ),

  /** Scrap / roadworthy certificate proof of a classified vehicle (assigned inspector) */
  attachCertificate: (
    batchId: string,
    caseId: string,
    input: {
      fileId: string
      certificateNumber?: string
      certificateDate?: string
    },
  ) =>
    request<RtoBatchDetail>(
      `/rto-batches/${encodeURIComponent(batchId)}/vehicles/${encodeURIComponent(caseId)}/certificate`,
      { method: "PUT", json: input },
    ),

  rtoSummary: () => request<RtoSummary>("/rto-batches/mine/summary"),

  myInspections: (filters: { q?: string, page?: number, limit?: number } = {}) =>
    request<Paginated<InspectionRow>>(
      `/rto-batches/mine/inspections${toQuery(filters)}`,
    ),

  proposals: (
    filters: {
      q?: string

      status?: ProposalStatus

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<ProposalRow>>(`/disposal-proposals${toQuery(filters)}`),

  proposalEligible: (
    filters: {
      q?: string

      category?: "scrap" | "roadworthy"

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<ProposalEligible>>(
      `/disposal-proposals/eligible${toQuery(filters)}`,
    ),

  proposal: (id: string) =>
    request<ProposalDetail>(`/disposal-proposals/${encodeURIComponent(id)}`),

  createProposal: (input: {
    notes?: string

    items: { caseId: string, reservePrice: number }[]
  }) =>
    request<ProposalDetail>("/disposal-proposals", {
      method: "POST",

      json: input,
    }),

  updateProposalNotes: (id: string, notes: string) =>
    request<ProposalDetail>(`/disposal-proposals/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: { notes },
    }),

  addToProposal: (
    id: string,

    items: { caseId: string, reservePrice: number }[],
  ) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/vehicles`,

      {
        method: "POST",

        json: { items },
      },
    ),

  setReservePrice: (id: string, caseId: string, reservePrice: number) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/vehicles/${encodeURIComponent(caseId)}`,

      { method: "PATCH", json: { reservePrice } },
    ),

  removeFromProposal: (id: string, caseIds: string[]) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/vehicles/remove`,

      {
        method: "POST",

        json: { caseIds },
      },
    ),

  deleteProposal: async (id: string) => {
    const res = await authFetch(
      `${V1}/disposal-proposals/${encodeURIComponent(id)}`,

      {
        method: "DELETE",
      },
    )

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ErrorBody

      throw new ApiError(
        res.status,

        body.code ?? "HTTP_ERROR",

        body.message ?? `Request failed (${res.status})`,

        body.details,
      )
    }
  },

  proposalReport: (id: string, format: "pdf" | "xlsx") =>
    requestFile(
      `/disposal-proposals/${encodeURIComponent(id)}/report?format=${format}`,

      `proposal.${format}`,
    ),

  submitProposal: (id: string, acknowledgeMissingProof?: boolean) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/submit`,

      {
        method: "POST",

        json: { ...(acknowledgeMissingProof && { acknowledgeMissingProof }) },
      },
    ),

  reopenProposal: (id: string) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/reopen`,

      {
        method: "POST",
      },
    ),

  recordProposalOrder: (
    id: string,
    approvalOrderId: string,
    acknowledgeMissingProof?: boolean,
  ) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/cp-order`,

      {
        method: "POST",

        json: {
          approvalOrderId,
          ...(acknowledgeMissingProof && { acknowledgeMissingProof }),
        },
      },
    ),

  saleEvents: (
    filters: {
      q?: string

      status?: SaleEventStatus

      page?: number

      limit?: number
    } = {},
  ) => request<Paginated<SaleEventRow>>(`/sale-events${toQuery(filters)}`),

  eventEligible: (filters: { q?: string, page?: number, limit?: number } = {}) =>
    request<Paginated<EventEligible>>(
      `/sale-events/eligible${toQuery(filters)}`,
    ),

  saleEvent: (id: string) =>
    request<SaleEventDetail>(`/sale-events/${encodeURIComponent(id)}`),

  createSaleEvent: (input: SaleEventInput) =>
    request<SaleEventDetail>("/sale-events", { method: "POST", json: input }),

  updateSaleEvent: (id: string, input: Partial<SaleEventInput>) =>
    request<SaleEventDetail>(`/sale-events/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  deleteSaleEvent: async (id: string) => {
    const res = await authFetch(`${V1}/sale-events/${encodeURIComponent(id)}`, {
      method: "DELETE",
    })

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as ErrorBody

      throw new ApiError(
        res.status,

        body.code ?? "HTTP_ERROR",

        body.message ?? `Request failed (${res.status})`,

        body.details,
      )
    }
  },

  addLots: (id: string, items: { caseId: string, reservePrice?: number }[]) =>
    request<SaleEventDetail>(`/sale-events/${encodeURIComponent(id)}/lots`, {
      method: "POST",

      json: { items },
    }),

  removeLot: (id: string, lotId: string) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}`,

      { method: "DELETE" },
    ),

  scheduleEvent: (id: string) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/schedule`,

      {
        method: "POST",
      },
    ),

  setCatalogue: (id: string, published: boolean) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/catalogue`,

      {
        method: "POST",

        json: { published },
      },
    ),

  closeEvent: (id: string, acknowledgeMissingProof?: boolean) =>
    request<SaleEventDetail>(`/sale-events/${encodeURIComponent(id)}/close`, {
      method: "POST",

      json: { ...(acknowledgeMissingProof && { acknowledgeMissingProof }) },
    }),

  /** Proof of sale of a sold lot (v3.7) */
  attachSaleProof: (id: string, lotId: string, fileId: string) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}/sale-proof`,

      { method: "PUT", json: { fileId } },
    ),

  /** Bid evaluation sheet of a held auction (v3.7) */
  attachBidEvaluation: (id: string, fileId: string) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/bid-evaluation`,

      { method: "PUT", json: { fileId } },
    ),

  valuations: (
    filters: {
      state?: ValuationState
      q?: string
      page?: number
      limit?: number
    } = {},
  ) =>
    request<Paginated<ValuationRow> & {
      counts: { total: number, missing: number, noReport: number }
    }>(`/valuations${toQuery(filters)}`),

  saveValuation: (caseId: string, input: ValuationInput) =>
    request<ValuationRow>(`/valuations/${encodeURIComponent(caseId)}`, {
      method: "PUT",

      json: input,
    }),

  recordLotResult: (id: string, lotId: string, input: LotResultInput) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}/result`,

      { method: "PUT", json: input },
    ),

  recordPayment: (id: string, lotId: string, input: PaymentInput) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}/payment`,

      { method: "PUT", json: input },
    ),

  verifyPayment: (id: string, lotId: string) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}/payment/verify`,

      { method: "POST" },
    ),

  recordHandover: (
    id: string,

    lotId: string,

    input: { handoverDate: string, handoverRef: string, notes?: string },
  ) =>
    request<SaleEventDetail>(
      `/sale-events/${encodeURIComponent(id)}/lots/${encodeURIComponent(lotId)}/handover`,

      { method: "POST", json: input },
    ),

  lotQueue: (view: LotQueueView, page = 1) =>
    request<Paginated<LotQueueRow>>(
      `/sale-events/lots/queue${toQuery({ view, page })}`,
    ),

  auctionRequests: (
    filters: {
      status?: string

      type?: AuctionRequestType

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<AuctionRequestRow>>(
      `/auction-requests${toQuery(filters)}`,
    ),

  raiseAuctionRequest: (input: {
    type: AuctionRequestType

    eventId: string

    lotId: string

    reason: string

    newReservePrice?: number
  }) =>
    request<AuctionRequestRow>("/auction-requests", {
      method: "POST",

      json: input,
    }),

  decideAuctionRequest: (
    id: string,

    decision: "approve" | "reject",

    note: string,
  ) =>
    request<AuctionRequestRow>(
      `/auction-requests/${encodeURIComponent(id)}/decide`,

      {
        method: "POST",

        json: { decision, note },
      },
    ),

  cancelAuctionRequest: (id: string) =>
    request<AuctionRequestRow>(
      `/auction-requests/${encodeURIComponent(id)}/cancel`,

      {
        method: "POST",
      },
    ),

  auctionDashboard: () =>
    request<AuctionDashboardData>("/auction-requests/dashboard"),

  auctionInbox: () => request<AuctionInbox>("/auction-requests/inbox"),

  scrapEligible: (filters: { q?: string, page?: number } = {}) =>
    request<Paginated<ScrapEligible>>(
      `/scrap-disposals/eligible${toQuery(filters)}`,
    ),

  scrapDisposals: (filters: { q?: string, page?: number } = {}) =>
    request<Paginated<ScrapDisposalRow>>(`/scrap-disposals${toQuery(filters)}`),

  recordScrapDisposal: (input: ScrapDisposalInput & { caseId: string }) =>
    request<ScrapDisposalRow>("/scrap-disposals", {
      method: "POST",

      json: input,
    }),

  updateScrapDisposal: (id: string, input: Partial<ScrapDisposalInput>) =>
    request<ScrapDisposalRow>(`/scrap-disposals/${encodeURIComponent(id)}`, {
      method: "PATCH",

      json: input,
    }),

  // Online reclaim requests from the citizen portal (FEATv3 §6.3)

  reclaimRequests: (
    filters: {
      status?: string

      caseId?: string

      q?: string

      page?: number

      limit?: number
    } = {},
  ) =>
    request<Paginated<ReclaimRequestRow> & { open: number }>(
      `/reclaim-requests${toQuery(filters)}`,
    ),

  reclaimRequest: (id: string) =>
    request<ReclaimRequestDetail>(
      `/reclaim-requests/${encodeURIComponent(id)}`,
    ),

  closeReclaimRequest: (id: string, reason: string) =>
    request<ReclaimRequestRow>(
      `/reclaim-requests/${encodeURIComponent(id)}/close`,

      { method: "POST", json: { reason } },
    ),

  // Export builder (FEATv3 §7.8)

  reports: () => request<ReportInfo[]>("/exports/reports"),

  previewReport: (req: ExportRequest) =>
    request<ReportPreview>("/exports/preview", { method: "POST", json: req }),

  downloadReport: (req: ExportRequest, format: ExportFormat) =>
    requestFile("/exports/download", `svams-${req.report}.${format}`, {
      method: "POST",

      json: { ...req, format },
    }),
}

/* ── Citizen portal (no session; never sends the staff token) ────────────── */

async function publicRequest<T>(
  path: string,

  init?: { method?: string, json?: unknown },
): Promise<T> {
  let res: Response

  try {
    res = await fetch(`${V1}/public${path}`, {
      method: init?.method ?? "GET",

      headers: { "Content-Type": "application/json" },

      credentials: "omit",

      ...(init?.json !== undefined && { body: JSON.stringify(init.json) }),
    })
  } catch {
    throw new ApiError(
      0,

      "NETWORK_ERROR",

      "Cannot reach the server. Check your connection and try again.",
    )
  }

  if (res.ok) return (await res.json()) as T

  const body = (await res.json().catch(() => ({}))) as ErrorBody

  throw new ApiError(
    res.status,

    body.code ?? "HTTP_ERROR",

    body.message ?? `Request failed (${res.status})`,

    body.details,
  )
}

export const publicApi = {
  meta: () => publicRequest<PublicMeta>("/meta"),

  vehicles: (
    filters: {
      q?: string

      type?: string

      source?: string

      stationId?: string

      colour?: string

      make?: string

      page?: number
    } = {},
  ) => publicRequest<PublicVehicleList>(`/vehicles${toQuery(filters)}`),

  vehicle: (publicRef: string) =>
    publicRequest<PublicVehicleDetail>(
      `/vehicles/${encodeURIComponent(publicRef)}`,
    ),

  photoUrl: (id: string) => `${V1}/public/photos/${encodeURIComponent(id)}`,

  auctions: () => publicRequest<{ data: PublicAuction[] }>("/auctions"),

  captcha: () => publicRequest<PublicCaptcha>("/captcha"),

  requestOtp: (input: {
    mobile: string

    purpose: "reclaim" | "track"

    captchaToken: string

    captchaAnswer: string
  }) => publicRequest<PublicOtp>("/otp", { method: "POST", json: input }),

  reclaim: (input: PublicReclaimInput) =>
    publicRequest<PublicReclaimResult>("/reclaim", {
      method: "POST",

      json: input,
    }),

  track: (input: {
    requestNumber: string

    mobile: string

    otpId: string

    otpCode: string
  }) =>
    publicRequest<PublicTrackResult>("/track", { method: "POST", json: input }),
}

/** Plain-language message for any thrown value */

export function errorMessage(
  err: unknown,

  fallback = "Something went wrong. Please try again.",
): string {
  if (err instanceof ApiError || err instanceof Error)
    return err.message || fallback

  return fallback
}
