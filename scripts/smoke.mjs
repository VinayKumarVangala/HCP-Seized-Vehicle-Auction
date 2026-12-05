#!/usr/bin/env node
// SVAMS smoke test (docs/FEATv3.md §11 v3.7). Node 20+, no dependencies.
//
//   node scripts/smoke.mjs [baseUrl]              read-only checks; safe against production
//   node scripts/smoke.mjs [baseUrl] --workflow   + full police → auction workflow (development only)
//
// baseUrl defaults to http://localhost:8080 (the web container; /api is proxied to the API).
// Read-only mode signs in only when SMOKE_USER and SMOKE_PASSWORD are set (e.g. the Super Admin),
// and creates nothing. Workflow mode needs the demo accounts (SEED_DEMO=true, passwords in
// SETUP.md §4.1), creates test vehicles and runs `docker compose exec db psql` once to end a claim
// period, so run it from the repository root on a development stack only.
// Sign-ins are rate-limited: the API allows 10 per 15 minutes per address (`docker compose restart
// api` resets it) and nginx 10 auth requests a minute, so the script spaces its auth calls 6 s apart.
import { execSync } from "node:child_process"

const args = process.argv.slice(2)
const workflow = args.includes("--workflow")
const base = (
  args.find((a) => !a.startsWith("--")) ?? "http://localhost:8080"
).replace(/\/$/, "")
const API = `${base}/api/v1`

let failed = 0
let passed = 0

// nginx allows 10 /auth/ requests a minute per address (burst 10): keep 6 s between them
let lastAuth = 0
const paceAuth = async () => {
  const wait = lastAuth + 6100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  lastAuth = Date.now()
}

const call = async (method, path, { token, body, raw, name } = {}) => {
  if (path.startsWith("/auth/")) await paceAuth()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (raw) {
    headers["Content-Type"] = "application/octet-stream"
    headers["X-File-Name"] = name
  } else if (body) headers["Content-Type"] = "application/json"
  const r = await fetch(path.startsWith("http") ? path : API + path, {
    method,
    headers,
    body: raw ?? (body && JSON.stringify(body)),
  })
  const type = r.headers.get("content-type") ?? ""
  const data = type.includes("json") ? await r.json() : await r.text()
  return { status: r.status, data, headers: r.headers }
}

const check = (label, ok, detail = "") => {
  if (ok) passed++
  else failed++
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${label}${ok || !detail ? "" : `  → ${detail}`}`,
  )
  return ok
}

/** Calls the API and checks the status; returns the body */
const expect = async (label, want, method, path, opts) => {
  const r = await call(method, path, opts)
  const wants = Array.isArray(want) ? want : [want]
  check(
    label,
    wants.includes(r.status),
    `${r.status} ${JSON.stringify(r.data).slice(0, 240)}`,
  )
  return r.data
}

/* ── Read-only checks ─────────────────────────────────────────────────────── */

console.log(
  `SVAMS smoke test against ${base}${workflow ? " (with workflow)" : ""}\n`,
)

const home = await call("GET", `${base}/`)
check(
  "public portal page is served",
  home.status === 200 && String(home.data).includes('<div id="root">'),
)
for (const h of [
  "content-security-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
])
  check(`security header ${h}`, Boolean(home.headers.get(h)))
check(
  "login route falls back to the app",
  (await call("GET", `${base}/login`)).status === 200,
)

const health = await call("GET", "/health")
check(
  "API and database healthy",
  health.status === 200 && health.data.db === "ok",
  JSON.stringify(health.data),
)

await expect("public metadata", 200, "GET", "/public/meta")
const list = await expect("public vehicle list", 200, "GET", "/public/vehicles")
const leaked = (list.data ?? []).flatMap((v) =>
  [
    "chassisNumber",
    "engineNumber",
    "ownerName",
    "ownerAddress",
    "ownerPhone",
  ].filter((k) => k in v),
)
check(
  "public list hides owner and full chassis",
  leaked.length === 0,
  leaked.join(","),
)
await expect(
  "short public search refused",
  400,
  "GET",
  "/public/vehicles?q=TS13",
)
await expect("staff API needs a session", 401, "GET", "/vehicles")
await expect(
  "files need a session",
  401,
  "GET",
  "/files/00000000-0000-4000-8000-000000000000",
)
await expect("unknown API path answers 404", 404, "GET", "/no-such-endpoint")
await expect("wrong password refused", 401, "POST", "/auth/login", {
  body: { employeeId: "SMOKE-NO-SUCH-USER", password: "Wrong-password-1" },
})

if (process.env.SMOKE_USER && process.env.SMOKE_PASSWORD) {
  const s = await expect("staff sign-in", 200, "POST", "/auth/login", {
    body: {
      employeeId: process.env.SMOKE_USER,
      password: process.env.SMOKE_PASSWORD,
    },
  })
  if (s.token) {
    const me = await expect("session profile", 200, "GET", "/auth/me", {
      token: s.token,
    })
    console.log(`      signed in as ${me.user?.role ?? me.role ?? "?"}`)
    if (s.mustChangePassword ?? s.user?.mustChangePassword) {
      // First sign-in of a production account: everything but the password change is refused
      console.log(
        "      the account must change its password first (expected on a fresh production start)",
      )
      await expect(
        "other calls refused until the password is changed",
        403,
        "GET",
        "/activity-logs?limit=1",
        { token: s.token },
      )
    } else
      await expect(
        "activity log readable",
        200,
        "GET",
        "/activity-logs?limit=1",
        { token: s.token },
      )
    await expect("sign out", [200, 204], "POST", "/auth/logout", {
      token: s.token,
    })
  }
}

/* ── Workflow (development only) ──────────────────────────────────────────── */

if (workflow) {
  console.log(
    "\nWorkflow: register → notices → proclamation → hand-off → inspection → proofs → proposal → auction\n",
  )
  const PW = {
    "SHO-CHARMINAR": "Charminar@2026",
    "PA-SOUTH": "PaSouth@2026",
    "RTO-01": "Inspector@2026",
    "AI-01": "Incharge@2026",
    "AA-01": "AucAdmin@2026",
  }
  const login = async (id) =>
    (
      await expect(`sign in ${id}`, 200, "POST", "/auth/login", {
        body: { employeeId: id, password: PW[id] },
      })
    ).token
  const sho = await login("SHO-CHARMINAR")
  const pa = await login("PA-SOUTH")
  const rto = await login("RTO-01")
  const ai = await login("AI-01")
  const aa = await login("AA-01")
  if (![sho, pa, rto, ai, aa].every(Boolean)) {
    console.log(
      "Demo accounts unavailable: is SEED_DEMO=true, or is the login limit reached?",
    )
    process.exit(1)
  }
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
  const day = (offset) =>
    new Date(Date.parse("2026-08-01") + offset * 86_400_000)
      .toISOString()
      .slice(0, 10)
  const sfx = String(Date.now()).slice(-5)
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  )
  const pdf = Buffer.from("JVBERi0xLjQKJSVFT0YK", "base64")
  const upload = async (token, purpose, name, bytes = pdf) =>
    (
      await call("POST", `/files?purpose=${purpose}`, {
        token,
        raw: bytes,
        name,
      })
    ).data

  // Police stage: two vehicles to unclaimed
  const cases = []
  for (const [i, make, model, type] of [
    [1, "Honda", "Activa", "2W"],
    [2, "Maruti", "Swift", "LMV"],
  ]) {
    const front = await upload(sho, "vehicle_document", `front${i}.png`, png)
    const rear = await upload(sho, "vehicle_document", `rear${i}.png`, png)
    const c = await expect(`register vehicle ${i}`, 201, "POST", "/vehicles", {
      token: sho,
      body: {
        registrationNumber: `TS 13 SM ${sfx.slice(-3)}${i}`,
        chassisNumber: `ME4SMOKE${sfx}${i}`,
        vehicleType: type,
        make,
        model,
        color: "Grey",
        ownerName: "Unknown",
        ownerAddress: "Not known",
        collectionNature: "Abandoned",
        collectionDate: day(0),
        collectionLocation: "Near Charminar",
        storageLocation: "Station yard",
        documents: [
          { fileId: front.id, category: "photo_front" },
          { fileId: rear.id, category: "photo_rear" },
        ],
      },
    })
    await expect(
      `TGPAU clear ${i}`,
      [200, 201],
      "POST",
      `/vehicles/${c.id}/tgpau`,
      {
        token: sho,
        body: {
          verificationResult: "clear",
          verificationDate: day(4),
          referenceNumber: `TGPAU/${sfx}/${i}`,
        },
      },
    )
    for (const n of [1, 2, 3]) {
      await expect(
        `notice ${n} (${i})`,
        [200, 201],
        "POST",
        `/vehicles/${c.id}/notices`,
        {
          token: sho,
          body: { deliveryMethod: "registered_post", issueDate: day(n * 10) },
        },
      )
      await expect(
        `notice ${n} served (${i})`,
        [200, 201],
        "POST",
        `/vehicles/${c.id}/notices/${n}/service`,
        {
          token: sho,
          body: {
            serviceStatus: "returned_undelivered",
            serviceDate: day(n * 10 + 3),
            returnedReason: "Addressee not found",
          },
        },
      )
    }
    await expect(
      `mark unclaimed ${i}`,
      [200, 201],
      "POST",
      `/vehicles/${c.id}/unclaimed`,
      { token: sho, body: { notes: "No response" } },
    )
    cases.push({ id: c.id, ref: c.collectionNumber })
  }
  const [road, scrap] = cases

  // UV Cell: proclamation, CP order, publication, hand-off
  const pb = await expect(
    "proclamation batch",
    201,
    "POST",
    "/proclamation-batches",
    { token: pa, body: { caseIds: cases.map((c) => c.id) } },
  )
  await expect(
    "submit batch",
    200,
    "POST",
    `/proclamation-batches/${pb.id}/submit`,
    { token: pa },
  )
  const cpFile = await upload(pa, "approval_order", "cp.pdf")
  const cp = await expect("record CP order", 201, "POST", "/approval-orders", {
    token: pa,
    body: {
      orderType: "proclamation",
      referenceNo: `CP/PROC/SMOKE/${sfx}`,
      orderDate: today,
      authority: "Commissioner of Police",
      outcome: "approved",
      fileId: cpFile.id,
    },
  })
  await expect(
    "apply CP order",
    200,
    "POST",
    `/proclamation-batches/${pb.id}/cp-order`,
    { token: pa, body: { approvalOrderId: cp.id } },
  )
  await expect(
    "publish proclamation",
    200,
    "POST",
    `/proclamation-batches/${pb.id}/publish`,
    {
      token: pa,
      body: {
        publicationDate: today,
        pressNoteReference: "Smoke test",
        claimPeriodDays: 30,
      },
    },
  )
  execSync(
    `docker compose exec -T db psql -U svams_user -d svams -c "update proclamation_batches set claim_period_end_date = now() - interval '1 day' where id='${pb.id}'"`,
    { stdio: "ignore" },
  )
  await expect(
    "hand-off to auction",
    200,
    "POST",
    `/proclamation-batches/${pb.id}/hand-off`,
    { token: pa },
  )

  // Auction Inspector: classification and certificate proof
  const rb = await expect("RTO batch", 201, "POST", "/rto-batches", {
    token: aa,
    body: { rtoOffice: "RTO Khairatabad", caseIds: cases.map((c) => c.id) },
  })
  const inspectors = await expect(
    "inspector list",
    200,
    "GET",
    "/rto-batches/inspectors",
    { token: aa },
  )
  const inspector =
    inspectors.find((i) => i.employeeId === "RTO-01") ?? inspectors[0]
  await expect(
    "forward to Auction Inspector",
    200,
    "POST",
    `/rto-batches/${rb.id}/forward`,
    { token: aa, body: { inspectorId: inspector.id } },
  )
  await expect(
    "classify roadworthy",
    200,
    "POST",
    `/rto-batches/${rb.id}/vehicles/${road.id}/classify`,
    {
      token: rto,
      body: {
        classification: "roadworthy",
        inspectionDate: today,
        chassisMatches: true,
      },
    },
  )
  await expect(
    "classify scrap",
    200,
    "POST",
    `/rto-batches/${rb.id}/vehicles/${scrap.id}/classify`,
    {
      token: rto,
      body: {
        classification: "scrap",
        inspectionDate: today,
        chassisMatches: true,
      },
    },
  )
  const cert = await upload(rto, "auction_document", "certificate.pdf")
  await expect(
    "certificate by Auction Admin refused",
    403,
    "PUT",
    `/rto-batches/${rb.id}/vehicles/${road.id}/certificate`,
    { token: aa, body: { fileId: cert.id } },
  )
  await expect(
    "certificate proof (roadworthy)",
    200,
    "PUT",
    `/rto-batches/${rb.id}/vehicles/${road.id}/certificate`,
    { token: rto, body: { fileId: cert.id } },
  )

  // Auction Incharge: valuation without its report yet
  await expect(
    "valuation by Auction Admin refused",
    403,
    "PUT",
    `/valuations/${road.id}`,
    {
      token: aa,
      body: {
        assessedValue: 20000,
        valuationDate: today,
        valuerName: "Committee",
      },
    },
  )
  const val = await expect(
    "valuation recorded",
    200,
    "PUT",
    `/valuations/${road.id}`,
    {
      token: ai,
      body: {
        assessedValue: 20000,
        valuationDate: today,
        valuerName: "Valuation committee",
      },
    },
  )
  check(
    "valuation flagged until its report is uploaded",
    val.missing?.includes("Valuation report"),
    JSON.stringify(val.missing),
  )

  // Proposal: caution, then acknowledged; CP order likewise
  const prop = await expect(
    "disposal proposal",
    201,
    "POST",
    "/disposal-proposals",
    {
      token: aa,
      body: {
        items: [
          { caseId: road.id, reservePrice: 18000 },
          { caseId: scrap.id, reservePrice: 3000 },
        ],
      },
    },
  )
  await expect(
    "submit cautions about missing proofs",
    409,
    "POST",
    `/disposal-proposals/${prop.id}/submit`,
    { token: aa },
  )
  await expect(
    "submit acknowledged",
    200,
    "POST",
    `/disposal-proposals/${prop.id}/submit`,
    { token: aa, body: { acknowledgeMissingProof: true } },
  )
  const orderFile = await upload(aa, "approval_order", "cp-disposal.pdf")
  const order = await expect(
    "CP disposal order",
    201,
    "POST",
    "/approval-orders",
    {
      token: aa,
      body: {
        orderType: "committee_proceeding",
        referenceNo: `CP/DISP/SMOKE/${sfx}`,
        orderDate: today,
        authority: "Commissioner of Police",
        outcome: "approved",
        fileId: orderFile.id,
        linkedType: "disposal_proposal",
        linkedId: prop.id,
      },
    },
  )
  await expect(
    "apply order cautions",
    409,
    "POST",
    `/disposal-proposals/${prop.id}/cp-order`,
    { token: aa, body: { approvalOrderId: order.id } },
  )
  await expect(
    "apply order acknowledged",
    200,
    "POST",
    `/disposal-proposals/${prop.id}/cp-order`,
    {
      token: aa,
      body: { approvalOrderId: order.id, acknowledgeMissingProof: true },
    },
  )

  // Auction event: scheduling needs the proofs
  const ev = await expect("auction event", 201, "POST", "/sale-events", {
    token: aa,
    body: {
      title: "Smoke test auction",
      venue: "CAR HQ, Petlaburj",
      eventDate: today,
      paymentDays: 7,
    },
  })
  await expect("add lot", 200, "POST", `/sale-events/${ev.id}/lots`, {
    token: aa,
    body: { items: [{ caseId: road.id }] },
  })
  await expect(
    "schedule refused without valuation report",
    409,
    "POST",
    `/sale-events/${ev.id}/schedule`,
    { token: aa },
  )
  const report = await upload(ai, "auction_document", "valuation.pdf")
  await expect(
    "valuation report uploaded",
    200,
    "PUT",
    `/valuations/${road.id}`,
    {
      token: ai,
      body: {
        assessedValue: 21000,
        valuationDate: today,
        valuerName: "Valuation committee",
        reportFileId: report.id,
      },
    },
  )
  const scheduled = await expect(
    "schedule",
    200,
    "POST",
    `/sale-events/${ev.id}/schedule`,
    { token: aa },
  )
  const lot = scheduled.lots?.[0]
  await expect(
    "result: sold",
    200,
    "PUT",
    `/sale-events/${ev.id}/lots/${lot.lotId}/result`,
    {
      token: ai,
      body: {
        result: "sold",
        buyerName: "Smoke Buyer",
        buyerIdType: "aadhaar",
        buyerIdNumber: "123412341234",
        buyerPhone: "9876543210",
        amount: 25000,
      },
    },
  )
  await expect(
    "close cautions about sale proof and bid evaluation",
    409,
    "POST",
    `/sale-events/${ev.id}/close`,
    { token: aa },
  )
  const sale = await upload(ai, "auction_document", "sale.pdf")
  await expect(
    "sale proof",
    200,
    "PUT",
    `/sale-events/${ev.id}/lots/${lot.lotId}/sale-proof`,
    { token: ai, body: { fileId: sale.id } },
  )
  const bids = await upload(ai, "auction_document", "bids.pdf")
  await expect(
    "bid evaluation sheet",
    200,
    "PUT",
    `/sale-events/${ev.id}/bid-evaluation`,
    { token: ai, body: { fileId: bids.id } },
  )
  await expect("close event", 200, "POST", `/sale-events/${ev.id}/close`, {
    token: aa,
  })
  const log = await expect(
    "activity log",
    200,
    "GET",
    `/activity-logs?entityId=${road.id}&limit=100`,
    { token: aa },
  )
  const actions = new Set((log.data ?? []).map((a) => a.action))
  check(
    "proof uploads are logged",
    ["rto.certificate", "valuation.record", "lot.sale-proof"].every((a) =>
      actions.has(a),
    ),
    [...actions].join(","),
  )
  console.log(
    `\n      vehicles ${road.ref}, ${scrap.ref} · proposal ${prop.proposalNumber ?? prop.id} · event ${ev.eventNumber ?? ev.id}`,
  )
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
