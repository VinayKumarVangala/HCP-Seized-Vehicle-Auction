import { Router } from "express"
import authRouter from "./auth.js"
import departmentsRouter, { policeStationsRouter } from "./departments.js"
import vehiclesRouter from "./vehicles.js"
import collectionRecordsRouter from "./collection-records.js"

const router = Router()

router.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() })
})

router.use("/auth", authRouter)
router.use("/departments", departmentsRouter)
router.use("/police-stations", policeStationsRouter)
router.use("/vehicles", vehiclesRouter)
router.use("/collection-records", collectionRecordsRouter)

export default router
