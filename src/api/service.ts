/**
 * SVAMS — API Service Layer
 * Swappable mock/real implementation (R-019, R-020).
 * All component API calls go through this service; no direct fetch in components.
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
  Vehicle,
  VehicleFilters,
  Seizure,
  SeizureCreateInput,
  SeizureUpdateInput,
  Notice,
  NoticeCreateInput,
  NoticeServiceInput,
  OwnerResponseInput,
  AuctionLot,
  AuctionLotCreateInput,
  Bid,
  BidCreateInput,
  NoticeRule,
  AuditLog,
  Notification,
  PaginatedResponse,
  PaginationParams,
  LegacyRoleCode,
  VehicleConditionRecord,
  VehicleConditionCreateInput,
  CourtStay,
  CourtStayCreateInput,
  CourtStayFilters,
  AutoBidConfig,
  BidResult,
  EMDRefund,
  EMDRefundFilters,
  SaleConfirmation,
  SaleConfirmationFilters,
  WatchlistItem,
  SystemConfig,
  Department,
  PoliceStation,
  CollectionRecord,
  CollectionRecordCreateInput,
  CollectionRecordFilters,
  TGPAUVerification,
  TGPAUCreateInput,
  TGPAUVerificationResult,
  TGPAUClearanceStatus,
  NoticeSchedule,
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

import { mockStore } from "./mockStore"

import type { ActivityLogEntry, ActivityLogType } from "./mockStore"

export type { ActivityLogEntry, ActivityLogType }

const USE_MOCK = import.meta.env.VITE_ENABLE_MOCK_API !== "false"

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

type ServiceMethods = {
  getVehicles: (params?: VehicleFilters) => Promise<PaginatedResponse<Vehicle>>

  getVehicle: (id: string) => Promise<Vehicle | undefined>

  getSeizures: (
    params?: PaginationParams,
  ) => Promise<PaginatedResponse<Seizure>>

  getSeizure: (id: string) => Promise<Seizure | undefined>

  createSeizure: (data: SeizureCreateInput) => Promise<Seizure>

  updateSeizure: (id: string, data: SeizureUpdateInput) => Promise<Seizure>

  getNotices: (seizureId: string) => Promise<Notice[]>

  createNotice: (data: NoticeCreateInput) => Promise<Notice>

  updateNotice: (id: string, data: Partial<Notice>) => Promise<Notice>

  getLots: (params?: PaginationParams) => Promise<PaginatedResponse<AuctionLot>>

  getLot: (id: string) => Promise<AuctionLot | undefined>

  createLot: (data: AuctionLotCreateInput) => Promise<AuctionLot>

  updateLot: (id: string, data: Partial<AuctionLot>) => Promise<AuctionLot>

  getBids: (lotId: string) => Promise<Bid[]>

  placeBid: (data: BidCreateInput) => Promise<Bid>

  getNoticeRules: () => Promise<NoticeRule[]>

  updateNoticeRule: (
    id: string,

    data: Partial<NoticeRule>,
  ) => Promise<NoticeRule>

  getAuditLogs: (
    params?: PaginationParams,
  ) => Promise<PaginatedResponse<AuditLog>>

  addAuditLog: (data: Partial<AuditLog>) => Promise<AuditLog>

  getNotifications: (recipientRole?: LegacyRoleCode) => Promise<Notification[]>

  createNotification: (data: Partial<Notification>) => Promise<Notification>

  markNotificationRead: (id: string) => Promise<void>

  getPSDashboardStats: () => Promise<{
    totalSeized: number

    pendingNotices: number

    eligibleForAuction: number

    auctionedOrSold: number

    claimPeriodExpiring: number

    shoApprovalsPending: number

    courtStayActive: number

    totalValuation: number
  }>

  getActivityLog: (limit?: number) => Promise<ActivityLogEntry[]>

  addActivityLog: (
    entry: Omit<ActivityLogEntry, "id">,
  ) => Promise<ActivityLogEntry>
}

export class ApiService implements ServiceMethods {
  private useMock: boolean

  constructor(useMock = USE_MOCK) {
    this.useMock = useMock
  }

  async getVehicles(params?: VehicleFilters) {
    if (this.useMock) return mockStore.getVehicles(params)

    const qs = new URLSearchParams(params as Record<string, string>).toString()

    const res = await authFetch(`${V1}/vehicles?${qs}`)

    return res.json()
  }

  async getVehicle(id: string) {
    if (this.useMock) return mockStore.getVehicle(id)

    const res = await authFetch(`${V1}/vehicles/${id}`)

    return res.json()
  }

  async createVehicle(data: {
    registrationNumber: string

    chassisNumber: string

    engineNumber: string

    trNumber?: string

    vehicleType: string

    vehicleSubCategory?: string

    make: string

    model: string

    year: number

    color: string

    fuelType: string

    ownerName: string

    ownerAddress: string

    ownerPhone?: string

    rcNumber?: string

    rcExpiry?: string

    insuranceNumber?: string

    insuranceExpiry?: string

    fitnessNumber?: string

    fitnessExpiry?: string

    hypothecation?: string

    currentValue?: number
  }): Promise<Vehicle> {
    if (this.useMock) {
      return {
        id: `v-${Date.now()}`,

        ...data,

        images: [],

        vahanVerified: false,

        cctnsVerified: false,

        createdAt: new Date().toISOString(),

        updatedAt: new Date().toISOString(),
      } as Vehicle
    }

    const res = await authFetch(`${V1}/vehicles`, {
      method: "POST",

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create vehicle",
      )
    }

    return res.json()
  }

  async getSeizures(params?: PaginationParams) {
    if (this.useMock) return mockStore.getSeizures(params)

    const qs = new URLSearchParams(params as Record<string, string>).toString()

    const res = await authFetch(`${API_BASE}/seizures?${qs}`)

    return res.json()
  }

  async getSeizure(id: string) {
    if (this.useMock) return mockStore.getSeizure(id)

    const res = await authFetch(`${API_BASE}/seizures/${id}`)

    return res.json()
  }

  async createSeizure(data: SeizureCreateInput) {
    if (this.useMock) return mockStore.createSeizure(data as Partial<Seizure>)

    const res = await authFetch(`${API_BASE}/seizures`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async updateSeizure(id: string, data: SeizureUpdateInput) {
    if (this.useMock) return mockStore.updateSeizure(id, data)

    const res = await authFetch(`${API_BASE}/seizures/${id}`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getNotices(seizureId: string) {
    if (this.useMock) return mockStore.getNotices(seizureId)

    const res = await authFetch(`${API_BASE}/seizures/${seizureId}/notices`)

    return res.json()
  }

  async createNotice(data: NoticeCreateInput) {
    if (this.useMock) return mockStore.createNotice(data)

    const res = await authFetch(`${API_BASE}/notices`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async updateNotice(id: string, data: Partial<Notice>) {
    if (this.useMock) return mockStore.updateNotice(id, data)

    const res = await authFetch(`${API_BASE}/notices/${id}`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getLots(params?: PaginationParams) {
    if (this.useMock) return mockStore.getLots(params)

    const qs = new URLSearchParams(params as Record<string, string>).toString()

    const res = await authFetch(`${API_BASE}/lots?${qs}`)

    return res.json()
  }

  async getLot(id: string) {
    if (this.useMock) return mockStore.getLot(id)

    const res = await authFetch(`${API_BASE}/lots/${id}`)

    return res.json()
  }

  async createLot(data: AuctionLotCreateInput) {
    if (this.useMock) return mockStore.createLot(data)

    const res = await authFetch(`${API_BASE}/lots`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async updateLot(id: string, data: Partial<AuctionLot>) {
    if (this.useMock) return mockStore.updateLot(id, data)

    const res = await authFetch(`${API_BASE}/lots/${id}`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getBids(lotId: string) {
    if (this.useMock) return mockStore.getBids(lotId)

    const res = await authFetch(`${API_BASE}/lots/${lotId}/bids`)

    return res.json()
  }

  async placeBid(data: BidCreateInput) {
    if (this.useMock) return mockStore.placeBid(data)

    const res = await authFetch(`${API_BASE}/bids`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getNoticeRules() {
    if (this.useMock) return mockStore.getNoticeRules()

    const res = await authFetch(`${V1}/notice-rules`)

    return res.json()
  }

  async updateNoticeRule(id: string, data: Partial<NoticeRule>) {
    if (this.useMock) return mockStore.updateNoticeRule(id, data)

    const res = await authFetch(`${V1}/notice-rules/${id}`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getAuditLogs(params?: PaginationParams) {
    if (this.useMock) return mockStore.getAuditLogs(params)

    const qs = new URLSearchParams(params as Record<string, string>).toString()

    const res = await authFetch(`${API_BASE}/audit-logs?${qs}`)

    return res.json()
  }

  async addAuditLog(data: Partial<AuditLog>) {
    if (this.useMock) return mockStore.addAuditLog(data)

    const res = await authFetch(`${API_BASE}/audit-logs`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async getNotifications(recipientRole?: LegacyRoleCode) {
    if (this.useMock) return mockStore.getNotifications(recipientRole)

    const qs = recipientRole ? `?role=${recipientRole}` : ""

    const res = await authFetch(`${API_BASE}/notifications${qs}`)

    return res.json()
  }

  async createNotification(data: Partial<Notification>) {
    if (this.useMock) return mockStore.createNotification(data)

    const res = await authFetch(`${API_BASE}/notifications`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async markNotificationRead(id: string) {
    if (this.useMock) return mockStore.markNotificationRead(id)

    await authFetch(`${API_BASE}/notifications/${id}/read`, { method: "POST" })
  }

  async getPSDashboardStats() {
    if (this.useMock) return mockStore.getPSDashboardStats()

    const res = await authFetch(`${API_BASE}/ps/dashboard-stats`)

    return res.json()
  }

  async getActivityLog(limit?: number) {
    if (this.useMock) return mockStore.getActivityLog(limit)

    const qs = limit ? `?limit=${limit}` : ""

    const res = await authFetch(`${API_BASE}/activity-log${qs}`)

    return res.json()
  }

  async addActivityLog(entry: Omit<ActivityLogEntry, "id">) {
    if (this.useMock) return mockStore.addActivityLog(entry)

    const res = await authFetch(`${API_BASE}/activity-log`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(entry),
    })

    return res.json()
  }

  // ── Vehicle Condition ────────────────────────────────────────────────

  async getVehicleCondition(
    seizureId: string,
  ): Promise<VehicleConditionRecord | undefined> {
    if (this.useMock) return mockStore.getVehicleCondition(seizureId)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/seizures/${seizureId}/condition`)

    return res.json()
  }

  async createVehicleCondition(
    data: VehicleConditionCreateInput & { recordedBy: string },
  ): Promise<VehicleConditionRecord> {
    if (this.useMock) return mockStore.createVehicleCondition(data)

    // TODO: real backend

    const res = await authFetch(
      `${API_BASE}/seizures/${data.seizureId}/condition`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify(data),
      },
    )

    return res.json()
  }

  async updateVehicleCondition(
    conditionId: string,

    data: Partial<VehicleConditionRecord>,
  ): Promise<VehicleConditionRecord> {
    if (this.useMock) return mockStore.updateVehicleCondition(conditionId, data)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/conditions/${conditionId}`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  // ── Claim Period ─────────────────────────────────────────────────────

  async startClaimPeriod(seizureId: string): Promise<Seizure> {
    if (this.useMock) return mockStore.startClaimPeriod(seizureId)

    // TODO: real backend

    const res = await authFetch(
      `${API_BASE}/seizures/${seizureId}/claim-period/start`,

      { method: "POST" },
    )

    return res.json()
  }

  async waiveClaimPeriod(
    seizureId: string,

    reason: string,

    approvedBy: string,
  ): Promise<Seizure> {
    if (this.useMock)
      return mockStore.waiveClaimPeriod(seizureId, reason, approvedBy)

    // TODO: real backend

    const res = await authFetch(
      `${API_BASE}/seizures/${seizureId}/claim-period/waive`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ reason, approvedBy }),
      },
    )

    return res.json()
  }

  // ── Court Stays ──────────────────────────────────────────────────────

  async getCourtStays(
    filters?: CourtStayFilters,
  ): Promise<PaginatedResponse<CourtStay>> {
    if (this.useMock) return mockStore.getCourtStays(filters)

    // TODO: real backend

    const qs = new URLSearchParams(filters as Record<string, string>).toString()

    const res = await authFetch(`${API_BASE}/court-stays?${qs}`)

    return res.json()
  }

  async createCourtStay(
    data: CourtStayCreateInput & { recordedBy: string },
  ): Promise<CourtStay> {
    if (this.useMock) return mockStore.createCourtStay(data)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/court-stays`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async vacateCourtStay(
    stayId: string,

    vacateReason: string,

    vacatedBy: string,
  ): Promise<CourtStay> {
    if (this.useMock)
      return mockStore.vacateCourtStay(stayId, vacateReason, vacatedBy)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/court-stays/${stayId}/vacate`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ vacateReason, vacatedBy }),
    })

    return res.json()
  }

  async placeLotOnCourtHold(
    lotId: string,

    stayId: string,
  ): Promise<AuctionLot> {
    if (this.useMock) return mockStore.placeLotOnCourtHold(lotId, stayId)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/lots/${lotId}/court-hold`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ stayId }),
    })

    return res.json()
  }

  async releaseLotFromCourtHold(
    lotId: string,

    resolution: "confirm_winner" | "cancel_and_relist",
  ): Promise<AuctionLot> {
    if (this.useMock)
      return mockStore.releaseLotFromCourtHold(lotId, resolution)

    // TODO: real backend

    const res = await authFetch(
      `${API_BASE}/lots/${lotId}/court-hold/release`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ resolution }),
      },
    )

    return res.json()
  }

  // ── Atomic Bid ───────────────────────────────────────────────────────

  async placeBidAtomic(
    lotId: string,

    bidderId: string,

    amount: number,
  ): Promise<BidResult> {
    if (this.useMock) return mockStore.placeBidAtomic(lotId, bidderId, amount)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/bids/atomic`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ lotId, bidderId, amount }),
    })

    return res.json()
  }

  // ── Auto-Bid ──────────────────────────────────────────────────────────

  async getAutoBid(
    lotId: string,

    bidderId: string,
  ): Promise<AutoBidConfig | undefined> {
    if (this.useMock) return mockStore.getAutoBid(lotId, bidderId)

    // TODO: real backend

    const res = await authFetch(
      `${API_BASE}/lots/${lotId}/auto-bid/${bidderId}`,
    )

    return res.json()
  }

  async setAutoBid(
    lotId: string,

    bidderId: string,

    maxAmount: number,
  ): Promise<AutoBidConfig> {
    if (this.useMock) return mockStore.setAutoBid(lotId, bidderId, maxAmount)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/lots/${lotId}/auto-bid`, {
      method: "PUT",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ bidderId, maxAmount }),
    })

    return res.json()
  }

  async cancelAutoBid(lotId: string, bidderId: string): Promise<void> {
    if (this.useMock) return mockStore.cancelAutoBid(lotId, bidderId)

    // TODO: real backend

    await authFetch(`${API_BASE}/lots/${lotId}/auto-bid/${bidderId}`, {
      method: "DELETE",
    })
  }

  // ── EMD Refunds ───────────────────────────────────────────────────────

  async getEMDRefunds(
    filters?: EMDRefundFilters,
  ): Promise<PaginatedResponse<EMDRefund>> {
    if (this.useMock) return mockStore.getEMDRefunds(filters)

    const params: Record<string, string> = {}

    if (filters?.status) params["status"] = filters.status

    if (filters?.lotId) params["lotId"] = filters.lotId

    if (filters?.bidderId) params["bidderId"] = filters.bidderId

    if (filters?.search) params["search"] = filters.search

    const qs = new URLSearchParams(params).toString()

    const res = await authFetch(`${V1}/emd-refunds?${qs}`)

    return res.json()
  }

  async initiateRefund(
    refundId: string,

    initiatedBy: string,
  ): Promise<EMDRefund> {
    if (this.useMock) return mockStore.initiateRefund(refundId, initiatedBy)

    const res = await authFetch(`${V1}/emd-refunds/${refundId}/initiate`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ initiatedBy }),
    })

    return res.json()
  }

  async completeRefund(
    refundId: string,

    utrNumber: string,
  ): Promise<EMDRefund> {
    if (this.useMock) return mockStore.completeRefund(refundId, utrNumber)

    const res = await authFetch(`${V1}/emd-refunds/${refundId}/complete`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ utrNumber }),
    })

    return res.json()
  }

  async failRefund(
    refundId: string,

    failureReason: string,
  ): Promise<EMDRefund> {
    if (this.useMock) return mockStore.failRefund(refundId, failureReason)

    const res = await authFetch(`${V1}/emd-refunds/${refundId}/fail`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ failureReason }),
    })

    return res.json()
  }

  async forfeitEMD(
    refundId: string,

    forfeitReason: string,
  ): Promise<EMDRefund> {
    if (this.useMock) return mockStore.forfeitEMD(refundId, forfeitReason)

    const res = await authFetch(`${V1}/emd-refunds/${refundId}/forfeit`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ forfeitReason }),
    })

    return res.json()
  }

  // ── Sale Confirmations ────────────────────────────────────────────────

  async getSaleConfirmations(
    filters?: SaleConfirmationFilters,
  ): Promise<PaginatedResponse<SaleConfirmation>> {
    if (this.useMock) return mockStore.getSaleConfirmations(filters)

    const params: Record<string, string> = {}

    if (filters?.paymentStatus) params["paymentStatus"] = filters.paymentStatus

    if (filters?.lotId) params["lotId"] = filters.lotId

    const qs = new URLSearchParams(params).toString()

    const res = await authFetch(`${V1}/sale-confirmations?${qs}`)

    return res.json()
  }

  async markSalePaid(
    confirmationId: string,

    utrNumber: string,

    amount: number,
  ): Promise<SaleConfirmation> {
    if (this.useMock)
      return mockStore.markSalePaid(confirmationId, utrNumber, amount)

    const res = await authFetch(
      `${V1}/sale-confirmations/${confirmationId}/pay`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ utrNumber, amount }),
      },
    )

    return res.json()
  }

  async handleDefault(
    confirmationId: string,

    action: "offered_to_h2" | "relisted" | "cancelled",
  ): Promise<SaleConfirmation> {
    if (this.useMock) return mockStore.handleDefault(confirmationId, action)

    const res = await authFetch(
      `${V1}/sale-confirmations/${confirmationId}/default`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ action }),
      },
    )

    return res.json()
  }

  // ── Watchlist ─────────────────────────────────────────────────────────

  async getWatchlist(bidderId: string): Promise<WatchlistItem[]> {
    if (this.useMock) return mockStore.getWatchlist(bidderId)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/bidders/${bidderId}/watchlist`)

    return res.json()
  }

  async addToWatchlist(
    bidderId: string,

    lotId: string,
  ): Promise<WatchlistItem> {
    if (this.useMock) return mockStore.addToWatchlist(bidderId, lotId)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/bidders/${bidderId}/watchlist`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ lotId }),
    })

    return res.json()
  }

  async removeFromWatchlist(bidderId: string, lotId: string): Promise<void> {
    if (this.useMock) return mockStore.removeFromWatchlist(bidderId, lotId)

    // TODO: real backend

    await authFetch(`${API_BASE}/bidders/${bidderId}/watchlist/${lotId}`, {
      method: "DELETE",
    })
  }

  // ── System Config ─────────────────────────────────────────────────────

  async getSystemConfig(): Promise<SystemConfig> {
    if (this.useMock) return mockStore.getSystemConfig()

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/system/config`)

    return res.json()
  }

  async updateSystemConfig(data: Partial<SystemConfig>): Promise<SystemConfig> {
    if (this.useMock) return mockStore.updateSystemConfig(data)

    // TODO: real backend

    const res = await authFetch(`${API_BASE}/system/config`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  // ── Eligible Vehicles ─────────────────────────────────────────────────

  async getEligibleVehicles(): Promise<Seizure[]> {
    if (this.useMock) return mockStore.getEligibleVehicles()

    const res = await authFetch(`${API_BASE}/seizures/eligible`)

    return res.json()
  }

  // ── Departments & Police Stations ─────────────────────────────────────

  async getDepartments(): Promise<Department[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/departments`)

    if (!res.ok) return []

    return res.json()
  }

  async getPoliceStations(): Promise<PoliceStation[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/police-stations`)

    if (!res.ok) return []

    return res.json()
  }

  // ── Collection Records ────────────────────────────────────────────────

  async getCollectionRecords(
    filters?: CollectionRecordFilters,
  ): Promise<PaginatedResponse<CollectionRecord>> {
    if (this.useMock) {
      return { data: [], total: 0, page: 1, limit: 25, totalPages: 0 }
    }

    const qs = new URLSearchParams(filters as Record<string, string>).toString()

    const res = await authFetch(`${V1}/collection-records?${qs}`)

    return res.json()
  }

  async getCollectionRecord(id: string): Promise<CollectionRecord | undefined> {
    if (this.useMock) return undefined

    const res = await authFetch(`${V1}/collection-records/${id}`)

    if (!res.ok) return undefined

    return res.json()
  }

  async createCollectionRecord(
    data: CollectionRecordCreateInput,
  ): Promise<CollectionRecord> {
    if (this.useMock) {
      throw new Error("Collection records require the real backend (Phase 02+)")
    }

    const res = await authFetch(`${V1}/collection-records`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error((err as { message?: string }).message ?? "Create failed")
    }

    return res.json()
  }

  async updateCollectionRecordStatus(
    id: string,

    status: CollectionRecord["status"],

    opts?: { rejectionReason?: string, shoApprovedByName?: string },
  ): Promise<CollectionRecord> {
    if (this.useMock) {
      throw new Error("Collection records require the real backend (Phase 02+)")
    }

    const res = await authFetch(`${V1}/collection-records/${id}/status`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ status, ...opts }),
    })

    return res.json()
  }

  async checkVehicleDuplicate(params: {
    registrationNumber?: string

    chassisNumber?: string

    engineNumber?: string

    excludeId?: string
  }): Promise<{
    duplicates: Pick<Vehicle, "id" | "registrationNumber" | "chassisNumber" | "engineNumber" | "make" | "model">[]
  }> {
    if (this.useMock) return { duplicates: [] }

    const res = await authFetch(`${V1}/vehicles/check-duplicate`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(params),
    })

    return res.json()
  }

  // ── TGPAU Verifications ───────────────────────────────────────────────────

  async getTGPAUVerifications(
    collectionRecordId: string,
  ): Promise<TGPAUVerification[]> {
    if (this.useMock) return []

    const res = await authFetch(
      `${V1}/tgpau-verifications/collection-record/${collectionRecordId}`,
    )

    if (!res.ok) return []

    return res.json()
  }

  async createTGPAUVerification(
    data: TGPAUCreateInput,
  ): Promise<TGPAUVerification> {
    if (this.useMock)
      throw new Error("TGPAU verifications require real backend")

    const res = await authFetch(`${V1}/tgpau-verifications`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error((err as { message?: string }).message ?? "Create failed")
    }

    return res.json()
  }

  async updateTGPAUResult(
    id: string,

    verificationResult: TGPAUVerificationResult,

    resultNotes?: string,
  ): Promise<TGPAUVerification> {
    if (this.useMock)
      throw new Error("TGPAU verifications require real backend")

    const res = await authFetch(`${V1}/tgpau-verifications/${id}/result`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ verificationResult, resultNotes }),
    })

    return res.json()
  }

  async updateTGPAUClearance(
    id: string,

    clearanceStatus: Exclude<TGPAUClearanceStatus, "pending">,

    clearanceApprovedByName: string,

    clearanceNotes?: string,
  ): Promise<TGPAUVerification> {
    if (this.useMock)
      throw new Error("TGPAU verifications require real backend")

    const res = await authFetch(`${V1}/tgpau-verifications/${id}/clearance`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({
        clearanceStatus,

        clearanceApprovedByName,

        clearanceNotes,
      }),
    })

    return res.json()
  }

  // ── Notices (Phase 03) ─────────────────────────────────────────────────────

  async getNoticesForRecord(collectionRecordId: string): Promise<Notice[]> {
    if (this.useMock) return []

    const res = await authFetch(
      `${V1}/notices?collectionRecordId=${collectionRecordId}`,
    )

    if (!res.ok) return []

    return res.json()
  }

  async createNoticeForRecord(data: {
    collectionRecordId: string

    noticeSequence: number

    deliveryMethod: string

    issueDate: string

    dueDate: string
  }): Promise<Notice> {
    if (this.useMock) throw new Error("Notices require real backend")

    const res = await authFetch(`${V1}/notices`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error((err as { message?: string }).message ?? "Create failed")
    }

    return res.json()
  }

  async confirmNoticeService(
    id: string,

    data: NoticeServiceInput,
  ): Promise<Notice> {
    if (this.useMock) throw new Error("Notices require real backend")

    const res = await authFetch(`${V1}/notices/${id}/service`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async recordOwnerResponse(
    id: string,

    data: OwnerResponseInput,
  ): Promise<Notice> {
    if (this.useMock) throw new Error("Notices require real backend")

    const res = await authFetch(`${V1}/notices/${id}/response`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    return res.json()
  }

  async calculateNoticeSchedule(
    vehicleType: string,

    crimeType: string,

    issueDateNotice1: string,
  ): Promise<NoticeSchedule> {
    if (this.useMock) {
      const base = new Date(issueDateNotice1)

      const n2 = new Date(base.getTime() + 7 * 86400000)

      const n3 = new Date(base.getTime() + 14 * 86400000)

      return {
        noticesRequired: 3,

        intervalDays: [7, 7],

        schedule: [
          {
            sequence: 1,

            issueDate: base.toISOString(),

            dueDate: new Date(base.getTime() + 7 * 86400000).toISOString(),
          },

          {
            sequence: 2,

            issueDate: n2.toISOString(),

            dueDate: new Date(n2.getTime() + 7 * 86400000).toISOString(),
          },

          {
            sequence: 3,

            issueDate: n3.toISOString(),

            dueDate: new Date(n3.getTime() + 7 * 86400000).toISOString(),
          },
        ],

        source: "fallback_defaults",
      }
    }

    const res = await authFetch(`${V1}/notice-rules/calculate-schedule`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ vehicleType, crimeType, issueDateNotice1 }),
    })

    return res.json()
  }

  async checkEligibility(collectionRecordId: string): Promise<{
    eligible: boolean

    checks: {
      shoApproved: boolean

      tgpauCleared: boolean

      noticeCount: number

      noticesComplete: boolean

      ownerResponseBlocking: boolean
    }

    currentStatus: string
  }> {
    if (this.useMock) {
      return {
        eligible: false,

        checks: {
          shoApproved: false,

          tgpauCleared: false,

          noticeCount: 0,

          noticesComplete: false,

          ownerResponseBlocking: false,
        },

        currentStatus: "draft",
      }
    }

    const res = await authFetch(`${V1}/eligibility/${collectionRecordId}`)

    return res.json()
  }

  // ── Phase 04: Unclaimed Classifications ─────────────────────────────────────

  async getUnclaimedClassifications(params?: {
    status?: import("./types").UnclaimedClassificationStatus

    collectionRecordId?: string
  }): Promise<import("./types").UnclaimedClassification[]> {
    if (this.useMock) return []

    const qs = new URLSearchParams()

    if (params?.status) qs.set("status", params.status)

    if (params?.collectionRecordId)
      qs.set("collectionRecordId", params.collectionRecordId)

    const res = await authFetch(`${V1}/unclaimed-classifications?${qs}`)

    return res.json()
  }

  async createUnclaimedClassification(
    data: import("./types").UnclaimedClassificationCreateInput,
  ): Promise<import("./types").UnclaimedClassification> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/unclaimed-classifications`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ??
          "Failed to classify as unclaimed",
      )
    }

    return res.json()
  }

  async revokeUnclaimedClassification(
    id: string,

    revocationReason: string,
  ): Promise<import("./types").UnclaimedClassification> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(
      `${V1}/unclaimed-classifications/${id}/revoke`,

      {
        method: "PATCH",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ revocationReason }),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ??
          "Failed to revoke classification",
      )
    }

    return res.json()
  }

  // ── Phase 04: Proclamation Batches ──────────────────────────────────────────

  async getProclamationBatches(): Promise<import("./types").ProclamationBatch[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/proclamation-batches`)

    return res.json()
  }

  async getProclamationBatch(
    id: string,
  ): Promise<import("./types").ProclamationBatch> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/proclamation-batches/${id}`)

    return res.json()
  }

  async createProclamationBatch(): Promise<import("./types").ProclamationBatch> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/proclamation-batches`, {
      method: "POST",
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create batch",
      )
    }

    return res.json()
  }

  async addVehicleToBatch(
    batchId: string,

    collectionRecordId: string,
  ): Promise<import("./types").ProclamationBatchVehicle> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(
      `${V1}/proclamation-batches/${batchId}/vehicles`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ collectionRecordId }),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to add vehicle",
      )
    }

    return res.json()
  }

  async removeVehicleFromBatch(
    batchId: string,

    collectionRecordId: string,
  ): Promise<void> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    await authFetch(
      `${V1}/proclamation-batches/${batchId}/vehicles/${collectionRecordId}`,

      {
        method: "DELETE",
      },
    )
  }

  async updateProclamationStatus(
    batchId: string,

    data: import("./types").ProclamationStatusUpdateInput,
  ): Promise<import("./types").ProclamationBatch> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(
      `${V1}/proclamation-batches/${batchId}/status`,

      {
        method: "PATCH",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify(data),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ??
          "Failed to update batch status",
      )
    }

    return res.json()
  }

  // ── Phase 05: Ownership Claims ───────────────────────────────────────────────

  async getOwnershipClaims(params?: {
    status?: import("./types").ClaimStatus

    collectionRecordId?: string
  }): Promise<import("./types").OwnershipClaim[]> {
    if (this.useMock) return []

    const qs = new URLSearchParams()

    if (params?.status) qs.set("status", params.status)

    if (params?.collectionRecordId)
      qs.set("collectionRecordId", params.collectionRecordId)

    const res = await authFetch(`${V1}/ownership-claims?${qs}`)

    return res.json()
  }

  async getOwnershipClaim(
    id: string,
  ): Promise<import("./types").OwnershipClaim> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/ownership-claims/${id}`)

    return res.json()
  }

  async fileOwnershipClaim(
    data: import("./types").ClaimCreateInput,
  ): Promise<import("./types").OwnershipClaim> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/ownership-claims`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to file claim",
      )
    }

    return res.json()
  }

  private async claimPatch(
    id: string,

    endpoint: string,

    body?: object,
  ): Promise<import("./types").OwnershipClaim> {
    if (this.useMock) throw new Error("Mock mode — use real API")

    const res = await authFetch(`${V1}/ownership-claims/${id}/${endpoint}`, {
      method: "PATCH",

      headers: body ? { "Content-Type": "application/json" } : {},

      body: body ? JSON.stringify(body) : undefined,
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? `Failed: ${endpoint}`,
      )
    }

    return res.json()
  }

  async psVerifyClaim(id: string, data: import("./types").PSVerifyInput) {
    return this.claimPatch(id, "ps-verify", data)
  }

  async forwardToCommittee(id: string) {
    return this.claimPatch(id, "forward-committee")
  }

  async recordCommitteeDecision(
    id: string,

    data: import("./types").CommitteeDecisionInput,
  ) {
    return this.claimPatch(id, "committee-decision", data)
  }

  async forwardToDCP(id: string) {
    return this.claimPatch(id, "forward-dcp")
  }

  async recordDCPDecision(
    id: string,

    data: import("./types").DCPDecisionInput,
  ) {
    return this.claimPatch(id, "dcp-decision", data)
  }

  async authorizeReturn(id: string) {
    return this.claimPatch(id, "authorize-return")
  }

  async recordHandover(id: string, data: import("./types").HandoverInput) {
    return this.claimPatch(id, "handover", data)
  }

  // ── RTO (Phase 06) ──────────────────────────────────────────────────────────

  async getRTOForwardingBatches(): Promise<import("./types").RTOForwardingBatch[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/rto/forwarding-batches`)

    return res.json()
  }

  async getRTOForwardingBatch(
    id: string,
  ): Promise<import("./types").RTOForwardingBatch> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/rto/forwarding-batches/${id}`)

    return res.json()
  }

  async createRTOForwardingBatch(
    data: import("./types").RTOForwardingBatchCreateInput,
  ): Promise<import("./types").RTOForwardingBatch> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/rto/forwarding-batches`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create batch",
      )
    }

    return res.json()
  }

  async addVehicleToRTOBatch(
    batchId: string,

    collectionRecordId: string,
  ): Promise<import("./types").RTOForwardingBatchVehicle> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(
      `${V1}/rto/forwarding-batches/${batchId}/vehicles`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ collectionRecordId }),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to add vehicle",
      )
    }

    return res.json()
  }

  async getRTOInspections(filters?: {
    collectionRecordId?: string

    forwardingBatchId?: string
  }): Promise<import("./types").RTOInspection[]> {
    if (this.useMock) return []

    const params = new URLSearchParams()

    if (filters?.collectionRecordId)
      params.set("collectionRecordId", filters.collectionRecordId)

    if (filters?.forwardingBatchId)
      params.set("forwardingBatchId", filters.forwardingBatchId)

    const qs = params.toString()

    const res = await authFetch(`${V1}/rto/inspections${qs ? `?${qs}` : ""}`)

    return res.json()
  }

  async createRTOInspection(
    data: import("./types").RTOInspectionCreateInput,
  ): Promise<import("./types").RTOInspection> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/rto/inspections`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to record inspection",
      )
    }

    return res.json()
  }

  async issueRTOCertificate(
    inspectionId: string,

    data: import("./types").RTOCertificateInput,
  ): Promise<import("./types").RTOInspection> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(
      `${V1}/rto/inspections/${inspectionId}/certificate`,

      {
        method: "PATCH",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify(data),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to issue certificate",
      )
    }

    return res.json()
  }

  async getRTOAuctionEligibility(
    collectionRecordId: string,
  ): Promise<import("./types").RTOAuctionEligibility> {
    if (this.useMock)
      return { canProceed: true, reason: null, classification: "roadworthy" }

    const res = await authFetch(
      `${V1}/rto/inspection-status/${collectionRecordId}`,
    )

    return res.json()
  }

  // ── Auction Proposals (Phase 07) ────────────────────────────────────────────

  async getAuctionProposals(): Promise<import("./types").AuctionProposal[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/auction-proposals`)

    return res.json()
  }

  async getAuctionProposal(
    id: string,
  ): Promise<import("./types").AuctionProposal> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-proposals/${id}`)

    return res.json()
  }

  async createAuctionProposal(
    data: import("./types").AuctionProposalCreateInput,
  ): Promise<import("./types").AuctionProposal> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-proposals`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create proposal",
      )
    }

    return res.json()
  }

  async addVehicleToProposal(
    proposalId: string,

    collectionRecordId: string,

    reservePrice: number,
  ): Promise<import("./types").AuctionProposalVehicle> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(
      `${V1}/auction-proposals/${proposalId}/vehicles`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({ collectionRecordId, reservePrice }),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to add vehicle",
      )
    }

    return res.json()
  }

  async removeVehicleFromProposal(
    proposalId: string,

    collectionRecordId: string,
  ): Promise<void> {
    if (this.useMock) return

    await authFetch(
      `${V1}/auction-proposals/${proposalId}/vehicles/${collectionRecordId}`,

      {
        method: "DELETE",
      },
    )
  }

  async updateAuctionProposalStatus(
    proposalId: string,

    data: import("./types").AuctionProposalStatusUpdateInput,
  ): Promise<import("./types").AuctionProposal> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(
      `${V1}/auction-proposals/${proposalId}/status`,

      {
        method: "PATCH",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify(data),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ??
          "Failed to update proposal status",
      )
    }

    return res.json()
  }

  // ── Auction Events (Phase 07) ───────────────────────────────────────────────

  async getAuctionEvents(): Promise<import("./types").AuctionEvent[]> {
    if (this.useMock) return []

    const res = await authFetch(`${V1}/auction-events`)

    return res.json()
  }

  async getAuctionEvent(id: string): Promise<import("./types").AuctionEvent> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-events/${id}`)

    return res.json()
  }

  async createAuctionEvent(
    data: import("./types").AuctionEventCreateInput,
  ): Promise<import("./types").AuctionEvent> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-events`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create event",
      )
    }

    return res.json()
  }

  async updateAuctionEventStatus(
    eventId: string,

    status: import("./types").AuctionEventStatus,
  ): Promise<import("./types").AuctionEvent> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-events/${eventId}/status`, {
      method: "PATCH",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify({ status }),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ??
          "Failed to update event status",
      )
    }

    return res.json()
  }

  async createAuctionLot(
    eventId: string,

    data: import("./types").AuctionLotCreateInput2,
  ): Promise<import("./types").AuctionLotRecord> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(`${V1}/auction-events/${eventId}/lots`, {
      method: "POST",

      headers: { "Content-Type": "application/json" },

      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to create lot",
      )
    }

    return res.json()
  }

  async recordLotResult(
    eventId: string,

    lotId: string,

    data: import("./types").AuctionLotResultInput,
  ): Promise<unknown> {
    if (this.useMock) throw new Error("Not implemented in mock")

    const res = await authFetch(
      `${V1}/auction-events/${eventId}/lots/${lotId}/result`,

      {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify(data),
      },
    )

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))

      throw new Error(
        (err as { message?: string }).message ?? "Failed to record lot result",
      )
    }

    return res.json()
  }
}

// ---------------------------------------------------------------------------

// v3 staff API — always talks to the real server (no mock), FEATv3 D7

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
    }>(
      "/vehicles/board",
    ),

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

  submitProposal: (id: string) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/submit`,

      {
        method: "POST",
      },
    ),

  reopenProposal: (id: string) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/reopen`,

      {
        method: "POST",
      },
    ),

  recordProposalOrder: (id: string, approvalOrderId: string) =>
    request<ProposalDetail>(
      `/disposal-proposals/${encodeURIComponent(id)}/cp-order`,

      {
        method: "POST",

        json: { approvalOrderId },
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

  closeEvent: (id: string) =>
    request<SaleEventDetail>(`/sale-events/${encodeURIComponent(id)}/close`, {
      method: "POST",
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

export const apiService = new ApiService()
