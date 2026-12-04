// Minimal RFC 4180 CSV reader/writer used by imports and exports

/** Parses CSV text into rows of cells. Handles quotes, escaped quotes, CRLF and a UTF-8 BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  let i = 0
  while (i < src.length) {
    const ch = src[i]!
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        quoted = false
        i++
        continue
      }
      cell += ch
      i++
      continue
    }
    if (ch === '"' && cell === "") {
      quoted = true
      i++
      continue
    }
    if (ch === ",") {
      row.push(cell)
      cell = ""
      i++
      continue
    }
    if (ch === "\r" || ch === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
      i += ch === "\r" && src[i + 1] === "\n" ? 2 : 1
      continue
    }
    cell += ch
    i++
  }
  if (cell !== "" || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/**
 * Neutralises spreadsheet formula injection: a cell starting with = + - @ or a
 * control character is prefixed with an apostrophe so Excel treats it as text.
 */
export function safeCell(value: unknown): string {
  if (value === null || value === undefined) return ""
  const s = value instanceof Date ? value.toISOString() : String(value)
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
}

function quote(s: string): string {
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Serialises rows to CSV with a BOM so Excel opens UTF-8 correctly */
export function toCsv(rows: unknown[][]): string {
  return (
    "﻿" +
    rows.map((r) => r.map((c) => quote(safeCell(c))).join(",")).join("\r\n") +
    "\r\n"
  )
}
