/**
 * SVAMS Field API client. Calls the same /api/v1 endpoints as the web `staffApi`; the server
 * decides every permission, scope and stage rule (FEAT_MOBILE §0, fixed items 1–3).
 * Never calls /api/v1/public/* (fixed item 6).
 */
import Constants from "expo-constants"
import { File, UploadType } from "expo-file-system"
import * as SecureStore from "expo-secure-store"
import type {
  AuctionDashboardData,
  AuthSession,
  CaseHistoryEntry,
  ClassifyInput,
  CourtHoldInput,
  CourtHoldRow,
  DuplicateHit,
  InspectionRow,
  NoticeBoardRow,
  RtoBatchDetail,
  RtoBatchRow,
  RtoSummary,
  ServiceResultInput,
  StoredFileInfo,
  TgpauInput,
  User,
  UvSummary,
  VehicleCaseDetail,
  VehicleCaseFilters,
  VehicleCaseRow,
  VehicleDocumentCategory,
  VehicleDocumentInfo,
  VehicleRegisterInput,
  VehicleSummary,
} from "@shared/types"

const SERVER_KEY = "svams_server_url"
const TOKEN_KEY = "svams_token"

const extra = Constants.expoConfig?.extra as { defaultServerUrl?: string } | undefined
export const DEFAULT_SERVER = extra?.defaultServerUrl ?? "http://localhost:8080/api"

let serverUrl = DEFAULT_SERVER
let token = ""
let onUnauthorized: (() => void) | null = null

/** Loads the saved server URL and token into memory; called once at start-up */
export async function initApi(): Promise<{ server: string, token: string }> {
  serverUrl = (await SecureStore.getItemAsync(SERVER_KEY)) ?? DEFAULT_SERVER
  token = (await SecureStore.getItemAsync(TOKEN_KEY)) ?? ""
  return { server: serverUrl, token }
}

export function getServerUrl(): string {
  return serverUrl
}

/**
 * Accepts what people paste: a bare host ("abc.trycloudflare.com"), a site address
 * ("https://abc.trycloudflare.com") or the full API address. Adds https:// (http:// for
 * localhost and LAN addresses) and the /api suffix.
 */
export function normaliseServerUrl(input: string): string {
  let url = input.trim().replace(/\s+/g, "").replace(/\/+$/, "")
  if (!url) return url
  if (!/^https?:\/\//i.test(url)) {
    const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url)
    url = `${local ? "http" : "https"}://${url}`
  }
  url = url.replace(/\/api\/v1$/i, "/api")
  if (!/\/api$/i.test(url)) url = `${url}/api`
  return url
}

export async function setServerUrl(url: string): Promise<void> {
  serverUrl = normaliseServerUrl(url)
  await SecureStore.setItemAsync(SERVER_KEY, serverUrl)
}

/** Calls the server's health check. Resolves with an error message, or null when reachable. */
export async function checkServer(url: string): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const res = await fetch(`${normaliseServerUrl(url)}/v1/health`, { signal: ctrl.signal })
    if (!res.ok) return `The server answered ${res.status}. Check the address.`
    const body = (await res.json()) as { status?: string }
    return body.status === "ok" ? null : "The server is up but its database is not ready."
  } catch {
    return "Cannot reach this address. Check it, and that the tunnel window is still open."
  } finally {
    clearTimeout(timer)
  }
}

export async function setToken(value: string): Promise<void> {
  token = value
  if (value) await SecureStore.setItemAsync(TOKEN_KEY, value)
  else await SecureStore.deleteItemAsync(TOKEN_KEY)
}

export function hasToken(): boolean {
  return token !== ""
}

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  onUnauthorized = fn
}

export class ApiError extends Error {
  status: number
  code: string
  details: Record<string, string[]>

  constructor(status: number, code: string, message: string, details?: Record<string, string[]>) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.details = details ?? {}
  }

  field(name: string): string | undefined {
    return this.details[name]?.[0]
  }

  /** True when the request never reached the server; safe to keep in the Outbox and retry */
  get isNetwork(): boolean {
    return this.status === 0
  }
}

interface ErrorBody {
  code?: string
  message?: string
  details?: Record<string, string[]>
}

const v1 = (path: string) => `${serverUrl}/v1${path}`

function query(params: object): string {
  const parts: string[] = []
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "")
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  }
  return parts.length ? `?${parts.join("&")}` : ""
}

const NETWORK_MESSAGE = "Cannot reach the server. Check the connection and try again."

function failure(status: number, body: ErrorBody): ApiError {
  const err = new ApiError(
    status,
    body.code ?? "HTTP_ERROR",
    body.message ?? `Request failed (${status})`,
    body.details,
  )
  if (status === 401 && token && onUnauthorized) onUnauthorized()
  return err
}

async function request<T>(path: string, init: { method?: string, json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" }
  if (init.json !== undefined) headers["Content-Type"] = "application/json"
  if (token) headers.Authorization = `Bearer ${token}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30_000)
  let res: Response
  try {
    res = await fetch(v1(path), {
      method: init.method ?? "GET",
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      signal: controller.signal,
    })
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_MESSAGE)
  } finally {
    clearTimeout(timer)
  }
  if (res.ok) return (await res.json()) as T
  const body = (await res.json().catch(() => ({}))) as ErrorBody
  throw failure(res.status, body)
}

/** Headers for authenticated image loads (`<Image source={{ uri, headers }} />`) */
export function fileSource(fileId: string): { uri: string, headers: Record<string, string> } {
  return {
    uri: v1(`/files/${encodeURIComponent(fileId)}`),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  }
}

export type UploadPurpose = "vehicle_document" | "auction_document" | "approval_order"

/** Sends a local file as the raw request body, as the web app does (POST /files?purpose=) */
export async function uploadFile(
  localUri: string,
  fileName: string,
  purpose: UploadPurpose,
  mimeType = "image/jpeg",
): Promise<StoredFileInfo> {
  const file = new File(localUri)
  let result: { status: number, body: string }
  try {
    result = await file.upload(v1(`/files?purpose=${purpose}`), {
      httpMethod: "POST",
      uploadType: UploadType.BINARY_CONTENT,
      mimeType,
      headers: {
        "Content-Type": "application/octet-stream",
        "X-File-Name": encodeURIComponent(fileName),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    })
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_MESSAGE)
  }
  let body: unknown = {}
  try {
    body = JSON.parse(result.body)
  } catch {
    body = {}
  }
  if (result.status >= 200 && result.status < 300) return body as StoredFileInfo
  throw failure(result.status, body as ErrorBody)
}

export interface Paginated<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

const id = encodeURIComponent

export const api = {
  login: (employeeId: string, password: string) =>
    request<AuthSession>("/auth/login", { method: "POST", json: { employeeId, password } }),
  me: () => request<User>("/auth/me"),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<AuthSession>("/auth/change-password", {
      method: "POST",
      json: { currentPassword, newPassword },
    }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  vehicles: (filters: VehicleCaseFilters = {}) =>
    request<Paginated<VehicleCaseRow>>(`/vehicles${query(filters)}`),
  vehicleSummary: () => request<VehicleSummary>("/vehicles/summary"),
  noticeBoard: () =>
    request<{ data: NoticeBoardRow[], settings: { intervalDays: number } }>("/vehicles/board"),
  duplicates: (ids: { registrationNumber?: string, chassisNumber?: string, engineNumber?: string }) =>
    request<{ data: DuplicateHit[] }>(`/vehicles/duplicates${query(ids)}`),
  registerVehicle: (input: VehicleRegisterInput) =>
    request<{ id: string, collectionNumber: string, status: string }>("/vehicles", {
      method: "POST",
      json: input,
    }),
  vehicle: (caseId: string) => request<VehicleCaseDetail>(`/vehicles/${id(caseId)}`),
  history: (caseId: string) =>
    request<{ data: CaseHistoryEntry[] }>(`/vehicles/${id(caseId)}/history`),
  addDocuments: (caseId: string, documents: { fileId: string, category: VehicleDocumentCategory }[]) =>
    request<{ data: VehicleDocumentInfo[] }>(`/vehicles/${id(caseId)}/documents`, {
      method: "POST",
      json: { documents },
    }),
  recordTgpau: (caseId: string, input: TgpauInput) =>
    request<unknown>(`/vehicles/${id(caseId)}/tgpau`, { method: "POST", json: input }),
  recordNoticeService: (caseId: string, seq: number, input: ServiceResultInput) =>
    request<unknown>(`/vehicles/${id(caseId)}/notices/${seq}/service`, {
      method: "POST",
      json: input,
    }),

  placeCourtHold: (input: CourtHoldInput) =>
    request<CourtHoldRow>("/court-holds", { method: "POST", json: input }),

  uvSummary: () => request<UvSummary>("/vehicles/uv-summary"),
  auctionDashboard: () => request<AuctionDashboardData>("/auction-requests/dashboard"),
  rtoSummary: () => request<RtoSummary>("/rto-batches/mine/summary"),
  rtoBatches: (filters: { q?: string, page?: number, limit?: number } = {}) =>
    request<Paginated<RtoBatchRow>>(`/rto-batches${query(filters)}`),
  rtoBatch: (batchId: string) => request<RtoBatchDetail>(`/rto-batches/${id(batchId)}`),
  myInspections: (filters: { q?: string, page?: number, limit?: number } = {}) =>
    request<Paginated<InspectionRow>>(`/rto-batches/mine/inspections${query(filters)}`),
  classify: (batchId: string, caseId: string, input: ClassifyInput) =>
    request<RtoBatchDetail>(`/rto-batches/${id(batchId)}/vehicles/${id(caseId)}/classify`, {
      method: "POST",
      json: input,
    }),
  attachCertificate: (
    batchId: string,
    caseId: string,
    input: { fileId: string, certificateNumber?: string, certificateDate?: string },
  ) =>
    request<RtoBatchDetail>(`/rto-batches/${id(batchId)}/vehicles/${id(caseId)}/certificate`, {
      method: "PUT",
      json: input,
    }),
}
