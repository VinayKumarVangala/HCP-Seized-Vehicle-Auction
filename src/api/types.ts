/**
 * SVAMS — TypeScript Interfaces
 * Single source of truth for all API/domain types.
 * Rule R-002: No `any` type; use these interfaces.
 */

/** v3 staff roles (docs/FEATv3.md §2). Citizens use the public portal without an account. */

export type RoleCode = "SuperAdmin" | "SHO" | "PoliceAdmin" | "RTOInspector" | "AuctionIncharge" | "AuctionAdmin"

export const ROLE_CODES: readonly RoleCode[] = [
  "SuperAdmin",

  "SHO",

  "PoliceAdmin",

  "RTOInspector",

  "AuctionIncharge",

  "AuctionAdmin",
]

/** v2 roles, still used by the mock store and legacy screens until v3.7 */

export type LegacyRoleCode = "PS" | "SHO" | "Legal" | "AuctionCell" | "Finance" | "Admin" | "Bidder" | "CommitteeMember" | "DCP" | "RTOInspector"

export type StationWing = "LawAndOrder" | "Traffic"

export type SourceDepartment = "Traffic" | "LawAndOrder" | "Abandoned"

export interface Department {
  id: string

  name: string

  code: string

  isActive: boolean

  createdAt: string

  updatedAt: string
}

export interface PoliceStation {
  id: string

  name: string

  code: string

  district: string

  zone?: string

  address: string

  phone?: string

  isActive: boolean

  createdAt: string

  updatedAt: string
}

export type UserStatus = "active" | "inactive" | "suspended"

/** Signed-in staff profile as returned by GET /auth/me */

export interface User {
  id: string

  employeeId: string

  name: string

  role: RoleCode

  email: string

  phone: string

  status: UserStatus

  policeStationId: string | null

  policeStationName: string | null

  stationWing: StationWing | null

  /** Zone scope for Police Admin / Auction Incharge; empty = city-wide */

  zoneIds: string[]

  stationZoneId: string | null

  stationZoneName: string | null

  mustChangePassword: boolean

  lockedUntil: string | null

  lastLoginAt: string | null

  createdAt: string

  updatedAt: string
}

/** v2 user shape used by the mock store */

export interface LegacyUser {
  id: string

  employeeId: string

  name: string

  role: LegacyRoleCode

  policeStation?: string

  email: string

  phone: string

  status: UserStatus

  createdAt: string

  updatedAt: string
}

export interface AuthSession {
  token: string

  user: User

  expiresAt: string
}

/** Row in the Users and Access register */

export interface ManagedUser {
  id: string

  employeeId: string

  name: string

  role: RoleCode

  email: string

  phone: string

  status: UserStatus

  policeStationId: string | null

  policeStationName: string | null

  zoneIds: string[]

  lockedUntil: string | null

  lastLoginAt: string | null

  mustChangePassword: boolean

  createdAt: string
}

export interface UserInput {
  employeeId?: string

  name?: string

  role?: RoleCode

  email?: string

  phone?: string

  policeStationId?: string | null

  zoneIds?: string[]

  status?: UserStatus
}

export interface UserFilters {
  role?: RoleCode

  status?: UserStatus

  q?: string

  page?: number

  limit?: number
}

export interface OrgDivision {
  id: string

  code: string

  name: string

  isActive: boolean

  stationCounts: { lawAndOrder: number, traffic: number }
}

export interface OrgZone {
  id: string

  code: string

  name: string

  isActive: boolean

  divisions: OrgDivision[]
}

export interface OrgRange {
  id: string

  code: string

  name: string

  headedBy: string | null

  zones: OrgZone[]
}

/** Police station master row (v3) */

export interface StationRecord {
  id: string

  stationCode: string

  name: string

  sourceName: string | null

  wing: StationWing

  divisionId: string | null

  divisionName: string | null

  zoneId: string | null

  zoneName: string | null

  district: string

  address: string | null

  phone: string | null

  isActive: boolean

  updatedAt: string
}

export interface StationInput {
  stationCode?: string

  name?: string

  wing?: StationWing

  divisionId?: string

  address?: string

  phone?: string

  isActive?: boolean
}

export interface StationFilters {
  zoneId?: string

  divisionId?: string

  wing?: StationWing

  q?: string

  includeInactive?: boolean
}

export interface SystemSetting {
  key: string

  value: string

  description: string | null

  updatedAt: string
}

/** Activity log entry (server `activity_logs`, FEATv3 §7.9) */

export interface ActivityRecord {
  id: string

  actorId: string | null

  actorName: string

  actorRole: string

  action: string

  summary: string

  entityType: string | null

  entityId: string | null

  entityRef: string | null

  beforeValue: unknown

  afterValue: unknown

  importJobId: string | null

  approvalOrderId: string | null

  ipAddress: string | null

  createdAt: string
}

export interface ActivityFilters {
  actorId?: string

  action?: string

  entityType?: string

  entityId?: string

  importJobId?: string

  /** ISO timestamps */

  from?: string

  to?: string

  page?: number

  limit?: number
}

/* ── v3.2 bulk imports (FEATv3 §7.3) ─────────────────────────────── */

export interface ImportColumn {
  key: string

  label: string

  required: boolean

  example: string

  help: string

  maxLength: number

  options?: string[]
}

export interface ImportTypeInfo {
  type: string

  label: string

  description: string

  entityType: string

  columns: ImportColumn[]
}

export type ImportRowStatus = "ready" | "warning" | "error" | "applying" | "applied" | "rolled_back"

export type ImportJobStatus = "previewed" | "partially_applied" | "applied" | "rolled_back" | "cancelled"

export interface ImportMessage {
  field: string | null

  level: "error" | "warning"

  message: string
}

export interface ImportRow {
  rowNo: number

  data: Record<string, string>

  status: ImportRowStatus

  messages: ImportMessage[]

  entityId: string | null

  entityRef: string | null

  appliedAt: string | null
}

export interface ImportJobSummary {
  id: string

  type: string

  typeLabel: string

  fileName: string

  status: ImportJobStatus

  totalRows: number

  appliedRows: number

  createdBy: string

  createdByName: string

  createdByRole: string

  createdAt: string

  firstAppliedAt: string | null

  rolledBackAt: string | null
}

export interface ImportRowCounts {
  ready: number

  warning: number

  error: number

  applied: number

  rolled_back: number
}

export interface ImportJob
  extends ImportJobSummary {

  /** Rows a rollback had to keep, with the reason */
  entityType: string | null

  columns: ImportColumn[]

  counts: ImportRowCounts

  rollbackUntil: string | null

  canRollback: boolean

  rows: ImportRow[]

  kept?: { rowNo: number, entityRef: string, reason: string }[]
}

export interface ImportCredential {
  rowNo: number

  entityRef: string

  name: string

  secret: string
}

export interface ImportApplyResult {
  job: ImportJob

  applied: number

  failed: number

  credentials: ImportCredential[]
}

/* ── v3.2 files and approval orders (FEATv3 §7.4–7.5) ──────────────── */

export interface StoredFileInfo {
  id: string

  fileName: string

  mimeType: string

  size: number
}

export type ApprovalOrderType = "dcp_approval" | "proclamation" | "committee_proceeding" | "sale_confirmation" | "court_order" | "other"

export type ApprovalOutcome = "approved" | "partially_approved" | "rejected" | "noted"

export type ApprovalLinkedType = "vehicle" | "proclamation_batch" | "rto_batch" | "disposal_proposal" | "auction_event" | "auction_lot" | "ownership_claim" | "import_job" | "other"

export interface ApprovalOrder {
  id: string

  orderType: ApprovalOrderType

  referenceNo: string

  orderDate: string

  authority: string

  outcome: ApprovalOutcome

  remarks: string | null

  linkedType: ApprovalLinkedType | null

  linkedId: string | null

  side: "police" | "auction"

  recordedBy: string

  recordedByName: string

  recordedByRole: string

  createdAt: string

  updatedAt: string

  file: StoredFileInfo
}

export interface ApprovalOrderInput {
  orderType: ApprovalOrderType

  referenceNo: string

  orderDate: string

  authority: string

  outcome: ApprovalOutcome

  remarks?: string

  fileId: string

  linkedType?: ApprovalLinkedType | null

  linkedId?: string | null
}

export interface ApprovalOrderFilters {
  q?: string

  orderType?: ApprovalOrderType

  outcome?: ApprovalOutcome

  linkedType?: ApprovalLinkedType

  linkedId?: string

  from?: string

  to?: string

  page?: number

  limit?: number
}

/* ── v3.2 export builder (FEATv3 §7.8) ─────────────────────────────── */

export type ExportFormat = "csv" | "xlsx" | "pdf"

export interface ReportColumnInfo {
  key: string

  label: string

  width?: number
}

export interface ReportFilterInfo {
  key: string

  label: string

  type: "select" | "date"

  options?: { value: string, label: string }[]
}

export interface ReportInfo {
  key: string

  label: string

  description: string

  columns: ReportColumnInfo[]

  filters: ReportFilterInfo[]

  maxRows: number
}

export interface ExportRequest {
  report: string

  columns: string[]

  filters: Record<string, string>
}

export interface ReportPreview {
  columns: ReportColumnInfo[]

  rows: Record<string, string | number | null>[]

  total: number

  maxRows: number
}

export interface LoginCredentials {
  employeeId: string

  password: string
}

export type VehicleType = "2W" | "3W" | "LMV" | "LGV" | "MMV" | "HMV" | "Farm" | "Construction" | "Special"

export type SeizureStatus = "draft" | "submitted" | "pending_approval" | "approved" | "rejected" | "legal_review" | "legally_cleared" | "court_stay" | "eligible" | "auctioned" | "sold"

export type NoticeType = "registered_post" | "speed_post" | "newspaper"

export type NoticeDeliveryMethod = "registered_post" | "speed_post" | "newspaper" | "hand_delivery"

export type NoticeServiceStatus = "pending" | "sent" | "service_confirmed" | "service_failed" | "returned_undelivered"

export type NoticeStatus = "pending" | "sent" | "delivered" | "returned" | "failed"

export type OwnerResponseStatus = "no_response" | "owner_responded" | "claim_filed" | "dispute_raised"

export type TGPAUVerificationResult = "clear" | "record_found" | "inconclusive" | "further_required"

export type TGPAUClearanceStatus = "pending" | "cleared" | "blocked" | "escalated"

export interface TGPAUVerification {
  id: string

  collectionRecordId: string

  searchedRegistrationNumber?: string

  searchedChassisNumber?: string

  searchedEngineNumber?: string

  searchedOwnerName?: string

  verificationResult?: TGPAUVerificationResult

  resultNotes?: string

  verifiedBy: string

  verifiedByName: string

  verificationDate: string

  clearanceStatus: TGPAUClearanceStatus

  clearanceApprovedBy?: string

  clearanceApprovedByName?: string

  clearanceDate?: string

  clearanceNotes?: string

  createdAt: string

  updatedAt: string
}

export interface TGPAUCreateInput {
  collectionRecordId: string

  searchedRegistrationNumber?: string

  searchedChassisNumber?: string

  searchedEngineNumber?: string

  searchedOwnerName?: string

  verifiedByName: string

  verificationDate: string
}

export interface NoticeScheduleEntry {
  sequence: number

  issueDate: string

  dueDate: string
}

export interface NoticeSchedule {
  noticesRequired: number

  intervalDays: number[]

  schedule: NoticeScheduleEntry[]

  source: "notice_rules" | "fallback_defaults"
}

export type LotStatus = "draft" | "published" | "live" | "paused" | "closed" | "sold" | "cancelled"

export type BidStatus = "active" | "winning" | "outbid" | "rejected"

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded"

export interface PaginationParams {
  page?: number

  limit?: number

  search?: string

  sortBy?: string

  sortOrder?: "asc" | "desc"
}

export interface PaginatedResponse<T> {
  data: T[]

  total: number

  page: number

  limit: number

  totalPages: number
}

export interface ApiError {
  code: string

  message: string

  statusCode: number

  details?: Record<string, string[]>
}

/* ------------------------------------------------------------------ */

/* Vehicle                                                            */

/* ------------------------------------------------------------------ */

export interface Vehicle {
  id: string

  registrationNumber: string

  chassisNumber: string

  engineNumber: string

  trNumber?: string

  vehicleType: VehicleType

  vehicleSubCategory?: string

  make: string

  model: string

  year: number

  color: string

  fuelType: string

  ownerName: string

  ownerAddress: string

  ownerPhone?: string

  rcNumber: string

  rcExpiry: string

  insuranceNumber: string

  insuranceExpiry: string

  fitnessNumber?: string

  fitnessExpiry?: string

  hypothecation?: string

  currentValue: number

  images: string[]

  vahanVerified: boolean

  cctnsVerified: boolean

  vahanData?: Record<string, unknown>

  cctnsData?: Record<string, unknown>

  createdAt: string

  updatedAt: string
}

export interface VehicleFilters extends PaginationParams {
  vehicleType?: VehicleType

  status?: SeizureStatus

  policeStation?: string

  registrationNumber?: string

  chassisNumber?: string

  engineNumber?: string

  trNumber?: string
}

/* ------------------------------------------------------------------ */

/* Seizure                                                            */

/* ------------------------------------------------------------------ */

export interface Seizure {
  id: string

  seizureNumber: string

  vehicleId: string

  vehicle?: Vehicle

  policeStation: string

  policeStationId?: string

  sourceDepartment?: SourceDepartment

  storageLocation?: string

  seizedBy: string

  seizedByName: string

  seizureDate: string

  seizureLocation: string

  seizureReason: string

  firNumber: string

  firDate: string

  courtCaseNumber?: string

  courtStay: boolean

  courtStayDetails?: string

  status: SeizureStatus

  documents: Document[]

  valuation?: Valuation

  notices: Notice[]

  complianceNoticeCount: number

  approvedBy?: string

  approvedByName?: string

  approvedAt?: string

  rejectionReason?: string

  legalClearedBy?: string

  legalClearedAt?: string

  eligibleForAuction: boolean

  claimPeriodEndDate?: string

  createdAt: string

  updatedAt: string
}

export interface SeizureCreateInput {
  vehicleId: string

  policeStation: string

  policeStationId?: string

  sourceDepartment?: SourceDepartment

  storageLocation?: string

  seizureDate: string

  seizureLocation: string

  seizureReason: string

  firNumber: string

  firDate: string

  courtCaseNumber?: string

  documents?: DocumentCreateInput[]

  valuation?: ValuationCreateInput
}

/* ------------------------------------------------------------------ */

/* Collection Record (domain model for Seizure — Phase 02+)           */

/* ------------------------------------------------------------------ */

export type CollectionStatus = "draft" | "submitted" | "pending_sho_approval" | "sho_approved" | "sho_rejected" | "pending_tgpau" | "tgpau_cleared" | "notice_in_progress" | "notices_complete" | "notice_1_sent" | "notice_2_sent" | "notice_3_sent" | "unclaimed" | "proclamation_pending" | "proclamation_published" | "claim_period_active" | "claim_period_expired" | "claim_accepted" | "rto_pending" | "rto_inspected" | "auction_proposal_pending" | "cp_approved" | "in_auction" | "auctioned_sold" | "auctioned_unsold" | "returned_to_owner" | "scrapped" | "court_stay"

export interface CollectionRecord {
  id: string

  collectionNumber: string

  vehicleId: string

  vehicle?: Vehicle

  policeStationId: string

  station?: PoliceStation

  sourceDepartment: SourceDepartment

  collectedBy: string

  collectedByName: string

  collectionDate: string

  collectionLocation: string

  collectionReason: string

  storageLocation: string

  firNumber?: string

  firDate?: string

  caseReference?: string

  status: CollectionStatus

  shoApprovedBy?: string

  shoApprovedByName?: string

  shoApprovedAt?: string

  rejectionReason?: string

  createdAt: string

  updatedAt: string
}

export interface CollectionRecordCreateInput {
  vehicleId: string

  policeStationId?: string

  sourceDepartment: SourceDepartment

  collectedByName: string

  collectionDate: string

  collectionLocation: string

  collectionReason: string

  storageLocation: string

  firNumber?: string

  firDate?: string

  caseReference?: string
}

export interface CollectionRecordFilters extends PaginationParams {
  status?: CollectionStatus

  policeStationId?: string
}

export interface SeizureUpdateInput {
  status?: SeizureStatus

  rejectionReason?: string

  courtStay?: boolean

  courtStayDetails?: string
}

/* ------------------------------------------------------------------ */

/* Notice                                                             */

/* ------------------------------------------------------------------ */

export interface Notice {
  id: string

  seizureId: string

  collectionRecordId?: string

  noticeSequence?: number

  noticeType: NoticeType

  deliveryMethod?: NoticeDeliveryMethod

  noticeNumber: string

  issueDate: string

  dueDate: string

  status: NoticeStatus

  serviceStatus?: NoticeServiceStatus

  serviceDate?: string

  serviceConfirmedBy?: string

  acknowledgmentNumber?: string

  returnedReason?: string

  deliveryAttempts?: number

  ownerResponseStatus?: OwnerResponseStatus

  ownerResponseDate?: string

  ownerResponseNotes?: string

  isFinalNotice?: boolean

  deliveryDate?: string

  deliveryMode?: string

  attempts: number

  createdAt: string

  updatedAt: string
}

export interface NoticeCreateInput {
  seizureId?: string

  collectionRecordId?: string

  noticeSequence?: number

  noticeType?: NoticeType

  deliveryMethod?: NoticeDeliveryMethod

  issueDate: string

  dueDate: string

  deliveryMode?: string
}

export interface NoticeServiceInput {
  serviceStatus: NoticeServiceStatus

  serviceDate?: string

  acknowledgmentNumber?: string

  returnedReason?: string

  deliveryAttempts?: number
}

export interface OwnerResponseInput {
  ownerResponseStatus: Exclude<OwnerResponseStatus, "no_response">

  ownerResponseDate: string

  ownerResponseNotes?: string
}

/* ------------------------------------------------------------------ */

/* Unclaimed Classification (Phase 04)                               */

/* ------------------------------------------------------------------ */

export type UnclaimedClassificationStatus = "pending" | "classified" | "revoked"

export interface UnclaimedClassification {
  id: string

  collectionRecordId: string

  classificationDate: string

  recommendedBy: string

  recommendedByName: string

  eligibilityCheckNotes?: string

  status: UnclaimedClassificationStatus

  revokedBy?: string

  revokedAt?: string

  revocationReason?: string

  createdAt: string
}

export interface UnclaimedClassificationCreateInput {
  collectionRecordId: string

  classificationDate: string

  eligibilityCheckNotes?: string
}

/* ------------------------------------------------------------------ */

/* Proclamation Batch (Phase 04)                                     */

/* ------------------------------------------------------------------ */

export type ProclamationBatchStatus = "draft" | "submitted_to_cp" | "cp_approved" | "cp_rejected" | "published" | "claim_period_active" | "claim_period_expired"

export interface ProclamationBatchVehicle {
  id: string

  batchId: string

  collectionRecordId: string

  addedAt: string

  addedBy: string
}

export interface ProclamationBatch {
  id: string

  batchNumber: string

  status: ProclamationBatchStatus

  submittedToCpAt?: string

  submittedBy?: string

  cpApprovedAt?: string

  cpApprovedBy?: string

  proclamationOrderNumber?: string

  orderDate?: string

  pressNoteReference?: string

  publicationDate?: string

  claimPeriodStartDate?: string

  claimPeriodEndDate?: string

  claimPeriodDays: number

  notes?: string

  createdBy: string

  createdAt: string

  updatedAt: string

  vehicles?: ProclamationBatchVehicle[]
}

export interface ProclamationStatusUpdateInput {
  status: Exclude<ProclamationBatchStatus, "draft">

  cpApprovedBy?: string

  proclamationOrderNumber?: string

  orderDate?: string

  pressNoteReference?: string

  publicationDate?: string

  claimPeriodDays?: number

  notes?: string
}

/* ------------------------------------------------------------------ */

/* Ownership Claim (Phase 05)                                        */

/* ------------------------------------------------------------------ */

export type ClaimType = "owner" | "legal_heir" | "financier" | "insurance" | "other"

export type ClaimStatus = "filed" | "documents_pending" | "ps_verified" | "ps_rejected" | "forwarded_to_committee" | "committee_approved" | "committee_rejected" | "forwarded_to_dcp" | "dcp_approved" | "dcp_rejected" | "return_authorized" | "vehicle_returned" | "closed"

export interface OwnershipClaim {
  id: string

  claimNumber: string

  collectionRecordId: string

  claimType: ClaimType

  claimantName: string

  claimantAddress: string

  claimantPhone: string

  claimantIdType: string

  claimantIdNumber: string

  claimDescription: string

  status: ClaimStatus

  filedAt: string

  filedBy: string

  psVerificationStatus?: string

  psVerificationNotes?: string

  psVerifiedBy?: string

  psVerifiedAt?: string

  committeeForwardedAt?: string

  committeeDecision?: string

  committeeDecisionDate?: string

  committeeDecisionBy?: string

  committeeNotes?: string

  dcpForwardedAt?: string

  dcpApprovalStatus?: string

  dcpApprovalReferenceNumber?: string

  dcpApprovedBy?: string

  dcpApprovedAt?: string

  dcpNotes?: string

  returnAuthorizationNumber?: string

  returnAuthorizedAt?: string

  vehicleHandoverDate?: string

  handoverAcknowledgmentRef?: string

  createdAt: string

  updatedAt: string
}

export interface ClaimCreateInput {
  collectionRecordId: string

  claimType: ClaimType

  claimantName: string

  claimantAddress: string

  claimantPhone: string

  claimantIdType: string

  claimantIdNumber: string

  claimDescription: string

  filedAt: string
}

export interface PSVerifyInput {
  psVerificationStatus: "approved" | "rejected"

  psVerificationNotes?: string
}

export interface CommitteeDecisionInput {
  committeeDecision: "approved" | "rejected"

  committeeDecisionBy: string

  committeeNotes?: string
}

export interface DCPDecisionInput {
  dcpApprovalStatus: "approved" | "rejected"

  dcpApprovedBy: string

  dcpApprovalReferenceNumber?: string

  dcpNotes?: string
}

export interface HandoverInput {
  vehicleHandoverDate: string

  handoverAcknowledgmentRef: string
}

/* ------------------------------------------------------------------ */

/* RTO Inspection (Phase 06)                                         */

/* ------------------------------------------------------------------ */

export type RTOClassification = "roadworthy" | "scrap"

export type RTOInspectionStatus = "pending" | "inspected" | "certificate_issued"

export interface RTOForwardingBatch {
  id: string

  batchNumber: string

  forwardedTo: string

  forwardedAt: string

  forwardedBy: string

  forwardedByName: string

  notes?: string

  createdAt: string

  vehicles?: RTOForwardingBatchVehicle[]
}

export interface RTOForwardingBatchVehicle {
  id: string

  batchId: string

  collectionRecordId: string

  addedAt: string
}

export interface RTOInspection {
  id: string

  collectionRecordId: string

  forwardingBatchId?: string

  inspectionDate: string

  inspectorName: string

  inspectorDesignation?: string

  inspectionFindings: string

  classification: RTOClassification

  certificateNumber?: string

  certificateDate?: string

  status: RTOInspectionStatus

  recordedBy: string

  createdAt: string

  updatedAt: string
}

export interface RTOForwardingBatchCreateInput {
  forwardedTo: string

  forwardedAt: string

  forwardedByName: string

  notes?: string
}

export interface RTOInspectionCreateInput {
  collectionRecordId: string

  forwardingBatchId?: string

  inspectionDate: string

  inspectorName: string

  inspectorDesignation?: string

  inspectionFindings: string

  classification: RTOClassification

  certificateNumber?: string

  certificateDate?: string
}

export interface RTOCertificateInput {
  certificateNumber: string

  certificateDate: string
}

export interface RTOAuctionEligibility {
  canProceed: boolean

  reason: string | null

  classification: RTOClassification | null

  certificateNumber?: string | null
}

/* ------------------------------------------------------------------ */

/* Auction Proposal (Phase 07)                                       */

/* ------------------------------------------------------------------ */

export type AuctionProposalStatus = "draft" | "submitted_to_cp" | "cp_approved" | "cp_rejected" | "returned_for_correction"

export interface AuctionProposalVehicle {
  id: string

  proposalId: string

  collectionRecordId: string

  reservePrice: string

  addedAt: string

  addedBy: string
}

export interface AuctionProposal {
  id: string

  proposalNumber: string

  status: AuctionProposalStatus

  proposedAuctionDate?: string

  proposedVenue?: string

  submittedToCpAt?: string

  submittedBy?: string

  cpDecisionAt?: string

  cpDecisionBy?: string

  cpOrderNumber?: string

  rejectionReason?: string

  notes?: string

  createdBy: string

  createdAt: string

  updatedAt: string

  vehicles?: AuctionProposalVehicle[]
}

export interface AuctionProposalCreateInput {
  proposedAuctionDate?: string

  proposedVenue?: string

  notes?: string
}

export interface AuctionProposalStatusUpdateInput {
  status: Exclude<AuctionProposalStatus, "draft">

  cpOrderNumber?: string

  rejectionReason?: string

  cpDecisionBy?: string
}

/* ------------------------------------------------------------------ */

/* Auction Event (Phase 07)                                          */

/* ------------------------------------------------------------------ */

export type AuctionEventStatus = "draft" | "published" | "live" | "paused" | "closed" | "sold" | "unsold" | "cancelled" | "on_hold"

export interface AuctionEvent {
  id: string

  eventNumber: string

  proposalId?: string

  auctionPhase: number

  title: string

  description?: string

  venue: string

  auctionNoticeReference?: string

  startDate: string

  endDate: string

  status: AuctionEventStatus

  createdBy: string

  createdByName: string

  createdAt: string

  updatedAt: string

  lots?: AuctionLotRecord[]
}

export interface AuctionLotRecord {
  id: string

  lotNumber: string

  auctionEventId: string

  collectionRecordId: string

  reservePrice: string

  startingBid: string

  bidIncrement: string

  currentBid?: string

  currentBidderId?: string

  status: AuctionEventStatus

  autoExtendMinutes: number

  autoExtendWindowMinutes: number

  extensionCount: number

  maxExtensions: number

  hardCloseTime?: string

  courtHold: boolean

  courtHoldReason?: string

  terms?: string

  createdAt: string

  updatedAt: string

  closedAt?: string

  winnerBidId?: string
}

export interface AuctionEventCreateInput {
  proposalId?: string

  title: string

  description?: string

  venue: string

  auctionNoticeReference?: string

  startDate: string

  endDate: string

  auctionPhase?: number
}

export interface AuctionLotCreateInput2 {
  collectionRecordId: string

  reservePrice: number

  startingBid: number

  bidIncrement: number

  autoExtendMinutes?: number

  autoExtendWindowMinutes?: number

  maxExtensions?: number

  terms?: string
}

export interface AuctionLotResultInput {
  result: "sold" | "unsold" | "withdrawn" | "on_hold"

  finalAmount?: number

  winnerBidderId?: string

  winnerBidderName?: string

  unsoldReason?: string
}

/* ------------------------------------------------------------------ */

/* Document                                                           */

/* ------------------------------------------------------------------ */

export interface Document {
  id: string

  entityType: "seizure" | "lot" | "valuation" | "clearance"

  entityId: string

  fileName: string

  fileUrl: string

  fileSize: number

  mimeType: string

  uploadedBy: string

  uploadedAt: string
}

export interface DocumentCreateInput {
  entityType: Document["entityType"]

  entityId: string

  fileName: string

  fileUrl: string

  fileSize: number

  mimeType: string
}

/* ------------------------------------------------------------------ */

/* Valuation                                                          */

/* ------------------------------------------------------------------ */

export interface Valuation {
  id: string

  seizureId: string

  assessedValue: number

  marketValue: number

  valuerName: string

  valuationDate: string

  remarks: string

  documents: Document[]

  createdAt: string
}

export interface ValuationCreateInput {
  seizureId: string

  assessedValue: number

  marketValue: number

  valuerName: string

  valuationDate: string

  remarks: string
}

/* ------------------------------------------------------------------ */

/* Auction Lot                                                        */

/* ------------------------------------------------------------------ */

export interface LotVehicle {
  id: string

  lotId: string

  vehicleId: string

  vehicle?: Vehicle

  reservePrice: number
}

export interface AuctionLot {
  id: string

  lotNumber: string

  title: string

  description: string

  status: LotStatus

  reservePrice: number

  startingBid: number

  bidIncrement: number

  minBid: number

  currentBid: number

  currentBidderId?: string

  currentBidderName?: string

  vehicleIds: string[]

  vehicles: LotVehicle[]

  startDate: string

  endDate: string

  autoExtendMinutes: number

  autoExtendWindowMinutes: number

  terms: string

  location: string

  createdBy: string

  createdByName?: string

  createdAt: string

  updatedAt: string

  closedAt?: string

  winnerBidId?: string
}

export interface AuctionLotCreateInput {
  title: string

  description: string

  reservePrice: number

  startingBid: number

  bidIncrement: number

  vehicleIds: string[]

  startDate: string

  endDate: string

  autoExtendMinutes?: number

  autoExtendWindowMinutes?: number

  terms: string

  location: string
}

/* ------------------------------------------------------------------ */

/* Bid                                                                */

/* ------------------------------------------------------------------ */

export interface Bid {
  id: string

  lotId: string

  bidderId: string

  bidderName: string

  amount: number

  status: BidStatus

  isAutoBid: boolean

  maxBid?: number

  placedAt: string
}

export interface BidCreateInput {
  lotId: string

  amount: number

  isAutoBid?: boolean

  maxBid?: number
}

/* ------------------------------------------------------------------ */

/* Notice Rule                                                        */

/* ------------------------------------------------------------------ */

export interface NoticeRule {
  id: string

  vehicleType: VehicleType

  crimeType: string

  noticesRequired: number

  intervals: number[] // days between notices

  deliveryMethods: NoticeType[]

  escalationDays: number

  isActive: boolean

  createdAt: string

  updatedAt: string
}

/* ------------------------------------------------------------------ */

/* Audit Log                                                          */

/* ------------------------------------------------------------------ */

export interface AuditLog {
  id: string

  userId: string

  userName: string

  userRole: LegacyRoleCode

  action: string

  entityType: string

  entityId: string

  beforeValue?: Record<string, unknown>

  afterValue?: Record<string, unknown>

  ipAddress: string

  severity: "info" | "warning" | "error" | "critical"

  createdAt: string
}

/* ------------------------------------------------------------------ */

/* Dashboard / KPI                                                    */

/* ------------------------------------------------------------------ */

export interface KPICard {
  label: string

  value: number | string

  trend: number

  trendDirection: "up" | "down" | "neutral"

  variant: "primary" | "success" | "warning" | "danger" | "info"
}

export interface DashboardStats {
  totalVehicles: number

  totalSeizures: number

  pendingNotices: number

  eligibleVehicles: number

  activeLots: number

  totalBids: number

  totalRevenue: number
}

/* ------------------------------------------------------------------ */

/* Notification                                                       */

/* ------------------------------------------------------------------ */

export interface Notification {
  id: string

  recipientRole: LegacyRoleCode

  recipientId?: string

  type: string

  title: string

  message: string

  data?: Record<string, unknown>

  read: boolean

  createdAt: string
}

/* ------------------------------------------------------------------ */

/* WebSocket                                                          */

/* ------------------------------------------------------------------ */

export type WebSocketMessageType = "auction:bid_placed" | "auction:timer_update" | "auction:pause" | "auction:resume" | "auction:close" | "seizure:created" | "seizure:approved" | "notice:recorded" | "notice:returned" | "notification:new" | "auth:session_expired"

export interface WebSocketMessage<T = unknown> {
  type: WebSocketMessageType

  payload: T

  timestamp: string
}

/* ------------------------------------------------------------------ */

/* Part A — Vehicle Condition (Rule 448-A(v))                         */

/* ------------------------------------------------------------------ */

export type OverallCondition = "good" | "fair" | "poor" | "scrap"

export type RemovablePart = "battery" | "spare_tyre" | "stereo" | "catalytic_converter" | "mirrors" | "tools" | "fuel_cap" | "wiper_blades" | "headlights" | "tail_lights" | "seats" | "floor_mats"

export interface VehicleConditionRecord {
  id: string

  seizureId: string

  overallCondition: OverallCondition

  removablePartsPresent: RemovablePart[]

  damageNotes: string

  conditionPhotoUrls: string[]

  recordedBy: string

  recordedAt: string
}

export interface VehicleConditionCreateInput {
  seizureId: string

  overallCondition: OverallCondition

  removablePartsPresent: RemovablePart[]

  damageNotes: string

  conditionPhotoUrls: string[]
}

/* ------------------------------------------------------------------ */

/* Part A — Claim Period                                               */

/* ------------------------------------------------------------------ */

export type ClaimPeriodStatus = "not_started" | "active" | "expired" | "waived"

export interface ClaimPeriodConfig {
  claimPeriodDays: number

  finalNoticeType: NoticeType
}

/* ------------------------------------------------------------------ */

/* Part A — Court Stay                                                 */

/* ------------------------------------------------------------------ */

export type CourtStayStatus = "active" | "vacated" | "expired"

export interface CourtStay {
  id: string

  seizureId: string

  lotId?: string

  courtName: string

  caseNumber: string

  stayOrderDate: string

  nextHearingDate?: string

  stayReason: string

  status: CourtStayStatus

  documentUrl?: string

  recordedBy: string

  recordedAt: string

  vacatedAt?: string

  vacatedBy?: string

  vacateReason?: string
}

export interface CourtStayCreateInput {
  seizureId: string

  lotId?: string

  courtName: string

  caseNumber: string

  stayOrderDate: string

  nextHearingDate?: string

  stayReason: string

  documentUrl?: string
}

export interface CourtStayFilters extends PaginationParams {
  status?: CourtStayStatus

  seizureId?: string

  lotId?: string
}

/* ------------------------------------------------------------------ */

/* Part B — Bid Atomicity & Result                                     */

/* ------------------------------------------------------------------ */

export type BidRejectionReason = "LOT_NOT_FOUND" | "LOT_NOT_LIVE" | "COURT_HOLD" | "HARD_CLOSED" | "BELOW_MIN_INCREMENT" | "EMD_NOT_PAID" | "SELF_OUTBID" | "RATE_LIMITED"

export interface BidResult {
  success: boolean

  reason?: BidRejectionReason

  minimumRequired?: number

  bid?: Bid

  newMinimum?: number

  extensionApplied?: boolean

  newEndDate?: string
}

/* ------------------------------------------------------------------ */

/* Part B — Auto-Bid (Proxy Bidding)                                  */

/* ------------------------------------------------------------------ */

export interface AutoBidConfig {
  id: string

  lotId: string

  bidderId: string

  maxAmount: number

  createdAt: string

  isActive: boolean

  lastExecutedAt?: string
}

/* ------------------------------------------------------------------ */

/* Part C — EMD Refund Queue                                          */

/* ------------------------------------------------------------------ */

export type RefundStatus = "not_eligible" | "eligible" | "initiated" | "completed" | "failed" | "forfeited"

export interface EMDRefund {
  id: string

  lotId: string

  bidderId: string

  bidderName: string

  emdAmount: number

  status: RefundStatus

  eligibleAt?: string

  initiatedAt?: string

  completedAt?: string

  initiatedBy?: string

  utrNumber?: string

  failureReason?: string

  forfeitReason?: string
}

export interface EMDRefundFilters extends PaginationParams {
  status?: RefundStatus

  lotId?: string

  bidderId?: string
}

/* ------------------------------------------------------------------ */

/* Part C — Sale Payment & Default                                     */

/* ------------------------------------------------------------------ */

export type SalePaymentStatus = "pending" | "paid" | "overdue" | "defaulted" | "refunded"

export interface SaleConfirmation {
  id: string

  lotId: string

  lotNumber: string

  winnerBidderId: string

  winnerBidderName: string

  winningAmount: number

  paymentDeadline: string

  paymentStatus: SalePaymentStatus

  paidAt?: string

  paidAmount?: number

  utrNumber?: string

  defaultedAt?: string

  defaultAction?: "offered_to_h2" | "relisted" | "cancelled"

  h2BidderId?: string

  h2BidderName?: string

  h2Amount?: number

  confirmedAt: string

  confirmedBy: string
}

export interface SaleConfirmationFilters extends PaginationParams {
  paymentStatus?: SalePaymentStatus

  lotId?: string
}

/* ------------------------------------------------------------------ */

/* Part D — Bidder Watchlist                                           */

/* ------------------------------------------------------------------ */

export interface WatchlistItem {
  id: string

  bidderId: string

  lotId: string

  addedAt: string
}

/* ------------------------------------------------------------------ */

/* Part G — System Configuration                                       */

/* ------------------------------------------------------------------ */

export interface SystemConfig {
  autoExtendMinutes: number

  autoExtendWindowMinutes: number

  maxExtensions: number

  emdRefundWindowDays: number

  salePaymentDeadlineDays: number

  claimPeriodDays: number

  defaultBidIncrement: number

  bidRateLimitMs: number
}

/* ------------------------------------------------------------------ */

/* Extend existing interfaces with new fields                          */

/* (kept here as augmentation helpers for the mock store)             */

/* ------------------------------------------------------------------ */

/** Extended Vehicle fields — added after Part A */

export interface VehicleExtended extends Vehicle {
  condition?: VehicleConditionRecord
}

/** Extended Seizure fields */

export interface SeizureExtended extends Seizure {
  claimPeriodStatus: ClaimPeriodStatus

  claimPeriodStartDate?: string

  claimPeriodEndDate?: string

  claimWaiverReason?: string

  claimWaiverApprovedBy?: string

  conditionRecord?: VehicleConditionRecord
}

/** Extended Notice fields */

export interface NoticeExtended extends Notice {
  isFinalNotice: boolean

  claimDeadline?: string
}

/** Extended AuctionLot fields */

export interface AuctionLotExtended extends AuctionLot {
  maxExtensions: number

  extensionCount: number

  hardCloseTime: string

  originalEndDate: string

  courtHold: boolean

  courtHoldReason?: string

  courtHoldPlacedAt?: string

  courtHoldPlacedBy?: string

  confirmationStatus: "pending" | "confirmed" | "held_by_court" | "cancelled"
}

/** Extended Bid fields */

export interface BidExtended extends Bid {
  isProxy: boolean
}

/* ── v3.3 Police stage: vehicle cases, notices, claims (docs/FEATv3.md §3, §5.1) ── */

export type CaseStatus = "registered" | "tgpau_pending" | "tgpau_cleared" | "tgpau_blocked" | "notice_1" | "notice_2" | "notice_3" | "notices_complete" | "unclaimed" | "proclamation_pending" | "proclaimed" | "claim_period_active" | "claim_under_review" | "returned_to_owner" | "claim_period_expired" | "rto_forwarded" | "scrap" | "roadworthy" | "proposal_pending" | "auction_approved" | "in_auction" | "sold" | "unsold" | "handed_over" | "scrap_disposed" | "on_hold_reclaim" | "court_hold"

export type CaseSource = "Traffic" | "LawAndOrder"

export type CollectionNature = "Seized" | "Abandoned" | "Deposited" | "Accident"

export type CaseStatusGroup = "tgpau" | "notices" | "unclaimed" | "proclaimed" | "claims" | "auction" | "returned" | "held"

export type VehicleTypeCode = "2W" | "3W" | "LMV" | "LGV" | "MMV" | "HMV" | "Farm" | "Construction" | "Special"

export type VehicleDocumentCategory = "photo_front" | "photo_rear" | "photo_chassis" | "photo_odometer" | "photo_other" | "seizure_memo" | "tgpau_result" | "notice_acknowledgement" | "claim_document" | "handover_receipt" | "other"

export interface VehicleCaseRow {
  id: string

  collectionNumber: string

  status: CaseStatus

  sourceDepartment: CaseSource

  collectionNature: CollectionNature

  collectionDate: string

  storageLocation: string

  updatedAt: string

  registrationNumber: string | null

  trNumber: string | null

  chassisNumber: string

  vehicleType: VehicleTypeCode

  make: string

  model: string | null

  color: string

  ownerName: string | null

  ownerAddress: string | null

  stationId: string

  stationName: string

  stationCode: string
}

export interface VehicleCaseFilters {
  q?: string

  status?: CaseStatus

  group?: CaseStatusGroup

  source?: CaseSource

  nature?: CollectionNature

  stationId?: string

  from?: string

  to?: string

  page?: number

  limit?: number
}

export interface VehicleRegisterInput {
  registrationNumber?: string

  chassisNumber: string

  engineNumber?: string

  trNumber?: string

  vehicleType: VehicleTypeCode | ""

  vehicleSubCategory?: string

  make: string

  model?: string

  year?: string

  color: string

  fuelType?: string

  ownerName?: string

  ownerAddress?: string

  ownerPhone?: string

  collectionNature: CollectionNature | ""

  collectionDate: string

  collectionLocation: string

  collectionReason?: string

  firNumber?: string

  firDate?: string

  caseReference?: string

  storageLocation: string

  documents: { fileId: string, category: VehicleDocumentCategory }[]
}

export type VehicleEditInput = Partial<Omit<VehicleRegisterInput, "documents">> & {
  reason?: string
}

export interface DuplicateHit {
  field: "registrationNumber" | "chassisNumber" | "engineNumber"

  caseId: string | null

  collectionNumber: string

  stationName: string
}

export interface CaseRecord {
  id: string

  collectionNumber: string

  vehicleId: string

  policeStationId: string

  sourceDepartment: CaseSource

  collectionNature: CollectionNature

  collectedByName: string

  collectionDate: string

  collectionLocation: string

  collectionReason: string | null

  firNumber: string | null

  firDate: string | null

  caseReference: string | null

  storageLocation: string

  status: CaseStatus

  createdAt: string

  updatedAt: string
}

export interface VehicleRecord {
  id: string

  registrationNumber: string | null

  chassisNumber: string

  engineNumber: string | null

  trNumber: string | null

  vehicleType: VehicleTypeCode

  vehicleSubCategory: string | null

  make: string

  model: string | null

  year: number | null

  color: string

  fuelType: string | null

  ownerName: string | null

  ownerAddress: string | null

  ownerPhone: string | null
}

export interface VehicleDocumentInfo {
  id: string

  category: VehicleDocumentCategory

  isPublic: boolean

  addedByName: string

  addedAt: string

  file: StoredFileInfo
}

export type TgpauResult = "clear" | "record_found" | "inconclusive" | "further_required"

export interface TgpauRecord {
  id: string

  verificationResult: TgpauResult | null

  resultNotes: string | null

  referenceNumber: string | null

  documentFileId: string | null

  verifiedByName: string

  verificationDate: string

  clearanceStatus: "pending" | "cleared" | "blocked" | "escalated"
}

export type ServiceOutcome = "service_confirmed" | "service_failed" | "returned_undelivered"

export interface NoticeRecord {
  id: string

  collectionRecordId: string

  noticeSequence: number

  noticeNumber: string

  deliveryMethod: NoticeDeliveryMethod

  issueDate: string

  dueDate: string

  addresseeName: string | null

  addresseeAddress: string | null

  serviceStatus: NoticeServiceStatus

  serviceDate: string | null

  acknowledgmentNumber: string | null

  returnedReason: string | null

  ownerResponseStatus: "no_response" | "owner_responded" | "claim_filed" | "dispute_raised"

  ownerResponseDate: string | null

  ownerResponseNotes: string | null

  createdByName: string | null
}

export interface CaseNoticeSchedule {
  nextSequence: 1 | 2 | 3 | null

  nextAllowedFrom: string | null

  canIssue: boolean

  readyToClassify: boolean

  waitingFor: string[]

  ownerResponded: boolean

  pendingService: number[]
}

export interface NoticeIssueInput {
  deliveryMethod: NoticeDeliveryMethod

  issueDate?: string

  addresseeName?: string

  addresseeAddress?: string
}

export interface ServiceResultInput {
  serviceStatus: ServiceOutcome

  serviceDate: string

  acknowledgmentNumber?: string

  returnedReason?: string

  acknowledgmentFileId?: string
}

export interface TgpauInput {
  verificationResult: TgpauResult

  verificationDate: string

  referenceNumber?: string

  resultNotes?: string

  documentFileId?: string
}

export type ClaimState = "registered" | "documents_pending" | "verified" | "discrepancy" | "approved" | "rejected" | "handed_over" | "withdrawn"

export interface ClaimRecord {
  id: string

  claimNumber: string

  collectionRecordId: string

  claimType: ClaimType

  claimantName: string

  claimantAddress: string

  claimantPhone: string

  claimantIdType: string

  claimantIdLast4: string

  claimDescription: string

  status: ClaimState

  channel: string

  /** police = before the hand-off (Police Admin decides); auction = re-claim (Auction Admin decides) */

  stage: "police" | "auction"

  vehicleStatusBefore: string

  filedAt: string

  filedByName: string

  verificationNotes: string | null

  verifiedByName: string | null

  verifiedAt: string | null

  decisionOrderId: string | null

  decidedAt: string | null

  handoverAt: string | null

  handoverRef: string | null

  handoverNotes: string | null

  handedOverByName: string | null

  updatedAt: string

  /** Present on claim list rows */

  collectionNumber?: string

  vehicleStatus?: CaseStatus

  registrationNumber?: string | null

  chassisNumber?: string

  make?: string

  model?: string | null

  stationId?: string

  stationName?: string
}

export interface ClaimInput {
  collectionRecordId: string

  claimType: ClaimType

  claimantName: string

  claimantAddress: string

  claimantPhone: string

  claimantIdType: string

  claimantIdNumber: string

  claimDescription: string

  documents: string[]

  /** Online reclaim request the claim is registered from */

  publicRequestId?: string
}

export type MaskedClaim = ClaimRecord & { claimantIdMasked: string }

export interface CaseActions {
  edit: boolean

  correct: boolean

  addDocuments: boolean

  recordTgpau: boolean

  issueNotice: boolean

  recordService: boolean

  recordResponse: boolean

  recommendUnclaimed: boolean

  registerClaim: boolean

  placeCourtHold: boolean

  liftCourtHold: boolean
}

export interface VehicleCaseDetail {
  case: CaseRecord

  statusLabel: string

  vehicle: VehicleRecord

  station: {
    id: string

    name: string

    stationCode: string

    wing: CaseSource

    address: string | null

    phone: string | null
  }

  documents: VehicleDocumentInfo[]

  tgpau: TgpauRecord[]

  notices: NoticeRecord[]

  schedule: CaseNoticeSchedule

  noticeSettings: { intervalDays: number, basis: "issue" | "service" }

  claims: MaskedClaim[]

  unclaimed: {
    classificationDate: string

    recommendedByName: string

    eligibilityCheckNotes: string | null

    status: string
  } | null

  courtHolds: CaseCourtHold[]

  batches: CaseBatchLink[]

  auction: CaseAuctionHistory

  actions: CaseActions
}

export interface CaseHistoryEntry {
  id: string

  createdAt: string

  actorName: string

  actorRole: string

  action: string

  summary: string

  approvalOrderId: string | null

  importJobId: string | null
}

export interface NoticeBoardRow extends VehicleCaseRow {
  notices: NoticeRecord[]

  schedule: CaseNoticeSchedule
}

export interface SourceSplit {
  all: number

  Traffic: number

  LawAndOrder: number
}

export interface VehicleSummary {
  total: SourceSplit

  groups: Record<CaseStatusGroup, SourceSplit>

  statuses: Partial<Record<CaseStatus, number>>

  tasks: {
    tgpauPending: number

    tgpauBlocked: number

    noticeDue: number

    serviceNotConfirmed: number

    readyToClassify: number

    claimsToVerify: number

    claimsAwaitingDecision: number

    handoverPending: number
  }
}

/* ── v3.4 UV Cell: proclamation batches, claim period, court holds ──────── */

export type BatchStatus = "draft" | "submitted_to_cp" | "cp_approved" | "cp_rejected" | "published" | "claim_period_active" | "claim_period_expired"

export interface UvBatch {
  id: string

  batchNumber: string

  status: BatchStatus

  notes: string | null

  submittedToCpAt: string | null

  exportedByName: string | null

  cpOrderId: string | null

  cpApprovedBy: string | null

  proclamationOrderNumber: string | null

  orderDate: string | null

  pressNoteReference: string | null

  publicationDate: string | null

  claimPeriodStartDate: string | null

  claimPeriodEndDate: string | null

  claimPeriodDays: number

  portalPublished: boolean

  portalPublishedAt: string | null

  expiredAt: string | null

  createdBy: string

  createdByName: string | null

  createdAt: string

  updatedAt: string
}

export interface UvBatchRow extends UvBatch {
  vehicleCount: number

  stationCount: number

  openClaims: number
}

export interface BatchVehicle {
  id: string

  collectionNumber: string

  status: CaseStatus

  stationId: string

  stationName: string

  inScope: boolean

  openClaim: { claimId: string, claimNumber: string, status: string } | null

  collectionDate?: string

  sourceDepartment?: CaseSource

  registrationNumber?: string | null

  chassisNumber?: string

  vehicleType?: string

  make?: string

  model?: string | null
}

export interface StoredExport {
  id: string

  fileName: string

  size: number

  sha256: string

  uploadedAt: string
}

export interface UvBatchDetail extends UvBatch {
  vehicles: BatchVehicle[]

  order: {
    id: string

    referenceNo: string

    orderDate: string

    authority: string

    outcome: string

    fileId: string
  } | null

  exportPdf: StoredExport | null

  exportXlsx: StoredExport | null

  actions: {
    edit: boolean

    submit: boolean

    reopen: boolean

    recordOrder: boolean

    publish: boolean

    portal: boolean

    handOff: boolean

    remove: boolean
  }
}

export interface EligibleVehicle {
  id: string

  collectionNumber: string

  collectionDate: string

  sourceDepartment: CaseSource

  registrationNumber: string | null

  chassisNumber: string

  vehicleType: string

  make: string

  model: string | null

  stationId: string

  stationName: string

  unclaimedSince: string | null

  tgpauClear: boolean

  noticesIssued: number

  noticesServed: number
}

export interface PublishBatchInput {
  publicationDate: string

  pressNoteReference: string

  claimPeriodDays?: number
}

export interface HeatmapRow {
  id: string

  name: string

  code: string

  divisionName: string | null

  zoneId: string | null

  zoneName: string | null

  groups: Record<CaseStatusGroup, number>

  total: number

  tgpauOverdue: number

  noticeActions: number

  lag: number
}

export interface StationHeatmap {
  tgpauOverdueDays: number

  groups: CaseStatusGroup[]

  data: HeatmapRow[]
}

export interface UvSummary {
  unclaimedNotInBatch: number

  draftBatches: number

  batchesAwaitingOrder: number

  batchesToPublish: number

  claimPeriodEnding30: number

  batchesDueForHandOff: number

  courtHolds: number

  claimDecisionsPending: number
}

export interface CaseCourtHold {
  id: string

  statusBefore: CaseStatus | null

  courtName: string

  caseNumber: string

  stayOrderDate: string

  nextHearingDate: string | null

  stayReason: string

  status: "active" | "vacated" | "expired"

  recordedAt: string

  recordedByName: string | null

  vacatedAt: string | null

  vacatedByName: string | null

  vacateReason: string | null
}

export interface CourtHoldRow extends CaseCourtHold {
  caseId: string

  collectionNumber: string

  vehicleStatus: CaseStatus

  registrationNumber: string | null

  chassisNumber: string

  make: string

  model: string | null

  stationId: string

  stationName: string

  actions?: { lift: boolean, edit: boolean }
}

export interface CourtHoldInput {
  caseId: string

  courtName: string

  caseNumber: string

  stayOrderDate: string

  nextHearingDate?: string

  stayReason: string
}

export interface CaseBatchLink {
  id: string

  batchNumber: string

  status: BatchStatus

  proclamationOrderNumber: string | null

  claimPeriodStartDate: string | null

  claimPeriodEndDate: string | null

  addedAt: string
}

/* ── v3.5 Auction stage (docs/FEATv3.md §5.3–5.5) ────────────────────────── */

export type Classification = "scrap" | "roadworthy"

export type RtoBatchStatus = "draft" | "forwarded" | "completed"

export type ProposalStatus = "draft" | "submitted" | "cp_approved" | "cp_rejected"

export type SaleEventStatus = "draft" | "scheduled" | "closed"

export type SaleLotStatus = "open" | "sold" | "unsold" | "withdrawn"

export type AuctionRequestType = "carry_forward" | "withdrawal" | "reserve_change"

export type AuctionRequestStatus = "pending" | "approved" | "rejected" | "cancelled"

/** Vehicle columns shared by the auction-stage lists */

export interface AuctionCaseRow {
  caseId: string

  collectionNumber: string

  status: CaseStatus

  sourceDepartment: CaseSource

  storageLocation: string | null

  stationId: string

  stationName: string

  registrationNumber: string | null

  trNumber: string | null

  chassisNumber: string

  engineNumber: string | null

  vehicleType: VehicleTypeCode

  make: string

  model: string | null

  color: string

  year: number | null
}

export interface RtoBatchRow {
  id: string

  batchNumber: string

  status: RtoBatchStatus

  rtoOffice: string

  inspectorId: string | null

  inspectorName: string | null

  forwardedAt: string | null

  completedAt: string | null

  createdByName: string

  createdAt: string

  vehicleCount: number

  classifiedCount: number

  roadworthyCount: number

  scrapCount: number

  certificateMissing: number
}

export interface RtoBatchVehicle extends AuctionCaseRow {
  classification: Classification | null

  certificateNumber: string | null

  certificateDate: string | null

  inspectionDate: string | null

  chassisMatches: boolean | null

  remarks: string | null

  certificateFileId: string | null

  inspectedByName: string | null

  inspectedAt: string | null

  photoFileId: string | null
}

export interface RtoBatchDetail {
  id: string

  batchNumber: string

  status: RtoBatchStatus

  rtoOffice: string

  inspectorId: string | null

  inspectorName: string | null

  forwardedAt: string | null

  letterFileId: string | null

  notes: string | null

  createdByName: string

  createdAt: string

  completedAt: string | null

  vehicles: RtoBatchVehicle[]

  summary: {
    vehicles: number

    classified: number

    roadworthy: number

    scrap: number

    certificateMissing: number
  }

  actions: { edit: boolean, forward: boolean, delete: boolean, classify: boolean }
}

export interface RtoInspectorOption {
  id: string

  name: string

  employeeId: string

  openVehicles: number
}

export interface ClassifyInput {
  classification: Classification

  inspectionDate: string

  certificateNumber?: string

  certificateDate?: string

  chassisMatches?: boolean

  remarks?: string

  certificateFileId?: string

  overrideReason?: string
}

export interface RtoSummary {
  assigned: number

  pending: number

  inspected: number

  roadworthy: number

  scrap: number

  inspectedToday: number

  certificateMissing: number

  pendingTrf: number

  pendingLo: number
}

export interface InspectionRow extends AuctionCaseRow {
  batchId: string

  batchNumber: string

  classification: Classification

  certificateNumber: string | null

  certificateDate: string | null

  inspectionDate: string | null

  certificateFileId: string | null

  inspectedAt: string
}

export interface ProposalRow {
  id: string

  proposalNumber: string

  status: ProposalStatus

  notes: string | null

  submittedAt: string | null

  orderNumber: string | null

  orderDate: string | null

  createdByName: string

  createdAt: string

  vehicleCount: number

  roadworthyCount: number

  scrapCount: number

  reserveTotal: string
}

export interface ProposalEligible extends AuctionCaseRow {
  certificateNumber: string | null

  lastReserve: string | null
}

export interface ProposalVehicle extends AuctionCaseRow {
  category: Classification

  reservePrice: string

  certificateNumber: string | null
}

export interface ProposalDetail {
  id: string

  proposalNumber: string

  status: ProposalStatus

  notes: string | null

  reportPdfFileId: string | null

  reportXlsxFileId: string | null

  submittedAt: string | null

  submittedByName: string | null

  cpOrderId: string | null

  orderNumber: string | null

  orderDate: string | null

  createdByName: string

  createdAt: string

  vehicles: ProposalVehicle[]

  summary: {
    vehicles: number

    roadworthy: number

    scrap: number

    reserveTotal: number

    certificateMissing: number
  }

  actions: {
    edit: boolean

    submit: boolean

    reopen: boolean

    recordOrder: boolean

    delete: boolean
  }
}

export interface SaleEventRow {
  id: string

  eventNumber: string

  title: string

  venue: string

  eventDate: string

  status: SaleEventStatus

  catalogPublished: boolean

  paymentDays: number

  closedAt: string | null

  lotCount: number

  openCount: number

  soldCount: number

  unsoldCount: number

  soldTotal: string
}

export interface EventEligible extends AuctionCaseRow {
  reservePrice: string | null

  carriedFromLotId: string | null

  previousLots: number
}

export interface LotPayment {
  id: string

  receiptNumber: string

  amount: string

  paidOn: string

  mode: string

  receiptFileId: string | null

  recordedByName: string

  verifiedByName: string | null

  verifiedAt: string | null

  handoverDate: string | null

  handoverRef: string | null

  handoverByName: string | null
}

export interface SaleLot extends AuctionCaseRow {
  lotId: string

  lotNo: number

  lotStatus: SaleLotStatus

  reservePrice: string

  buyerName: string | null

  buyerIdType: string | null

  buyerIdLast4: string | null

  buyerPhone: string | null

  amount: string | null

  resultRemarks: string | null

  resultAt: string | null

  resultByName: string | null

  carriedForward: boolean

  carriedFromLotId: string | null

  carriedFromEvent: string | null

  payment: LotPayment | null

  pendingRequest: AuctionRequestType | null

  actions: {
    remove: boolean

    result: boolean

    pay: boolean

    verify: boolean

    handover: boolean

    requestCarryForward: boolean

    requestWithdrawal: boolean

    requestReserveChange: boolean
  }
}

export interface SaleEventDetail {
  id: string

  eventNumber: string

  title: string

  venue: string

  eventDate: string

  status: SaleEventStatus

  catalogPublished: boolean

  paymentDays: number

  notes: string | null

  createdByName: string

  closedAt: string | null

  paymentDueBy: string

  lots: SaleLot[]

  summary: {
    lots: number

    open: number

    sold: number

    unsold: number

    withdrawn: number

    soldTotal: number

    reserveTotal: number

    paymentsPending: number

    handoversPending: number
  }

  actions: {
    edit: boolean

    addLots: boolean

    schedule: boolean

    publish: boolean

    enterResults: boolean

    close: boolean

    delete: boolean
  }
}

export interface SaleEventInput {
  title: string

  venue: string

  eventDate: string

  paymentDays: number

  notes?: string
}

export interface LotResultInput {
  result: "sold" | "unsold"

  buyerName?: string

  buyerIdType?: string

  buyerIdNumber?: string

  buyerPhone?: string

  amount?: number

  remarks?: string
}

export interface PaymentInput {
  receiptNumber: string

  amount: number

  paidOn: string

  mode: string

  receiptFileId?: string
}

export type LotQueueView = "awaiting_results" | "payments_pending" | "to_verify" | "handover_pending" | "unsold"

export interface LotQueueRow extends AuctionCaseRow {
  eventId: string

  eventNumber: string

  eventDate: string

  paymentDays: number

  paymentDueBy: string

  lotId: string

  lotNo: number

  lotStatus: SaleLotStatus

  reservePrice: string

  buyerName: string | null

  amount: string | null

  receiptNumber: string | null

  paidOn: string | null

  pendingRequest: AuctionRequestType | null
}

export interface AuctionRequestRow {
  id: string

  type: AuctionRequestType

  lotId: string

  caseId: string

  reason: string

  newReservePrice: string | null

  status: AuctionRequestStatus

  requestedBy: string

  requestedByName: string

  requestedAt: string

  decidedByName: string | null

  decidedAt: string | null

  decisionNote: string | null

  collectionNumber: string

  eventId: string

  eventNumber: string

  eventDate: string

  lotNo: number

  lotStatus: SaleLotStatus

  reservePrice: string

  actions?: { decide: boolean, cancel: boolean }
}

export interface AuctionInbox {
  requests: AuctionRequestRow[]

  proposals: {
    id: string

    proposalNumber: string

    submittedAt: string

    vehicles: number
  }[]

  reclaims: {
    id: string

    claimNumber: string

    claimantName: string

    status: ClaimState

    filedAt: string

    caseId: string

    collectionNumber: string
  }[]
}

export interface AuctionDashboardData {
  byStatus: {
    status: CaseStatus

    category: Classification | null

    source: CaseSource

    n: number
  }[]

  tasks: {
    rtoInProgress: number

    proposalsAwaitingOrder: number

    requestsPending: number

    eventsDraft: number

    eventsToClose: number

    lotsAwaitingResults: number

    paymentsPending: number

    paymentsOverdue: number

    paymentsToVerify: number

    handoversPending: number

    reclaimsOpen: number

    reclaimsToDecide: number
  }

  events: {
    id: string

    eventNumber: string

    title: string

    venue: string

    eventDate: string

    status: SaleEventStatus

    lots: number
  }[]

  inspectors: { id: string, name: string, assigned: number, inspected: number }[]
}

export interface ScrapEligible extends AuctionCaseRow {
  orderNumber: string | null

  reservePrice: string | null
}

export interface ScrapDisposalRow extends AuctionCaseRow {
  id: string

  disposedOn: string

  facility: string

  receiptNumber: string

  amount: string

  certificateNumber: string | null

  certificateFileId: string | null

  remarks: string | null

  recordedByName: string

  recordedAt: string

  actions: { edit: boolean }
}

export interface ScrapDisposalInput {
  disposedOn: string

  facility: string

  receiptNumber: string

  amount: number

  certificateNumber?: string

  certificateFileId?: string

  remarks?: string
}

export interface CaseAuctionHistory {
  inspections: {
    batchId: string

    batchNumber: string

    batchStatus: RtoBatchStatus

    rtoOffice: string

    inspectorName: string | null

    forwardedAt: string | null

    classification: Classification | null

    certificateNumber: string | null

    certificateDate: string | null

    inspectionDate: string | null

    chassisMatches: boolean | null

    remarks: string | null

    certificateFileId: string | null
  }[]

  proposals: {
    id: string

    proposalNumber: string

    status: ProposalStatus

    category: Classification

    reservePrice: string

    orderNumber: string | null

    orderDate: string | null
  }[]

  lots: {
    id: string

    eventId: string

    eventNumber: string

    eventDate: string

    venue: string

    eventStatus: SaleEventStatus

    lotNo: number

    status: SaleLotStatus

    reservePrice: string

    buyerName: string | null

    buyerIdLast4: string | null

    amount: string | null

    carriedForward: boolean

    carriedFromLotId: string | null

    receiptNumber: string | null

    paidOn: string | null

    verifiedAt: string | null

    handoverDate: string | null

    handoverRef: string | null
  }[]

  scrapDisposal: {
    id: string

    disposedOn: string

    facility: string

    receiptNumber: string

    amount: string

    certificateNumber: string | null

    certificateFileId: string | null

    remarks: string | null

    recordedByName: string
  } | null

  requests: {
    id: string

    type: AuctionRequestType

    status: AuctionRequestStatus

    reason: string

    newReservePrice: string | null

    requestedByName: string

    requestedAt: string

    decidedByName: string | null

    decisionNote: string | null
  }[]
}

/* ── v3.6 citizen portal ─────────────────────────────────────────────────── */

export type ReclaimRelationship = "owner" | "financier" | "legal_heir" | "authorised"

export type ReclaimStatus = "received" | "claim_registered" | "invalid"

/** Staff view of an online reclaim request */

export interface ReclaimRequestRow {
  id: string

  requestNumber: string

  caseId: string

  stage: "police" | "auction"

  claimantName: string

  mobileLast4: string

  relationship: ReclaimRelationship

  message: string | null

  status: ReclaimStatus

  claimId: string | null

  claimNumber: string | null

  claimStatus: ClaimState | null

  closedReason: string | null

  handledByName: string | null

  handledAt: string | null

  createdAt: string

  collectionNumber: string

  publicRef: string

  vehicleStatus: CaseStatus

  registrationNumber: string | null

  chassisNumber: string

  make: string

  model: string | null

  stationId: string

  stationName: string

  canHandle: boolean
}

export interface ReclaimRequestDetail extends ReclaimRequestRow {
  mobile: string | null

  email: string | null
}

export interface PublicStation {
  name: string

  address: string | null

  phone: string | null
}

export interface PublicMeta {
  helpline: string

  visitDays: number

  documents: string[]

  requestsOpen: boolean

  filters: {
    stations: { id: string, name: string }[]

    vehicleTypes: string[]

    colours: string[]

    makes: string[]
  }
}

export interface PublicVehicleCard {
  publicRef: string

  source: string

  vehicleType: string

  subCategory: string | null

  make: string

  model: string | null

  color: string

  year: number | null

  plate: string | null

  chassisLast5: string | null

  revealed: boolean

  stationName: string

  claimDeadline: string | null

  photoId: string | null
}

export interface PublicVehicleList {
  data: PublicVehicleCard[]

  total: number

  page: number

  totalPages: number

  searched: boolean
}

export interface PublicVehicleDetail extends PublicVehicleCard {
  photoIds: string[]

  station: PublicStation | null

  proclamation: {
    orderNumber: string | null

    publicationDate: string | null

    claimDeadline: string | null
  } | null

  auction: {
    eventNumber: string

    title: string

    venue: string

    eventDate: string

    lotNo: number

    reservePrice: string | null
  } | null

  requestsOpen: boolean
}

export interface PublicAuctionLot {
  lotNo: number

  reservePrice: string | null

  publicRef: string

  source: string

  vehicleType: string

  make: string

  model: string | null

  color: string

  year: number | null

  inspectionDate: string | null

  photoId: string | null
}

export interface PublicAuction {
  eventNumber: string

  title: string

  venue: string

  eventDate: string

  lots: PublicAuctionLot[]
}

export interface PublicCaptcha {
  token: string

  question: string
}

export interface PublicOtp {
  otpId: string

  expiresInSeconds: number

  sentTo: string

  devCode?: string
}

export interface PublicReclaimInput {
  publicRef: string

  claimantName: string

  mobile: string

  email: string

  relationship: ReclaimRelationship

  registrationNumber: string

  chassisLast5: string

  message: string

  declaration: boolean

  otpId: string

  otpCode: string
}

export interface PublicReclaimResult {
  requestNumber: string

  publicRef: string

  station: PublicStation | null

  visitDays: number

  visitBy: string

  documents: string[]
}

export type TrackStepKey = "received" | "verified" | "review" | "decision"

export interface PublicTrackResult {
  requestNumber: string

  createdAt: string

  vehicle: {
    publicRef: string

    make: string

    model: string | null

    color: string

    plate: string | null
  }

  station: PublicStation

  outcome: "approved" | "rejected" | "handed_over" | "withdrawn" | "invalid" | null

  closedReason: string | null

  steps: {
    key: TrackStepKey
    done: boolean
    current?: boolean
    date: string | null
  }[]
}
