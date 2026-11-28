import { Router } from "express"
import authRouter from "./auth.js"
import departmentsRouter, { policeStationsRouter } from "./departments.js"
import vehiclesRouter from "./vehicles.js"
import collectionRecordsRouter from "./collection-records.js"
import tgpauRouter from "./tgpau.js"
import noticesRouter, { noticeRulesRouter, eligibilityRouter } from "./notices.js"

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

export default router
