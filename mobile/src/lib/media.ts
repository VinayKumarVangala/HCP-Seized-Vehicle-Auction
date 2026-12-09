/**
 * Evidence capture helpers. Photos and scans are kept in the app's private storage (never
 * the gallery), hashed on the phone (SHA-256), and deleted only after the server accepts
 * them (FEAT_MOBILE §4 data flow).
 */
import { CameraView } from "expo-camera"
import { randomUUID } from "expo-crypto"
import { Directory, File, Paths } from "expo-file-system"
import { ImageManipulator, SaveFormat } from "expo-image-manipulator"
import * as Location from "expo-location"

/** Server limit is 5 MB (MAX_UPLOAD_BYTES); stay below it with margin */
export const MAX_UPLOAD = 5 * 1024 * 1024
const LONG_EDGE = 2048

export interface Capture {
  /** file:// URI in the app's evidence folder */
  uri: string
  mimeType: "image/jpeg" | "application/pdf"
  fileName: string
  size: number
  sha256: string
  /** Device time; the server's receipt time is authoritative */
  capturedAt: string
  latitude: number | null
  longitude: number | null
  accuracy: number | null
  /** Android reports a location from a mock provider */
  mockedLocation: boolean
}

function evidenceDir(): Directory {
  const dir = new Directory(Paths.document, "evidence")
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

async function position(): Promise<Pick<Capture, "latitude" | "longitude" | "accuracy" | "mockedLocation">> {
  const none = { latitude: null, longitude: null, accuracy: null, mockedLocation: false }
  try {
    const perm = await Location.getForegroundPermissionsAsync()
    if (!perm.granted) return none
    const last = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60 * 1000 })
    const pos =
      last ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((r) => setTimeout(() => r(null), 4000)),
      ]))
    if (!pos) return none
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? null,
      mockedLocation: pos.mocked === true,
    }
  } catch {
    return none
  }
}

async function keep(src: File, ext: "jpg" | "pdf", mimeType: Capture["mimeType"], label: string): Promise<Capture> {
  const name = `${randomUUID()}.${ext}`
  const dest = new File(evidenceDir(), name)
  src.moveSync(dest)
  const size = dest.size ?? 0
  if (size > MAX_UPLOAD)
    throw new Error(
      `The file is ${(size / 1048576).toFixed(1)} MB; the limit is 5 MB. Scan fewer pages per document.`,
    )
  const sha256 = await dest.digest("SHA-256")
  const stamp = new Date()
  const where = await position()
  return {
    uri: dest.uri,
    mimeType,
    fileName: `${label}-${stamp.toISOString().slice(0, 19).replace(/[:T]/g, "")}.${ext}`,
    size,
    sha256,
    capturedAt: stamp.toISOString(),
    ...where,
  }
}

/** Re-encodes a camera photo: bounded size, JPEG; the server strips any remaining metadata */
export async function processPhoto(uri: string, width: number, height: number, label: string): Promise<Capture> {
  const ctx = ImageManipulator.manipulate(uri)
  if (Math.max(width, height) > LONG_EDGE) {
    ctx.resize(width >= height ? { width: LONG_EDGE, height: null } : { width: null, height: LONG_EDGE })
  }
  const img = await ctx.renderAsync()
  const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG })
  new File(uri).delete()
  return keep(new File(out.uri), "jpg", "image/jpeg", label)
}

/** System document scanner (ML Kit on Android): edge detection, multi-page, one PDF */
export async function scanDocument(label: string): Promise<Capture | null> {
  const result = await CameraView.scanDocumentAsync({ requestPdf: true })
  if (!result?.pdfUri) return null
  for (const p of result.pages) {
    const f = new File(p)
    if (f.exists) f.delete()
  }
  return keep(new File(result.pdfUri), "pdf", "application/pdf", label)
}

/** Removes the local copy once the server has accepted the file */
export function discardLocal(uri: string): void {
  try {
    const f = new File(uri)
    if (f.exists) f.delete()
  } catch {
    // already gone
  }
}
