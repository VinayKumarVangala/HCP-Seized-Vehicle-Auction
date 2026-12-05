import { config, isProduction } from "./config.js"

import express from "express"

import cors from "cors"

import helmet from "helmet"

import rateLimit from "express-rate-limit"

import routes from "./routes/index.js"

import { errorHandler, notFoundHandler, AppError } from "./middleware/error.js"

import { bootstrap } from "./db/bootstrap.js"

import { pool } from "./db/index.js"

import { startClaimPeriodSweep } from "./lib/proclamations.js"

const app = express()

app.disable("x-powered-by")

app.set("trust proxy", config.TRUST_PROXY)

app.use(helmet())

const allowedOrigins = config.CORS_ORIGINS.split(",")

  .map((s) => s.trim())

  .filter(Boolean)

// Behind nginx the browser is same-origin; cross-origin calls are only allowed for listed dev origins

app.use(
  cors({
    origin: allowedOrigins.includes("*") ? true : allowedOrigins,

    credentials: false,
  }),
)

app.use(
  "/api",

  rateLimit({
    windowMs: 60_000,

    limit: 300,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    handler: () => {
      throw new AppError(
        429,

        "RATE_LIMITED",

        "Too many requests. Please slow down.",
      )
    },
  }),
)

// CSV imports carry up to 2000 rows; everything else stays small

app.use("/api/v1/imports", express.json({ limit: "5mb" }))

app.use(express.json({ limit: "1mb" }))

app.use("/api/v1", routes)

app.use("/api", notFoundHandler)

app.use(errorHandler)

async function start() {
  await bootstrap()

  const server = app.listen(config.PORT, () => {
    console.log(
      `[svams-server] listening on :${config.PORT} (${config.NODE_ENV})`,
    )
  })

  // Claim periods that ended hand their vehicles off to the auction side (hourly)

  startClaimPeriodSweep()

  const shutdown = (signal: string) => {
    console.log(`[svams-server] ${signal} received, shutting down`)

    server.close(() => {
      pool.end().finally(() => process.exit(0))
    })

    setTimeout(() => process.exit(1), 10_000).unref()
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"))

  process.on("SIGINT", () => shutdown("SIGINT"))
}

start().catch((err) => {
  console.error(
    "[svams-server] failed to start:",

    isProduction ? (err as Error).message : err,
  )

  process.exit(1)
})

export default app
