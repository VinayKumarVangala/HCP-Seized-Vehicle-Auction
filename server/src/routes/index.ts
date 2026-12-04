import { Router } from "express"

import authRouter from "./auth.js"

import departmentsRouter from "./departments.js"

import { orgRouter, policeStationsRouter } from "./org.js"

import usersRouter from "./users.js"

import systemConfigRouter from "./system-config.js"

import vehiclesRouter from "./vehicles.js"

import collectionRecordsRouter from "./collection-records.js"

import tgpauRouter from "./tgpau.js"

import noticesRouter, {
  noticeRulesRouter,
  eligibilityRouter,
} from "./notices.js"

import unclaimedRouter from "./unclaimed.js"

import proclamationsRouter from "./proclamations.js"

import claimsRouter from "./claims.js"

import rtoRouter from "./rto.js"

import auctionProposalsRouter from "./auction-proposals.js"

import auctionEventsRouter from "./auction-events.js"

import saleConfirmationsRouter from "./sale-confirmations.js"

import emdRefundsRouter from "./emd-refunds.js"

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

router.use("/collection-records", collectionRecordsRouter)

router.use("/tgpau-verifications", tgpauRouter)

router.use("/notices", noticesRouter)

router.use("/notice-rules", noticeRulesRouter)

router.use("/eligibility", eligibilityRouter)

router.use("/unclaimed-classifications", unclaimedRouter)

router.use("/proclamation-batches", proclamationsRouter)

router.use("/ownership-claims", claimsRouter)

router.use("/rto", rtoRouter)

router.use("/auction-proposals", auctionProposalsRouter)

router.use("/auction-events", auctionEventsRouter)

router.use("/sale-confirmations", saleConfirmationsRouter)

router.use("/emd-refunds", emdRefundsRouter)

export default router
