/**
 * Turns a JSON Schema into a tree of form fields. Plugin-agnostic: it knows
 * JSON Schema plus the README's `x-level` ("key" | "advanced") and an optional
 * `x-unit`, nothing about GD&T.
 */

export type Level = 'key' | 'advanced'
export type Schema = Record<string, unknown>

interface Base {
  /** Path from the root, e.g. ["dimensions", "decimal_places"]. */
  path: string[]
  title: string
  description?: string
  level: Level
}

export type Field =
  | (Base & { kind: 'group'; children: Field[] })
  | (Base & { kind: 'boolean' })
  | (Base & { kind: 'enum'; options: { value: string | number; label: string }[] })
  | (Base & { kind: 'number'; integer: boolean; min?: number; max?: number; unit?: string })
  | (Base & { kind: 'string'; pattern?: string })
  | (Base & { kind: 'json' })

/** Fields for the root object's properties. */
export function buildFields(root: Schema): Field[] {
  const level = levelOf(root) ?? 'advanced'
  return childrenOf(root, root, [], level)
}

function childrenOf(root: Schema, schema: Schema, path: string[], inherited: Level): Field[] {
  const props = (schema.properties ?? {}) as Record<string, Schema>
  const out: Field[] = []
  for (const [key, raw] of Object.entries(props)) {
    const f = toField(root, raw, [...path, key], inherited)
    if (f) out.push(f)
  }
  return out
}

function toField(root: Schema, raw: Schema, path: string[], inherited: Level): Field | null {
  const s = resolve(root, raw)
  // Identity fields (readOnly, or a fixed const) aren't settings.
  if (s.readOnly === true || s['x-hidden'] === true || 'const' in s) return null

  const level = levelOf(s) ?? inherited
  const key = path[path.length - 1]
  const base: Base = {
    path,
    title: typeof s.title === 'string' ? s.title : humanize(key),
    description: typeof s.description === 'string' ? s.description : undefined,
    level,
  }
  const types = typesOf(s)

  const options = enumOptions(s)
  if (options) return { ...base, kind: 'enum', options }

  if (types.includes('object') && s.properties) {
    const children = childrenOf(root, s, path, level)
    // A nullable object of plain strings (e.g. forced datums A/B/C) is a
    // small group of text fields; null means "all empty".
    return children.length ? { ...base, kind: 'group', children } : null
  }
  if (types.includes('boolean')) return { ...base, kind: 'boolean' }
  if (types.includes('integer') || types.includes('number')) {
    return {
      ...base,
      kind: 'number',
      integer: types.includes('integer') && !types.includes('number'),
      min: num(s.minimum) ?? num(s.exclusiveMinimum),
      max: num(s.maximum) ?? num(s.exclusiveMaximum),
      unit: typeof s['x-unit'] === 'string' ? (s['x-unit'] as string) : undefined,
    }
  }
  if (types.includes('string')) {
    return { ...base, kind: 'string', pattern: typeof s.pattern === 'string' ? s.pattern : undefined }
  }
  // Arrays, free-form objects and anything else: edit as JSON.
  return { ...base, kind: 'json' }
}

/** Follow a local "$ref" (e.g. "#/$defs/tolerance") and merge sibling keywords over it. */
export function resolve(root: Schema, s: Schema, depth = 0): Schema {
  const ref = s.$ref
  if (typeof ref !== 'string' || depth > 16) return s
  if (!ref.startsWith('#/')) throw new Error(`Only local $ref is supported, got ${ref}`)
  let target: unknown = root
  for (const part of ref.slice(2).split('/')) {
    target = (target as Record<string, unknown> | undefined)?.[part.replace(/~1/g, '/').replace(/~0/g, '~')]
  }
  if (!target || typeof target !== 'object') throw new Error(`Unresolved $ref ${ref}`)
  const rest = { ...s }
  delete rest.$ref
  return { ...resolve(root, target as Schema, depth + 1), ...rest }
}

function levelOf(s: Schema): Level | undefined {
  const l = s['x-level']
  return l === 'key' || l === 'advanced' ? l : undefined
}

function typesOf(s: Schema): string[] {
  const t = s.type
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === 'string' && x !== 'null')
  if (typeof t === 'string') return [t]
  if (s.properties) return ['object']
  return []
}

function enumOptions(s: Schema): { value: string | number; label: string }[] | null {
  if (Array.isArray(s.enum)) {
    return s.enum
      .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number')
      .map((v) => ({ value: v, label: String(v) }))
  }
  const alts = (s.oneOf ?? s.anyOf) as Schema[] | undefined
  if (Array.isArray(alts) && alts.length && alts.every((a) => 'const' in a)) {
    return alts.map((a) => ({
      value: a.const as string | number,
      label: typeof a.title === 'string' ? a.title : String(a.const),
    }))
  }
  return null
}

const num = (v: unknown) => (typeof v === 'number' ? v : undefined)

/** "decimal_places" → "Decimal places". */
export function humanize(key: string): string {
  const words = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** True if the field, or anything inside it, is shown at this level. */
export function visibleAt(f: Field, showAdvanced: boolean): boolean {
  if (f.kind === 'group') return f.children.some((c) => visibleAt(c, showAdvanced))
  return showAdvanced || f.level === 'key'
}
