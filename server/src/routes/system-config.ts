// Workflow settings (Super Admin). Only known keys can be written, each with its own rule.

import { Router } from "express"

import { z } from "zod"

import { asc, eq } from "drizzle-orm"

import { db } from "../db/index.js"

import { systemConfig } from "../db/schema/index.js"

import { validate } from "../lib/validate.js"

import { requireAuth } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { requirePermission } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

const router = Router()

const intRange = (min: number, max: number) =>
  z.string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number")
    .refine((v) => +v >= min && +v <= max, `Between ${min} and ${max}`)

const RULES: Record<string, z.ZodType<string>> = {
  notice_interval_days: intRange(1, 90),

  notice_interval_basis: z.enum(["issue", "service"]),

  claim_period_days: intRange(30, 730),

  payment_deadline_days: intRange(1, 90),

  reclaim_visit_days: intRange(1, 60),

  claim_documents: z

    .string()

    .trim()

    .min(3, "List at least one document")

    .max(1000)

    .refine((v) => !/[<>]/.test(v), "Do not use < or >"),

  public_helpline: z

    .string()

    .trim()

    .regex(/^$|^[0-9+\- ]{3,20}$/, "Enter a phone number, or leave it empty"),

  public_show_reserve: z.enum(["yes", "no"]),
}

router.get("/", requireAuth, async (_req, res) => {
  const rows = await db

    .select({
      key: systemConfig.key,

      value: systemConfig.value,

      description: systemConfig.description,

      updatedAt: systemConfig.updatedAt,
    })

    .from(systemConfig)

    .orderBy(asc(systemConfig.key))

  res.json(rows)
})

const updateSchema = z.object({ value: z.string().max(1000) })

router.put(
  "/:key",
  requireAuth,
  requirePermission("config:manage"),
  validate(updateSchema),
  async (req, res) => {
    const key = req.params.key as string

    const rule = RULES[key]

    if (!rule) throw new AppError(404, "NOT_FOUND", "Unknown setting")

    const parsed = rule.safeParse(
      (req.body as z.infer<typeof updateSchema>).value,
    )

    if (!parsed.success) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        value: parsed.error.issues.map((i) => i.message),
      })
    }

    const [before] = await db
      .select()
      .from(systemConfig)
      .where(eq(systemConfig.key, key))
      .limit(1)

    if (!before) throw new AppError(404, "NOT_FOUND", "Unknown setting")

    const [after] = await db

      .update(systemConfig)

      .set({
        value: parsed.data,
        updatedBy: req.user!.sub,
        updatedAt: new Date(),
      })

      .where(eq(systemConfig.key, key))

      .returning()

    await logActivity(req, {
      action: "config.update",

      summary: `Changed ${key} from ${before.value} to ${parsed.data}`,

      entityType: "system_config",

      entityId: key,

      entityRef: key,

      before: { value: before.value },

      after: { value: parsed.data },
    })

    res.json({
      key: after!.key,
      value: after!.value,
      description: after!.description,
      updatedAt: after!.updatedAt,
    })
  },
)

export default router
