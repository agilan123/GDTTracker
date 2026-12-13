/**
 * Setting values and overrides. Overrides are a JSON Merge Patch (RFC 7386)
 * holding only what the user changed, which is what the engine applies on top
 * of the profile (README: base standard, then shop, then user overrides).
 */
import { resolve } from './fields'
import type { Schema } from './fields'

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

const isObject = (v: unknown): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Values from the schema's `default`s, recursively. */
export function defaultsOf(root: Schema, schema: Schema = root): JsonObject {
  const out: JsonObject = {}
  const props = (resolve(root, schema).properties ?? {}) as Record<string, Schema>
  for (const [key, raw] of Object.entries(props)) {
    const s = resolve(root, raw)
    if ('default' in s) out[key] = structuredClone(s.default as Json)
    else if ('const' in s) out[key] = structuredClone(s.const as Json)
    else if (s.properties) {
      const child = defaultsOf(root, s)
      if (Object.keys(child).length) out[key] = child
    }
  }
  return out
}

export function getAt(obj: Json | undefined, path: string[]): Json | undefined {
  let cur: Json | undefined = obj
  for (const k of path) cur = isObject(cur) ? cur[k] : undefined
  return cur
}

/** Copy of `obj` with the value at `path` set; `undefined` removes the key. */
export function setAt(obj: JsonObject, path: string[], value: Json | undefined): JsonObject {
  const [head, ...rest] = path
  const next: JsonObject = { ...obj }
  if (!rest.length) {
    if (value === undefined) delete next[head]
    else next[head] = value
    return next
  }
  const child = isObject(obj[head]) ? (obj[head] as JsonObject) : {}
  const updated = setAt(child, rest, value)
  if (Object.keys(updated).length) next[head] = updated
  else if (obj[head] === null || obj[head] === undefined) delete next[head]
  else next[head] = updated
  return next
}

/** null, a missing value and {} all mean "nothing set". */
const isBlank = (v: Json | undefined) => v === undefined || v === null || (isObject(v) && Object.keys(v).length === 0)

export function deepEqual(a: Json | undefined, b: Json | undefined): boolean {
  if (isBlank(a) && isBlank(b)) return true
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]))
  if (isObject(a) && isObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of keys) if (!deepEqual(a[k], b[k])) return false
    return true
  }
  return false
}

/**
 * The smallest merge patch that turns `base` into `current`: only changed
 * values, nested the same way. Returns {} when nothing changed.
 */
export function diff(base: JsonObject, current: JsonObject): JsonObject {
  const out: JsonObject = {}
  const keys = [...new Set([...Object.keys(base), ...Object.keys(current)])].sort()
  for (const k of keys) {
    const b = base[k]
    const c = current[k]
    if (deepEqual(b, c)) continue
    if (isObject(b) && isObject(c)) {
      const d = diff(b, c)
      if (Object.keys(d).length) out[k] = d
    } else if (c === undefined) {
      out[k] = null // merge patch: null removes the key
    } else {
      out[k] = structuredClone(c)
    }
  }
  return out
}

/** RFC 7386 JSON Merge Patch. */
export function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return structuredClone(patch)
  const out: JsonObject = isObject(target) ? { ...target } : {}
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k]
    else out[k] = mergePatch(out[k], v)
  }
  return out
}

/** Paths of every changed value in a patch, e.g. "dimensions.decimal_places". */
export function changedPaths(patch: JsonObject, prefix: string[] = []): string[] {
  const out: string[] = []
  for (const [k, v] of Object.entries(patch)) {
    if (isObject(v) && Object.keys(v).length) out.push(...changedPaths(v, [...prefix, k]))
    else out.push([...prefix, k].join('.'))
  }
  return out
}
