/**
 * Reading and formatting an engine result (gdt-result/0.x, Agilan's contract).
 * No React here, so all of it is unit tested.
 *
 * Until contracts/result.schema.json exists, parseResult checks only what the
 * renderer relies on and ignores everything else, so new fields from the
 * engine don't break the UI.
 */

export interface ResultSize {
  nominal: number
  plus?: number
  minus?: number
  /** "diameter" → Ø, "radius" → R, "spherical_diameter" → SØ, anything else → no symbol. */
  symbol?: string
}

export interface ResultFrame {
  characteristic: string
  zone: { shape?: string; value: number }
  /** MMC → Ⓜ, LMC → Ⓛ, RFS or null → nothing. */
  modifier?: string | null
  /** Projected-zone height, drawn as Ⓟ followed by the height. */
  projected?: number | null
  datums?: string[]
}

export interface ResultCallout {
  id: string
  rule?: string
  features?: string[]
  count?: number
  size?: ResultSize | null
  frames: ResultFrame[]
  text?: string
  rationale?: string
}

export interface ResultFeature {
  id: string
  kind: string
  [key: string]: unknown
}

export type ResultWarning = string | { callout?: string; feature?: string; message: string }

export interface GdtResult {
  schema: string
  part: { name: string; units?: string; faces?: number }
  profile?: { id: string; sha256?: string; overrides?: Record<string, unknown> }
  features?: ResultFeature[]
  datums?: { label: string; feature: string }[]
  callouts: ResultCallout[]
  notes?: string[]
  warnings?: ResultWarning[]
}

/** The result versions this renderer reads. */
export const SUPPORTED_SCHEMA = /^gdt-result\/0\.\d+$/

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/** Check a result is safe to draw. Returns the result, or a plain-words reason it isn't. */
export function parseResult(x: unknown): { result: GdtResult } | { error: string } {
  if (!isObj(x)) return { error: 'The result is not a JSON object.' }
  if (typeof x.schema !== 'string') return { error: 'The result has no "schema" version.' }
  if (!SUPPORTED_SCHEMA.test(x.schema)) return { error: `This UI reads gdt-result/0.x, but the result is ${x.schema}.` }
  if (!isObj(x.part) || typeof x.part.name !== 'string') return { error: 'The result has no part name.' }
  if (!Array.isArray(x.callouts)) return { error: 'The result has no "callouts" list.' }
  for (const [i, c] of x.callouts.entries()) {
    const where = isObj(c) && typeof c.id === 'string' ? `Callout ${c.id}` : `Callout ${i + 1}`
    if (!isObj(c) || typeof c.id !== 'string') return { error: `${where} has no id.` }
    if (!Array.isArray(c.frames)) return { error: `${where} has no "frames" list.` }
    for (const f of c.frames) {
      if (!isObj(f) || typeof f.characteristic !== 'string') return { error: `${where} has a frame with no characteristic.` }
      if (!isObj(f.zone) || !isNum(f.zone.value)) return { error: `${where} has a frame with no tolerance value.` }
      if (f.datums !== undefined && !(Array.isArray(f.datums) && f.datums.every((d) => typeof d === 'string'))) {
        return { error: `${where} has datums that aren't a list of letters.` }
      }
    }
    if (c.size != null && !(isObj(c.size) && isNum(c.size.nominal))) return { error: `${where} has a size with no nominal value.` }
  }
  return { result: x as unknown as GdtResult }
}

/** ASME Y14.5 characteristic symbols, by the names the engine uses. */
export const SYMBOLS: Record<string, string> = {
  straightness: '⏤',
  flatness: '⏥',
  circularity: '○',
  cylindricity: '⌭',
  // Carter's profile schema says profile_surface; older drafts used the longer names.
  profile_line: '⌒',
  profile_of_a_line: '⌒',
  profile_of_line: '⌒',
  profile_surface: '⌓',
  profile_of_a_surface: '⌓',
  profile_of_surface: '⌓',
  angularity: '∠',
  perpendicularity: '⟂',
  parallelism: '∥',
  position: '⌖',
  concentricity: '◎',
  symmetry: '⌯',
  circular_runout: '↗',
  total_runout: '⌰',
}

const MODIFIERS: Record<string, string> = { MMC: 'Ⓜ', LMC: 'Ⓛ' }
const SIZE_SYMBOLS: Record<string, string> = { diameter: 'Ø', radius: 'R', spherical_diameter: 'SØ', spherical_radius: 'SR' }

/** "position" → "Position", "circular_runout" → "Circular runout". */
export function humanize(s: string): string {
  const t = s.replace(/_/g, ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** 25 → "25", 0.20000001 → "0.2". At most 4 decimals, no trailing zeros. */
export function num(n: number): string {
  return String(Number(n.toFixed(4)))
}

/** The symbol for a characteristic; an unknown one shows its name, so nothing is lost. */
export function symbolFor(characteristic: string): string {
  return SYMBOLS[characteristic] ?? humanize(characteristic)
}

/** "Ø25 ±0.2", "Ø8.5 +0.1/0", "Ø60 0/−0.05", "50". */
export function formatSize(size: ResultSize): string {
  const base = `${SIZE_SYMBOLS[size.symbol ?? ''] ?? ''}${num(size.nominal)}`
  const plus = size.plus ?? 0
  const minus = size.minus ?? 0
  if (plus === 0 && minus === 0) return base
  if (plus === minus) return `${base} ±${num(plus)}`
  return `${base} ${plus === 0 ? '0' : `+${num(plus)}`}/${minus === 0 ? '0' : `−${num(minus)}`}`
}

/** The tolerance cell of a frame: "Ø0.4Ⓜ", "0.05", "Ø0.3ⓂⓅ12". */
export function zoneText(f: ResultFrame): string {
  const shape = f.zone.shape === 'diameter' ? 'Ø' : f.zone.shape === 'spherical_diameter' ? 'SØ' : ''
  const mod = f.modifier ? (MODIFIERS[f.modifier] ?? '') : ''
  const proj = f.projected ? `Ⓟ${num(f.projected)}` : ''
  return `${shape}${num(f.zone.value)}${mod}${proj}`
}

/** The boxed cells of a feature control frame, left to right. */
export function frameCells(f: ResultFrame): string[] {
  return [symbolFor(f.characteristic), zoneText(f), ...(f.datums ?? [])]
}

/** A frame in the README's text form: "|⌖|Ø0.4Ⓜ|A|B|C|". */
export function frameText(f: ResultFrame): string {
  return `|${frameCells(f).join('|')}|`
}

/** The whole callout on one line: "4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|". */
export function calloutText(c: ResultCallout): string {
  const parts = [
    c.count && c.count > 1 ? `${c.count}×` : '',
    c.size ? formatSize(c.size) : '',
    ...c.frames.map(frameText),
  ]
  return parts.filter(Boolean).join(' ')
}

/** Every datum letter a callout refers to, in order, without repeats. */
export function datumsOf(c: ResultCallout): string[] {
  return [...new Set(c.frames.flatMap((f) => f.datums ?? []))]
}

/** What a callout is on, in words: "4 holes", "Plane", "6 tapped holes". */
export function describeFeatures(c: ResultCallout, features: ResultFeature[] = []): string {
  const byId = new Map(features.map((f) => [f.id, f]))
  const kinds = [...new Set((c.features ?? []).map((id) => byId.get(id)?.kind).filter((k): k is string => !!k))]
  const count = c.count ?? c.features?.length ?? 1
  if (kinds.length !== 1) return count > 1 ? `${count} features` : 'Feature'
  const kind = humanize(kinds[0]).toLowerCase()
  return count > 1 ? `${count} ${kind}s` : humanize(kinds[0])
}

/** The feature each datum letter sits on, for the header. */
export function datumList(r: GdtResult): { label: string; feature: string; kind: string | null }[] {
  const byId = new Map((r.features ?? []).map((f) => [f.id, f]))
  return (r.datums ?? []).map((d) => ({ label: d.label, feature: d.feature, kind: byId.get(d.feature)?.kind ?? null }))
}

/** The datum letter a callout's single feature carries, if it is a datum feature. */
export function datumOf(c: ResultCallout, r: GdtResult): string | null {
  if (c.features?.length !== 1) return null
  return r.datums?.find((d) => d.feature === c.features![0])?.label ?? null
}

export interface WarningItem {
  message: string
  callout: string | null
}

/** Warnings in one shape. Plain strings that start with a callout id are linked to it. */
export function warningItems(r: GdtResult): WarningItem[] {
  const ids = new Set(r.callouts.map((c) => c.id))
  return (r.warnings ?? []).map((w) => {
    if (typeof w === 'string') {
      const first = w.match(/^([A-Z]\d+)\b/)?.[1]
      return { message: w, callout: first && ids.has(first) ? first : null }
    }
    return { message: w.message, callout: w.callout && ids.has(w.callout) ? w.callout : null }
  })
}

/** Number of user overrides, counted as leaf values. */
export function overrideCount(r: GdtResult): number {
  const count = (o: unknown): number =>
    isObj(o) ? Object.values(o).reduce<number>((n, v) => n + (isObj(v) ? count(v) : 1), 0) : 0
  return count(r.profile?.overrides)
}

/** The whole result as plain text, one callout per line, for pasting into a drawing note or email. */
export function resultAsText(r: GdtResult): string {
  const lines = [`${r.part.name}${r.part.units ? ` (${r.part.units})` : ''}`]
  for (const c of r.callouts) lines.push(`${c.id}  ${calloutText(c)}`)
  for (const n of r.notes ?? []) lines.push(n)
  return lines.join('\n')
}
