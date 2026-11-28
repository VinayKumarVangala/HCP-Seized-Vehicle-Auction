import { Router } from "express"
import { db } from "../db/index.js"
import { departments, policeStations } from "../db/schema/index.js"
import { eq } from "drizzle-orm"
import { requireAuth } from "../middleware/auth.js"

const router = Router()

router.get("/", requireAuth, async (_req, res) => {
  const rows = await db
    .select()
    .from(departments)
    .where(eq(departments.isActive, true))
  res.json(rows)
})

export default router

export const policeStationsRouter = Router()

policeStationsRouter.get("/", requireAuth, async (_req, res) => {
  const rows = await db
    .select()
    .from(policeStations)
    .where(eq(policeStations.isActive, true))
  res.json(rows)
})

policeStationsRouter.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(policeStations)
    .where(eq(policeStations.id, req.params.id as string))
    .limit(1)
  if (!row) res.status(404).json({ code: "NOT_FOUND", message: "Police station not found" })
  else res.json(row)
})
