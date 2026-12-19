import { loadManifests } from './registry'

/**
 * Every ui/plugins/*.json, bundled at build time by Vite. Adding a plugin means
 * adding a file there; no code changes.
 */
const modules = import.meta.glob('../../plugins/*.json', { eager: true, import: 'default' })

export const { plugins: PLUGINS, errors: PLUGIN_ERRORS } = loadManifests(modules)

for (const e of PLUGIN_ERRORS) console.warn(`[plugins] ${e.source}: ${e.message}`)
