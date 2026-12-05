// File storage for uploads (docs/FEATv3.md §7.5): type checked by content, random names, EXIF removed

import { createHash, randomBytes } from "node:crypto"

import { mkdir, readFile, writeFile } from "node:fs/promises"

import path from "node:path"

import { config } from "../config.js"

import { AppError } from "../middleware/error.js"

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

const KINDS = [
  {
    mime: "application/pdf",

    ext: "pdf",

    magic: [0x25, 0x50, 0x44, 0x46, 0x2d],
  },

  { mime: "image/jpeg", ext: "jpg", magic: [0xff, 0xd8, 0xff] },

  {
    mime: "image/png",

    ext: "png",

    magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
] as const

export type UploadKind = typeof KINDS[number]

/** Identifies the file by its first bytes; the browser-supplied type and extension are ignored */

export function detectKind(buf: Buffer): UploadKind | null {
  return KINDS.find((k) => k.magic.every((b, i) => buf[i] === b)) ?? null
}

/**
 * Removes APP1 (EXIF / XMP, which may hold GPS position) and APP13 (IPTC) segments from a JPEG.
 * Image data is copied unchanged. Returns the input if the structure is not as expected.
 */

export function stripJpegMetadata(buf: Buffer): Buffer {
  const parts: Buffer[] = [buf.subarray(0, 2)]

  let i = 2

  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return buf

    const marker = buf[i + 1]!

    // Start of scan: the rest is entropy-coded image data

    if (marker === 0xda) {
      parts.push(buf.subarray(i))

      return Buffer.concat(parts)
    }

    const len = buf.readUInt16BE(i + 2)

    if (len < 2 || i + 2 + len > buf.length) return buf

    if (marker !== 0xe1 && marker !== 0xed)
      parts.push(buf.subarray(i, i + 2 + len))

    i += 2 + len
  }

  return buf
}

/** Keeps a readable, harmless display name */

export function cleanFileName(name: string, ext: string): string {
  const base = name

    .replace(/\.[^.]*$/, "")

    .replace(/[^\w\- ]+/g, "_")

    .trim()

    .slice(0, 80)

  return `${base || "file"}.${ext}`
}

function resolveKey(key: string): string {
  const root = path.resolve(config.UPLOAD_DIR)

  const full = path.resolve(root, key)

  if (!full.startsWith(root + path.sep))
    throw new AppError(404, "NOT_FOUND", "Record not found")

  return full
}

/** Stores a file the server generated itself (e.g. an XLSX sheet, which uploads do not accept) */

export async function storeGenerated(
  data: Buffer,

  ext: "pdf" | "xlsx",
): Promise<{ key: string, mime: string, sha256: string }> {
  const now = new Date()

  const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`

  const key = `${dir}/${randomBytes(16).toString("hex")}.${ext}`

  const full = resolveKey(key)

  await mkdir(path.dirname(full), { recursive: true })

  await writeFile(full, data, { flag: "wx" })

  return {
    key,

    mime:
      ext === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

    sha256: createHash("sha256").update(data).digest("hex"),
  }
}

export async function storeUpload(
  raw: Buffer,
): Promise<{ kind: UploadKind, key: string, data: Buffer, sha256: string }> {
  if (!raw.length) throw new AppError(400, "EMPTY_FILE", "The file is empty")

  if (raw.length > MAX_UPLOAD_BYTES)
    throw new AppError(413, "FILE_TOO_LARGE", "Files must be 5 MB or smaller")

  const kind = detectKind(raw)

  if (!kind)
    throw new AppError(
      400,

      "UNSUPPORTED_FILE",

      "Only PDF, JPEG or PNG files can be uploaded",
    )

  const data = kind.ext === "jpg" ? stripJpegMetadata(raw) : raw

  const now = new Date()

  const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`

  const key = `${dir}/${randomBytes(16).toString("hex")}.${kind.ext}`

  const full = resolveKey(key)

  await mkdir(path.dirname(full), { recursive: true })

  await writeFile(full, data, { flag: "wx" })

  return {
    kind,

    key,

    data,

    sha256: createHash("sha256").update(data).digest("hex"),
  }
}

export async function readUpload(key: string): Promise<Buffer> {
  try {
    return await readFile(resolveKey(key))
  } catch {
    throw new AppError(404, "NOT_FOUND", "The stored file is missing")
  }
}
