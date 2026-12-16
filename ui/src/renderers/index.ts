import type { ComponentType } from 'react'
import type { PluginManifest } from '../types'
import { CalloutTable } from './CalloutTable'

/** Props every result renderer receives: the plugin's raw result JSON. */
export interface RendererProps {
  result: unknown
  /** Optional badge next to the title, e.g. "Sample". */
  label?: string
}

/**
 * Renderers the host knows how to draw, by the names manifests use in
 * `renderers`. R6 adds "part-viewer-3d".
 */
export const RENDERERS: Record<string, ComponentType<RendererProps>> = {
  'callout-table': CalloutTable,
}

/** The first renderer a plugin lists that the host has, or null. */
export function rendererFor(plugin: PluginManifest): ComponentType<RendererProps> | null {
  for (const name of plugin.renderers ?? []) {
    const r = RENDERERS[name]
    if (r) return r
  }
  return null
}

/** Renderer names a plugin asks for that the host doesn't have yet. */
export function missingRenderers(plugin: PluginManifest): string[] {
  return (plugin.renderers ?? []).filter((name) => !(name in RENDERERS))
}
