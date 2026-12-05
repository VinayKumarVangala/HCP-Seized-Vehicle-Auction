// Field-level encryption for personal identifiers (FEATv3 §10: claimant ID numbers)

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto"

import { config } from "../config.js"

// Production requires DATA_ENCRYPTION_KEY (32 bytes, base64; checked in config.ts).

// Development falls back to a key derived from JWT_SECRET so local data stays readable.

const KEY = config.DATA_ENCRYPTION_KEY
  ? Buffer.from(config.DATA_ENCRYPTION_KEY, "base64")
  : createHash("sha256")

      .update(`svams-dev-field-key:${config.JWT_SECRET}`)

      .digest()

/** AES-256-GCM. Output: "v1:<iv>:<tag>:<ciphertext>", each base64 */

export function encryptField(plain: string): string {
  const iv = randomBytes(12)

  const cipher = createCipheriv("aes-256-gcm", KEY, iv)

  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])

  return [
    "v1",

    iv.toString("base64"),

    cipher.getAuthTag().toString("base64"),

    data.toString("base64"),
  ].join(":")
}

export function decryptField(stored: string): string | null {
  const [v, iv, tag, data] = stored.split(":")

  if (v !== "v1" || !iv || !tag || !data) return null

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",

      KEY,

      Buffer.from(iv, "base64"),
    )

    decipher.setAuthTag(Buffer.from(tag, "base64"))

    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64")),

      decipher.final(),
    ]).toString("utf8")
  } catch {
    return null
  }
}

/** "XXXX1234" style display value */

export const last4 = (value: string): string =>
  value.replace(/\s+/g, "").slice(-4)

/** Keyed hash for lookups of personal values (mobile numbers, IPs) without storing them in clear */

export const keyedHash = (label: string, value: string): string =>
  createHmac("sha256", KEY).update(`${label}:${value}`).digest("base64url")
