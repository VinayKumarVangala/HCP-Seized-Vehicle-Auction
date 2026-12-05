import { Router } from "express"

import authRouter from "./auth.js"

import departmentsRouter from "./departments.js"

import { orgRouter, policeStationsRouter } from "./org.js"

import usersRouter from "./users.js"

import systemConfigRouter from "./system-config.js"

import vehiclesRouter from "./vehicles.js"

import proclamationsRouter from "./proclamations.js"

import claimsRouter from "./claims.js"

import courtHoldsRouter from "./court-holds.js"

import rtoBatchesRouter from "./rto-batches.js"

import disposalProposalsRouter from "./disposal-proposals.js"

import saleEventsRouter from "./sale-events.js"

import auctionRequestsRouter from "./auction-requests.js"

import scrapDisposalsRouter from "./scrap-disposals.js"

import publicRouter from "./public.js"

import reclaimRequestsRouter from "./reclaim-requests.js"
import valuationsRouter from "./valuations.js"

import activityLogsRouter from "./activity-logs.js"

import importsRouter from "./imports.js"

import exportsRouter from "./exports.js"

import { approvalOrdersRouter, filesRouter } from "./approval-orders.js"

import { pool } from "../db/index.js"

const router = Router()

router.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1")

    res.json({ status: "ok", db: "ok", timestamp: new Date().toISOString() })
  } catch {
    res

      .status(503)

      .json({
        status: "degraded",

        db: "unreachable",

        timestamp: new Date().toISOString(),
      })
  }
})

router.use("/public", publicRouter)

router.use("/auth", authRouter)

router.use("/activity-logs", activityLogsRouter)

router.use("/users", usersRouter)

router.use("/org", orgRouter)

router.use("/system-config", systemConfigRouter)

router.use("/imports", importsRouter)

router.use("/exports", exportsRouter)

router.use("/files", filesRouter)

router.use("/approval-orders", approvalOrdersRouter)

router.use("/departments", departmentsRouter)

router.use("/police-stations", policeStationsRouter)

router.use("/vehicles", vehiclesRouter)

router.use("/proclamation-batches", proclamationsRouter)

router.use("/court-holds", courtHoldsRouter)

router.use("/claims", claimsRouter)

router.use("/rto-batches", rtoBatchesRouter)

router.use("/disposal-proposals", disposalProposalsRouter)

router.use("/sale-events", saleEventsRouter)

router.use("/auction-requests", auctionRequestsRouter)

router.use("/scrap-disposals", scrapDisposalsRouter)

router.use("/reclaim-requests", reclaimRequestsRouter)

router.use("/valuations", valuationsRouter)

export default router
