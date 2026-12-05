import { formatBytes } from '../format'
import type { PluginInfo } from '../types'

/**
 * R1 stub. The host must stay plugin-agnostic: nothing outside this file knows
 * about GD&T. R2 replaces this with manifests loaded from ui/plugins/*.json.
 */
export const STUB_PLUGINS: PluginInfo[] = [
  {
    id: 'gdt',
    name: 'GD&T',
    description: 'Generate GD&T callouts for a STEP part',
    accepts: ['.step', '.stp'],
    signature: 'ISO-10303-21',
    suggestions: [
      'Generate GD&T for this part',
      'Explain how the datums were chosen',
      'Use ISO GPS instead of ASME',
    ],
  },
]

/** Host-wide upload cap when a plugin doesn't set its own. */
export const DEFAULT_MAX_BYTES = 50 * 1024 * 1024

/** Lower-case extension including the dot, or '' if none. */
export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot <= 0 ? '' : fileName.slice(dot).toLowerCase()
}

export function enabledPlugins(plugins: PluginInfo[], enabled: Set<string>): PluginInfo[] {
  return plugins.filter((p) => enabled.has(p.id))
}

/** Every extension accepted by at least one enabled plugin, sorted. */
export function acceptedExtensions(plugins: PluginInfo[], enabled: Set<string>): string[] {
  const exts = new Set<string>()
  for (const p of enabledPlugins(plugins, enabled)) p.accepts.forEach((e) => exts.add(e.toLowerCase()))
  return [...exts].sort()
}

/**
 * Check a file against the enabled plugins. Returns null if at least one
 * enabled plugin accepts it, otherwise a short reason for the user.
 */
export async function validateFile(file: File, plugins: PluginInfo[], enabled: Set<string>): Promise<string | null> {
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
