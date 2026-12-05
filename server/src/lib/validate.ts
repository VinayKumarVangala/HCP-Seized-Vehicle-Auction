import type { Request, Response, NextFunction } from "express"
import { z, ZodSchema, ZodError } from "zod"
import { AppError } from "../middleware/error.js"

export function validate<T>(schema: ZodSchema<T>, source: "body" | "query" = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const details = formatZodError(result.error)
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", details)
    }
    // Express 5 exposes req.query as a getter, so replace it instead of assigning
    Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true, enumerable: true })
    next()
  }
}

const uuid = z.string().uuid()

// Route ids that are not UUIDs can never match a row; answer 404 instead of a DB error
export function idParam(req: Request, name = "id"): string {
  const parsed = uuid.safeParse(req.params[name])
  if (!parsed.success) throw new AppError(404, "NOT_FOUND", "Record not found")
  return parsed.data
}

function formatZodError(err: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "root"
    out[key] ??= []
    out[key].push(issue.message)
  }
  return out
}
