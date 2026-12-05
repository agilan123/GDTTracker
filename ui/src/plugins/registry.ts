import Ajv2020 from 'ajv/dist/2020'
import type { ErrorObject } from 'ajv'
import pluginSchema from '../../../contracts/plugin.schema.json'
import { formatBytes } from '../format'
import type { ManifestError, PluginManifest, PluginTool } from '../types'

/**
 * Plugin registry. Nothing outside ui/plugins/*.json knows about any specific
 * plugin: the host reads manifests, checks them against
 * contracts/plugin.schema.json, and works only with what they declare.
 */

const ajv = new Ajv2020({ allErrors: true, strict: true })
const validateManifest = ajv.compile<PluginManifest>(pluginSchema)

/** Host-wide upload cap when a plugin doesn't set its own. */
export const DEFAULT_MAX_BYTES = 50 * 1024 * 1024

export interface LoadResult {
  plugins: PluginManifest[]
  errors: ManifestError[]
}

/**
 * Validate raw manifests keyed by file path. Order is fixed (sorted by path) so
 * the sidebar is the same on every load. Invalid manifests and duplicate ids
 * become errors instead of crashing the app.
 */
export function loadManifests(modules: Record<string, unknown>): LoadResult {
  const plugins: PluginManifest[] = []
  const errors: ManifestError[] = []
  const seen = new Map<string, string>()

  for (const path of Object.keys(modules).sort()) {
    const source = path.split('/').pop() ?? path
    const raw = modules[path]
    if (!validateManifest(raw)) {
      errors.push({ source, message: describeErrors(validateManifest.errors) })
      continue
    }
    const first = seen.get(raw.id)
    if (first) {
      errors.push({ source, message: `id "${raw.id}" is already used by ${first}` })
      continue
    }
    seen.set(raw.id, source)
    plugins.push(raw)
  }
  return { plugins, errors }
}

function describeErrors(errs: ErrorObject[] | null | undefined): string {
  if (!errs?.length) return 'invalid manifest'
  return errs
    .slice(0, 3)
    .map((e) => {
      const at = e.instancePath ? e.instancePath.slice(1).replace(/\//g, '.') : 'manifest'
      if (e.keyword === 'additionalProperties') return `${at}: unknown field "${e.params.additionalProperty}"`
      if (e.keyword === 'required') return `${at}: missing "${e.params.missingProperty}"`
      if (e.keyword === 'const') return `${at}: must be ${JSON.stringify(e.params.allowedValue)}`
      return `${at}: ${e.message}`
    })
    .join('; ')
}

/** Lower-case extension including the dot, or '' if none. */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot <= 0 ? '' : fileName.slice(dot).toLowerCase()
}

export function enabledPlugins(plugins: PluginManifest[], enabled: Set<string>): PluginManifest[] {
  return plugins.filter((p) => enabled.has(p.id))
}

/** Every extension accepted by at least one enabled plugin, sorted. */
export function acceptedExtensions(plugins: PluginManifest[], enabled: Set<string>): string[] {
  const exts = new Set<string>()
  for (const p of enabledPlugins(plugins, enabled)) p.accepts.forEach((e) => exts.add(e))
  return [...exts].sort()
}

/** Chat-model tools from the enabled plugins (R5 sends these to the model). */
export function activeTools(plugins: PluginManifest[], enabled: Set<string>): PluginTool[] {
  return enabledPlugins(plugins, enabled).flatMap((p) => (p.tool ? [p.tool] : []))
}

/** Which plugin owns a tool, so R5 can route a tool call to the right `run` endpoint. */
export function pluginForTool(plugins: PluginManifest[], toolName: string): PluginManifest | undefined {
  return plugins.find((p) => p.tool?.name === toolName)
}

/**
 * Check a file against the enabled plugins. Returns null if at least one
 * enabled plugin accepts it, otherwise a short reason for the user.
 */
export async function validateFile(file: File, plugins: PluginManifest[], enabled: Set<string>): Promise<string | null> {
  const candidates = enabledPlugins(plugins, enabled).filter((p) => p.accepts.includes(extensionOf(file.name)))
  if (!candidates.length) {
    const accept = acceptedExtensions(plugins, enabled)
    return accept.length ? `only ${accept.join(', ')} files are supported` : 'enable a plugin to attach files'
  }
  if (file.size === 0) return 'the file is empty'

  const head = await readHead(file)
  const reasons: string[] = []
  for (const p of candidates) {
    const max = p.maxBytes ?? DEFAULT_MAX_BYTES
    if (file.size > max) {
      reasons.push(`larger than ${formatBytes(max)}`)
      continue
    }
    if (p.signature && !head.startsWith(p.signature)) {
      reasons.push(`doesn't look like a valid ${extensionOf(file.name)} file`)
      continue
    }
    return null
  }
  return reasons[0]
}

/** First bytes of a file as text, with any BOM and leading whitespace removed. */
async function readHead(file: File): Promise<string> {
  const text = await file.slice(0, 256).text()
  return text.replace(/^﻿/, '').trimStart()
}
