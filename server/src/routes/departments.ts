import { Router } from "express"
import { db } from "../db/index.js"
import { departments } from "../db/schema/index.js"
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
