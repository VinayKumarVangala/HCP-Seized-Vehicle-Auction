/** SVAMS — save a file in the browser (exports, templates, stored files) */

export const saveBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  a.rel = "noopener"
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const csvCell = (v: string): string => {
  // Spreadsheet formula injection guard (same rule as the server)
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Builds a UTF-8 CSV (with BOM, so Excel reads it correctly) and saves it */
export const saveCsv = (rows: string[][], fileName: string): void => {
  const text =
    "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"
  saveBlob(new Blob([text], { type: "text/csv;charset=utf-8" }), fileName)
}

export const formatBytes = (n: number): string =>
  n < 1024
    ? `${n} B`
    : n < 1024 * 1024
      ? `${(n / 1024).toFixed(0)} KB`
      : `${(n / 1024 / 1024).toFixed(1)} MB`
