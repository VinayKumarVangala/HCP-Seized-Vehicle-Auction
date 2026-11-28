import { Router } from "express"
import authRouter from "./auth.js"
import departmentsRouter, { policeStationsRouter } from "./departments.js"
import vehiclesRouter from "./vehicles.js"
import collectionRecordsRouter from "./collection-records.js"
import tgpauRouter from "./tgpau.js"
import noticesRouter, { noticeRulesRouter, eligibilityRouter } from "./notices.js"
import unclaimedRouter from "./unclaimed.js"
import proclamationsRouter from "./proclamations.js"
import claimsRouter from "./claims.js"
import rtoRouter from "./rto.js"
import auctionProposalsRouter from "./auction-proposals.js"
import auctionEventsRouter from "./auction-events.js"
import saleConfirmationsRouter from "./sale-confirmations.js"
import emdRefundsRouter from "./emd-refunds.js"

const router = Router()

router.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() })
})

router.use("/auth", authRouter)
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
