import "dotenv/config"

import { z } from "zod"

const PLACEHOLDER_SECRETS = [
  "change-this-to-a-long-random-string-in-production",

  "insecure-change-this-before-first-use",

  "change-me",
]

const bool = z

  .string()

  .optional()

  .transform((v) => v === "true" || v === "1")

const schema = z

  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    PORT: z.coerce.number().int().positive().default(3001),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),

    JWT_EXPIRES_IN: z.string().default("8h"),

    // Comma-separated origins allowed to call the API directly (dev Vite server).

    // Behind nginx the browser is same-origin, so production normally leaves this empty.

    CORS_ORIGINS: z.string().default(""),

    // Number of reverse-proxy hops in front of the API (nginx = 1)

    TRUST_PROXY: z.coerce.number().int().min(0).default(1),

    DATA_ENCRYPTION_KEY: z.string().optional(),

    SUPERADMIN_EMPLOYEE_ID: z.string().optional(),

    SUPERADMIN_PASSWORD: z.string().optional(),

    SUPERADMIN_NAME: z.string().default("Super Administrator"),

    SUPERADMIN_EMAIL: z.string().email().optional(),

    SUPERADMIN_PHONE: z.string().default("0000000000"),

    SEED_DEMO: bool,

    UPLOAD_DIR: z.string().default("./uploads"),

    // v3.6 citizen portal: one-time codes are sent by POSTing {to, message} to this URL (an SMS

    // gateway or a small adapter in front of one). Without it, production turns online reclaim

    // requests and tracking off; development writes the code to the log instead.

    SMS_WEBHOOK_URL: z
      .string()
      .url()
      .optional()
      .or(z.literal("").transform(() => undefined)),

    SMS_WEBHOOK_TOKEN: z.string().optional(),

    // Public address of the portal, used in SMS texts (e.g. https://svams.hyderabadpolice.gov.in)

    PUBLIC_BASE_URL: z
      .string()
      .url()
      .optional()
      .or(z.literal("").transform(() => undefined)),
  })

  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return

    if (
      env.JWT_SECRET.length < 32 ||
      PLACEHOLDER_SECRETS.includes(env.JWT_SECRET)
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["JWT_SECRET"],

        message:
          "must be a random value of at least 32 characters in production",
      })
    }

    if (env.CORS_ORIGINS.split(",").some((o) => o.trim() === "*")) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGINS"],
        message: "'*' is not allowed in production",
      })
    }

    if (env.SEED_DEMO) {
      ctx.addIssue({
        code: "custom",
        path: ["SEED_DEMO"],
        message: "demo data cannot be seeded in production",
      })
    }

    if (
      !env.DATA_ENCRYPTION_KEY ||
      Buffer.from(env.DATA_ENCRYPTION_KEY, "base64").length !== 32
    ) {
      ctx.addIssue({
        code: "custom",

        path: ["DATA_ENCRYPTION_KEY"],

        message: "must be 32 random bytes, base64-encoded, in production",
      })
    }
  })

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  const lines = parsed.error.issues.map(
    (i) => `  - ${i.path.join(".")}: ${i.message}`,
  )

  console.error(`[svams-server] Invalid configuration:\n${lines.join("\n")}`)

  process.exit(1)
}

export const config = parsed.data

export const isProduction = config.NODE_ENV === "production"
