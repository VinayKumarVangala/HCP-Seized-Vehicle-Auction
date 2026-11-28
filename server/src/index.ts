import "dotenv/config"
import express from "express"
import cors from "cors"
import helmet from "helmet"
import routes from "./routes/index.js"
import { errorHandler } from "./middleware/error.js"

const app = express()
const PORT = parseInt(process.env["PORT"] ?? "3001", 10)

const corsOrigins = (process.env["CORS_ORIGINS"] ?? "http://localhost:8443").split(",").map((s) => s.trim())

app.use(helmet())
app.use(cors({ origin: corsOrigins, credentials: true }))
app.use(express.json({ limit: "10mb" }))

app.use("/api/v1", routes)

app.use(errorHandler as express.ErrorRequestHandler)

app.listen(PORT, () => {
  console.log(`[svams-server] listening on http://localhost:${PORT}`)
})

export default app
