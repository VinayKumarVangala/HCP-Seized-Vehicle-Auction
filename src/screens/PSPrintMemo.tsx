/**
 * SVAMS — PS Print Memo (/ps-print-memo/:id)
 * Government-formatted printable seizure memo with QR code.
 * Rendered without AppShell (ProtectedPrintLayout).
 */

import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { QRCodeSVG } from "qrcode.react"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import type { Seizure } from "../api/types"

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })

const fmtShort = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })

export const PSPrintMemo = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [seizure, setSeizure] = useState<Seizure | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (id) {
      apiService
        .getSeizure(id)
        .then((s) => setSeizure(s ?? null))
        .catch(() => setSeizure(null))
        .finally(() => setLoading(false))
    }
  }, [id])

  const qrValue = seizure
    ? `SVAMS:${seizure.seizureNumber}:${seizure.vehicle?.registrationNumber ?? id}`
    : `SVAMS:${id}`

  const printedAt = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-sm text-slate-500">Loading memo…</p>
      </div>
    )
  }

  if (!seizure) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <p className="text-sm text-red-500">Seizure record not found.</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      {/* Action bar — hidden on print */}
      <div className="print:hidden sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
        >
          ← Back
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 text-sm font-medium text-white bg-police-green rounded-md hover:bg-police-green/90 transition-colors"
          style={{ "--color-police-green": "#145a43" } as React.CSSProperties}
        >
          Print / Save PDF
        </button>
        <span className="text-xs text-slate-400 ml-2">
          Use Ctrl+P or the button above to print
        </span>
      </div>

      {/* A4 Document */}
      <div
        className="mx-auto my-8 print:my-0 bg-white print:shadow-none"
        style={{ width: "210mm", minHeight: "297mm", padding: "18mm 20mm" }}
      >
        {/* Letterhead */}
        <div className="flex items-start justify-between pb-4 border-b-2 border-slate-800">
          <div>
            <div className="flex items-center gap-3 mb-1">
              {/* Police emblem placeholder */}
              <div
                className="w-14 h-14 rounded-full border-2 border-slate-800 flex items-center justify-center text-slate-800 font-bold text-xs text-center leading-tight"
                style={{ fontSize: "8px" }}
              >
                TELANGANA
                <br />
                POLICE
              </div>
              <div>
                <p className="text-xs font-bold tracking-widest text-slate-500 uppercase">
                  Government of Telangana
                </p>
                <h1 className="text-lg font-black text-slate-900 leading-tight tracking-wide uppercase">
                  Telangana State Police
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  Seized Vehicle Auction Management System (SVAMS)
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {seizure.policeStation}
            </p>
          </div>
          <div className="text-right flex flex-col items-end gap-2">
            <QRCodeSVG value={qrValue} size={72} level="M" />
            <p className="text-[9px] text-slate-400 font-mono">{qrValue}</p>
          </div>
        </div>

        {/* Document title */}
        <div className="text-center py-4 border-b border-slate-200">
          <h2 className="text-sm font-black tracking-widest uppercase text-slate-900">
            Seizure Memo
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono">
            {seizure.seizureNumber}
          </p>
        </div>

        {/* Meta row */}
        <div className="grid grid-cols-3 gap-4 py-3 border-b border-slate-200 text-xs">
          <div>
            <span className="font-semibold text-slate-500 uppercase tracking-wider block">
              Seizure Date
            </span>
            <span className="text-slate-800 font-medium">
              {fmtShort(seizure.seizureDate)}
            </span>
          </div>
          <div>
            <span className="font-semibold text-slate-500 uppercase tracking-wider block">
              FIR Number
            </span>
            <span className="text-slate-800 font-medium font-mono">
              {seizure.firNumber}
            </span>
          </div>
          <div>
            <span className="font-semibold text-slate-500 uppercase tracking-wider block">
              Status
            </span>
            <span className="text-slate-800 font-medium capitalize">
              {seizure.status.replace(/_/g, " ")}
            </span>
          </div>
        </div>

        {/* Vehicle details */}
        <div className="mt-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 border-b border-slate-200 pb-1 mb-3">
            Vehicle Details
          </h3>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
            {[
              [
                "Registration Number",
                seizure.vehicle?.registrationNumber ?? "—",
              ],
              ["Make", seizure.vehicle?.make ?? "—"],
              ["Model", seizure.vehicle?.model ?? "—"],
              ["Vehicle Type", seizure.vehicle?.vehicleType ?? "—"],
              ["Chassis Number", seizure.vehicle?.chassisNumber ?? "—"],
              ["Engine Number", seizure.vehicle?.engineNumber ?? "—"],
              ["Owner Name", seizure.vehicle?.ownerName ?? "—"],
              ["Owner Address", seizure.vehicle?.ownerAddress ?? "—"],
              ["RC Number", seizure.vehicle?.rcNumber ?? "—"],
              ["Insurance Number", seizure.vehicle?.insuranceNumber ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <span className="text-slate-500 font-medium shrink-0 w-36">
                  {label}:
                </span>
                <span className="text-slate-800">{value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Seizure details */}
        <div className="mt-4">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 border-b border-slate-200 pb-1 mb-3">
            Seizure Details
          </h3>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
            {[
              ["Seized By", seizure.seizedByName],
              ["Police Station", seizure.policeStation],
              ["Seizure Date", fmt(seizure.seizureDate)],
              ["FIR Date", fmt(seizure.firDate)],
              ["Location", seizure.seizureLocation],
              ["Court Stay", seizure.courtStay ? "Yes" : "No"],
            ].map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <span className="text-slate-500 font-medium shrink-0 w-36">
                  {label}:
                </span>
                <span className="text-slate-800">{value}</span>
              </div>
            ))}
            <div className="col-span-2 flex gap-2">
              <span className="text-slate-500 font-medium shrink-0 w-36">
                Seizure Reason:
              </span>
              <span className="text-slate-800">{seizure.seizureReason}</span>
            </div>
          </div>
        </div>

        {/* Notice status */}
        {seizure.notices.length > 0 && (
          <div className="mt-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 border-b border-slate-200 pb-1 mb-3">
              Notice Status
            </h3>
            <div className="text-xs space-y-1">
              {seizure.notices.map((n, i) => (
                <div key={n.id} className="flex gap-6">
                  <span className="text-slate-500 w-20">Notice {i + 1}:</span>
                  <span className="text-slate-800 capitalize font-medium">
                    {n.noticeType.replace(/_/g, " ")}
                  </span>
                  <span className="text-slate-500">
                    Status: <span className="text-slate-800">{n.status}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Certification block */}
        <div className="mt-8 pt-4 border-t border-slate-300">
          <p className="text-xs text-slate-600 italic mb-6">
            I hereby certify that the above vehicle has been seized in
            accordance with the provisions of the Motor Vehicles Act, 1988 and
            the Code of Criminal Procedure, 1973. All details recorded herein
            are true and accurate to the best of my knowledge.
          </p>
          <div className="grid grid-cols-3 gap-6 text-xs">
            <div>
              <div className="border-b border-slate-400 mb-1 h-10" />
              <p className="text-slate-500 font-medium">
                Seizing Officer Signature
              </p>
              <p className="text-slate-700">{seizure.seizedByName}</p>
            </div>
            <div>
              <div className="border-b border-slate-400 mb-1 h-10" />
              <p className="text-slate-500 font-medium">Date &amp; Time</p>
              <p className="text-slate-700">__________________</p>
            </div>
            <div>
              <div className="border-b border-slate-400 mb-1 h-10 flex items-end justify-center">
                <span className="text-slate-300 text-xs">[Official Seal]</span>
              </div>
              <p className="text-slate-500 font-medium">Station Seal</p>
              <p className="text-slate-700">{seizure.policeStation}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-400 font-mono">
          <span>Generated by SVAMS · {printedAt}</span>
          <span>
            Printed by: {user?.name ?? "—"} ({user?.role ?? "—"})
          </span>
          <span>Ref: {seizure.seizureNumber}</span>
        </div>
      </div>
    </div>
  )
}
