import { createElement } from 'react'
import { missingRenderers, rendererFor } from '../renderers'
import type { PluginManifest, PluginResult } from '../types'

/** A plugin result inside an assistant message, drawn by the plugin's own renderer. */
export function ResultCard({ result, plugins }: { result: PluginResult; plugins: PluginManifest[] }) {
  const plugin = plugins.find((p) => p.id === result.pluginId)
  // The renderer is a component from the fixed RENDERERS list, looked up by name.
  const renderer = plugin ? rendererFor(plugin) : null
  const label = result.sample ? 'Sample' : undefined
  if (renderer) return <div className="result-card">{createElement(renderer, { result: result.data, label })}</div>

  // No renderer: still show the data, so nothing is hidden from the user.
  const wanted = plugin ? missingRenderers(plugin) : []
  return (
    <div className="result-card result-raw">
      <p>
        {plugin
          ? `This app can't draw ${plugin.name} results yet${wanted.length ? ` (needs ${wanted.join(' or ')})` : ''}.`
          : `The plugin "${result.pluginId}" isn't installed.`}
      </p>
      <details>
        <summary>Raw result</summary>
        <pre>{JSON.stringify(result.data, null, 2)}</pre>
      </details>
    </div>
  )
}
