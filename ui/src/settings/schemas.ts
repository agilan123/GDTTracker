import type { PluginManifest } from '../types'
import type { Schema } from './fields'
import { compileSchema } from './validate'

/**
 * Settings schemas a manifest's `settings_schema` may point at, bundled at
 * build time and keyed by repo-relative path: "contracts/*.schema.json"
 * (shared contracts) and "ui/plugins/schemas/*.json" (schemas a plugin ships
 * itself, or UI-side stand-ins while a contract is being written).
 */
const modules = {
  ...import.meta.glob('../../../contracts/*.schema.json', { eager: true, import: 'default' }),
  ...import.meta.glob('../../plugins/schemas/*.json', { eager: true, import: 'default' }),
} as Record<string, Schema>

export const SCHEMAS: Record<string, Schema> = Object.fromEntries(
  Object.entries(modules).map(([path, schema]) => [repoPath(path), schema]),
)

/** "../../../contracts/x.json" → "contracts/x.json"; "../../plugins/…" → "ui/plugins/…". */
function repoPath(globPath: string): string {
  if (globPath.startsWith('../../../')) return globPath.slice('../../../'.length)
  return `ui/${globPath.slice('../../'.length)}`
}

export type SchemaLookup = { schema: Schema } | { error: string } | null

/** The plugin's settings schema, an error to show, or null if it has no settings. */
export function settingsSchemaFor(plugin: PluginManifest, schemas: Record<string, Schema> = SCHEMAS): SchemaLookup {
  const path = plugin.settings_schema
  if (!path) return null
  const schema = schemas[path]
  if (!schema) return { error: `Settings schema not found: ${path}` }
  try {
    compileSchema(schema)
  } catch (e) {
    return { error: `Settings schema ${path} is invalid: ${(e as Error).message}` }
  }
  return { schema }
}
