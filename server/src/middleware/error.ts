import type { Request, Response, NextFunction } from "express"

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message)
    this.name = "AppError"
  }
}

interface HttpParserError {
  type?: string
  status?: number
}

export function notFoundHandler(req: Request, _res: Response) {
  throw new AppError(404, "NOT_FOUND", `No route for ${req.method} ${req.path}`)
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      statusCode: err.statusCode,
      details: err.details,
    })
    return
  }

  const parserError = err as HttpParserError
  if (parserError?.type === "entity.too.large") {
    res.status(413).json({ code: "PAYLOAD_TOO_LARGE", message: "Request body is too large", statusCode: 413 })
    return
  }
  if (parserError?.type === "entity.parse.failed") {
    res.status(400).json({ code: "INVALID_JSON", message: "Request body is not valid JSON", statusCode: 400 })
    return
  }

  // Details stay in the server log; the client only gets a generic message
  console.error(`[unhandled error] ${req.method} ${req.originalUrl}`, err)
  res.status(500).json({
    code: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred",
    statusCode: 500,
  })
}
