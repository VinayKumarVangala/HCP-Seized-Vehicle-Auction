/**
 * Outbox: field actions and their evidence wait here until the server accepts them
 * (FEAT_MOBILE §3 "Outbox", §4 control flow). Stored in an encrypted SQLite database
 * (SQLCipher, key in SecureStore). The server re-checks permission, scope and stage on arrival;
 * a refusal is shown with the server's reason and the evidence is kept, never overwritten.
 *
 * The API has no idempotency keys yet (FEAT_MOBILE §1). Until it does, an item whose request
 * was sent but whose answer was lost is checked against the server before it is sent again.
 */
import NetInfo from "@react-native-community/netinfo"
import { randomUUID } from "expo-crypto"
import * as SecureStore from "expo-secure-store"
import * as SQLite from "expo-sqlite"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { AppState } from "react-native"
import type {
  ClassifyInput,
  ServiceResultInput,
  TgpauInput,
  VehicleDocumentCategory,
  VehicleRegisterInput,
} from "@shared/types"
import { api, ApiError, uploadFile, type UploadPurpose } from "./api"
import { useAuth } from "./auth"
import { discardLocal, type Capture } from "./media"

export type OutboxStatus = "waiting" | "sending" | "accepted" | "attention"

export type OutboxPayload =
  | { kind: "register", input: Omit<VehicleRegisterInput, "documents"> }
  | { kind: "attach", caseId: string }
  | { kind: "notice_service", caseId: string, seq: number, input: Omit<ServiceResultInput, "acknowledgmentFileId"> }
  | { kind: "tgpau", caseId: string, input: Omit<TgpauInput, "documentFileId"> }
  | { kind: "classify", batchId: string, caseId: string, input: Omit<ClassifyInput, "certificateFileId"> }
  | { kind: "certificate", batchId: string, caseId: string, input: { certificateNumber?: string, certificateDate?: string } }

export interface OutboxFile extends Capture {
  category: VehicleDocumentCategory | "certificate"
  /** Set once the upload is accepted, so a retry does not upload it again */
  fileId?: string
}

export interface OutboxItem {
  id: string
  userId: string
  title: string
  payload: OutboxPayload
  files: OutboxFile[]
  status: OutboxStatus
  message: string | null
  attempts: number
  /** The action request left the phone at least once without a definite answer */
  posted: boolean
  result: string | null
  createdAt: string
  updatedAt: string
}

interface Row {
  id: string
  user_id: string
  title: string
  payload: string
  files: string
  status: OutboxStatus
  message: string | null
  attempts: number
  posted: number
  result: string | null
  created_at: string
  updated_at: string
}

const KEY_NAME = "svams_outbox_key"

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null

async function dbKey(): Promise<string> {
  let key = await SecureStore.getItemAsync(KEY_NAME)
  if (!key) {
    key = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "")
    await SecureStore.setItemAsync(KEY_NAME, key)
  }
  return key
}

function db(): Promise<SQLite.SQLiteDatabase> {
  dbPromise ??= (async () => {
    const d = await SQLite.openDatabaseAsync("outbox.db")
    await d.execAsync(`PRAGMA key = '${await dbKey()}';`)
    await d.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS outbox (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        payload TEXT NOT NULL,
        files TEXT NOT NULL,
        status TEXT NOT NULL,
        message TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
        posted INTEGER NOT NULL DEFAULT 0,
        result TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`)
    return d
  })()
  return dbPromise
}

const fromRow = (r: Row): OutboxItem => ({
  id: r.id,
  userId: r.user_id,
  title: r.title,
  payload: JSON.parse(r.payload) as OutboxPayload,
  files: JSON.parse(r.files) as OutboxFile[],
  status: r.status,
  message: r.message,
  attempts: r.attempts,
  posted: r.posted === 1,
  result: r.result,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

async function save(item: OutboxItem): Promise<void> {
  const d = await db()
  item.updatedAt = new Date().toISOString()
  await d.runAsync(
    `INSERT OR REPLACE INTO outbox (id, user_id, title, payload, files, status, message, attempts, posted, result, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id,
    item.userId,
    item.title,
    JSON.stringify(item.payload),
    JSON.stringify(item.files),
    item.status,
    item.message,
    item.attempts,
    item.posted ? 1 : 0,
    item.result,
    item.createdAt,
    item.updatedAt,
  )
}

async function loadAll(): Promise<OutboxItem[]> {
  const d = await db()
  const rows = await d.getAllAsync<Row>("SELECT * FROM outbox ORDER BY created_at DESC")
  return rows.map(fromRow)
}

const purposeOf = (p: OutboxPayload): UploadPurpose =>
  p.kind === "classify" || p.kind === "certificate" ? "auction_document" : "vehicle_document"

const fileId = (item: OutboxItem, category: OutboxFile["category"]): string | undefined =>
  item.files.find((f) => f.category === category)?.fileId

/** After a lost answer: did the earlier request already take effect? Returns a result text if so. */
async function alreadyApplied(item: OutboxItem): Promise<string | null> {
  const p = item.payload
  switch (p.kind) {
    case "register": {
      const hits = await api.duplicates({ chassisNumber: p.input.chassisNumber })
      const hit = hits.data.find((h) => h.field === "chassisNumber" && h.caseId)
      return hit ? `Registered as ${hit.collectionNumber}` : null
    }
    case "attach": {
      const v = await api.vehicle(p.caseId)
      const ids = new Set(v.documents.map((d) => d.file.id))
      return item.files.every((f) => f.fileId && ids.has(f.fileId)) ? "Photos attached" : null
    }
    case "notice_service": {
      const v = await api.vehicle(p.caseId)
      const n = v.notices.find((x) => x.noticeSequence === p.seq)
      return n && n.serviceStatus === p.input.serviceStatus ? "Service recorded" : null
    }
    case "tgpau": {
      const v = await api.vehicle(p.caseId)
      const doc = fileId(item, "tgpau_result")
      const hit = v.tgpau.find((t) =>
        doc ? t.documentFileId === doc : t.verificationDate.slice(0, 10) === p.input.verificationDate,
      )
      return hit ? "TGPAU result recorded" : null
    }
    case "classify": {
      const b = await api.rtoBatch(p.batchId)
      const row = b.vehicles.find((x) => x.caseId === p.caseId)
      return row?.classification === p.input.classification && row.inspectionDate === p.input.inspectionDate
        ? `Classified ${row.classification}`
        : null
    }
    case "certificate": {
      const b = await api.rtoBatch(p.batchId)
      const row = b.vehicles.find((x) => x.caseId === p.caseId)
      const doc = fileId(item, "certificate")
      return doc && row?.certificateFileId === doc ? "Certificate attached" : null
    }
  }
}

async function perform(item: OutboxItem): Promise<string> {
  const p = item.payload
  switch (p.kind) {
    case "register": {
      const documents = item.files
        .filter((f): f is OutboxFile & { fileId: string, category: VehicleDocumentCategory } =>
          Boolean(f.fileId) && f.category !== "certificate",
        )
        .map((f) => ({ fileId: f.fileId, category: f.category }))
      const r = await api.registerVehicle({ ...p.input, documents })
      return `Registered as ${r.collectionNumber}`
    }
    case "attach": {
      const documents = item.files
        .filter((f): f is OutboxFile & { fileId: string, category: VehicleDocumentCategory } =>
          Boolean(f.fileId) && f.category !== "certificate",
        )
        .map((f) => ({ fileId: f.fileId, category: f.category }))
      await api.addDocuments(p.caseId, documents)
      return `${documents.length} file(s) attached`
    }
    case "notice_service":
      await api.recordNoticeService(p.caseId, p.seq, {
        ...p.input,
        acknowledgmentFileId: fileId(item, "notice_acknowledgement"),
      })
      return "Service recorded"
    case "tgpau":
      await api.recordTgpau(p.caseId, { ...p.input, documentFileId: fileId(item, "tgpau_result") })
      return "TGPAU result recorded"
    case "classify": {
      await api.classify(p.batchId, p.caseId, {
        ...p.input,
        certificateFileId: fileId(item, "certificate"),
      })
      return `Classified ${p.input.classification}`
    }
    case "certificate": {
      const doc = fileId(item, "certificate")
      if (!doc) throw new Error("The certificate file is missing")
      await api.attachCertificate(p.batchId, p.caseId, { fileId: doc, ...p.input })
      return "Certificate attached"
    }
  }
}

/** Errors worth retrying later: no connection, server trouble, or an expired session */
const transient = (e: unknown) =>
  e instanceof ApiError && (e.isNetwork || e.status >= 500 || e.status === 401 || e.status === 429)

function describe(e: unknown): string {
  if (e instanceof ApiError) {
    const fields = Object.entries(e.details)
      .map(([k, v]) => `${k}: ${v[0]}`)
      .join("; ")
    return fields ? `${e.message} (${fields})` : e.message
  }
  return e instanceof Error ? e.message : "Unexpected error"
}

async function sendOne(item: OutboxItem): Promise<void> {
  item.status = "sending"
  item.attempts += 1
  item.message = null
  await save(item)
  try {
    for (const f of item.files) {
      if (f.fileId) continue
      const stored = await uploadFile(f.uri, f.fileName, purposeOf(item.payload), f.mimeType)
      f.fileId = stored.id
      await save(item)
    }
    const done = item.posted ? await alreadyApplied(item) : null
    if (done) {
      item.result = done
    } else {
      item.posted = true
      await save(item)
      try {
        item.result = await perform(item)
      } catch (e) {
        // A definite answer from the server means the request was not applied
        if (e instanceof ApiError && !e.isNetwork) item.posted = false
        throw e
      }
    }
    item.status = "accepted"
    item.message = null
    for (const f of item.files) discardLocal(f.uri)
  } catch (e) {
    item.status = transient(e) ? "waiting" : "attention"
    item.message = describe(e)
  }
  await save(item)
}

interface OutboxState {
  items: OutboxItem[]
  /** Items of the signed-in user not yet accepted */
  pending: number
  online: boolean
  busy: boolean
  lastSync: string | null
  add: (title: string, payload: OutboxPayload, files: OutboxFile[]) => Promise<OutboxItem>
  sendNow: () => Promise<void>
  retry: (id: string) => Promise<void>
  discard: (id: string) => Promise<void>
  clearAccepted: () => Promise<void>
}

const OutboxContext = createContext<OutboxState | null>(null)

export function OutboxProvider({ children }: { children: ReactNode }) {
  const { user, phase } = useAuth()
  const [items, setItems] = useState<OutboxItem[]>([])
  const [online, setOnline] = useState(true)
  const [busy, setBusy] = useState(false)
  const [lastSync, setLastSync] = useState<string | null>(null)
  const running = useRef(false)

  // Each officer sees only their own items on a shared phone
  const userId = user?.id
  const refresh = useCallback(
    async () => setItems(userId ? (await loadAll()).filter((i) => i.userId === userId) : []),
    [userId],
  )

  const sendNow = useCallback(async () => {
    if (running.current || !user || phase !== "ready") return
    running.current = true
    setBusy(true)
    try {
      const all = await loadAll()
      // Oldest first, only this user's items; items needing attention wait for the officer
      const queue = all
        .filter((i) => i.userId === user.id && (i.status === "waiting" || i.status === "sending"))
        .reverse()
      for (const item of queue) {
        await sendOne(item)
        await refresh()
        if (item.status === "waiting") break // still offline or session ended: try later
      }
      setLastSync(new Date().toISOString())
    } finally {
      running.current = false
      setBusy(false)
      await refresh()
    }
  }, [user, phase, refresh])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      const up = s.isConnected !== false && s.isInternetReachable !== false
      setOnline(up)
      if (up) void sendNow()
    })
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void sendNow()
    })
    return () => {
      unsub()
      sub.remove()
    }
  }, [sendNow])

  useEffect(() => {
    if (phase === "ready") void sendNow()
  }, [phase, sendNow])

  const add = useCallback(
    async (title: string, payload: OutboxPayload, files: OutboxFile[]) => {
      if (!user) throw new Error("Sign in first")
      const now = new Date().toISOString()
      const item: OutboxItem = {
        id: randomUUID(),
        userId: user.id,
        title,
        payload,
        files,
        status: "waiting",
        message: null,
        attempts: 0,
        posted: false,
        result: null,
        createdAt: now,
        updatedAt: now,
      }
      await save(item)
      await refresh()
      void sendNow()
      return item
    },
    [user, refresh, sendNow],
  )

  const retry = useCallback(
    async (id: string) => {
      const item = (await loadAll()).find((i) => i.id === id)
      if (!item) return
      item.status = "waiting"
      await save(item)
      await sendNow()
    },
    [sendNow],
  )

  const discard = useCallback(
    async (id: string) => {
      const d = await db()
      const item = (await loadAll()).find((i) => i.id === id)
      if (item) for (const f of item.files) discardLocal(f.uri)
      await d.runAsync("DELETE FROM outbox WHERE id = ?", id)
      await refresh()
    },
    [refresh],
  )

  const clearAccepted = useCallback(async () => {
    const d = await db()
    await d.runAsync("DELETE FROM outbox WHERE status = 'accepted' AND user_id = ?", userId ?? "")
    await refresh()
  }, [refresh, userId])

  const pending = items.filter((i) => i.status !== "accepted").length

  const value = useMemo<OutboxState>(
    () => ({ items, pending, online, busy, lastSync, add, sendNow, retry, discard, clearAccepted }),
    [items, pending, online, busy, lastSync, add, sendNow, retry, discard, clearAccepted],
  )

  return <OutboxContext.Provider value={value}>{children}</OutboxContext.Provider>
}

export function useOutbox(): OutboxState {
  const ctx = useContext(OutboxContext)
  if (!ctx) throw new Error("useOutbox must be used inside OutboxProvider")
  return ctx
}
